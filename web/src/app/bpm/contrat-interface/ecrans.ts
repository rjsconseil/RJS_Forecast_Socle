/**
 * Contrat d'interface, partie ÉCRANS : les lectures et commandes (`BpmApi`), les modèles et les briques d'écran de BPM
 * qu'une interface spécifique emploie pour bâtir ses pages. Chargé avec les pages (jamais au démarrage). Règles du
 * contrat : voir `declaration.ts`.
 */
export { BpmApi } from '../data/bpm-api.service';
export type { Bilan, BilanSource, BilanStatus } from '../data/bpm-bilans.models';
export type { CenterCapRow } from '../data/bpm-caps.models';
export type { ClosingAction, ClosingActions, ClosingGroup, ClosingJourney, ClosingPoint } from '../data/bpm-closing.models';
export type { ReglementsCycle } from '../data/bpm-flow.models';
export type { BpmLifeManagement, EtatDEtape, LifeEtape } from '../data/bpm-life.models';
export { CHARGE_NATURE_LABEL } from '../data/bpm-models';
export type { BpmBudgetRef, BpmRegister, ChargeNature, Direction, EntryInput, LifeGoal, LineStatus, RegisterLine, RegisterQuery, RegisterScope, SetupProfile } from '../data/bpm-models';
export { FUNDING_SOURCE_LABEL } from '../data/bpm-projects.models';
export type { BpmProjectCard, BpmProjectDetail, BpmProjectsOverview, BpmTaskCard, BpmTasksOverview, FundingSource, ProjectBudget, ProjectChargeLine, ProjectOverrun, ReturnCadence, TaskBudgetRequest } from '../data/bpm-projects.models';
export { checkBoxes, checkColumns, closeBoxes, closeConditions, closeTone, isUrgent, nextBoxes, pathBoxes, pathColumns, pct, plural, resultBoxes, resultTone } from '../life/closing-boxes';
export type { BlockingPoint } from '../life/closing-boxes';
export { BpmBilansController } from '../life/bilans.controller';
export { BpmClosingCap, BpmClosingDecision } from '../life/closing-dialogs';
export { BpmClosingController } from '../life/closing.controller';
export { whenOf } from '../life/closing-journal';
export { BpmClosingBoxes, BpmClosingTable, worst } from '../life/closing-kit';
export type { AlertTone } from '../life/closing-kit';
export { BpmClosingResolution, checkTone } from '../life/closing-resolution';
export type { ChecksBaseline, ClosingFix } from '../life/closing-resolution';
export { cycleReadingText } from '../life/life-cycle-summary';
export { normalizedSearch, objectiveRows } from '../objectives/objectives-model';
export { BpmActBudgetType } from '../pages/act-budget-type';
export { BpmCapsController } from '../pages/caps.controller';
export { BpmCenterController } from '../pages/center.controller';
export { BpmExpensesController } from '../pages/expenses.controller';
export { settlementOutsideWindow } from '../pages/period-presentation';
export { BpmGoalEditor } from '../pages/vision-goal-editor';
export type { GoalTypeOption } from '../pages/vision-goal-editor';
export { BpmEnvelopeDialog, BpmTaskShareDialog } from '../projects/funding-dialogs';
export { BpmLifeProjectCockpit } from '../projects/life-project-cockpit';
export { projectBudgetTiles } from '../projects/project-budget-tiles';
export { BpmProjectChargeList } from '../projects/project-charge-list';
export { BpmProjectEditor, BpmTaskEditor } from '../projects/project-editors';
export { projectNextActionLabel, projectPageFocus } from '../projects/project-focus';
export type { ProjectFocusInput } from '../projects/project-focus';
export { chargeState, defaultDate, timeTone } from '../projects/project-labels';
export { BpmProjectOverviewSummaryComponent } from '../projects/project-overview-summary';
export { PROJECT_PAGE } from '../projects/project-page-host';
export { BpmBudgetMeterComponent, BpmOverrunRequestComponent, BpmTaskRequestsComponent } from '../projects/project-parts';
export { ProjectTaskFunding } from '../projects/project-task-funding';
export { BpmProjectTaskPanel } from '../projects/project-task-panel';
export { ProjectTaskWindow } from '../projects/project-task-window';
export { ProjectWriteFlow } from '../projects/project-write-flow';
export type { Write } from '../projects/project-write-flow';
export { BpmProjectController } from '../projects/project.controller';
export { BpmProjectsController } from '../projects/projects.controller';
export { BpmTasksController } from '../projects/tasks.controller';
export { BpmCapChart, BpmCapGauge, BpmEntryFlow, BpmLineDetail, BpmOperationEditor, BpmPageBanner, BpmPageContext, BpmPageFrame, BpmQuickSettle, BpmRefresh, BpmState, bpmLoader, bpmQueryState, capLevelLegend, newRequestKey, nextOpenLine, overCapsOf, shiftPeriod } from '../ui';
export type { BpmPageFocus, BpmPageResult, CapRow } from '../ui';
export { BpmAmount } from '../ui/amount';
export { BpmRouterLink } from '../ui/bpm-router-link';
export { BpmCapDialog } from '../ui/cap-dialog';
export { BpmCompass } from '../ui/compass';
export { BpmDrafts } from '../ui/drafts';
export { BpmFormDraft } from '../ui/form-draft';
export { BpmModal } from '../ui/modal';
export { BpmOverflowDirective } from '../ui/overflow';
export { BpmProjectFlowsPanel } from '../ui/project-flows';
export { FUNDING, FUNDING_ACTIONS, ProjectFunding } from '../ui/project-funding';
// Les adresses des écrans standard, aussi offertes par la déclaration (chargée tôt, sans les écrans).
export { BPM_SCREEN_ROUTES, BPM_SCREEN_SECTIONS, BPM_SCREEN_WORKSPACES, BPM_CORE_LINKS, BPM_PAGE_PATH, projectLink } from './declaration';
