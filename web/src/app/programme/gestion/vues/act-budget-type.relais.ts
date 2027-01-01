import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { MpvAcces, TamponBrouillons, TamponRafraichissement, newRequestKey } from '../tampon';
import type { Cadence, Direction, Recurrence, SettledInCycle } from '../tampon';
import { creerEcritureParLigne, creerLectureTampon, traduireErreurTampon, type ErreurTraduite } from '../../../platform/tampon';
import { cents, parseAmount, signedCents } from '../../../core/format';
import type { MetricTile } from '../../../shared/metric-tiles.component';
import { FigureLabels } from '../../../core/figure-labels';
import { localToday, shiftDate } from '../../../calendar/calendar-dates';
import { listeDuSite } from '../../../core/listes';

export type RecCadence = Exclude<Cadence, 'once'>;
export const CADENCE_LABEL = listeDuSite<Cadence>('recurrences.cadence');

export interface BudgetTypeRowDraft {
  id: string;
  direction: Direction;
  centerLabel: string | null;
  firstDate: string;
  endDate: string | null;
  label: string;
  amount: string;
  cadence: RecCadence;
  averageCents: number | null;
  orig: { label: string; amountCents: number; cadence: RecCadence };
  revision: number;
  error: string | null;
  kept: boolean;
  settled: SettledInCycle[];
  alsoSettled: boolean;
  removeFromCycle: boolean;
}

export interface BudgetTypeNewDraft {
  key: string;
  direction: Direction;
  label: string;
  amount: string;
  cadence: RecCadence;
  firstDate: string;
  center: string;
  error: string | null;
}

const shortDay = (ymd: string) => ymd.split('-').reverse().join('/');
const euroText = (c: number) => String(c / 100).replace('.', ',');
const toCents = (raw: string) => {
  const a = parseAmount(raw);
  return typeof a === 'number' ? Math.round(a * 100) : null;
};

/** Relais Zone Tampon du panneau « Budget type ». */
@Injectable()
export class BpmActBudgetTypeRelais {
  private readonly bpm = inject(MpvAcces);
  private readonly refresh = inject(TamponRafraichissement);
  private readonly labels = inject(FigureLabels);

  readonly directions: Direction[] = ['income', 'charge'];
  readonly cadences: RecCadence[] = ['weekly', 'monthly', 'yearly'];
  readonly cadenceLabel = CADENCE_LABEL;

  readonly bt = creerLectureTampon(() => 0, () => this.bpm.budgetType());
  private readonly centersRead = creerLectureTampon(() => 0, () => this.bpm.costCenters());
  private readonly life = computed(() => this.bt.data()?.context.budgets.find((b) => b.role === 'life') ?? null);

  readonly tiles = computed<MetricTile[]>(() => {
    const d = this.bt.data();
    if (!d) return [];
    return [
      { id: 'income', label: this.labels.of('bpm.entreesType'), value: cents(d.averageIncomeCents), amountCents: d.averageIncomeCents, symbol: 'income', tone: 'success' },
      { id: 'charge', label: this.labels.of('bpm.chargesType'), value: cents(d.averageChargeCents), amountCents: d.averageChargeCents, symbol: 'expense', tone: 'danger' },
      { id: 'net', label: this.labels.of('bpm.soldeType'), value: signedCents(d.averageNetCents), amountCents: d.averageNetCents, symbol: 'balance', note: texteDuSite('libelle.bpm.act-budget-type.epargne-naturelle-moyenne'), emphasis: true, tone: d.averageNetCents < 0 ? 'danger' : d.averageNetCents > 0 ? 'success' : null },
    ];
  });

  readonly rows = signal<BudgetTypeRowDraft[]>([]);
  readonly news = signal<BudgetTypeNewDraft[]>([]);
  readonly busy = signal(false);
  readonly editing = signal(false);
  private readonly enregistrement = creerEcritureParLigne((id, e) => this.refuser(id, e, true));
  readonly savingRow = this.enregistrement.ligne;
  readonly message = signal<string | null>(null);
  readonly confirmRemove = signal<string | null>(null);
  private readonly retrait = creerEcritureParLigne((id, e) => this.refuser(id, e, false));
  readonly removing = this.retrait.ligne;

  readonly pendingCount = computed(() => this.rows().filter((r) => this.isDirty(r)).length + this.news().length);
  readonly ready = computed(() => !!this.bt.data());

