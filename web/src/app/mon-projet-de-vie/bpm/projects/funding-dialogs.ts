import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmApi } from '../data/bpm-api.service';
import { BpmTaskCard, FundingSource, ProjectBudget } from '../data/bpm-projects.models';
import { cents, CentsPipe, parseAmount, enCentimes } from '../../../core/format';
import { toApiError } from '../../../core/api.service';
import { BpmModal } from '../ui/modal';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { calcul } from '../../../core/calculs-du-site';
import { TextePipe } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';

// Fenêtres de financement ouvertes depuis le chiffre lui-même : le montant d'une enveloppe (ou « À attribuer »)
// et la part d'une tâche (ou « À demander »). Les règles restent dans le middleware Budget ; ces fenêtres
// annoncent seulement l'effet avant l'enregistrement (dépassement de l'enveloppe, source verrouillée).

const FORM_STYLES = `
  .fd-form { display: grid; gap: 14px; padding: 18px 24px 22px; }
  .fd-actions { padding-top: 4px; }
  .fd-figures { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0; }
  .fd-figures div { padding: 10px 12px; border-radius: 8px; background: var(--bpm-soft, var(--palette-ardoise-97-b)); }
  .fd-figures dt { color: var(--bpm-muted, var(--palette-gris-44)); font-size: 11px; }
  .fd-figures dd { margin: 3px 0 0; font-weight: 650; font-variant-numeric: tabular-nums; }
  .fd-field { display: grid; gap: 5px; font-size: 13px; font-weight: 600; }
  .fd-field :is(input, select) { width: 100%; min-height: 38px; }
  .fd-modes { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 13px; }
  .fd-modes label { display: inline-flex; align-items: center; gap: 6px; }
  .fd-help { margin: 0; color: var(--bpm-muted, var(--palette-gris-44)); font-size: 12.5px; line-height: 1.5; }
  .fd-warning { margin: 0; padding: 10px 12px; border-radius: 8px; font-size: 13px; line-height: 1.5;
    color: var(--status-warning, var(--palette-orange-27)); background: var(--status-warning-surface, var(--palette-jaune-94)); border: 1px solid currentColor; }
  .fd-error { margin: 0; color: var(--status-danger, var(--palette-rouge-40)); font-size: 13px; font-weight: 600; }
  .fd-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
  @media (max-width: 520px) { .fd-figures { grid-template-columns: minmax(0, 1fr); } }
`;

