/**
 * Poupées russes de l'exploitation · ce qu'une application de la suite peut employer. Notice : docs/socle/POUPEES-RUSSES.md.
 *
 * Une fiche (`<application>.application.ts`) part dans le premier chargement du site : elle importe le contrat par son
 * chemin (`suite-cadre/contrat/suite-application`), jamais ce fichier, qui amènerait tout le cadre avec lui.
 */

// Le contrat (poupées 3, 4 et 5)
export * from './contrat/suite-application';
export * from './contrat/suite-display';
export * from './contrat/suite-genealogie';
export { SUITE_ICONS, type SuiteIcon } from './contrat/suite-icons';
export { SUITE_NIGHTS, SUITE_SEVERITIES, suiteState, suiteStateOptions, type SuiteState, type SuiteStates } from './contrat/suite-states';

// Le cadre commun (poupée 2)
export { SuiteApplicationComponent } from './cadre/suite-application.component';
export { SuiteScreenSlot, type SuiteScreenParts } from './cadre/suite-screen';
export { SuiteLinkPipe, SuiteLinks } from './cadre/suite-links';
export { SuiteFamilleComponent } from './cadre/suite-famille.component';

// Les blocs (poupée 6)
export { SuiteBadgeComponent } from './blocs/suite-badge.component';
export { SuiteCheckComponent } from './blocs/suite-check.component';
export { SuiteCommandComponent } from './blocs/suite-command.component';
export { SuiteCopyComponent } from './blocs/suite-copy.component';
export { SuiteDrawerComponent } from './blocs/suite-drawer.component';
export { SuiteFactsComponent } from './blocs/suite-facts.component';
export { SuiteFieldComponent, suiteNumber, type SuiteFieldKind } from './blocs/suite-field.component';
export { SuiteFigurePipe, suiteFigure } from './blocs/suite-figure.pipe';
export { SuiteFilterComponent } from './blocs/suite-filter.component';
export { SuiteGanttViewComponent } from './blocs/suite-gantt-view.component';
export { SuiteGaugeComponent } from './blocs/suite-gauge.component';
export { SuiteKpiStripComponent } from './blocs/suite-kpi-strip.component';
export { SuiteMarkdownViewComponent } from './blocs/suite-markdown-view.component';
export { SUITE_PAGE, SuiteMoreComponent } from './blocs/suite-more.component';
export { SuiteMomentPipe, suiteMoment } from './blocs/suite-moment.pipe';
export { SuiteOpenDirective } from './blocs/suite-open.directive';
export { SuitePanelComponent } from './blocs/suite-panel.component';
export { SuitePhaseComponent, type SuiteStep } from './blocs/suite-phase.component';
export { suiteRate } from './blocs/suite-rate';
export { SuiteSparklineComponent } from './blocs/suite-sparkline.component';
export { SuiteStateComponent, SuiteStatePipe } from './blocs/suite-state.component';
export { SuiteSubmitComponent } from './blocs/suite-submit.component';
export { SuiteTabsComponent } from './blocs/suite-tabs.component';
export { SuiteTimelineComponent } from './blocs/suite-timeline.component';
export { SuiteToolbarComponent } from './blocs/suite-toolbar.component';
export { SuiteUptimeBarComponent } from './blocs/suite-uptime-bar.component';
export { SuiteValueComponent } from './blocs/suite-value.component';
export { telechargerFichier } from './blocs/suite-download';

// Les numéros 2IAM posés sur les éléments de l'écran
export { Rjs2iamDirective, Rjs2iamStatusForDirective, type Rjs2iamActionResult } from './rjs-2iam.directive';