  constructor() {
    inject(TamponBrouillons).connect('budget-type',
      () => ({ rows: this.rows().filter(row => this.isDirty(row) || row.kept), news: this.news() }),
      draft => {
        this.rows.set(draft.rows);
        this.news.set(draft.news);
        if (draft.rows.length || draft.news.length) this.editing.set(true);
      },
      inject(DestroyRef));
    effect(() => {
      const data = this.bt.data();
      if (!data) return;
      const lines = data.lines;
      untracked(() => {
        const kept = new Map(this.rows().filter((r) => r.kept || this.isDirty(r)).map((r) => [r.id, r] as const));
        this.rows.set(lines.map((l) => kept.get(l.id) ?? this.fromLine(l)));
      });
    });
  }

  private fromLine(l: Recurrence): BudgetTypeRowDraft {
    return {
      id: l.id,
      direction: l.direction,
      centerLabel: l.costCenterLabel,
      firstDate: l.firstDate,
      endDate: l.endDate,
      label: l.label,
      amount: euroText(l.amountCents),
      cadence: l.cadence,
      averageCents: l.monthlyAverageCents ?? null,
      orig: { label: l.label, amountCents: l.amountCents, cadence: l.cadence },
      revision: l.revision,
      error: null,
      kept: false,
      settled: l.settledInCycle ?? [],
      alsoSettled: false,
      removeFromCycle: true,
    };
  }

  rowsOf = (d: Direction) => this.rows().filter((r) => r.direction === d);
  newsOf = (d: Direction) => this.news().filter((n) => n.direction === d);
  centersOf = (d: Direction) => (this.centersRead.data() ?? []).filter((c) => c.direction === d);

  startEditing(): void { this.message.set(null); this.editing.set(true); }

  stopEditing(): void {
    const lines = this.bt.data()?.lines ?? [];
    this.rows.set(lines.map((l) => this.fromLine(l)));
    this.news.set([]);
    this.confirmRemove.set(null);
    this.editing.set(false);
  }

  isDirty(r: BudgetTypeRowDraft): boolean {
    return r.label.trim() !== r.orig.label || toCents(r.amount) !== r.orig.amountCents || r.cadence !== r.orig.cadence;
  }

  settledToFix(r: BudgetTypeRowDraft): SettledInCycle[] {
    const amountCents = toCents(r.amount);
    const label = r.label.trim();
    return (r.settled ?? []).filter((s) =>
      (amountCents !== null && amountCents > 0 && amountCents !== r.orig.amountCents && s.realizedCents !== amountCents) ||
      (label && label !== r.orig.label && s.label !== label));
  }

  settledNotice(r: BudgetTypeRowDraft): string {
    const list = this.settledToFix(r);
    const verb = r.direction === 'income' ? 'reçue' : 'payée';
    const dates = list.map((s) => `du ${shortDay(s.occurrenceDate)} (${cents(s.realizedCents)})`).join(', ');
    return list.length === 1
      ? texteDuSite('libelle.bpm.act-budget-type.echeance-date-est-deja-nombre-dans', { date: dates, nombre: verb })
      : texteDuSite('libelle.bpm.act-budget-type.les-echeances-date-sont-deja-nombre', { date: dates, nombre: verb });
  }