/** Attribuer ou modifier l'enveloppe d'un projet de la vie : montant et source du financement. */
@Component({
  selector: 'bpm-envelope-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmModal, CentsPipe],
  styles: FORM_STYLES,
  template: `
    @let b = budget();
    <bpm-modal [open]="true" [headed]="true" [title]="b.regime ? 'Modifier l’enveloppe de « ' + b.name + ' »' : 'Attribuer une enveloppe à « ' + b.name + ' »'" [busy]="busy()" (closed)="closed.emit()">
      <form class="fd-form" (submit)="$event.preventDefault(); save()" novalidate>
        @if (b.regime) {
          <dl class="fd-figures">
            <div><dt>{{ 'libelle.bpm.funding-dialogs.enveloppe-actuelle' | texte }}</dt><dd>{{ b.allocationCents | cents }}</dd></div>
            <div><dt>{{ 'bpm.partsAccordees' | chiffre }}</dt><dd>{{ b.sharesCents | cents }}</dd></div>
            <div><dt>{{ 'libelle.bpm.funding-dialogs.deja-regle' | texte }}</dt><dd>{{ b.paidCents | cents }}</dd></div>
          </dl>
          <div class="fd-modes" role="radiogroup" [attr.aria-label]="'libelle.bpm.funding-dialogs.facon-de-modifier-lenveloppe' | texte">
            <label><input type="radio" name="mode" value="total" [checked]="mode() === 'total'" (change)="mode.set('total')" /> {{ 'libelle.bpm.funding-dialogs.fixer-le-montant-total' | texte }}</label>
            <label><input type="radio" name="mode" value="add" [checked]="mode() === 'add'" (change)="mode.set('add')" /> {{ 'libelle.bpm.funding-dialogs.ajouter-des-moyens' | texte }}</label>
          </div>
        }
        <label class="fd-field">{{ mode() === 'add' ? 'Montant à ajouter (€)' : 'Montant de l’enveloppe (€)' }}
          <input inputmode="decimal" autocomplete="off" [value]="amount()" (input)="amount.set(inputValue($event))" autofocus />
        </label>
        @if (mode() === 'add' && total() !== null) { <p class="fd-help">{{ 'libelle.bpm.funding-dialogs.nouveau-total' | texte }} <strong>{{ total() | cents }}</strong></p> }
        <label class="fd-field">{{ 'libelle.commun.enveloppe-financee-par' | texte }}
          <select [value]="source()" [disabled]="!!b.fundingSourceLocked" (change)="source.set(inputValue($event))">
            <option value="cycle">{{ 'libelle.commun.le-budget-du-quotidien-cycle-en-cours' | texte }}</option>
            <option value="patrimoine">{{ 'libelle.commun.le-patrimoine-hors-cycle' | texte }}</option>
          </select>
        </label>
        <p class="fd-help">
          {{ 'libelle.bpm.funding-dialogs.lenveloppe-reserve-des-moyens-les-depens' | texte }}
          @if (b.fundingSourceLocked) { {{ 'libelle.bpm.funding-dialogs.la-source-est-fixee-des-reglements-y-son' | texte }} }
        </p>
        @if (belowShares()) { <p class="fd-warning" role="status">{{ 'libelle.bpm.funding-dialogs.ce-montant-est-inferieur-aux-parts-deja' | texte }}{{ b.sharesCents | cents }}{{ 'libelle.bpm.funding-dialogs.reduisez-dabord-des-parts' | texte }}</p> }
        @if (error()) { <p class="fd-error" role="alert">{{ error() }}</p> }
        <div class="fd-actions">
          <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="closed.emit()">{{ 'libelle.commun.annuler' | texte }}</button>
          <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ busy() ? 'Enregistrement…' : b.regime ? 'Enregistrer l’enveloppe' : 'Attribuer l’enveloppe' }}</button>
        </div>
      </form>
    </bpm-modal>
  `,
})
export class BpmEnvelopeDialog implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly bpm = inject(BpmApi);
  readonly budget = input.required<ProjectBudget>();
  readonly closed = output<void>();
  readonly saved = output<string>();

  protected readonly mode = signal<'total' | 'add'>('total');
  protected readonly amount = signal('');
  protected readonly source = signal<FundingSource>('cycle');
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  ngOnInit() {
    const b = this.budget();
    this.source.set(b.fundingSource ?? 'cycle');
    this.amount.set(b.allocationCents === null ? '' : String(b.allocationCents / 100).replace('.', ','));
  }

  private readonly parsed = computed(() => parseAmount(this.amount()));
  protected readonly total = computed(() => {
    const v = this.parsed();
    if (typeof v !== 'number') return null;
    return calcul('projets.enveloppeAugmentee', { enveloppe: this.mode() === 'add' ? this.budget().allocationCents : 0, ajout: enCentimes(v) });
  });
  protected readonly belowShares = computed(() => {
    const t = this.total();
    return t !== null && this.budget().regime && t < this.budget().sharesCents;
  });

  protected async save() {
    const b = this.budget();
    const total = this.total();
    if (total === null || total < 0) { this.error.set(texteDuSite('libelle.bpm.funding-dialogs.indiquez-un-montant-positif-en-euros')); return; }
    this.busy.set(true);
    this.error.set('');
    try {
      const source = this.source();
      await this.bpm.allocate(b.budgetId, total / 100, b.revision, source !== (b.fundingSource ?? 'cycle') ? source : undefined);
      this.saved.emit(texteDuSite(source === 'patrimoine' ? 'libelle.bpm.funding-dialogs.enveloppe-financee-par-le-patrimoine' : 'libelle.bpm.funding-dialogs.enveloppe-financee-par-le-budget', { libelle: b.name, montant: cents(total) }));
    } catch (e) {
      const err = toApiError(e);
      this.error.set(err.isConflict ? texteDuSite('libelle.bpm.funding-dialogs.le-projet-a-change-ailleurs-fermez') : err.message);
    } finally {
      this.busy.set(false);
    }
  }
}

