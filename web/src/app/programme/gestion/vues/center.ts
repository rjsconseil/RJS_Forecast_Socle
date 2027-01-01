import { BpmAmount } from '../ui/amount';
import { textesALaLecture, texteDuSite } from '../../../core/rjsf-texte/textes';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, type ParamMap } from '@angular/router';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { publishObjectLabel } from '../../../plan/plan-context';
import { CentsPipe, ShortDatePipe } from '../../../core/format';
import { MetricTilesComponent } from '../../../shared/metric-tiles.component';
import { TamponContextePage } from '../../../platform/tampon/tampon-contexte';
import { BpmCapChart } from '../ui/charts';
import { BpmCapGauge } from '../ui/caps';
import { BpmLineDetail } from '../ui/line-detail';
import { BpmEntryFlow } from '../ui/entry-flow';
import { BpmPageFrame } from '../ui/page-frame';
import { BpmState } from '../ui/state';
import { BpmQuickSettle } from '../ui/quick-settle';
import { BpmCapDialog } from '../ui/cap-dialog';
import { TextePipe } from '../../../core/textes';
import type { RegisterLine } from '../tampon';
import { BpmCenterController } from './center.controller';

export interface CenterBackLink { label: string; link: string; query?: Record<string, string>; direct?: boolean }

const ORIGINS: Record<string, { label: string; link: string }> = textesALaLecture({
  'tableau-de-bord': { label: 'libelle.quotidien.vues.tableau-de-bord', link: '/tableau-de-bord' },
  piloter: { label: 'libelle.quotidien.vues.tableau-de-bord', link: '/tableau-de-bord' },
  depenses: { label: 'libelle.navigation.ecrans.registre-de-flux', link: '/depenses/registre' },
  entrees: { label: 'libelle.navigation.ecrans.registre-de-flux', link: '/tableau-de-bord/entrees' },
  'projet-de-vie': { label: 'libelle.budget.poste.gestion-du-projet-de-vie', link: '/projet-de-vie' },
  plafonds: { label: 'libelle.budget.plafonds.plafonds', link: '/plafonds' },
});

/** Détail d'un poste / source d'entrées : Présentation pure composée avec `BpmCenterController` (Zone Tampon). */
@Component({
  selector: 'bpm-page-center',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, BpmAmount, BpmQuickSettle, BpmRouterLink, BpmPageFrame, BpmState, BpmCapChart, BpmCapGauge, BpmCapDialog, BpmLineDetail, BpmEntryFlow, MetricTilesComponent, CentsPipe, ShortDatePipe],
  providers: [TamponContextePage, BpmCenterController],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-money.scss', '../ref-styles/bpm-money-detail.page.scss', './bpm-money-page.scss'],
  templateUrl: './center.html',
  styles: `
    :host { display: block; }
    .bmd-note-banner { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ecart-8); }
    .bm-empty .bmd-precise-open { margin-inline-start: var(--ecart-12); }
    .bmd-caps { display: grid; gap: var(--ecart-12); }
    .bmd-caps-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ecart-8); }
    .bmd-caps-head h2 { margin: 0; }
    .bmd-cap-trigger {
      cursor: pointer; color: var(--astra-iris, var(--app-accent)); background: transparent;
      font: inherit; border: 0; border-radius: var(--radius-sm); padding: var(--ecart-6);
    }
    .bmd-cap-trigger:hover, .bmd-cap-trigger:focus-visible { background: var(--soft); outline: 1px solid currentColor; }
  `,
})
export class BpmCenterPage {
  readonly refFromQuery = input(false);
  readonly voletOrigin = input<((query: ParamMap) => CenterBackLink) | null>(null);
  readonly plafondsQuery = input<Record<string, string | null> | null>(null);
  readonly clickableCap = input(false);
  readonly titleFallbackKey = input<string | null>(null);
  readonly leadFallbackKey = input<string | null>(null);

  protected readonly ctx = inject(TamponContextePage);
  protected readonly ctrl = inject(BpmCenterController);
  protected readonly ref = computed(() => (this.refFromQuery() ? this.ctx.q('poste')() : (this.ctx.params().get('poste') ?? '')));
  private readonly router = inject(Router);
  private readonly framed: unknown;

  constructor() {
    this.ctrl.attacher({
      ref: this.ref,
      defaultTitleKey: () => this.titleFallbackKey() ?? 'libelle.navigation.ecrans.detail-du-poste',
      defaultLeadKey: () => this.leadFallbackKey() ?? 'libelle.budget.poste.lecture-du-releve',
    });
    this.framed = publishObjectLabel(
      () => (!this.refFromQuery() && this.ref() ? this.router.createUrlTree(['/argent/postes', this.ref()]).toString() : null),
      () => { const c = this.ctrl.read.data()?.center; return c ? (c.direction === 'income' ? `Source ${c.label}` : `Poste ${c.label}`) : null; },
    );
  }

  protected budgetOf(l: RegisterLine) {
    return l.budgetRole === 'life' ? texteDuSite('libelle.budget.poste.v2.budget-du-projet-de-vie') : (l.budgetName ?? '');
  }
  protected rythmeOf(l: RegisterLine) {
    return l.cadence !== 'once' ? ' · ' + l.cadenceLabel : '';
  }

  protected origin = computed(() => ORIGINS[this.ctx.q('from')()] ?? ORIGINS['tableau-de-bord']);
  protected backLink = computed<CenterBackLink>(() => {
    const custom = this.voletOrigin();
    if (custom) return custom(this.ctx.query());
    const o = this.origin();
    return { label: o.label, link: o.link, query: this.ctx.carry(), direct: true };
  });
}