  patch(id: string, p: Partial<BudgetTypeRowDraft>): void {
    this.rows.update((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  }

  resetRow(id: string): void {
    const l = this.bt.data()?.lines.find((x) => x.id === id);
    if (l) this.rows.update((rs) => rs.map((r) => (r.id === id ? this.fromLine(l) : r)));
  }

  patchNew(key: string, p: Partial<BudgetTypeNewDraft>): void {
    this.news.update((ns) => ns.map((n) => (n.key === key ? { ...n, ...p } : n)));
  }

  dropNew(key: string): void {
    this.news.update((ns) => ns.filter((n) => n.key !== key));
  }

  addLine(direction: Direction): void {
    this.editing.set(true);
    this.news.update((ns) => [...ns, {
      key: newRequestKey('budget-type'), direction, label: '', amount: '', cadence: 'monthly',
      firstDate: localToday(), center: this.centersOf(direction)[0]?.ref ?? '', error: null,
    }]);
  }

  /** Dernière échéance d'avant, pour chaque ligne retirée depuis cette page : « Annuler la suppression » la remet. */
  private readonly avantRetrait = signal<ReadonlyMap<string, string | null>>(new Map());
  /** Retirée ici, ou déjà terminée. Une dernière échéance à venir, choisie à la saisie, n'est pas un retrait. */
  isLeaving = (r: BudgetTypeRowDraft): boolean => !!r.endDate && (this.avantRetrait().has(r.id) || r.endDate < localToday());
  notStartedRow = (r: BudgetTypeRowDraft) => this.notStarted(r);
  private notStarted(r: BudgetTypeRowDraft): boolean { return r.firstDate >= localToday(); }

  removalNotice(r: BudgetTypeRowDraft): string {
    if (this.notStarted(r) && !r.settled.length) return texteDuSite('libelle.bpm.act-budget-type.libelle-a-encore-aucune-echeance-elle', { libelle: r.orig.label });
    if (r.removeFromCycle) return texteDuSite(r.direction === 'income' ? 'libelle.bpm.act-budget-type.retiree-du-cycle-recu' : 'libelle.bpm.act-budget-type.retiree-du-cycle-paye', { libelle: r.orig.label });
    return texteDuSite('libelle.bpm.act-budget-type.libelle-sera-retiree-des-maintenant-ses', { libelle: r.orig.label });
  }

  countsInCycle(r: BudgetTypeRowDraft): boolean {
    const period = this.bt.data()?.context.period;
    return !!period && (r.settled.length > 0 || (r.firstDate <= localToday() && r.firstDate <= period.end && (!r.endDate || r.endDate >= period.start)));
  }

  private removeWindow(r: BudgetTypeRowDraft) {
    const period = this.bt.data()?.context.period;
    return period && r.removeFromCycle && this.countsInCycle(r) ? { from: period.start, to: period.end } : undefined;
  }

  askRemove(id: string): void {
    this.message.set(null);
    this.confirmRemove.set(this.confirmRemove() === id ? null : id);
  }

  /** Pose le refus sur la ligne concernée ; `garder` conserve la saisie affichée pour la corriger. */
  private refuser(id: string, e: ErreurTraduite, garder: boolean): void {
    if (!this.rows().some((r) => r.id === id)) return this.patchNew(id, { error: e.messageUtilisateur });
    const error = e.conflitVersion ? texteDuSite('libelle.bpm.act-budget-type.modifiee-ailleurs-entre-temps-reprenez-la') : e.messageUtilisateur;
    this.patch(id, garder ? { error, kept: true } : { error });
  }

  async removeLine(r: BudgetTypeRowDraft): Promise<void> {
    const removeIn = this.removeWindow(r);
    const end = async (endDate: string) => {
      const { recurrence } = await this.bpm.updateRecurrence(r.id, { expectedRevision: r.revision, endDate, ...(removeIn ? { removeIn } : {}) });
      this.avantRetrait.update((m) => new Map(m).set(r.id, r.endDate));
      this.patch(r.id, { endDate: recurrence.endDate, revision: recurrence.revision, error: null });
    };
    await this.retrait.lancer(r.id, async () => {
      if (this.notStarted(r)) {
        const reason = texteDuSite('libelle.bpm.act-budget-type.supprimee-depuis-le-budget-recurrent');
        await (removeIn ? this.bpm.cancelRecurrence(r.id, r.revision, reason, removeIn) : this.bpm.cancelRecurrence(r.id, r.revision, reason));
      } else {
        try {
          await end(shiftDate(localToday(), -1));
        } catch (e) {
          const lastSettled = traduireErreurTampon(e).diagnostic.details?.['lastSettled'];
          if (typeof lastSettled !== 'string') throw e;
          await end(lastSettled);
        }
      }
      this.message.set(texteDuSite('libelle.bpm.act-budget-type.libelle-est-retiree-du-budget-recurrent', { libelle: r.orig.label }));
      this.confirmRemove.set(null);
      this.refresh.bump();
    });
  }

  async keepLine(r: BudgetTypeRowDraft): Promise<void> {
    await this.retrait.lancer(r.id, async () => {
      const { recurrence } = await this.bpm.updateRecurrence(r.id, { expectedRevision: r.revision, endDate: this.avantRetrait().get(r.id) ?? null });
      this.avantRetrait.update((m) => new Map([...m].filter(([id]) => id !== r.id)));
      this.patch(r.id, { endDate: recurrence.endDate, revision: recurrence.revision, error: null });
      this.message.set(texteDuSite('libelle.bpm.act-budget-type.libelle-reste-dans-le-budget-recurrent', { libelle: r.orig.label }));
      this.refresh.bump();
    });
  }

  private async persistRow(r: BudgetTypeRowDraft): Promise<boolean> {
    const amountCents = toCents(r.amount);
    if (amountCents === null || amountCents <= 0) {
      this.patch(r.id, { error: texteDuSite('libelle.bpm.operation-editor.montant-positif-attendu-ex-120-50'), kept: true });
      return false;
    }
    const body: Record<string, unknown> & { expectedRevision: number } = { expectedRevision: r.revision };
    if (r.label.trim() !== r.orig.label) body['label'] = r.label.trim();
    if (amountCents !== r.orig.amountCents) body['amount'] = amountCents / 100;
    if (r.cadence !== r.orig.cadence) body['cadence'] = r.cadence;
    const period = this.bt.data()?.context.period;
    if (r.alsoSettled && period && this.settledToFix(r).length) body['alsoSettled'] = { from: period.start, to: period.end };
    return (await this.enregistrement.lancer(r.id, async () => {
      const { recurrence } = await this.bpm.updateRecurrence(r.id, body);
      this.patch(r.id, { error: null, kept: false, alsoSettled: false, revision: recurrence?.revision ?? r.revision, orig: { label: r.label.trim(), amountCents, cadence: r.cadence } });
      return true;
    })) ?? false;
  }

  private async persistNew(n: BudgetTypeNewDraft): Promise<boolean> {
    const amount = parseAmount(n.amount);
    if (!n.label.trim() || typeof amount !== 'number' || amount <= 0 || !n.firstDate || !n.center) {
      this.patchNew(n.key, { error: texteDuSite('libelle.bpm.act-budget-type.libelle-montant-positif-premiere-date-et') });
      return false;
    }
    return (await this.enregistrement.lancer(n.key, async () => {
      await this.bpm.createEntry({ requestKey: n.key, budgetId: this.life()?.id, direction: n.direction, label: n.label.trim(), amount, costCenterRef: n.center, cadence: n.cadence, firstDate: n.firstDate, endDate: null, status: 'planned' });
      this.dropNew(n.key);
      return true;
    })) ?? false;
  }

  async saveRow(r: BudgetTypeRowDraft): Promise<void> {
    if (this.busy() || this.savingRow()) return;
    this.message.set(null);
    const fixed = r.alsoSettled && this.settledToFix(r).length > 0;
    const ok = await this.persistRow(r);
    if (ok) {
      this.refresh.bump();
      this.message.set(texteDuSite(!fixed ? 'libelle.bpm.act-budget-type.ligne-enregistree' : r.direction === 'income' ? 'libelle.bpm.act-budget-type.ligne-enregistree-montant-recu' : 'libelle.bpm.act-budget-type.ligne-enregistree-montant-paye', { libelle: r.label.trim() }));
    }
  }

  async saveNewLine(n: BudgetTypeNewDraft): Promise<void> {
    if (this.busy() || this.savingRow()) return;
    this.message.set(null);
    const ok = await this.persistNew(n);
    if (ok) {
      this.refresh.bump();
      this.message.set(texteDuSite('libelle.bpm.act-budget-type.libelle-ajoutee-au-budget-recurrent', { libelle: n.label.trim() }));
    }
  }

  async saveAll(): Promise<void> {
    if (this.busy() || this.savingRow()) return;
    this.busy.set(true);
    this.message.set(null);
    let updated = 0;
    let created = 0;
    let failed = 0;
    for (const r of this.rows().filter((x) => this.isDirty(x))) {
      if (await this.persistRow(r)) updated++;
      else failed++;
    }
    for (const n of [...this.newsOf('income'), ...this.newsOf('charge')]) {
      if (await this.persistNew(n)) created++;
      else failed++;
    }
    this.busy.set(false);
    if (updated || created) this.refresh.bump();
    if (!failed) this.editing.set(false);
    this.message.set(
      [
        updated ? texteDuSite('libelle.bpm.act-budget-type.nombre-ligne-mise-a-jour', { nombre: updated }) : '',
        created ? texteDuSite('libelle.bpm.act-budget-type.nombre-accord-nombre-ligne-lignes-accord', { nombre: created }) : '',
        failed ? texteDuSite('libelle.bpm.act-budget-type.nombre-non-accord-nombre-enregistree-enregistrees', { nombre: failed }) : '',
      ].filter(Boolean).join(' · ') || null,
    );
  }
}