/** Accorder ou modifier la part d'une tâche dans l'enveloppe du projet, avec l'avertissement de dépassement. */
@Component({
  selector: 'bpm-task-share-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, BpmModal, CentsPipe],
  styles: FORM_STYLES,
  template: `
    @let b = budget();
    @let t = task();
    <bpm-modal [open]="true" [headed]="true" [title]="'Part de l’enveloppe pour « ' + t.task.title + ' »'" [busy]="busy()" (closed)="closed.emit()">
      <form class="fd-form" (submit)="$event.preventDefault(); save()" novalidate>
        <dl class="fd-figures">
          <div><dt>{{ 'libelle.bpm.funding-dialogs.enveloppe-du-projet' | texte }}</dt><dd>{{ b.ceilingCents | cents }}</dd></div>
          <div><dt>{{ 'libelle.bpm.funding-dialogs.deja-accorde-aux-taches' | texte }}</dt><dd>{{ b.sharesCents | cents }}</dd></div>
          <div><dt>{{ 'libelle.bpm.funding-dialogs.disponible-a-repartir' | texte }}</dt><dd>{{ b.availableCents | cents }}</dd></div>
        </dl>
        @if (!b.regime) {
          <p class="fd-warning" role="status">{{ 'libelle.bpm.funding-dialogs.ce-projet-na-pas-encore-denveloppe-toute' | texte }}</p>
        }
        <label class="fd-field">{{ 'libelle.bpm.funding-dialogs.part-accordee-a-la-tache' | texte }}
          <input inputmode="decimal" autocomplete="off" [value]="amount()" (input)="amount.set(inputValue($event))" autofocus />
        </label>
        @if (currentCents() !== null) { <p class="fd-help">{{ 'libelle.bpm.funding-dialogs.part-actuelle' | texte }} {{ currentCents() | cents }}{{ 'libelle.bpm.funding-dialogs.laissez-vide-pour-retirer-la-part' | texte }}</p> }
        @if (overrunCents() > 0) {
          <p class="fd-warning" role="alert">
            {{ 'libelle.bpm.funding-dialogs.cette-part-depasse-lenveloppe-il-ne-rest' | texte }} {{ (b.availableCents ?? 0) | cents }} {{ 'libelle.bpm.funding-dialogs.a-repartir-en-confirmant-vous-autorisez' | texte }} <strong>{{ overrunCents() | cents }}</strong> {{ 'libelle.bpm.funding-dialogs.de-depassement-de-lenveloppe-totale' | texte }}
          </p>
        }
        @if (error()) { <p class="fd-error" role="alert">{{ error() }}</p> }
        <div class="fd-actions">
          <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="closed.emit()">{{ 'libelle.commun.annuler' | texte }}</button>
          <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ busy() ? 'Enregistrement…' : overrunCents() > 0 ? 'Accorder et autoriser le dépassement' : 'Accorder la part' }}</button>
        </div>
      </form>
    </bpm-modal>
  `,
})
export class BpmTaskShareDialog implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly bpm = inject(BpmApi);
  readonly budget = input.required<ProjectBudget>();
  readonly task = input.required<BpmTaskCard>();
  readonly closed = output<void>();
  readonly saved = output<string>();

  protected readonly amount = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly currentCents = computed(() => this.task().budget?.shareCents ?? null);

  ngOnInit() {
    const c = this.currentCents();
    this.amount.set(c === null ? '' : String(c / 100).replace('.', ','));
  }

  private readonly parsed = computed(() => parseAmount(this.amount()));
  /** Ce que la nouvelle part prend en plus de ce qui reste à répartir dans l'enveloppe. */
  protected readonly overrunCents = computed(() => {
    const v = this.parsed();
    if (typeof v !== 'number') return 0;
    return calcul('projets.depassementDeLaPart', { nouvelle: enCentimes(v), actuelle: this.currentCents(), disponible: this.budget().availableCents }) ?? 0;
  });

  protected async save() {
    const v = this.parsed();
    if (v === 'invalid' || (typeof v === 'number' && v < 0)) { this.error.set(texteDuSite('libelle.bpm.funding-dialogs.indiquez-une-part-positive-en-euros')); return; }
    const b = this.budget(), t = this.task();
    this.busy.set(true);
    this.error.set('');
    try {
      const overrun = this.overrunCents();
      await this.bpm.setTaskShare(b.budgetId, t.task.id, v, b.revision, overrun > 0 ? { authorizeOverrun: true } : {});
      this.saved.emit(v === null ? texteDuSite('libelle.bpm.funding-dialogs.part-de-titre-retiree', { titre: t.task.title })
        : `Part de « ${t.task.title} » portée à ${cents(Math.round(v * 100))}${overrun ? `, dont ${cents(overrun)} autorisés en dépassement` : ''}.`);
    } catch (e) {
      const err = toApiError(e);
      this.error.set(err.isConflict ? texteDuSite('libelle.bpm.funding-dialogs.le-projet-a-change-ailleurs-fermez-2') : err.message);
    } finally {
      this.busy.set(false);
    }
  }
}
