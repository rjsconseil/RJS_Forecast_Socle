import { BpmAmount } from '../ui/amount';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { toApiError } from '../../../core/api.service';
import { BpmApi } from '../data/bpm-api.service';
import { Cadence, Direction, Recurrence, SettledInCycle } from '../data/bpm-models';
import { cents, CentsPipe, parseAmount, ShortDatePipe, signedCents } from '../../../core/format';
import { MetricTile, MetricTilesComponent } from '../../../shared/metric-tiles.component';
import { FigureLabels } from '../../../core/figure-labels';
import { bpmLoader, BpmRefresh, BpmState, newRequestKey } from '../ui';
import { BpmDrafts } from '../ui/drafts';
import { localToday, shiftDate } from '../../../calendar/calendar-dates';
import { listeDuSite } from '../../../core/listes';
import { TextePipe } from '../../../core/textes';
import { inputValue, inputChecked } from '../../../shared/dom-events';

type RecCadence = Exclude<Cadence, 'once'>;
const CADENCE_LABEL = listeDuSite<Cadence>('recurrences.cadence');

interface RowDraft {
  id: string;
  direction: Direction;
  centerLabel: string | null;
  firstDate: string;
  /** Dernière échéance prévue : posée par une suppression, la ligne quitte le budget au cycle suivant. */
  endDate: string | null;
  label: string;
  amount: string;
  cadence: RecCadence;
  averageCents: number | null;
  orig: { label: string; amountCents: number; cadence: RecCadence };
  revision: number;
  error: string | null;
  /** Brouillon conservé après un échec : n'est pas écrasé par la relecture. */
  kept: boolean;
  /** Échéances déjà réglées dans le cycle en cours. */
  settled: SettledInCycle[];
  /** Réponse à « corriger aussi le montant déjà reçu / payé ce cycle ? » (non par défaut). */
  alsoSettled: boolean;
  /** Suppression : retirer aussi la ligne du cycle en cours, règlements compris (oui par défaut). */
  removeFromCycle: boolean;
}
interface NewDraft {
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

/**
 * Panneau « Budget type » du Budget du projet de vie. À l'arrivée, le budget récurrent est figé : une lecture
 * par groupe (entrées, charges). « Modifier » ouvre l'édition : libellé, montant et rythme des lignes (mis à jour
 * sans recréation, révision attendue), ajout et suppression de lignes. Chaque ligne s'enregistre seule
 * (« Enregistrer » sur la ligne) ou toutes ensemble (« Enregistrer tout », en bas). Rien n'est écrit avant.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-act-budget-type',
  imports: [TextePipe, BpmAmount, BpmState, MetricTilesComponent, CentsPipe, ShortDatePipe],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-month-type.component.scss'],
  template: `
    <section class="bm-month" data-bpm-frame="form" id="budget-type" aria-labelledby="bm-month-title">
      <header class="bm-head">
        <div>
          <h2 id="bm-month-title">{{ 'libelle.bpm.act-budget-type.budget-type' | texte }}</h2>
          <p>{{ 'libelle.bpm.act-budget-type.revenus-et-charges-recurrents-du-budget' | texte }}</p>
          @if (bt.data(); as d) {
            <p class="bpm-help">{{ d.label }}{{ 'libelle.bpm.act-budget-type.totaux-enregistres-ils-se-mettent-a-jour' | texte }}</p>
          }
        </div>
        @if (bt.data()) {
          <div class="bt-mode">
            @if (!editing()) {
              <button type="button" class="btn btn-secondary bt-edit" (click)="startEditing()">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" /></svg>{{ 'libelle.commun.modifier' | texte }}
              </button>
            } @else {
              <span class="bt-mode-chip" role="status">{{ 'libelle.bpm.act-budget-type.mode-modification' | texte }}</span>
              <button type="button" class="btn btn-secondary" (click)="stopEditing()" [disabled]="busy()">{{ pendingCount() ? 'Annuler les modifications' : 'Terminer' }}</button>
            }
          </div>
        }
      </header>

      <bpm-state [loading]="bt.loading() && !bt.data()" [error]="bt.error()" (retry)="bt.reload()" />
      @if (bt.data(); as d) {
        <rjs-metric-tiles [label]="'libelle.bpm.act-budget-type.totaux-moyens-du-budget-type' | texte" [tiles]="tiles()" />

        @if (message()) { <p class="bm-saved" role="status">{{ message() }}</p> }

        @if (editing() && !rows().length && !news().length) {
          <p class="bpm-missing">{{ 'libelle.bpm.act-budget-type.aucune-ligne-recurrente-active-dans-le-b' | texte }}</p>
        }

        @if (!editing()) {
          <!-- Lecture figée : les lignes telles qu'enregistrées, sans champ à saisir. -->
          <div class="bt-read">
            @for (dir of directions; track dir) {
              <section class="bt-group" [class.bm-income]="dir === 'income'" [attr.aria-labelledby]="'bt-' + dir">
                <h3 [id]="'bt-' + dir">{{ dir === 'income' ? 'Entrées' : 'Charges' }}<span>{{ rowsOf(dir).length }} {{ 'libelle.bpm.act-budget-type.ligne' | texte }}{{ rowsOf(dir).length > 1 ? 's' : '' }}</span></h3>
                @if (rowsOf(dir).length) {
                  <table class="bt-table">
                    <!-- Mêmes largeurs de colonnes pour Entrées et Charges, quel que soit le contenu. -->
                    <colgroup>
                      <col class="bt-c-label" /><col class="bt-c-cadence" /><col class="bt-c-amount" /><col class="bt-c-average" /><col class="bt-c-center" /><col class="bt-c-since" />
                    </colgroup>
                    <thead>
                      <tr><th scope="col">{{ 'libelle.bpm.act-budget-type.libelle' | texte }}</th><th scope="col">{{ 'libelle.bpm.act-budget-type.rythme' | texte }}</th><th scope="col" class="num">{{ 'libelle.commun.montant' | texte }}</th><th scope="col" class="num">{{ 'libelle.bpm.act-budget-type.moyenne-mois' | texte }}</th><th scope="col">{{ 'libelle.bpm.act-budget-type.poste' | texte }}</th><th scope="col">{{ 'libelle.bpm.act-budget-type.depuis-le' | texte }}</th></tr>
                    </thead>
                    <tbody>
                      @for (r of rowsOf(dir); track r.id) {
                        <tr [class.is-leaving]="isLeaving(r)">
                          <th scope="row">{{ r.orig.label }}@if (isLeaving(r)) { <span class="chip warn">{{ 'libelle.bpm.act-budget-type.retiree' | texte }}</span> }</th>
                          <td>{{ cadenceLabel[r.orig.cadence] }}</td>
                          <td class="num">{{ r.orig.amountCents | cents }}</td>
                          <td class="num"><strong [bpmAmount]="r.averageCents" [bpmFlow]="r.direction">{{ r.averageCents | cents }}</strong></td>
                          <td>{{ r.centerLabel ?? 'À préciser' }}</td>
                          <td>{{ r.firstDate | shortDate }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                } @else {
                  <p class="bt-empty">{{ 'libelle.bpm.act-budget-type.aucune' | texte }} {{ dir === 'income' ? 'entrée' : 'charge' }} {{ 'libelle.bpm.act-budget-type.recurrente-modifier-pour-en-ajouter' | texte }}</p>
                }
              </section>
            }
          </div>
        } @else {
        <div class="bm-form">
          @for (dir of directions; track dir) {
            @if (rowsOf(dir).length || newsOf(dir).length) {
              <fieldset>
                <legend>{{ dir === 'income' ? 'Entrées' : 'Charges' }}</legend>
                <div class="bm-table" role="table" [attr.aria-label]="dir === 'income' ? 'Entrées récurrentes' : 'Charges récurrentes'">
                  <div class="bm-row bm-row-head" role="row" [class.bm-income]="dir === 'income'">
                    <span role="columnheader">{{ 'libelle.commun.libelle' | texte }}</span>
                    <span role="columnheader">{{ 'libelle.bpm.act-budget-type.premiere-date' | texte }}</span>
                    <span role="columnheader">{{ 'libelle.bpm.act-budget-type.montant-par-occurrence' | texte }}</span>
                    <span role="columnheader">{{ 'libelle.bpm.act-budget-type.rythme' | texte }}</span>
                    <span role="columnheader">{{ 'libelle.commun.centre' | texte }}</span>
                    <span role="columnheader" class="bm-sr">{{ 'libelle.bpm.act-budget-type.supprimer' | texte }}</span>
                  </div>
                  @for (r of rowsOf(dir); track r.id) {
                    <div class="bm-row" role="row" [class.bm-income]="dir === 'income'" [class.is-dirty]="isDirty(r)">
                      <div role="cell" data-field="Libellé"><input [value]="r.label" (input)="patch(r.id, { label: inputValue($event) })" [attr.aria-label]="'Libellé de ' + r.orig.label" maxlength="200" /></div>
                      <div role="cell" class="bm-fixed" data-field="Première date">{{ r.firstDate | shortDate }}</div>
                      <div role="cell" data-field="Montant par occurrence (€)"><input class="num" inputmode="decimal" [value]="r.amount" (input)="patch(r.id, { amount: inputValue($event) })" [attr.aria-label]="'Montant de ' + r.orig.label" /></div>
                      <div role="cell" data-field="Rythme">
                        <select [value]="r.cadence" (change)="patch(r.id, { cadence: inputValue($event) })" [attr.aria-label]="'Rythme de ' + r.orig.label">
                          @for (c of cadences; track c) { <option [value]="c" [selected]="c === r.cadence">{{ cadenceLabel[c] }}</option> }
                        </select>
                      </div>
                      <div role="cell" class="bm-fixed" data-field="Centre">{{ r.centerLabel ?? 'À préciser' }}</div>
                      <div role="cell" class="bm-row-del">
                        @if (!isLeaving(r)) {
                          <button type="button" class="bm-del" (click)="askRemove(r.id)" [disabled]="busy() || removing() === r.id" [attr.aria-pressed]="confirmRemove() === r.id" [attr.aria-label]="'Supprimer la ligne ' + r.orig.label" [title]="'libelle.bpm.act-budget-type.supprimer-la-ligne' | texte">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" /></svg>
                          </button>
                        }
                      </div>
                      <div role="cell" class="bm-row-note">
                        <span>{{ 'libelle.bpm.act-budget-type.moyenne-mois-2' | texte }} <strong class="num" [bpmAmount]="r.averageCents" [bpmFlow]="r.direction">{{ r.averageCents | cents }}</strong></span>
                        @if (isLeaving(r)) {
                          <span class="chip warn">{{ 'libelle.bpm.act-budget-type.retiree-derniere-echeance-le' | texte }} {{ r.endDate! | shortDate }}</span>
                          <button type="button" class="btn btn-secondary small" (click)="keepLine(r)" [disabled]="busy() || removing() === r.id">{{ 'libelle.bpm.act-budget-type.annuler-la-suppression' | texte }}</button>
                        }
                        @if (confirmRemove() === r.id) {
                          <span class="bm-confirm" role="status">{{ removalNotice(r) }}</span>
                          @if (countsInCycle(r) && !(notStartedRow(r) && !r.settled.length)) {
                            <label class="bt-remove-cycle"><input type="checkbox" [checked]="r.removeFromCycle" (change)="patch(r.id, { removeFromCycle: inputChecked($event) })" />
                              {{ 'libelle.bpm.act-budget-type.retirer-aussi-la-ligne-du-cycle-en-cours' | texte }} {{ r.direction === 'income' ? 'reçu' : 'payé' }}</label>
                          }
                          <button type="button" class="btn btn-danger small" (click)="removeLine(r)" [disabled]="removing() === r.id">{{ removing() === r.id ? 'Suppression…' : 'Confirmer la suppression' }}</button>
                          <button type="button" class="btn btn-secondary small" (click)="confirmRemove.set(null)" [disabled]="removing() === r.id">{{ 'libelle.bpm.act-budget-type.garder-la-ligne' | texte }}</button>
                        }
                        @if (r.error) {
                          <span class="bpm-error" role="alert">{{ r.error }}</span>
                          <button type="button" class="btn btn-secondary small" (click)="resetRow(r.id)">{{ 'libelle.bpm.act-budget-type.reprendre-la-version-enregistree' | texte }}</button>
                        } @else if (isDirty(r)) {
                          <span class="chip warn">{{ 'libelle.bpm.act-budget-type.modifiee' | texte }}</span>
                        }
                        @if (isDirty(r) && settledToFix(r).length) {
                          <span class="bt-settled" role="group" [attr.aria-label]="'Échéance déjà réglée de ' + r.orig.label">
                            <span>{{ settledNotice(r) }}</span>
                            <label><input type="checkbox" [checked]="r.alsoSettled" (change)="patch(r.id, { alsoSettled: inputChecked($event) })" />
                              {{ 'libelle.bpm.act-budget-type.corriger-aussi-le-montant' | texte }} {{ r.direction === 'income' ? 'reçu' : 'payé' }} {{ 'libelle.bpm.act-budget-type.ce-cycle' | texte }}</label>
                          </span>
                        }
                        @if (isDirty(r)) {
                          <span class="bt-row-actions">
                            <button type="button" class="btn btn-secondary small" (click)="resetRow(r.id)" [disabled]="busy() || savingRow() === r.id">{{ 'libelle.commun.annuler' | texte }}</button>
                            <button type="button" class="btn btn-primary small" (click)="saveRow(r)" [disabled]="busy() || savingRow() === r.id" [attr.aria-label]="'Enregistrer la ligne ' + r.orig.label">{{ savingRow() === r.id ? 'Enregistrement…' : 'Enregistrer' }}</button>
                          </span>
                        }
                      </div>
                    </div>
                  }
                  @for (n of newsOf(dir); track n.key) {
                    <div class="bm-row is-new" role="row" [class.bm-income]="dir === 'income'">
                      <div role="cell" data-field="Libellé"><input [value]="n.label" (input)="patchNew(n.key, { label: inputValue($event) })" [placeholder]="'libelle.bpm.act-budget-type.nouvelle-ligne' | texte" [attr.aria-label]="'libelle.bpm.act-budget-type.libelle-de-la-nouvelle-ligne' | texte" maxlength="200" /></div>
                      <div role="cell" data-field="Première date"><input type="date" [value]="n.firstDate" (change)="patchNew(n.key, { firstDate: inputValue($event) })" [attr.aria-label]="'libelle.bpm.act-budget-type.premiere-date-de-la-nouvelle-ligne' | texte" /></div>
                      <div role="cell" data-field="Montant par occurrence (€)"><input class="num" inputmode="decimal" [value]="n.amount" (input)="patchNew(n.key, { amount: inputValue($event) })" [attr.aria-label]="'libelle.bpm.act-budget-type.montant-de-la-nouvelle-ligne' | texte" /></div>
                      <div role="cell" data-field="Rythme">
                        <select [value]="n.cadence" (change)="patchNew(n.key, { cadence: inputValue($event) })" [attr.aria-label]="'libelle.bpm.act-budget-type.rythme-de-la-nouvelle-ligne' | texte">
                          @for (c of cadences; track c) { <option [value]="c" [selected]="c === n.cadence">{{ cadenceLabel[c] }}</option> }
                        </select>
                      </div>
                      <div role="cell" data-field="Centre">
                        <select [value]="n.center" (change)="patchNew(n.key, { center: inputValue($event) })" [attr.aria-label]="'libelle.bpm.act-budget-type.centre-de-la-nouvelle-ligne' | texte">
                          @for (c of centersOf(dir); track c.ref) { <option [value]="c.ref" [selected]="c.ref === n.center">{{ c.label }}</option> }
                        </select>
                      </div>
                      <div role="cell" class="bm-row-del">
                        <button type="button" class="bm-del" (click)="dropNew(n.key)" [attr.aria-label]="'libelle.bpm.act-budget-type.retirer-cette-nouvelle-ligne-du-brouillo' | texte" [title]="'libelle.bpm.act-budget-type.retirer-la-ligne-du-brouillon' | texte">
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" /></svg>
                        </button>
                      </div>
                      <div role="cell" class="bm-row-note">
                        <span>{{ 'libelle.bpm.act-budget-type.moyenne-mois-apres-enregistrement' | texte }}</span>
                        @if (n.error) { <span class="bpm-error" role="alert">{{ n.error }}</span> }
                        <span class="bt-row-actions">
                          <button type="button" class="btn btn-primary small" (click)="saveNewLine(n)" [disabled]="busy() || savingRow() === n.key" [attr.aria-label]="'libelle.bpm.act-budget-type.enregistrer-la-nouvelle-ligne' | texte">{{ savingRow() === n.key ? 'Enregistrement…' : 'Enregistrer' }}</button>
                        </span>
                      </div>
                    </div>
                  }
                </div>
                <button type="button" class="bm-add" (click)="addLine(dir)">＋ {{ dir === 'income' ? 'Entrée récurrente' : 'Dépense récurrente' }}</button>
              </fieldset>
            }
          }

          <div class="bpm-actions">
            @for (dir of directions; track dir) {
              @if (!rowsOf(dir).length && !newsOf(dir).length) {
                <button type="button" class="bm-add" (click)="addLine(dir)">＋ {{ dir === 'income' ? 'Entrée récurrente' : 'Dépense récurrente' }}</button>
              }
            }
            <span class="spacer"></span>
            @if (pendingCount()) { <span class="bpm-help">{{ 'libelle.bpm.act-budget-type.changement-s-non-enregistre-s' | texte: { nombre: pendingCount() } }}</span> }
            <button type="button" class="btn btn-primary" (click)="saveAll()" [disabled]="busy() || !pendingCount()">{{ busy() ? 'Enregistrement…' : 'Enregistrer tout' }}</button>
          </div>
          <p class="bpm-help">{{ 'aide.budgetType.enregistrer' | texte }}</p>
        </div>
        }

      }
    </section>
  `,

})
export class BpmActBudgetType {
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;
  private bpm = inject(BpmApi);
  private refresh = inject(BpmRefresh);

  protected readonly directions: Direction[] = ['income', 'charge'];
  protected readonly cadences: RecCadence[] = ['weekly', 'monthly', 'yearly'];
  protected readonly cadenceLabel = CADENCE_LABEL;

  protected bt = bpmLoader(() => 0, () => this.bpm.budgetType());
  private centersRead = bpmLoader(() => 0, () => this.bpm.costCenters());
  private readonly labels = inject(FigureLabels);
  private life = computed(() => this.bt.data()?.context.budgets.find((b) => b.role === 'life') ?? null);

  /** Totaux moyens enregistrés du budget type, en tuiles de chiffres clés. */
  protected tiles = computed<MetricTile[]>(() => {
    const d = this.bt.data();
    if (!d) return [];
    return [
      { id: 'income', label: this.labels.of('bpm.entreesType'), value: cents(d.averageIncomeCents), amountCents: d.averageIncomeCents, symbol: 'income', tone: 'success' },
      { id: 'charge', label: this.labels.of('bpm.chargesType'), value: cents(d.averageChargeCents), amountCents: d.averageChargeCents, symbol: 'expense', tone: 'danger' },
      { id: 'net', label: this.labels.of('bpm.soldeType'), value: signedCents(d.averageNetCents), amountCents: d.averageNetCents, symbol: 'balance', note: texteDuSite('libelle.bpm.act-budget-type.epargne-naturelle-moyenne'), emphasis: true, tone: d.averageNetCents < 0 ? 'danger' : d.averageNetCents > 0 ? 'success' : null },
    ];
  });

