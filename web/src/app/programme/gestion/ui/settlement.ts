import { computed, inject, signal } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { ApiError } from '../../../core/api.service';
import { MpvAcces, RegisterLine, TamponRafraichissement, newRequestKey } from '../tampon';
import { creerEcriture } from '../../../platform/tampon';
import { parseAmount } from '../../../core/format';
import { localToday } from '../../../calendar/calendar-dates';
import { capAlertText, withCapAlerts } from './caps';
import { settleDateWarnings } from './settlement.helpers';

export { settleDateWarnings };

/**
 * Règlement d'une échéance, commun à la ligne rapide et à la fiche détaillée (audit ARCH-02) :
 * même vérification des plafonds, même confirmation liée à la saisie, mêmes alertes après écriture
 * et même refus à résoudre. À créer dans un contexte d'injection, une instance par ligne affichée.
 */
export class Settlement {
  private bpm = inject(MpvAcces);
  private refresh = inject(TamponRafraichissement);
  readonly realDate = signal(localToday());
  readonly realAmount = signal('');
  readonly accountingDate = signal('');
  readonly fundingSource = signal<'cycle' | 'patrimoine' | ''>('');
  private readonly ecriture = creerEcriture<ApiError | null>(null, (_traduite, origine) => origine);
  readonly busy = this.ecriture.enCours;
  readonly message = signal<string | null>(null);
  readonly error = this.ecriture.erreur;
  /** Alerte en attente de confirmation : elle ne vaut que pour la saisie qui l'a produite. */
  readonly confirmation = signal<string | null>(null);
  private refusedFor = signal<string | null>(null);
  private key = newRequestKey('settle');

  constructor(private readonly lineId: () => string) {}

  private signature() {
    return JSON.stringify({ lineId: this.lineId(), date: this.realDate(), amount: this.realAmount(), accountingDate: this.accountingDate(), fundingSource: this.fundingSource() });
  }
  /** Refus de la saisie affichée : il ne vaut jamais pour une autre date ou un autre montant. */
  readonly refusal = computed(() => (this.refusedFor() === this.signature() ? this.error() : null));

  /**
   * Règle l'échéance et renvoie la réponse, ou `null` si une confirmation ou une correction est attendue.
   * `fund` : la part et le dépassement nécessaires sont accordés par le middleware dans la même écriture.
   */
  async settle(line: RegisterLine, { warnings = settleDateWarnings(line, this.realDate()), fund }: { warnings?: string[]; fund?: { notice: string } } = {}) {
    if (this.busy()) return null;
    const signatureAtStart = this.signature();
    // Une autorisation proposée pour un montant ne vaut jamais pour une autre saisie.
    const fundCurrent = !!fund && this.refusedFor() === signatureAtStart;
    const amount = this.realAmount() ? parseAmount(this.realAmount()) : undefined;
    if (amount === 'invalid' || (typeof amount === 'number' && amount <= 0) || !this.realDate()) {
      this.ecriture.signaler(new ApiError(400, { code: 'VALIDATION', action: null, message: this.realDate() ? texteDuSite('libelle.bpm.settlement.montant-reel-positif-attendu-ex-120') : texteDuSite('libelle.bpm.settlement.date-reelle-attendue') }));
      return null;
    }
    const occurrence = line.kind === 'occurrence' && line.recurrenceId && line.occurrenceDate ? { recurrenceId: line.recurrenceId, occurrenceDate: line.occurrenceDate } : null;
    const reponse = await this.ecriture.lancer(async () => {
      const body = { realizedDate: this.realDate(), ...(typeof amount === 'number' ? { realizedAmount: amount } : {}), ...(this.accountingDate() ? { accountingDate: this.accountingDate() } : {}), ...(this.fundingSource() ? { fundingSource: this.fundingSource() as 'cycle' | 'patrimoine' } : {}) };
      if (line.direction === 'charge') {
        const input = {
          budgetId: line.budgetId, direction: line.direction, label: line.label,
          amount: line.plannedCents / 100, date: line.plannedDate,
          costCenterRef: line.costCenterRef ?? undefined,
          settle: true, ...body,
          ...(occurrence ?? { replaceId: line.operationId ?? line.id }),
        };
        let signature: string | null = warnings.length ? JSON.stringify({ input, warnings }) : null;
        if (warnings.length) this.message.set(warnings.join(' ') + texteDuSite('libelle.bpm.settlement.confirmez-ce-reglement-si-ces-dates'));
        try {
          const preview = await this.bpm.previewCaps(input);
          if (preview.alerts.length) {
            signature = JSON.stringify({ input, warnings, alerts: preview.alerts });
            this.message.set(texteDuSite('libelle.bpm.settlement.attention-avant-paiement', { message: warnings.join(' '), libelle: preview.period.label, alertes: preview.alerts.map(capAlertText).join(' ; ') }));
          }
        } catch {
          signature = JSON.stringify({ input, unavailable: true });
          this.message.set(texteDuSite('libelle.bpm.settlement.verification-des-plafonds-indisponible-vous-pouvez'));
        }
        if (signature && signature !== this.confirmation()) {
          this.confirmation.set(signature);
          return null;
        }
      }
      if (signatureAtStart !== this.signature()) {
        this.message.set(texteDuSite('libelle.bpm.settlement.la-saisie-a-change-pendant-la'));
        return null;
      }
      const r = occurrence
        ? await this.bpm.settleOccurrence(occurrence.recurrenceId, { requestKey: this.key, occurrenceDate: occurrence.occurrenceDate, ...body, fund: fundCurrent })
        : await this.bpm.realizeOperation(line.operationId ?? line.id, { expectedRevision: line.revision ?? 0, ...body, fund: fundCurrent });
      // Un plafond dépassé est signalé, jamais bloquant : le règlement est enregistré.
      const done = line.direction === 'income' ? texteDuSite('libelle.bpm.settlement.entree-marquee-recue') : texteDuSite('libelle.bpm.settlement.charge-marquee-payee');
      this.message.set(withCapAlerts(fundCurrent ? `${fund!.notice} ${done}` : done, r.capAlerts));
      this.confirmation.set(null);
      this.key = newRequestKey('settle');
      this.refresh.bump();
      return r;
    });
    if (this.error()) this.refusedFor.set(signatureAtStart);
    return reponse;
  }

  effacerErreur(): void {
    this.ecriture.signaler(null);
  }

  /** Autre écriture sur l'échéance ouverte (écarter, rétablir, annuler, accorder) : même attente, même erreur. Vrai si elle est faite. */
  async ecrire(action: () => Promise<unknown>): Promise<boolean> {
    return (await this.ecriture.lancer(async () => { await action(); return true; })) ?? false;
  }
}
