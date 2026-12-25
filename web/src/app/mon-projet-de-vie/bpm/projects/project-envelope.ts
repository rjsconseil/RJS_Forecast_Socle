// Enveloppe d'un projet sur sa fiche : saisie du montant (total, ou moyens à ajouter), provenance, enregistrement et
// geste proposé par un contrôle. La fiche garde l'affichage ; les règles et les refus viennent du middleware Budget.
import { computed, signal, type Signal, type WritableSignal } from '@angular/core';
import { toApiError } from '../../../core/api.service';
import { calcul } from '../../../core/calculs-du-site';
import { cents, enCentimes, parseAmount } from '../../../core/format';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import type { BpmApi, BpmProjectDetail, FundingSource } from '../../../platform/connexion';
import type { ProjectWriteFlow } from './project-write-flow';

export interface ProjectEnvelopeHost {
  data: Signal<BpmProjectDetail | null>;
  load(): Promise<unknown>;
  busy: WritableSignal<boolean>;
  notice: ProjectWriteFlow['notice'];
  bpm: BpmApi;
  /** Amène le formulaire à l'écran. */
  reveal(id: string): void;
  /** La vue Tâches ne montre pas l'enveloppe : elle renvoie à la vue Budget. Vrai si la page change. */
  openElsewhere(): boolean;
}

const saisie = (centimes: number | null | undefined) => (centimes == null ? '' : String(centimes / 100).replace('.', ','));

export class ProjectEnvelope {
  readonly editing = signal(false);
  readonly amount = signal('');
  readonly source = signal<FundingSource>('cycle');
  readonly mode = signal<'total' | 'add'>('total');
  readonly base = signal(0);
  readonly revision = signal(0);
  readonly spreadEnabled = signal(false);
  readonly spreadPeriods = signal('');
  readonly spreadStartKey = signal('');
  readonly error = signal<string | null>(null);
  readonly increased = computed(() => {
    const amount = parseAmount(this.amount());
    return typeof amount === 'number' && amount > 0 ? calcul('financement.enveloppeAugmentee', { enveloppe: this.base(), ajout: enCentimes(amount) }) : null;
  });

  constructor(private readonly host: ProjectEnvelopeHost) {}

  setMode(mode: 'total' | 'add') {
    this.mode.set(mode);
    this.amount.set(mode === 'add' ? '' : saisie(this.base()));
    this.error.set(null);
  }

  edit() {
    if (this.host.openElsewhere()) return;
    const b = this.host.data()?.budget;
    if (!b) return;
    this.mode.set('total');
    this.base.set(b.allocationCents ?? 0);
    this.source.set(b.fundingSource ?? 'cycle');
    this.amount.set(saisie(b.allocationCents));
    this.revision.set(b.revision);
    this.spreadEnabled.set(!!b.spread);
    this.spreadPeriods.set(b.spread ? String(b.spread.periods) : '');
    this.spreadStartKey.set(b.spread?.startKey ?? '');
    this.error.set(null);
    this.editing.set(true);
    this.host.reveal('project-envelope');
  }

  /** Autre projet affiché : la saisie en cours est abandonnée. */
  reset() {
    this.editing.set(false);
    this.error.set(null);
  }

  /** Relecture de la fiche : le montant suit la base tant qu'aucune saisie n'est ouverte. */
  refresh(d: BpmProjectDetail) {
    if (!this.editing()) this.amount.set(saisie(d.budget?.allocationCents));
  }

  async save(budgetId: string, revision: number) {
    if (this.host.busy()) return;
    const adding = this.mode() === 'add';
    const increased = this.increased();
    const amount = adding ? (increased === null ? null : increased / 100) : parseAmount(this.amount());
    if (amount === null || amount === 'invalid' || amount < 0) {
      this.error.set(adding ? texteDuSite('libelle.projets.fiche.indiquez-le-montant-a-ajouter-en') : texteDuSite('libelle.projets.fiche.indiquez-le-montant-total-en-euros'));
      return;
    }
    const currentBudget = this.host.data()?.budget;
    let spread: { periods: number; startKey?: string | null } | null | undefined;
    if (currentBudget?.etalementActif) {
      if (this.spreadEnabled()) {
        const rawPeriods = this.spreadPeriods().trim();
        const periods = Number(rawPeriods);
        if (!rawPeriods || !Number.isInteger(periods) || periods <= 0) {
          this.error.set(texteDuSite('libelle.projets.fiche.etalement-periodes-invalide'));
          return;
        }
        const startKey = this.spreadStartKey().trim();
        spread = startKey ? { periods, startKey } : { periods };
      } else if (currentBudget.spread) {
        spread = null;
      }
    }
    this.host.busy.set(true);
    this.error.set(null);
    this.host.notice.set(null);
    try {
      const source = this.source();
      const sourceChanged = source !== (currentBudget?.fundingSource ?? 'cycle');
      if (spread !== undefined) await this.host.bpm.allocate(budgetId, amount, revision, sourceChanged ? source : undefined, spread);
      else if (sourceChanged) await this.host.bpm.allocate(budgetId, amount, revision, source);
      else await this.host.bpm.allocate(budgetId, amount, revision);
      this.editing.set(false);
      await this.host.load();
      this.host.notice.set({ text: adding ? texteDuSite('libelle.projets.fiche.moyens-ajoutes-lenveloppe-atteint-montant', { montant: cents(Math.round(amount * 100)) }) : texteDuSite('libelle.projets.fiche.enveloppe-budgetaire-enregistree'), error: false });
    } catch (err) {
      const e = toApiError(err);
      this.error.set(e.isConflict ? texteDuSite('libelle.projets.fiche.le-budget-a-change-ailleurs-votre') : e.message);
      await this.host.load();
    } finally {
      this.host.busy.set(false);
    }
  }

  /** Exécute le geste proposé par un contrôle : l'enveloppe ramenée à ce qui a servi (règle et refus côté API). */
  async applyCheck(budgetId: string, amountCents: number, label: string) {
    if (this.host.busy()) return;
    this.host.busy.set(true);
    this.host.notice.set(null);
    try {
      await this.host.bpm.allocate(budgetId, amountCents / 100, this.host.data()!.budget!.revision);
      await this.host.load();
      this.host.notice.set({ text: texteDuSite('libelle.projets.fiche.libelle-enveloppe-ramenee-a-montant', { libelle: label, montant: cents(amountCents) }), error: false });
    } catch (err) {
      this.host.notice.set({ text: toApiError(err).message, error: true });
      await this.host.load();
    } finally {
      this.host.busy.set(false);
    }
  }
}
