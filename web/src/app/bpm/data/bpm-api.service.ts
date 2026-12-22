import { Injectable, inject } from '@angular/core';
import { ChubClient, separerEntreeContexte } from '../../chub/chub-client.service';
import { CapPreview, CapAlert, CapsReview, SpendingCaps } from './bpm-caps.models';
import {
  BpmBudgetType,
  BpmCenterDetail,
  BpmCenters,
  BpmDirectives,
  BpmDue,
  BpmEvents,
  BpmHistory,
  BpmImpact,
  BpmIncomes,
  BpmProjection,
  BpmRegister,
  BpmSummary,
  EntryInput,
  EntryPreview,
  LifeGoal,
  LineDetail,
  Recurrence,
  RegisterQuery,
  SetupInput,
  SetupProfile,
  SetupResult,
  Vision,
} from './bpm-models';
import { BpmLifeManagement } from './bpm-life.models';
import { BpmBilanDetail, BpmBilans } from './bpm-bilans.models';
import { ClosingBrief, ClosingDecision, ClosingFinalized, ClosingJourney } from './bpm-closing.models';
import { BpmMeteo } from './bpm-meteo.models';
import { BpmFinancialOutlook, BpmProjectFlows, BpmReglementsParCycle } from './bpm-flow.models';
import { BpmDashboard, Closure, CostCenter, FigureEvaluation, LifeProject, Operation, PatrimoineRead } from '../../core/models';
import { BpmProjectDetail, BpmProjectInput, BpmProjectsOverview, BpmTaskInput, BpmTasksOverview, CycleCheck, ProjectAbandonPreview, ProjectOverrun, ReturnCadence, TaskBudgetRequest } from './bpm-projects.models';

/** Client des lectures communes et des commandes BPM (100 % routé via `ChubClient` — Tome 10 P3.2). */
@Injectable({ providedIn: 'root' })
export class BpmApi {
  private readonly chub = inject(ChubClient);

  // ---------- lectures ----------

  summary(period?: string) {
    return this.chub.lireDonnees<BpmSummary>('CHUB.PILOTAGE.SYNTHESE.LIRE', period ? { period } : undefined);
  }
  register(q: RegisterQuery = {}) {
    return this.chub.lireDonnees<BpmRegister>('CHUB.MOUVEMENTS.REGISTRE.LIRE', q as Record<string, unknown>);
  }
  projectFlows(q: { source: 'cycle' | 'patrimoine' | 'all'; period?: string; projectId?: string }) {
    return this.chub.lireDonnees<BpmProjectFlows>('CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE', q);
  }
  /** Règlements des projets de la vie sur les derniers cycles, séparés budget du cycle / patrimoine. */
  reglementsParCycle(cycles?: number) {
    return this.chub.lireDonnees<BpmReglementsParCycle>('CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE', cycles !== undefined ? { cycles } : undefined);
  }
  financialOutlook(horizon = 3) {
    return this.chub.lireDonnees<BpmFinancialOutlook>('CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE', { horizon });
  }
  line(id: string, period?: string) {
    return this.chub.lireDonnees<LineDetail>('CHUB.MOUVEMENTS.LIGNE.DETAIL', { id, ...(period ? { period } : {}) });
  }
  centers(q: { period?: string; direction?: 'charge' | 'income'; all?: boolean } = {}) {
    return this.chub.lireDonnees<BpmCenters>('CHUB.POSTES.SYNTHESE.LIRE', {
      period: q.period,
      direction: q.direction,
      all: q.all ? 'true' : undefined,
    });
  }
  center(ref: string, period?: string) {
    return this.chub.lireDonnees<BpmCenterDetail>('CHUB.POSTES.DETAIL.LIRE', { ref, ...(period ? { period } : {}) });
  }
  incomes(period?: string) {
    return this.chub.lireDonnees<BpmIncomes>('CHUB.MOUVEMENTS.REVENUS.LIRE', period ? { period } : undefined);
  }
  history(q: { before?: number | null; limit?: number } = {}) {
    return this.chub.lireDonnees<BpmHistory>('CHUB.MOUVEMENTS.HISTORIQUE.LIRE', q as Record<string, unknown>);
  }
  impact(period?: string) {
    return this.chub.lireDonnees<BpmImpact>('CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE', period ? { period } : undefined);
  }
  budgetType() {
    return this.chub.lireDonnees<BpmBudgetType>('CHUB.BUDGET.TYPE.LIRE');
  }
  due() {
    return this.chub.lireDonnees<BpmDue>('CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE');
  }
  events() {
    return this.chub.lireDonnees<BpmEvents>('CHUB.OBJECTIFS.PROVISIONS.LIRE');
  }
  directives() {
    return this.chub.lireDonnees<BpmDirectives>('CHUB.PILOTAGE.DIRECTIVES.LIRE');
  }
  /** Gestion du projet de vie : cycle, charges par nature, projets financés, résultats des cycles, patrimoine. */
  lifeManagement(period?: string) {
    return this.chub.lireDonnees<BpmLifeManagement>('CHUB.PILOTAGE.GESTION_VIE.LIRE', period ? { period } : undefined);
  }
  /** Projection ou simulation (paramètres facultatifs : aucune écriture). */
  projection(q: { basis?: 'savings-goal'; horizon?: number; rate?: number; inflation?: number; contribution?: number; extra?: number } = {}) {
    return this.chub.lireDonnees<BpmProjection>('CHUB.PROJECTION.CALCULER', q as Record<string, unknown>);
  }
  goals() {
    return this.chub.lireDonnees<LifeGoal[]>('CHUB.OBJECTIFS.LISTER');
  }
  recurrences(budgetId?: string) {
    return this.chub.lireDonnees<Recurrence[]>('CHUB.BUDGET.RECURRENCES.LISTER', budgetId ? { budgetId } : undefined);
  }
  setupProfile() {
    return this.chub.lireDonnees<SetupProfile>('CHUB.DEMARRAGE.PROFIL.LIRE');
  }
  costCenters() {
    return this.chub.lireDonnees<CostCenter[]>('CHUB.POSTES.CATALOGUE.LIRE');
  }

