// Routes HTTP de BPM : chaque adresse appelle une lecture ou une commande du module, rien d'autre.
import { projectFundingSource } from '../budget/api.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

export function bpmRoutes(socle) {
  const s = socle.modules['mon-projet-de-vie'];
  const { budget, patrimoine } = socle.modules;
  const lifeBudgetId = (ctx) => s.compositionOf(socle.stateOf(ctx), socle.om.requireUser(socle.stateOf(ctx), ctx))?.budgetId;
  /** Ajoute les plafonds dépassés touchés par la dépense écrite : information, jamais un refus. */
  const withCapAlerts = (ctx, r) => {
    const x = r?.operation ?? r?.recurrence;
    if (!x) return r;
    const st = socle.stateOf(ctx);
    const project = socle.om.get(st, 'budget', x.budgetId);
    if (PREDICATS_ETATS.estBudgetDeProjet(project?.role) && projectFundingSource(x, project, st) === ETATS.source.patrimoine) return { ...r, capAlerts: [] };
    try {
      const alerts = s.reads.capAlertsFor(ctx, { date: x.accountingDate ?? x.realizedDate ?? x.date ?? x.firstDate, costCenterRef: x.costCenterRef, direction: x.direction });
      return { ...r, capAlerts: alerts };
    } catch {
      return { ...r, capAlerts: [] };
    }
  };
  const LOTS_ALERTES_PLAFOND = { lotsApres: ['periodes', 'echeances', 'postings', 'fnEnveloppes'], lotsAvant: [] };
  const LOTS_SANS_RELECTURE = { lotsApres: [] };
  const LOTS_APERCU_CYCLE = { lotsApres: ['periodes'] };
  const LOTS_OUVERTURE_CYCLE = { lotsApres: ['periodes'], lotsAvant: [] };
  const LOTS_ACTIFS = { lotsApres: ['assets'], lotsAvant: [] };
  const LOTS_TACHE = { lotsApres: ['tasks'], lotsAvant: [] };
  const LOTS_FACTURATION_DEPASSEMENTS = { lotsApres: ['periodes', 'fnEnveloppes', 'fnVentilations', 'overruns', 'sommesPeriodes', 'echeances'] };
  // Lots strictement lus par `projectDetail(ctx, coreProjectId)` pour un projet standard (`b !== null`) :
  // `vieSynthese`, `vieFinancement`, `postings`, `overruns` et `running` ne sont lus que sur le projet de vie ou le registre.
  const LOTS_APRES_PROJET_DETAIL = [
    'periodes', 'projects', 'tasks',
    'fnEnveloppes', 'fnVentilations', 'fnAbandon', 'operations',
    'echeances', 'sommesPeriodes',
  ];
  const LOTS_PROJET_DETAIL = { lotsApres: LOTS_APRES_PROJET_DETAIL, lotsAvant: [] };
  const LOTS_PROJET_DETAIL_AVEC_ENVELOPPE = { lotsApres: LOTS_APRES_PROJET_DETAIL, lotsAvant: ['fnEnveloppes', 'fnVentilations'] };
  const LOTS_PROJET_DETAIL_ABANDON = { lotsApres: LOTS_APRES_PROJET_DETAIL, lotsAvant: ['fnEnveloppes', 'fnVentilations', 'fnAbandon'] };
  const LOTS_DASHBOARD = {
    lotsApres: [
      'periodes', 'vieSynthese', 'vieFinancement', 'overruns', 'postes', 'postesTotaux',
      'projects', 'fnEnveloppes', 'fnVentilations', 'operations', 'postings',
      'monthly', 'echeances', 'sommesPeriodes', 'running',
    ],
  };
  // `vieSynthese` et `vieFinancement` : la clôture fige aussi les chiffres des projets de la vie (enveloppes, parts, réglé).
  const LOTS_CLOTURE = {
    lotsApres: [
      'periodes', 'vieSynthese', 'vieFinancement', 'overruns', 'cloture', 'cloturePoints', 'clotureImpacts',
      'bilans', 'bilansProjets', 'bilansPostes', 'bilansTotaux', 'bilansRegistre', 'allocations',
      'postes', 'postesTotaux', 'fnEnveloppes', 'fnVentilations',
      'operations', 'postings', 'monthly', 'echeances', 'sommesPeriodes', 'running',
    ],
  };
  return [
    // Horloge commune des sections : période, phase et verrou du cycle.
    ['GET', '/api/mon-projet-de-vie/cycle/clock', ({ ctx }) => s.cycleClock(ctx)],
    // Ouverture des cycles que le temps a ouverts : chacun reçoit son ID_CYCLE (sans effet si tout est enregistré).
    ['POST', '/api/mon-projet-de-vie/cycle/open', ({ ctx, body }) => s.openCycles(ctx, body ?? {}), LOTS_OUVERTURE_CYCLE],
    ['GET', '/api/mon-projet-de-vie/dashboard', ({ ctx, query }) => s.dashboard(ctx, { periodKey: query.get('period') || undefined })],
    ['GET', '/api/mon-projet-de-vie/figures/:key', ({ ctx, params, query }) => s.figure(ctx, params.key, { periodKey: query.get('period') || undefined })],
    ['GET', '/api/mon-projet-de-vie/summary', ({ ctx, query }) => s.reads.summary(ctx, { periodKey: query.get('period') || undefined })],
    ['GET', '/api/mon-projet-de-vie/register', ({ ctx, query }) => s.reads.register(ctx, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/project-flows', ({ ctx, query }) => s.reads.projectFlows(ctx, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/reglements-par-cycle', ({ ctx, query }) => s.reglementsParCycle(ctx, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/financial-outlook', ({ ctx, query }) => s.reads.financialOutlook(ctx, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/lines/:id', ({ ctx, params, query }) => s.reads.lineDetail(ctx, params.id, { periodKey: query.get('period') || undefined })],
    ['GET', '/api/mon-projet-de-vie/centers', ({ ctx, query }) => s.reads.centers(ctx, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/centers/:ref', ({ ctx, params, query }) => s.reads.centerDetail(ctx, params.ref, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/incomes', ({ ctx, query }) => s.reads.incomes(ctx, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/history', ({ ctx, query }) => s.reads.history(ctx, { before: query.get('before') ?? undefined, limit: query.get('limit') ?? undefined, future: query.get('future') ?? undefined })],
    ['GET', '/api/mon-projet-de-vie/impact', ({ ctx, query }) => s.reads.impact(ctx, { period: query.get('period') || undefined })],
    ['GET', '/api/mon-projet-de-vie/budget-type', ({ ctx }) => s.reads.budgetType(ctx)],
    ['GET', '/api/mon-projet-de-vie/due', ({ ctx }) => s.reads.due(ctx)],
    ['GET', '/api/mon-projet-de-vie/events', ({ ctx, query }) => s.reads.events(ctx, { periodKey: query.get('period') || undefined })],
    ['GET', '/api/mon-projet-de-vie/directives', ({ ctx, query }) => s.reads.directives(ctx, { periodKey: query.get('period') || undefined })],
    ['GET', '/api/mon-projet-de-vie/projection', ({ ctx, query }) => s.reads.projection(ctx, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/life-management', ({ ctx, query }) => s.life.lifeManagement(ctx, { periodKey: query.get('period') || undefined })],
    ['POST', '/api/mon-projet-de-vie/caps/preview', ({ ctx, body }) => s.reads.previewCaps(ctx, body), LOTS_APERCU_CYCLE],
    ['POST', '/api/mon-projet-de-vie/operations/preview', ({ ctx, body }) => s.reads.previewEntry(ctx, body), LOTS_APERCU_CYCLE],
    ['POST', '/api/mon-projet-de-vie/operations/import/preview', ({ ctx, body }) => s.importBancaire.preview(ctx, body), LOTS_SANS_RELECTURE],
    ['POST', '/api/mon-projet-de-vie/operations/import', ({ ctx, body }) => s.importBancaire.execute(ctx, body), LOTS_ALERTES_PLAFOND],
    ['PUT', '/api/mon-projet-de-vie/vision', ({ ctx, body }) => s.updateVision(ctx, body), LOTS_SANS_RELECTURE],
    ['GET', '/api/mon-projet-de-vie/goals', ({ ctx }) => s.goals(ctx)],
    ['POST', '/api/mon-projet-de-vie/goals', ({ ctx, body }) => s.createGoal(ctx, body), LOTS_SANS_RELECTURE],
    ['PUT', '/api/mon-projet-de-vie/goals/:id', ({ ctx, params, body }) => s.updateGoal(ctx, params.id, body), LOTS_SANS_RELECTURE],
    ['POST', '/api/mon-projet-de-vie/goals/:id/remove', ({ ctx, params, body }) => s.removeGoal(ctx, params.id, body), LOTS_SANS_RELECTURE],
    ['GET', '/api/mon-projet-de-vie/setup', ({ ctx }) => s.setupProfile(ctx)],
    ['POST', '/api/mon-projet-de-vie/setup', ({ ctx, body }) => s.setupProject(ctx, body), LOTS_SANS_RELECTURE],
    ['GET', '/api/mon-projet-de-vie/recurrences', ({ ctx, query }) => budget.recurrences(ctx, { budgetId: query.get('budgetId') || undefined })],
    ['PUT', '/api/mon-projet-de-vie/recurrences/:id', async ({ ctx, params, body }) => withCapAlerts(ctx, await budget.updateRecurrence(ctx, params.id, body)), LOTS_ALERTES_PLAFOND],
    ['POST', '/api/mon-projet-de-vie/recurrences/:id/settle', async ({ ctx, params, body }) => withCapAlerts(ctx, await budget.settleOccurrence(ctx, params.id, body)), LOTS_ALERTES_PLAFOND],
    // Une échéance qui n'aura pas lieu s'écarte (et se rétablit) ; une définition saisie par erreur se supprime.
    ['POST', '/api/mon-projet-de-vie/recurrences/:id/skip', ({ ctx, params, body }) => budget.skipOccurrence(ctx, params.id, body), LOTS_SANS_RELECTURE],
    ['POST', '/api/mon-projet-de-vie/recurrences/:id/restore', ({ ctx, params, body }) => budget.restoreOccurrence(ctx, params.id, body), LOTS_SANS_RELECTURE],
    ['POST', '/api/mon-projet-de-vie/recurrences/:id/cancel', ({ ctx, params, body }) => budget.cancelRecurrence(ctx, params.id, body), LOTS_SANS_RELECTURE],
    ['PUT', '/api/mon-projet-de-vie/operations/:id', async ({ ctx, params, body }) => withCapAlerts(ctx, await budget.updateOperation(ctx, params.id, body)), LOTS_ALERTES_PLAFOND],
    ['POST', '/api/mon-projet-de-vie/operations/:id/cancel-realization', ({ ctx, params, body }) => budget.cancelRealization(ctx, params.id, body), LOTS_SANS_RELECTURE],
    ['POST', '/api/mon-projet-de-vie/operations/:id/cancel', ({ ctx, params, body }) => budget.cancelOperation(ctx, params.id, body), LOTS_SANS_RELECTURE],
    ['PUT', '/api/mon-projet-de-vie/caps', ({ ctx, body }) => budget.setCaps(ctx, lifeBudgetId(ctx), body), LOTS_SANS_RELECTURE],
    // Plafonds de dépenses : centres de coût et catégories personnalisées (jamais bloquants).
    ['GET', '/api/mon-projet-de-vie/spending-caps', ({ ctx, query }) => s.reads.spendingCaps(ctx, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/caps-review', ({ ctx, query }) => s.reads.capsReview(ctx, Object.fromEntries(query))],
    ['GET', '/api/mon-projet-de-vie/periods', ({ ctx, query }) => s.periods(ctx, { before: query.get('before') ?? undefined, limit: query.get('limit') ?? undefined })],
    ['GET', '/api/mon-projet-de-vie/periods/by-date', ({ ctx, query }) => s.periodOfDate(ctx, query.get('date'))],
    ['GET', '/api/mon-projet-de-vie/closures/preview', ({ ctx, query }) => s.closingPreview(ctx, query.get('period'))],
    ['GET', '/api/mon-projet-de-vie/preparation', ({ ctx }) => s.preparation(ctx)],
    ['POST', '/api/mon-projet-de-vie/prepare', ({ ctx, body }) => s.prepareComposition(ctx, body), LOTS_SANS_RELECTURE],
    ['PUT', '/api/mon-projet-de-vie/cycle', ({ ctx, body }) => s.configureCycle(ctx, body), LOTS_DASHBOARD],
    ['GET', '/api/mon-projet-de-vie/closures', ({ ctx }) => s.closures(ctx)],
    ['GET', '/api/mon-projet-de-vie/bilans', ({ ctx }) => s.bilans.list(ctx)],
    ['GET', '/api/mon-projet-de-vie/meteo', ({ ctx }) => s.meteo.report(ctx)],
    ['GET', '/api/mon-projet-de-vie/bilans/:periodKey', ({ ctx, params }) => s.bilans.detail(ctx, params.periodKey)],
    ['POST', '/api/mon-projet-de-vie/closures', ({ ctx, body }) => s.closePeriod(ctx, body), LOTS_CLOTURE],
    // Parcours de clôture (page « Clôture du cycle ») : suivi des points, décisions, clôture qui lance le cycle suivant.
    ['GET', '/api/mon-projet-de-vie/closing', ({ ctx }) => s.closingJourney(ctx)],
    // Résumé pour le cadre des pages : mode clôture et points qui viennent de se clore.
    ['GET', '/api/mon-projet-de-vie/closing/brief', ({ ctx }) => s.closingBrief(ctx)],
    ['POST', '/api/mon-projet-de-vie/closing/decisions', ({ ctx, body }) => s.closingDecision(ctx, body), LOTS_CLOTURE],
    ['POST', '/api/mon-projet-de-vie/closing/finalize', ({ ctx, body }) => s.finalizeClosing(ctx, body), LOTS_CLOTURE],
    ['GET', '/api/mon-projet-de-vie/life-projects', ({ ctx }) => s.lifeProjects(ctx)],
    // Projets et tâches du budget de vie (les projets et tâches sont ceux du noyau ; BPM porte leurs budgets).
    ['GET', '/api/mon-projet-de-vie/projects', ({ ctx }) => s.projects.overview(ctx)],
    ['POST', '/api/mon-projet-de-vie/projects', ({ ctx, body }) => s.projects.createProject(ctx, body), LOTS_PROJET_DETAIL],
    ['POST', '/api/mon-projet-de-vie/projects/adopt', ({ ctx, body }) => s.projects.adoptProject(ctx, body), LOTS_PROJET_DETAIL],
    ['GET', '/api/mon-projet-de-vie/projects/:id', ({ ctx, params }) => s.projects.projectDetail(ctx, params.id)],
    ['GET', '/api/mon-projet-de-vie/tasks', ({ ctx }) => s.projects.tasksOverview(ctx)],
    ['POST', '/api/mon-projet-de-vie/tasks', ({ ctx, body }) => s.projects.createTask(ctx, body), LOTS_TACHE],
    ['POST', '/api/mon-projet-de-vie/project-budgets/:id/requests/:taskId', ({ ctx, params, body }) => s.projects.requestTaskBudget(ctx, params.id, params.taskId, body), LOTS_SANS_RELECTURE],
    ['POST', '/api/mon-projet-de-vie/task-budget-requests/:id/decision', ({ ctx, params, body }) => s.projects.decideTaskBudget(ctx, params.id, body), LOTS_PROJET_DETAIL_AVEC_ENVELOPPE],
    ['PUT', '/api/mon-projet-de-vie/project-budgets/:id/allocation', ({ ctx, params, body }) => s.projects.allocate(ctx, params.id, body), LOTS_PROJET_DETAIL_AVEC_ENVELOPPE],
    ['PUT', '/api/mon-projet-de-vie/project-budgets/:id/task-cost', ({ ctx, params, body }) => s.projects.setTaskCost(ctx, params.id, body), LOTS_PROJET_DETAIL],
    ['PUT', '/api/mon-projet-de-vie/project-budgets/:id/shares/:taskId', ({ ctx, params, body }) => s.projects.setTaskShare(ctx, params.id, params.taskId, body), LOTS_PROJET_DETAIL_AVEC_ENVELOPPE],
    ['POST', '/api/mon-projet-de-vie/project-budgets/:id/shares/:taskId/release', ({ ctx, params, body }) => s.projects.releaseTaskShare(ctx, params.id, params.taskId, body), LOTS_PROJET_DETAIL_AVEC_ENVELOPPE],
    ['PUT', '/api/mon-projet-de-vie/project-budgets/:id/returns/:taskId', ({ ctx, params, body }) => s.projects.setTaskReturn(ctx, params.id, params.taskId, body), LOTS_PROJET_DETAIL],
    ['POST', '/api/mon-projet-de-vie/project-budgets/:id/overruns', ({ ctx, params, body }) => s.projects.requestOverrun(ctx, params.id, body), LOTS_PROJET_DETAIL],
    // Abandonner un projet de la vie rend son enveloppe non consommée au budget de vie ; le reprendre le rouvre.
    ['POST', '/api/mon-projet-de-vie/project-budgets/:id/abandon', ({ ctx, params, body }) => s.projects.abandonProject(ctx, params.id, body), LOTS_PROJET_DETAIL_ABANDON],
    ['POST', '/api/mon-projet-de-vie/project-budgets/:id/resume', ({ ctx, params, body }) => s.projects.resumeProject(ctx, params.id, body), LOTS_PROJET_DETAIL],
    ['POST', '/api/mon-projet-de-vie/overruns/bill', ({ ctx, body }) => s.projects.billOverruns(ctx, body), LOTS_FACTURATION_DEPASSEMENTS],
    ['POST', '/api/mon-projet-de-vie/overruns/:id/decision', ({ ctx, params, body }) => s.projects.decideOverrun(ctx, params.id, body), LOTS_PROJET_DETAIL],
    ['POST', '/api/mon-projet-de-vie/life-projects', ({ ctx, body }) => s.createLifeProject(ctx, body), LOTS_SANS_RELECTURE],
    ['GET', '/api/mon-projet-de-vie/cost-centers', ({ ctx }) => budget.costCenters(ctx)],
    ['POST', '/api/mon-projet-de-vie/cost-centers', ({ ctx, body }) => budget.addCustomCostCenter(ctx, body), LOTS_SANS_RELECTURE],
    // Éditeur partagé : ponctuelle ou récurrente ; Budget du projet de vie par défaut, ou une branche du user.
    ['POST', '/api/mon-projet-de-vie/operations', async ({ ctx, body }) => withCapAlerts(ctx, await budget.createEntry(ctx, { ...body, budgetId: body?.budgetId || lifeBudgetId(ctx) })), LOTS_ALERTES_PLAFOND],
    ['POST', '/api/mon-projet-de-vie/operations/:id/realize', async ({ ctx, params, body }) => withCapAlerts(ctx, await budget.realizeOperation(ctx, params.id, body)), LOTS_ALERTES_PLAFOND],
    ['PUT', '/api/mon-projet-de-vie/patrimoine', ({ ctx, body }) => patrimoine.updatePatrimoine(ctx, s.compositionOf(socle.stateOf(ctx), socle.om.requireUser(socle.stateOf(ctx), ctx))?.patrimoineId, body), { lotsApres: ['wealth', 'running'] }],
    ['GET', '/api/mon-projet-de-vie/patrimoine/detail', ({ ctx }) => s.wealthDetail(ctx)],
    ['GET', '/api/mon-projet-de-vie/patrimoine/assets', ({ ctx }) => s.assets(ctx)],
    ['GET', '/api/mon-projet-de-vie/patrimoine/assets/:id', ({ ctx, params }) => s.readAsset(ctx, params.id)],
    ['POST', '/api/mon-projet-de-vie/patrimoine/assets', ({ ctx, body }) => s.createAsset(ctx, body), LOTS_ACTIFS],
    ['PUT', '/api/mon-projet-de-vie/patrimoine/assets/:id', ({ ctx, params, body }) => s.updateAsset(ctx, params.id, body), LOTS_ACTIFS],
    ['POST', '/api/mon-projet-de-vie/patrimoine/assets/:id/revalue', ({ ctx, params, body }) => s.revalueAsset(ctx, params.id, body), LOTS_ACTIFS],
    ['POST', '/api/mon-projet-de-vie/patrimoine/assets/:id/dispose', ({ ctx, params, body }) => s.disposeAsset(ctx, params.id, body), LOTS_ACTIFS],
  ];
}
