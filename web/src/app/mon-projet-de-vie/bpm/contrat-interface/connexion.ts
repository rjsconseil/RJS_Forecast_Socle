/** Contrat de connexion, sans import de composant ni de catalogue d’écrans. */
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
export { BpmPageContext, BpmRefresh, bpmLoader, newRequestKey } from '../ui/page-context';
export { bpmQueryState } from '../ui/query-state';
export { BpmDrafts } from '../ui/drafts';
