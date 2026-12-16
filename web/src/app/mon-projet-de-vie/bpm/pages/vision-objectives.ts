import { FigureLabelPipe } from '../../../core/figure-labels';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmAmount } from '../ui/amount';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError, toApiError } from '../../../core/api.service';
import { BpmApi } from '../data/bpm-api.service';
import { BpmDirectives, BpmSummary, SetupProfile, Vision } from '../data/bpm-models';
import { CentsPipe, PercentPipe, SignedCentsPipe, parseAmount, signedCents } from '../../../core/format';
import { BpmDrafts } from '../ui/drafts';
import { BpmProgress, BpmRefresh, BpmState, Loader } from '../ui';
import { calcul } from '../../../core/calculs-du-site';
import { TextePipe } from '../../../core/textes';
import { detailsOpen } from '../../../shared/dom-events';

/** Nombre saisi (virgule acceptée) : null si vide, NaN si invalide. */
export function num(raw: string): number | null {
  const s = raw.trim().replace(/\s/g, '').replace(',', '.');
  return s === '' ? null : Number(s);
}
export const euroText = (c: number | null) => (c === null ? '' : String(c / 100).replace('.', ','));

/**
 * Les deux objectifs d'Patrimoine et objectifs, sur la structure source `rjs-bpm-objectives` : l'objectif
 * budgétaire (épargne visée, objectif d'excédent cumulé et son formulaire) et le cap patrimonial
 * (stock enregistré face à l'objectif de stock). Deux cibles distinctes, jamais additionnées.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-vision-objectives',
  imports: [TextePipe, FigureLabelPipe, BpmAmount, FormsModule, RouterLink, BpmState, BpmProgress, CentsPipe, SignedCentsPipe, PercentPipe],
  host: { class: 'is-compact' },
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-objectives.component.scss'],
  template: `
    <section class="objectives objectives-budget" data-bpm-frame="metrics" data-ui-pattern="panel" aria-labelledby="budget-objectives-title" id="objectifs-budgetaires">
      <header data-ui-pattern="section-heading">
        <span class="objectives-eyebrow">{{ 'libelle.bpm.vision-objectives.a-chaque-periode' | texte }}</span>
        <h2 id="budget-objectives-title">{{ 'libelle.bpm.vision-objectives.objectif-budgetaire' | texte }}</h2>
        <p>{{ 'libelle.bpm.vision-objectives.epargne-et-excedent-par-periode-son-enre' | texte }}</p>
      </header>
      <bpm-state [loading]="directives().loading() && !directives().data()" [error]="directives().error()" (retry)="directives().reload()" />
      <dl class="objectives-summary">
        <div>
          <dt>{{ 'champ.savingsTargetCents' | chiffre }}</dt>
          <dd [bpmAmount]="vision()?.savingsTargetCents" bpmTone="info">{{ vision()?.savingsTargetCents === null || !vision() ? 'Non renseignée' : (vision()!.savingsTargetCents | cents) + ' / période' }}</dd>
        </div>
        <div>
          <dt>{{ 'libelle.bpm.vision-objectives.apport-par-periode-projection' | texte }}</dt>
          <dd>{{ contribution() }}</dd>
        </div>
        @if (surplus(); as sp) {
          <div>
            <dt>{{ 'libelle.bpm.vision-objectives.cible-cumulee' | texte }}</dt>
            <dd [bpmAmount]="sp.targetCents" bpmTone="info">{{ sp.targetCents | cents }}</dd>
            <small>{{ sp.periods }} {{ 'libelle.bpm.vision-objectives.periodes-des' | texte }} {{ sp.startKey }}</small>
          </div>
        }
      </dl>
      @if (surplus(); as sp) {
        <dl class="objectives-metrics">
          <div>
            <dt>{{ 'libelle.bpm.vision-objectives.excedent-cumule' | texte }} {{ 'libelle.bpm.vision-objectives.cloture-s' | texte: { nombre: sp.closedPeriods } }}</dt>
            <dd [bpmAmount]="sp.cumulatedCents">{{ sp.cumulatedCents | signedCents }}</dd>
          </div>
          <div>
            <dt>{{ 'libelle.bpm.vision-objectives.effort-necessaire' | texte }}</dt>
            <dd [bpmAmount]="sp.perPeriodCents" bpmTone="info">{{ sp.perPeriodCents | cents }} {{ 'libelle.bpm.vision-objectives.periode' | texte }}</dd>
          </div>
          <div>
            <dt>{{ 'champ.progressPct' | chiffre }}</dt>
            <dd>{{ sp.progressPct | pct }}</dd>
          </div>
        </dl>
        <bpm-progress [label]="'libelle.bpm.vision-objectives.excedent-cumule-face-a-sa-cible' | texte" [value]="sp.cumulatedCents" [target]="sp.targetCents" [detail]="'Somme des résultats clôturés depuis ' + sp.startKey + '.'" />
      } @else if (directives().data()) {
        <p class="objectives-callout">{{ 'libelle.bpm.vision-objectives.aucun-objectif-dexcedent-budgetaire-defi' | texte }}</p>
      }
      <details class="objectives-settings" [open]="surplusOpen()" (toggle)="surplusOpen.set(detailsOpen($event))">
        <summary>{{ surplus() ? 'Modifier l’objectif d’excédent' : 'Fixer un objectif d’excédent' }}</summary>
        @if (surplusError(); as e) {
          <p class="bpm-error" role="alert">{{ e.message }} {{ 'libelle.commun.votre-saisie-est-conservee' | texte }}</p>
        }
        <form (ngSubmit)="saveSurplus()" (input)="surplusDirty = true" (change)="surplusDirty = true" novalidate>
          <div class="objectives-fields">
            <label>
              {{ 'libelle.bpm.vision-objectives.montant-cible-cumule' | texte }}
              <input name="sTarget" inputmode="decimal" [(ngModel)]="sTarget" [attr.aria-invalid]="surplusErr('surplus.target') ? 'true' : null" />
              @if (surplusErr('surplus.target')) { <span class="bpm-error">{{ surplusErr('surplus.target') }}</span> }
            </label>
            <label>
              {{ 'libelle.bpm.vision-objectives.nombre-de-periodes' | texte }}
              <input name="sPeriods" inputmode="numeric" [(ngModel)]="sPeriods" [attr.aria-invalid]="surplusErr('surplus.periods') ? 'true' : null" />
              @if (surplusErr('surplus.periods')) { <span class="bpm-error">{{ surplusErr('surplus.periods') }}</span> }
            </label>
            <label>
              {{ 'libelle.bpm.vision-objectives.periode-de-depart' | texte }}
              <input name="sStart" type="month" [(ngModel)]="sStart" [attr.aria-invalid]="surplusErr('surplus.startKey') ? 'true' : null" />
              @if (surplusErr('surplus.startKey')) { <span class="bpm-error">{{ surplusErr('surplus.startKey') }}</span> }
            </label>
          </div>
          <div class="bpm-actions">
            <button type="submit" class="btn btn-primary" [disabled]="surplusBusy() || !profile().data()">{{ 'libelle.bpm.vision-objectives.enregistrer-lobjectif' | texte }}</button>
            @if (surplus()) {
              <button type="button" class="btn btn-secondary" (click)="clearSurplus()" [disabled]="surplusBusy() || !profile().data()">{{ 'libelle.bpm.vision-objectives.retirer-lobjectif-dexcedent' | texte }}</button>
            }
          </div>
        </form>
      </details>
    </section>

    <section class="objectives objectives-wealth" data-bpm-frame="metrics" data-ui-pattern="panel" aria-labelledby="wealth-objectives-title" id="cap-patrimonial">
      <header data-ui-pattern="section-heading">
        <span class="objectives-eyebrow">{{ 'libelle.bpm.vision-objectives.sur-toute-votre-vie' | texte }}</span>
        <h2 id="wealth-objectives-title">{{ 'libelle.bpm.vision-objectives.cap-patrimonial' | texte }}</h2>
        <p>{{ 'libelle.bpm.vision-objectives.objectif-de-stock-du-patrimoine-unique-a' | texte }}</p>
      </header>
      <bpm-state [loading]="summary().loading() && !summary().data()" [error]="summary().error()" (retry)="summary().reload()" />
      @if (summary().data()) {
        <div class="objectives-wealth-route">
          @if (wealthPercent() !== null) {
            <div class="objectives-route-heading">
              <strong>{{ wealthPercent() | pct }}</strong>
              <span>{{ 'libelle.bpm.vision-objectives.de-lobjectif-de-stock-atteint' | texte }}</span>
            </div>
          }
          <dl class="objectives-wealth-landmarks">
            <div class="objectives-landmark objectives-landmark-current">
              <dt>
                <span class="objectives-landmark-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="7"></circle><circle cx="12" cy="12" r="2"></circle></svg>
                </span>{{ 'libelle.bpm.vision-objectives.stock-enregistre' | texte }}
              </dt>
              <dd [bpmAmount]="stock()">{{ stock() === null ? 'À renseigner' : signed(stock()) }}</dd>
              @if (stock() === null && stockReason()) { <small>{{ stockReason() }}</small> }
            </div>
            <div class="objectives-landmark objectives-landmark-target">
              <dt>
                <span class="objectives-landmark-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none"><path d="M6 21V4m0 0c4-4 8 4 12 0v9c-4 4-8-4-12 0"></path></svg>
                </span>{{ 'libelle.bpm.vision-objectives.objectif-de-stock' | texte }}
              </dt>
              <dd [bpmAmount]="objective()" bpmTone="info">{{ objective() === null ? 'Non défini' : (objective() | cents) }}</dd>
            </div>
            <div class="objectives-landmark-gap">
              <dt>{{ capGap() !== null && capGap()! < 0 ? 'Dépassement' : 'Manque' }}</dt>
              <dd [bpmAmount]="capGap() === null ? null : -capGap()!">{{ capGap() === null ? 'Non calculable' : (capGapAbs() | cents) }}</dd>
              @if (capReason()) { <small>{{ capReason() }}</small> }
            </div>
          </dl>
        </div>
        <dl class="objectives-summary">
          <div>
            <dt>{{ 'bpm.patrimoineFinPeriode' | chiffre }}</dt>
            <dd [bpmAmount]="stockAfter()">{{ stockAfter() | signedCents }}</dd>
            <small>{{ 'libelle.bpm.vision-objectives.estimation' | texte }}</small>
          </div>
        </dl>
        <bpm-progress
          [label]="'libelle.bpm.vision-objectives.stock-enregistre-face-a-lobjectif-de-sto' | texte"
          [value]="stock()"
          [target]="objective()"
          [detail]="stock() === null ? 'Stock à renseigner.' : objective() === null ? 'Objectif de stock non défini.' : 'Estimation après la période : ' + signed(stockAfter()) + '.'"
        />
      }
      @if (inlineWealthEditor()) {
        <ng-content select="[wealthEditor]" />
      } @else {
        <p class="bpm-help">{{ 'aide.objectifs.capStock' | texte }} <a routerLink="/app/reglages/patrimoine">{{ 'libelle.bpm.vision-objectives.point-de-depart-du-patrimoine' | texte }}</a>.</p>
      }
    </section>
  `,
})
export class BpmVisionObjectives {
  protected readonly detailsOpen = detailsOpen;
  private readonly bpm = inject(BpmApi);
  private readonly refresh = inject(BpmRefresh);

  readonly profile = input.required<Loader<SetupProfile>>();
  readonly directives = input.required<Loader<BpmDirectives>>();
  readonly summary = input.required<Loader<BpmSummary>>();
  /** Apport par période de la projection, déjà rédigé par la page. */
  readonly contribution = input.required<string>();
  readonly saved = output<string>();
  /** Permet au cockpit du projet de vie de régler le cap sans quitter la page. */
  readonly inlineWealthEditor = input(false);

  protected vision = computed<Vision | null>(() => this.profile().data()?.principal.vision ?? null);
  protected surplus = computed(() => this.directives().data()?.surplus ?? null);
  protected signed = (v: number | null) => (v === null ? 'Inconnu' : signedCents(v));

  // ---------- cap patrimonial ----------
  private fig(key: string) {
    return this.summary().data()?.figures[key] ?? null;
  }
  protected objective = computed(() => this.profile().data()?.principal.patrimoine.objectiveCents ?? null);
  protected stock = computed(() => this.fig('bpm.patrimoineConstitue')?.valueCents ?? null);
  protected stockReason = computed(() => this.fig('bpm.patrimoineConstitue')?.unavailableReason ?? null);
  protected stockAfter = computed(() => this.fig('bpm.patrimoineFinPeriode')?.valueCents ?? null);
  /** Écart signé objectif − stock enregistré : positif = manque, négatif = dépassement. */
  protected capGap = computed(() => (this.objective() === null || this.stock() === null ? null : this.objective()! - this.stock()!));
  protected capGapAbs = computed(() => calcul('patrimoine.ecartAuPatrimoineVise', { objectif: this.objective(), stock: this.stock() }) ?? 0);
  protected capReason = computed(() => (this.objective() === null ? texteDuSite('libelle.bpm.vision-objectives.objectif-de-stock-non-defini') : this.stock() === null ? 'Stock à renseigner.' : null));
  protected wealthPercent = computed(() => {
    const s = this.stock();
    const o = this.objective();
    return s === null || !o ? null : calcul('patrimoine.progression', { stock: s, objectif: o });
  });

  // ---------- formulaire de l'objectif d'excédent ----------
  protected surplusOpen = signal(false);
  protected surplusBusy = signal(false);
  protected surplusError = signal<ApiError | null>(null);
  private surplusLocal = signal<{ field: string; message: string } | null>(null);
  protected surplusDirty = false;
  protected sTarget = signal('');
  protected sPeriods = signal('');
  protected sStart = signal('');

  constructor() {
    inject(BpmDrafts).fields('vision-surplus', this, ['sTarget', 'sPeriods', 'sStart', 'surplusDirty', 'surplusOpen'], inject(DestroyRef));
    // Brouillon initialisé depuis la version enregistrée, sans écraser une saisie en cours.
    effect(() => {
      const v = this.vision();
      const period = this.summary().data()?.context.period?.key ?? '';
      if (!v || this.surplusDirty) return;
      untracked(() => {
        this.sTarget.set(v.surplus ? euroText(v.surplus.targetCents) : '');
        this.sPeriods.set(v.surplus ? String(v.surplus.periods) : '');
        this.sStart.set(v.surplus?.startKey ?? period);
      });
    });
  }

  protected surplusErr(field: string) {
    const l = this.surplusLocal();
    if (l && l.field === field) return l.message;
    const e = this.surplusError();
    return e && e.body.details?.['field'] === field ? e.message : null;
  }

  protected saveSurplus() {
    this.surplusLocal.set(null);
    const target = parseAmount(this.sTarget());
    const periods = num(this.sPeriods());
    const bad = (field: string, message: string) => this.surplusLocal.set({ field, message });
    if (typeof target !== 'number' || target <= 0) return bad('surplus.target', texteDuSite('libelle.bpm.vision-objectives.montant-positif-en-euros-attendu'));
    if (periods === null || !Number.isInteger(periods) || periods < 1 || periods > 600) return bad('surplus.periods', texteDuSite('libelle.bpm.vision-objectives.nombre-entier-de-periodes-entre-1'));
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(this.sStart())) return bad('surplus.startKey', texteDuSite('libelle.parcours.aide.periode-de-depart-aaaa-mm-attendue'));
    return this.writeSurplus({ target, periods, startKey: this.sStart() }, 'Objectif d’excédent enregistré ; le stock patrimonial n’est pas modifié.');
  }
  protected clearSurplus() {
    return this.writeSurplus(null, texteDuSite('libelle.parcours.aide.objectif-dexcedent-retire'));
  }
  private async writeSurplus(surplus: { target: number; periods: number; startKey: string } | null, ok: string) {
    const p = this.profile().data();
    if (!p) return;
    this.surplusDirty = true;
    this.surplusBusy.set(true);
    this.surplusError.set(null);
    try {
      await this.bpm.updateVision({ expectedRevision: p.principal.revision, surplus });
      this.surplusDirty = false;
      this.surplusOpen.set(false);
      this.saved.emit(ok);
      this.refresh.bump();
    } catch (e) {
      this.surplusError.set(toApiError(e));
    } finally {
      this.surplusBusy.set(false);
    }
  }
}