  // ---------- aperçu (aucune mutation) ----------

  previewCaps(input: Partial<EntryInput> & { replaceId?: string; settle?: boolean; recurrenceId?: string; occurrenceDate?: string }) {
    return this.chub.apercevoirDonnees<CapPreview>('CHUB.PLAFONDS.APERCU.SIMULER', input as Record<string, unknown>);
  }

  previewEntry(input: Partial<EntryInput>) {
    return this.chub.apercevoirDonnees<EntryPreview>('CHUB.MOUVEMENTS.APERCU.SIMULER', input as Record<string, unknown>);
  }

  // ---------- commandes ----------

  /** Éditeur partagé : ponctuelle → opération ; cadence → définition récurrente. */
  createEntry(input: EntryInput & { requestKey: string }) {
    const { entree, contexte } = separerEntreeContexte(input);
    return this.chub.executerDonnees<{ replayed: boolean; operation?: Operation; recurrence?: Recurrence; capAlerts?: CapAlert[] }>('CHUB.ENTREE.CREER', entree, contexte);
  }
  updateOperation(id: string, body: Record<string, unknown> & { expectedRevision: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ operation: Operation; capAlerts?: CapAlert[] }>('CHUB.OPERATION.MODIFIER', { id, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  /** `fund` : la part et le dépassement nécessaires au règlement sont accordés dans la même écriture. */
  realizeOperation(id: string, body: { expectedRevision: number; realizedAmount?: number; realizedDate?: string; accountingDate?: string; fundingSource?: 'cycle' | 'patrimoine'; fund?: boolean }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ operation: Operation; capAlerts?: CapAlert[] }>('CHUB.OPERATION.REGLER', { id, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  cancelRealization(id: string, expectedRevision: number) {
    return this.chub.executerDonnees<{ operation: Operation }>('CHUB.OPERATION.ANNULER_REGLEMENT', { id }, { expectedRevision }, { autoKey: false });
  }
  cancelOperation(id: string, expectedRevision: number, reason?: string) {
    return this.chub.executerDonnees<{ operation: Operation }>('CHUB.OPERATION.ANNULER', { id, ...(reason !== undefined ? { reason } : {}) }, { expectedRevision }, { autoKey: false });
  }
  updateRecurrence(id: string, body: Record<string, unknown> & { expectedRevision: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ recurrence: Recurrence; scope: { appliesTo: string; settledUntouched: number; settledUpdated?: string[]; settledRemoved?: string[] }; capAlerts?: CapAlert[] }>('CHUB.RECURRENCE.MODIFIER', { id, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  settleOccurrence(recurrenceId: string, body: { requestKey: string; occurrenceDate: string; realizedAmount?: number; realizedDate?: string; accountingDate?: string; fundingSource?: 'cycle' | 'patrimoine'; note?: string; fund?: boolean }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ replayed: boolean; operation: Operation; capAlerts?: CapAlert[] }>('CHUB.RECURRENCE.REGLER_ECHEANCE', { recurrenceId, ...(entree ?? {}) }, contexte);
  }
  skipOccurrence(recurrenceId: string, body: { requestKey: string; occurrenceDate: string; reason?: string }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ replayed: boolean; operation: Operation }>('CHUB.RECURRENCE.ECARTER_ECHEANCE', { recurrenceId, ...(entree ?? {}) }, contexte);
  }
  restoreOccurrence(recurrenceId: string, body: { occurrenceDate: string; expectedRevision: number; operationId?: string }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ operation: Operation }>('CHUB.RECURRENCE.RETABLIR_ECHEANCE', { recurrenceId, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  cancelRecurrence(id: string, expectedRevision: number, reason?: string, removeIn?: { from: string; to: string }) {
    return this.chub.executerDonnees<{ recurrence: Recurrence }>(
      'CHUB.RECURRENCE.ANNULER',
      { id, ...(reason !== undefined ? { reason } : {}), ...(removeIn ? { removeIn } : {}) },
      { expectedRevision },
      { autoKey: false },
    );
  }
  addCostCenter(body: { requestKey: string; label: string; direction: 'income' | 'charge' }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ replayed: boolean; costCenterId: string; costCenters: CostCenter[] }>('CHUB.POSTES.CREER', entree, contexte);
  }
  setCaps(body: { expectedRevision: number; caps: Record<string, number | null>; merge?: boolean }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<unknown>('CHUB.PLAFONDS.DEFINIR', entree, contexte, { autoKey: false });
  }

  // ---------- plafonds de dépenses : un par poste (jamais bloquants) ----------

  spendingCaps(period?: string) {
    return this.chub.lireDonnees<SpendingCaps>('CHUB.PLAFONDS.LIRE', period ? { period } : undefined);
  }
  capsReview(period?: string) {
    return this.chub.lireDonnees<CapsReview>('CHUB.PLAFONDS.REVUE.LIRE', period ? { period } : undefined);
  }
  updateVision(body: Record<string, unknown> & { expectedRevision: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ revision: number; vision: Vision }>('CHUB.VISION.MODIFIER', entree, contexte, { autoKey: false });
  }
  async saveCap(principal: SetupProfile['principal'], changes: {
    savingsTarget?: number | null; objective?: number | null; horizonYears?: number;
    annualReturnPct?: number | null; inflationPct?: number;
  }): Promise<void> {
    const { objective, ...vision } = changes;
    const wealthTarget = objective === undefined ? undefined : { expectedRevision: principal.patrimoine.revision, objective };
    if (Object.keys(vision).length) {
      await this.updateVision({ expectedRevision: principal.revision, ...vision, ...(wealthTarget && { wealthTarget }) });
    } else if (wealthTarget) {
      await this.updatePatrimoine(wealthTarget);
    }
  }
  createGoal(body: { requestKey: string; label: string; type: string; date: string; targetToday: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ replayed: boolean; goal: LifeGoal }>('CHUB.OBJECTIFS.CREER', entree, contexte);
  }
  updateGoal(id: string, body: { expectedRevision: number; label?: string; type?: string; date?: string; targetToday?: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ goal: LifeGoal }>('CHUB.OBJECTIFS.MODIFIER', { id, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  removeGoal(id: string, expectedRevision: number) {
    return this.chub.executerDonnees<{ removed: true }>('CHUB.OBJECTIFS.SUPPRIMER', { id }, { expectedRevision }, { autoKey: false });
  }
  setup(input: SetupInput) {
    const { entree, contexte } = separerEntreeContexte(input);
    return this.chub.executerDonnees<SetupResult>('CHUB.DEMARRAGE.EXECUTER', entree, contexte);
  }
  closePeriod(body: { requestKey: string; periodKey: string; expectedResultCents: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ replayed: boolean; closure: Closure }>('CHUB.CLOTURE.DIRECTE.EXECUTER', entree, contexte);
  }
  closingJourney() {
    return this.chub.lireDonnees<ClosingJourney>('CHUB.CLOTURE.PARCOURS.LIRE');
  }
  closingBrief() {
    return this.chub.lireDonnees<ClosingBrief>('CHUB.CLOTURE.RESUME_CADRE.LIRE');
  }
  closingDecision(body: ClosingDecision) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<ClosingJourney>('CHUB.CLOTURE.DECIDER', entree, contexte, { autoKey: false });
  }
  finalizeClosing(body: { requestKey: string; periodKey: string; expectedResultCents: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<ClosingFinalized>('CHUB.CLOTURE.FINALISER', entree, contexte);
  }

  // ---------- projets de la vie ----------

  projectsOverview() {
    return this.chub.lireDonnees<BpmProjectsOverview>('CHUB.PROJETS.VUE_ENSEMBLE.LIRE');
  }
  createProject(input: BpmProjectInput) {
    const { entree, contexte } = separerEntreeContexte(input);
    return this.chub.executerDonnees<{ replayed: boolean; coreProjectId: string; budgetId: string; detail: BpmProjectDetail }>('CHUB.PROJETS.CREER', entree, contexte);
  }
  createTask(input: BpmTaskInput) {
    const { entree, contexte } = separerEntreeContexte(input);
    return this.chub.executerDonnees<import('../../core/models').TaskMutationResult>('CHUB.TACHES.CREER', entree, contexte);
  }
  requestTaskBudget(budgetId: string, taskId: string, input: { requestKey: string; amount: number; note?: string }) {
    const { entree, contexte } = separerEntreeContexte(input);
    return this.chub.executerDonnees<{ request: TaskBudgetRequest }>('CHUB.TACHE.BUDGET.DEMANDER', { budgetId, taskId, ...(entree ?? {}) }, contexte);
  }
  decideTaskBudget(id: string, decision: 'approve' | 'refuse' | 'cancel', expectedRevision: number, expectedBudgetRevision?: number) {
    return this.chub.executerDonnees<{ request: TaskBudgetRequest; detail: BpmProjectDetail }>(
      'CHUB.TACHE.BUDGET.DECIDER',
      { requestId: id, decision },
      { expectedRevision, ...(expectedBudgetRevision !== undefined ? { expectedBudgetRevision } : {}) },
      { autoKey: false },
    );
  }
  projectDetail(coreProjectId: string) {
    return this.chub.lireDonnees<BpmProjectDetail>('CHUB.PROJETS.DETAIL.LIRE', { coreProjectId });
  }
  tasksOverview() {
    return this.chub.lireDonnees<BpmTasksOverview>('CHUB.TACHES.VUE_ENSEMBLE.LIRE');
  }
  adoptProject(body: { requestKey: string; coreProjectId: string; name?: string }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ budgetId: string; coreProjectId: string; detail: BpmProjectDetail }>('CHUB.PROJETS.ADOPTER_NOYAU', entree, contexte);
  }
  setTaskCost(budgetId: string, body: { expectedRevision: number; mode?: 'time-left' | 'time-spent'; hourlyRate?: number | null; essential?: boolean }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<BpmProjectDetail>('CHUB.PROJET.REGLES_COUT.MODIFIER', { budgetId, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  allocate(budgetId: string, amount: number, expectedRevision: number, fundingSource?: 'cycle' | 'patrimoine') {
    return this.chub.executerDonnees<BpmProjectDetail>(
      'CHUB.PROJET.ENVELOPPE.ALLOUER',
      { budgetId, amount, ...(fundingSource ? { fundingSource } : {}) },
      { expectedRevision },
      { autoKey: false },
    );
  }
  setTaskShare(budgetId: string, taskId: string, amount: number | null, expectedRevision: number, opts: { authorizeOverrun?: boolean; note?: string } = {}) {
    return this.chub.executerDonnees<BpmProjectDetail & { overrunCents: number }>(
      'CHUB.TACHE.PART.DEFINIR',
      { budgetId, taskId, amount, ...opts },
      { expectedRevision },
      { autoKey: false },
    );
  }
  abandonProject(budgetId: string, body: { expectedRevision: number; reason?: string }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ abandonment: ProjectAbandonPreview; detail: BpmProjectDetail }>('CHUB.PROJET.ABANDONNER', { budgetId, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  resumeProject(budgetId: string, expectedRevision: number) {
    return this.chub.executerDonnees<{ detail: BpmProjectDetail }>('CHUB.PROJET.REPRENDRE', { budgetId }, { expectedRevision }, { autoKey: false });
  }
  releaseTaskShare(budgetId: string, taskId: string, expectedRevision: number) {
    return this.chub.executerDonnees<BpmProjectDetail & { released: { releasedCents: number; shareCents: number | null; taskTitle: string } }>(
      'CHUB.TACHE.PART.LIBERER',
      { budgetId, taskId },
      { expectedRevision },
      { autoKey: false },
    );
  }
  setTaskReturn(budgetId: string, taskId: string, body: { label?: string; amount: number | null; cadence?: ReturnCadence; expectedRevision: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<BpmProjectDetail>('CHUB.TACHE.RETOUR.CONFIGURER', { budgetId, taskId, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  requestOverrun(budgetId: string, body: { requestKey: string; taskId?: string | null; reason: 'ventilation' | 'reglement'; amount: number; note?: string; approve?: boolean }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ overrunId: string; overrun: ProjectOverrun; detail: BpmProjectDetail }>('CHUB.PROJET.DEPASSEMENT.DEMANDER', { budgetId, ...(entree ?? {}) }, contexte);
  }
  decideOverrun(id: string, decision: 'approve' | 'refuse', expectedRevision: number) {
    return this.chub.executerDonnees<{ overrun: ProjectOverrun; notice?: string | null; detail: BpmProjectDetail }>(
      'CHUB.PROJET.DEPASSEMENT.DECIDER',
      { overrunId: id, decision },
      { expectedRevision },
      { autoKey: false },
    );
  }
  billOverruns(budgetId?: string) {
    return this.chub.executerDonnees<{ projects: { budgetId: string; name: string; coreProjectId: string; allocationCents: number; billedOverrunCents: number; checks: CycleCheck[] }[] }>(
      'CHUB.PROJET.DEPASSEMENTS.FACTURER',
      budgetId ? { budgetId } : undefined,
    );
  }

  // ---------- tableau de bord, chiffres, cycle et clôtures ----------

  dashboard(periodKey?: string) {
    return this.chub.lireDonnees<BpmDashboard>('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', periodKey ? { period: periodKey } : undefined);
  }
  figure(key: string, periodKey?: string) {
    return this.chub.lireDonnees<FigureEvaluation>('CHUB.PILOTAGE.CHIFFRE.LIRE', { key, ...(periodKey ? { period: periodKey } : {}) });
  }
  configureCycle(body: { anchorDay: number | null; startDate?: string | null; expectedRevision: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<BpmDashboard>('CHUB.CYCLE.CONFIGURER', entree, contexte, { autoKey: false });
  }
  closures() {
    return this.chub.lireDonnees<Closure[]>('CHUB.CLOTURES.LISTER');
  }
  openCycles() {
    return this.chub.executerDonnees<{ opened: number }>('CHUB.CYCLE.OUVRIR', undefined, undefined, { autoKey: false });
  }
  bilans() {
    return this.chub.lireDonnees<BpmBilans>('CHUB.BILANS.LISTER');
  }
  bilan(periodKey: string) {
    return this.chub.lireDonnees<BpmBilanDetail>('CHUB.BILANS.DETAIL.LIRE', { periodKey });
  }
  meteo() {
    return this.chub.lireDonnees<BpmMeteo>('CHUB.PILOTAGE.METEO.LIRE');
  }
  lifeProjects() {
    return this.chub.lireDonnees<LifeProject[]>('CHUB.PROJETS.BRANCHES_VIE.LISTER');
  }
  updatePatrimoine(body: { expectedRevision: number; openingStock?: number | null; openingDate?: string | null; objective?: number | null }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<PatrimoineRead>('CHUB.PATRIMOINE.MODIFIER', entree, contexte, { autoKey: false });
  }
}