  protected rows = signal<RowDraft[]>([]);
  protected news = signal<NewDraft[]>([]);
  protected busy = signal(false);
  /** Mode d'édition : à l'arrivée le budget est figé ; « Modifier » l'ouvre. Une ligne en cours d'enregistrement seule. */
  readonly editing = signal(false);
  protected savingRow = signal<string | null>(null);
  protected message = signal<string | null>(null);
  /** Ligne dont la suppression attend sa confirmation, puis ligne en cours de suppression. */
  protected confirmRemove = signal<string | null>(null);
  protected removing = signal<string | null>(null);

  readonly pendingChanges = computed(() => this.pendingCount());
  readonly saving = computed(() => this.busy());
  readonly feedback = computed(() => this.message());
  readonly ready = computed(() => !!this.bt.data());
  addRecurring(direction: Direction) { this.addLine(direction); }
  startEditing() { this.message.set(null); this.editing.set(true); }
  /** Quitte l'édition en abandonnant les brouillons : le budget revient à sa version enregistrée. */
  stopEditing() {
    const lines = this.bt.data()?.lines ?? [];
    this.rows.set(lines.map((l) => this.fromLine(l)));
    this.news.set([]);
    this.confirmRemove.set(null);
    this.editing.set(false);
  }

  constructor() {
    inject(BpmDrafts).connect('budget-type',
      () => ({ rows: this.rows().filter(row => this.isDirty(row) || row.kept), news: this.news() }),
      draft => {
        this.rows.set(draft.rows);
        this.news.set(draft.news);
        // Des changements non enregistrés retrouvés : l'édition reprend où elle s'était arrêtée.
        if (draft.rows.length || draft.news.length) this.editing.set(true);
      },
      inject(DestroyRef));
    // Relecture : les lignes enregistrées remplacent les brouillons, sauf ceux conservés après un échec.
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

  private fromLine(l: Recurrence): RowDraft {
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

  protected rowsOf = (d: Direction) => this.rows().filter((r) => r.direction === d);
  protected newsOf = (d: Direction) => this.news().filter((n) => n.direction === d);
  protected centersOf = (d: Direction) => (this.centersRead.data() ?? []).filter((c) => c.direction === d);

  protected isDirty(r: RowDraft) {
    return r.label.trim() !== r.orig.label || toCents(r.amount) !== r.orig.amountCents || r.cadence !== r.orig.cadence;
  }
  /**
   * Échéances réglées du cycle que la modification rendrait différentes de la ligne : la page propose alors de les
   * corriger aussi (libellé et montant), sans le faire d'office.
   */
  protected settledToFix(r: RowDraft): SettledInCycle[] {
    const amountCents = toCents(r.amount);
    const label = r.label.trim();
    return (r.settled ?? []).filter((s) =>
      (amountCents !== null && amountCents > 0 && amountCents !== r.orig.amountCents && s.realizedCents !== amountCents) ||
      (label && label !== r.orig.label && s.label !== label));
  }
  protected settledNotice(r: RowDraft) {
    const list = this.settledToFix(r);
    const verb = r.direction === 'income' ? 'reçue' : 'payée';
    const dates = list.map((s) => `du ${shortDay(s.occurrenceDate)} (${cents(s.realizedCents)})`).join(', ');
    return list.length === 1 ? texteDuSite('libelle.bpm.act-budget-type.echeance-date-est-deja-nombre-dans', { date: dates, nombre: verb }) : texteDuSite('libelle.bpm.act-budget-type.les-echeances-date-sont-deja-nombre', { date: dates, nombre: verb });
  }
  protected pendingCount = computed(() => this.rows().filter((r) => this.isDirty(r)).length + this.news().length);

  protected patch(id: string, p: Partial<RowDraft>) {
    this.rows.update((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  }
  protected resetRow(id: string) {
    const l = this.bt.data()?.lines.find((x) => x.id === id);
    if (l) this.rows.update((rs) => rs.map((r) => (r.id === id ? this.fromLine(l) : r)));
  }
  protected patchNew(key: string, p: Partial<NewDraft>) {
    this.news.update((ns) => ns.map((n) => (n.key === key ? { ...n, ...p } : n)));
  }
  protected dropNew(key: string) {
    this.news.update((ns) => ns.filter((n) => n.key !== key));
  }
  protected addLine(direction: Direction) {
    this.editing.set(true);
    this.news.update((ns) => [...ns, { key: newRequestKey('budget-type'), direction, label: '', amount: '', cadence: 'monthly', firstDate: localToday(), center: this.centersOf(direction)[0]?.ref ?? '', error: null }]);
  }

  /** Une ligne supprimée a une dernière échéance : elle ne revient plus (elle quitte la liste le lendemain). */
  protected isLeaving(r: RowDraft) {
    return !!r.endDate;
  }
  /** La ligne n'a encore eu aucune échéance (première date aujourd'hui ou plus tard) : elle peut être retirée entièrement. */
  protected notStartedRow = (r: RowDraft) => this.notStarted(r);
  private notStarted(r: RowDraft) {
    return r.firstDate >= localToday();
  }
  protected removalNotice(r: RowDraft) {
    if (this.notStarted(r) && !r.settled.length) return texteDuSite('libelle.bpm.act-budget-type.libelle-a-encore-aucune-echeance-elle', { libelle: r.orig.label });
    if (r.removeFromCycle) return texteDuSite(r.direction === 'income' ? 'libelle.bpm.act-budget-type.retiree-du-cycle-recu' : 'libelle.bpm.act-budget-type.retiree-du-cycle-paye', { libelle: r.orig.label });
    return texteDuSite('libelle.bpm.act-budget-type.libelle-sera-retiree-des-maintenant-ses', { libelle: r.orig.label });
  }
  /** La case « retirer aussi du cycle » n'a de sens que si la ligne a déjà compté dans le cycle en cours. */
  protected countsInCycle(r: RowDraft) {
    const period = this.bt.data()?.context.period;
    return !!period && (r.settled.length > 0 || (r.firstDate <= localToday() && r.firstDate <= period.end && (!r.endDate || r.endDate >= period.start)));
  }
  private removeWindow(r: RowDraft) {
    const period = this.bt.data()?.context.period;
    return period && r.removeFromCycle && this.countsInCycle(r) ? { from: period.start, to: period.end } : undefined;
  }
  protected askRemove(id: string) {
    this.message.set(null);
    this.confirmRemove.set(this.confirmRemove() === id ? null : id);
  }

  /**
   * Supprime une ligne du budget récurrent, tout de suite : sa dernière échéance devient la veille (aucune échéance
   * à venir, ni dans le cycle en cours ni après). Ce qui est réglé reste : si une échéance a été réglée en avance,
   * la fin se pose sur elle. Une ligne qui n'a encore eu aucune échéance est retirée entièrement.
   */
  async removeLine(r: RowDraft) {
    if (this.removing()) return;
    this.removing.set(r.id);
    const removeIn = this.removeWindow(r);
    const end = async (endDate: string) => {
      const { recurrence } = await this.bpm.updateRecurrence(r.id, { expectedRevision: r.revision, endDate, ...(removeIn ? { removeIn } : {}) });
      this.patch(r.id, { endDate: recurrence.endDate, revision: recurrence.revision, error: null });
    };
    try {
      if (this.notStarted(r)) {
        await (removeIn ? this.bpm.cancelRecurrence(r.id, r.revision, texteDuSite('libelle.bpm.act-budget-type.supprimee-depuis-le-budget-recurrent'), removeIn) : this.bpm.cancelRecurrence(r.id, r.revision, texteDuSite('libelle.bpm.act-budget-type.supprimee-depuis-le-budget-recurrent')));
      } else {
        try {
          await end(shiftDate(localToday(), -1));
        } catch (e) {
          // Une échéance déjà réglée après la veille : la dernière échéance devient celle-là.
          const lastSettled = toApiError(e).body.details?.['lastSettled'];
          if (typeof lastSettled !== 'string') throw e;
          await end(lastSettled);
        }
      }
      this.message.set(texteDuSite('libelle.bpm.act-budget-type.libelle-est-retiree-du-budget-recurrent', { libelle: r.orig.label }));
      this.confirmRemove.set(null);
      this.refresh.bump();
    } catch (e) {
      const err = toApiError(e);
      this.patch(r.id, { error: err.isConflict ? texteDuSite('libelle.bpm.act-budget-type.modifiee-ailleurs-entre-temps-reprenez-la') : err.message });
    } finally {
      this.removing.set(null);
    }
  }

  /** Annule une suppression programmée : la ligne revient dans les cycles suivants. */
  async keepLine(r: RowDraft) {
    if (this.removing()) return;
    this.removing.set(r.id);
    try {
      const { recurrence } = await this.bpm.updateRecurrence(r.id, { expectedRevision: r.revision, endDate: null });
      this.patch(r.id, { endDate: recurrence.endDate, revision: recurrence.revision, error: null });
      this.message.set(texteDuSite('libelle.bpm.act-budget-type.libelle-reste-dans-le-budget-recurrent', { libelle: r.orig.label }));
      this.refresh.bump();
    } catch (e) {
      this.patch(r.id, { error: toApiError(e).message });
    } finally {
      this.removing.set(null);
    }
  }

  /** Met à jour une ligne existante modifiée. Vrai si elle est enregistrée ; sinon son brouillon reste, avec l'erreur. */
  private async persistRow(r: RowDraft): Promise<boolean> {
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
    try {
      const { recurrence } = await this.bpm.updateRecurrence(r.id, body);
      this.patch(r.id, { error: null, kept: false, alsoSettled: false, revision: recurrence?.revision ?? r.revision, orig: { label: r.label.trim(), amountCents, cadence: r.cadence } });
      return true;
    } catch (e) {
      const err = toApiError(e);
      this.patch(r.id, { error: err.isConflict ? texteDuSite('libelle.bpm.act-budget-type.modifiee-ailleurs-entre-temps-reprenez-la') : err.message, kept: true });
      return false;
    }
  }

  /** Crée une nouvelle ligne (création rejouable par sa clé). Vrai si elle est enregistrée. */
  private async persistNew(n: NewDraft): Promise<boolean> {
    const amount = parseAmount(n.amount);
    if (!n.label.trim() || typeof amount !== 'number' || amount <= 0 || !n.firstDate || !n.center) {
      this.patchNew(n.key, { error: texteDuSite('libelle.bpm.act-budget-type.libelle-montant-positif-premiere-date-et') });
      return false;
    }
    try {
      await this.bpm.createEntry({ requestKey: n.key, budgetId: this.life()?.id, direction: n.direction, label: n.label.trim(), amount, costCenterRef: n.center, cadence: n.cadence, firstDate: n.firstDate, endDate: null, status: 'planned' });
      this.dropNew(n.key);
      return true;
    } catch (e) {
      this.patchNew(n.key, { error: toApiError(e).message });
      return false;
    }
  }

  /** Enregistre une seule ligne modifiée (bouton « Enregistrer » de la ligne). */
  async saveRow(r: RowDraft) {
    if (this.busy() || this.savingRow()) return;
    this.savingRow.set(r.id);
    this.message.set(null);
    const fixed = r.alsoSettled && this.settledToFix(r).length > 0;
    const ok = await this.persistRow(r);
    this.savingRow.set(null);
    if (ok) {
      this.refresh.bump();
      this.message.set(texteDuSite(!fixed ? 'libelle.bpm.act-budget-type.ligne-enregistree' : r.direction === 'income' ? 'libelle.bpm.act-budget-type.ligne-enregistree-montant-recu' : 'libelle.bpm.act-budget-type.ligne-enregistree-montant-paye', { libelle: r.label.trim() }));
    }
  }

  /** Enregistre une seule nouvelle ligne. */
  async saveNewLine(n: NewDraft) {
    if (this.busy() || this.savingRow()) return;
    this.savingRow.set(n.key);
    this.message.set(null);
    const ok = await this.persistNew(n);
    this.savingRow.set(null);
    if (ok) {
      this.refresh.bump();
      this.message.set(texteDuSite('libelle.bpm.act-budget-type.libelle-ajoutee-au-budget-recurrent', { libelle: n.label.trim() }));
    }
  }

  /**
   * Enregistre tout (bouton du bas) : les lignes modifiées (mise à jour) puis les nouvelles (création rejouable).
   * Quand tout est enregistré, le budget redevient figé ; un échec garde l'édition ouverte sur son brouillon.
   */
  async saveAll() {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set(null);
    let updated = 0;
    let created = 0;
    let failed = 0;
    for (const r of this.rows().filter((x) => this.isDirty(x))) {
      if (await this.persistRow(r)) updated++;
      else failed++;
    }
    // Le serveur initialise le plafond des nouvelles charges d'après les entrées déjà enregistrées.
    for (const n of [...this.newsOf('income'), ...this.newsOf('charge')]) {
      if (await this.persistNew(n)) created++;
      else failed++;
    }
    this.busy.set(false);
    if (updated || created) this.refresh.bump();
    if (!failed) this.editing.set(false);
    this.message.set(
      [updated ? texteDuSite('libelle.bpm.act-budget-type.nombre-ligne-mise-a-jour', { nombre: updated }) : '', created ? texteDuSite('libelle.bpm.act-budget-type.nombre-accord-nombre-ligne-lignes-accord', { nombre: created }) : '', failed ? texteDuSite('libelle.bpm.act-budget-type.nombre-non-accord-nombre-enregistree-enregistrees', { nombre: failed }) : ''].filter(Boolean).join(' · ') || null,
    );
  }

  protected readonly fmt = cents;
}
