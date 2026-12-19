// Règles pures des réservations des projets de la vie : régime, sources, vues et chiffres d'un projet.
// Aucune écriture ici ; les commandes vivent dans funding.mjs, qui réexporte tout ce fichier.
import { DomainError, fail } from '../../socle/errors.mjs';
import { booleen } from '../../socle/validation.mjs';
import { CADENCES } from './recurrence.mjs';
import { objectsWith } from '../../socle/indexes.mjs';
import { lectureEnVigueur } from '../../socle/data/lectures.mjs';
import { listeSysteme } from '../../socle/listes-systeme.mjs';
import { centsTexte, date } from '../../socle/format-chiffres.mjs';

/** Centimes → « 1 234,50 € » et AAAA-MM-JJ → date, selon les formats réglés pour tout le site. */
export const fmt = (cents) => centsTexte(cents);
export const frDate = (d) => date(d);
export const sum = (list, f = (x) => x) => list.reduce((s, x) => s + (f(x) ?? 0), 0);

export const OVERRUN_REASONS = { ventilation: 'Part de budget d’une tâche', reglement: 'Règlement d’une dépense' };
export const OVERRUN_STATUS = {
  pending: 'En attente de la décision du budget de vie',
  approved: 'Autorisé · moyens réservés, sans dépense',
  refused: 'Refusé par le budget de vie',
  billed: 'Consolidé dans l’enveloppe, sans dépense',
  cancelled: 'Annulé · projet abandonné',
};
/** Choix « projet essentiel » (classement des dépenses du budget) : un booléen, non essentiel par défaut. */
export const essentielDe = (value) => booleen('essential', value, { message: 'Le choix « essentiel » est oui ou non.' });
export const RETURN_CADENCES = ['once', ...CADENCES];


/** Projet standard financé par le budget de vie : un montant lui est attribué (régime des charges de projet). */
// Montant et date typés par la base (bigint, date) : leur seule présence suffit (FUNC_MP_projet_en_regime en SQL).
export const inRegime = (b) => b?.role === 'standard' && b.allocationCents != null && b.allocationDate != null;
/**
 * Source de financement d'un projet de la vie [P] (docs/COMPTABILITE-PROJET-DE-VIE.md) :
 * - « cycle » (par défaut) : ses dépenses validées comptent dans le cycle budgétaire où elles sont réglées ;
 * - « patrimoine » : projet hors cycle (long, coûteux, hors budget du cycle) ; ses dépenses validées sont
 *   prélevées directement sur le patrimoine, à leur date réelle, sans entrer dans aucun cycle.
 */
export const FUNDING_SOURCES = ['cycle', 'patrimoine'];
export const fundingSourceOf = (b) => (b?.fundingSource === 'patrimoine' ? 'patrimoine' : 'cycle');
/** Source et date d'imputation figées sur le flux ; repli pour les données historiques. */
export const projectFundingSource = (o, b) => {
  const source = o?.fundingSource ?? o?.plannedFundingSource;
  return FUNDING_SOURCES.includes(source) ? source : fundingSourceOf(b);
};
export const projectAccountingDate = (o) => o.accountingDate ?? o.realizedDate;
export const countsInCycle = (b) => inRegime(b) && fundingSourceOf(b) === 'cycle';
export const drawsOnPatrimoine = (b) => inRegime(b) && fundingSourceOf(b) === 'patrimoine';
export const standardOfProject = (state, coreProjectId) => objectsWith(state.budgets, 'coreProjectId', coreProjectId).find((b) => b.role === 'standard') ?? null;
export const linkedProjectBudgets = (state, lifeBudgetId) => objectsWith(state.budgets, 'parentBudgetId', lifeBudgetId).filter((b) =>
  b.role === 'standard' && b.userId === state.budgets[lifeBudgetId]?.userId);
export const sharesOf = (b) => b.taskSharesCents ?? {};
export const returnsOf = (b) => b.taskReturns ?? {};
export const overrunsOf = (state, budgetId) => objectsWith(state.projectOverruns, 'budgetId', budgetId);
export const requestsOf = (state, budgetId) => objectsWith(state.taskBudgetRequests, 'budgetId', budgetId);
export const openRequest = (x) => ['pending', 'awaiting-life'].includes(x.status);
export const REQUEST_STATUS = listeSysteme('demandes.statut');

/** Projet abandonné : son enveloppe est ramenée à ce qu'il a réglé, il ne reçoit plus d'écriture tant qu'il n'est pas repris. */
export const isAbandoned = (b) => !!b?.abandonedAt;
export function abandonedRefusal(b) {
  fail('FORBIDDEN_BY_RULE', `Le projet « ${b.name} » est abandonné : reprenez-le avant d’y saisir une dépense ou de modifier son financement.`, { budgetId: b.id, reason: 'abandoned' });
}

export function requestView(state, x) {
  const b = state.budgets[x.budgetId];
  return { ...x, statusLabel: REQUEST_STATUS[x.status], taskTitle: state.tasks[x.taskId]?.title ?? '', budgetName: b?.name ?? '', coreProjectId: b?.coreProjectId ?? null, grantedCents: sharesOf(b ?? {})[x.taskId] ?? null };
}

/** Charge d'un projet validée comme réglée pour ses besoins, depuis l'attribution : comptée dans le budget de vie. */
export const isValidatedCharge = (o, b) => inRegime(b) && o.budgetId === b.id && o.direction === 'charge' && o.status === 'realized' && projectAccountingDate(o) >= b.allocationDate;
/**
 * Remboursement d'un projet financé [P] : entrée reçue sur le budget du projet depuis l'attribution (prestation annulée,
 * avoir…). Il se déduit des charges réglées du projet, de sa tâche et de ce que le projet coûte au budget de vie, à sa date réelle.
 */
export const isValidatedRefund = (o, b) => inRegime(b) && o.budgetId === b.id && o.direction === 'income' && o.status === 'realized' && projectAccountingDate(o) >= b.allocationDate;
/** Un gain peut être validé avant l'enveloppe. Le marqueur est posé à l'écriture, sans reprendre l'historique. */
export const isValidatedMove = (o, b) => isValidatedCharge(o, b) || isValidatedRefund(o, b) ||
  (b?.role === 'standard' && o.budgetId === b.id && o.status === 'realized' && o.direction === 'income' && o.independentIncome === true);
/** Dépenses moins entrées pour les agrégats de coût des projets. */
export const projectMoveCents = (o, b) => isValidatedMove(o, b) ? (o.direction === 'income' ? -o.realizedAmountCents : o.realizedAmountCents) : 0;

export function overrunView(state, x) {
  const b = state.budgets[x.budgetId];
  return {
    ...x,
    statusLabel: OVERRUN_STATUS[x.status],
    reasonLabel: OVERRUN_REASONS[x.reason],
    taskTitle: x.taskId ? state.tasks[x.taskId]?.title ?? null : null,
    budgetName: b?.name ?? null,
    coreProjectId: b?.coreProjectId ?? null,
  };
}

/** Identifiant de l'enveloppe FN_ rattachée au projet noyau d'un budget standard, ou null. */
export const envelopeIdOf = (state, b) => (b?.coreProjectId ? objectsWith(state.coreProjects, 'id', b.coreProjectId)[0]?.envelopeId ?? null : null);

/**
 * Chiffres de financement d'un projet standard (centimes) : attribué, dépassements, parts, engagé, réglé validé, reste.
 * Calculés par PostgreSQL via le moteur générique FN_ (`PROC_FN_enveloppes`, lecture `fnEnveloppes`) dès que le projet
 * porte son enveloppe `FN_envelopes` (avec repli sur `financement` uniquement hors enveloppe) ; le site assemble seulement.
 * Le réglé de la période du cycle est ajouté par l'application, qui porte le cycle.
 */
export function fundingFigures(state, b) {
  const envId = envelopeIdOf(state, b);
  const useFn = Boolean(envId);
  const f = useFn ? lectureEnVigueur(state, 'fnEnveloppes').get(envId) : lectureEnVigueur(state, 'financement').get(b.id);
  if (!f) throw new DomainError('LOTS_ABSENTS', `Le financement du projet ${b.id} n'a pas été calculé par la base pour cet état.`, { lecture: useFn ? 'fnEnveloppes' : 'financement', budgetId: b.id, envelopeId: envId });
  const pending = overrunsOf(state, b.id).find((x) => x.status === 'pending') ?? null;
  // Par tâche : engagé et réglé depuis l'attribution (tâches qui ont des charges), réglé avant l'attribution.
  const byTask = {};
  const beforeByTask = {};
  if (useFn) {
    for (const t of lectureEnVigueur(state, 'fnVentilations').par('envelopeId', envId)) {
      if (t.hasCharges) byTask[t.requesterId] = { engagedCents: t.engagedCents, paidCents: t.paidCents, unbounded: t.unbounded };
      if (t.hasPaidBefore) beforeByTask[t.requesterId] = t.paidBeforeCents;
    }
  } else {
    for (const t of lectureEnVigueur(state, 'financementTaches').par('budgetId', b.id)) {
      if (t.hasCharges) byTask[t.taskId] = { engagedCents: t.engagedCents, paidCents: t.paidCents, unbounded: t.unbounded };
      if (t.hasPaidBefore) beforeByTask[t.taskId] = t.paidBeforeCents;
    }
  }
  const fig = {
    fundingSource: f.fundingSource,
    fundingSourceLocked: f.fundingSourceLocked,
    budgetId: b.id,
    envelopeId: envId,
    /** Paramètre différenciant : `standard` (projet de la vie financé) ou `life` (projet de vie, non standard). */
    kind: 'standard',
    nonStandard: false,
    name: b.name,
    coreProjectId: b.coreProjectId,
    parentBudgetId: b.parentBudgetId,
    revision: b.revision,
    regime: f.regime,
    taskFundingRequired: !!b.taskFundingRequired,
    /** Projet essentiel (classement du budget : dépense essentielle ou non) ; non essentiel par défaut. */
    essential: b.essential === true,
    allocationCents: f.allocationCents,
    allocationDate: f.allocationDate,
    /** Montant attribué hors dépassements déjà facturés (ligne « Budget attribué » du budget de vie). */
    initialAllocationCents: f.initialAllocationCents,
    approvedOverrunCents: f.approvedOverrunCents,
    billedOverrunCents: f.billedOverrunCents,
    pendingOverrun: pending ? overrunView(state, pending) : null,
    ceilingCents: f.ceilingCents,
    sharesCents: f.sharesCents,
    availableCents: f.availableCents,
    engagedCents: f.engagedCents,
    paidCents: f.paidCents,
    remainingCents: f.remainingCents,
    toPayCents: f.toPayCents,
    uncommittedCents: f.uncommittedCents,
    pendingRequestsCents: f.pendingRequestsCents,
    paidBeforeAllocationCents: f.paidBeforeAllocationCents,
    unsharedChargesCents: f.unsharedChargesCents,
    state: f.state,
    deficit: f.deficit,
    nextBillingDate: f.nextBillingDate,
    byTask,
    beforeByTask,
    shares: { ...sharesOf(b) },
    returns: returnsOf(b),
    abandoned: isAbandoned(b) ? { at: b.abandonedAt, reason: b.abandonReason ?? null, ...(b.abandonment ?? {}) } : null,
    // Calcul du budget restant des tâches [P], choisi par projet : selon le temps restant (part × temps restant / temps
    // prévu) ou selon le temps consommé (taux horaire du projet × heures passées sur la tâche).
    taskCost: taskCostOf(b),
    life: null,
  };
  // Gardes des commandes et contrôles du projet (calculés par la base) : dépassements du plafond, enveloppes minimales,
  // après facturation et après abandon, enveloppe à garder. Hors des réponses de l'API (propriété non énumérable).
  Object.defineProperty(fig, 'guards', {
    value: Object.freeze({
      sharesOverCeilingCents: f.sharesOverCeilingCents,
      paidOverCeilingCents: f.paidOverCeilingCents,
      minAllocationForSharesCents: f.minAllocationForSharesCents,
      minAllocationForPaidCents: f.minAllocationForPaidCents,
      allocationAfterBillingCents: f.allocationAfterBillingCents,
      allocationAfterAbandonCents: f.allocationAfterAbandonCents,
      releasedByAbandonCents: f.releasedByAbandonCents,
      // Contrôles du projet : enveloppe non répartie, enveloppe à garder, reste rendable, tâches toutes terminées.
      gapCents: f.gapCents,
      keepCents: f.keepCents,
      giveBackCents: f.giveBackCents,
      allTasksDone: useFn ? f.allSubItemsDone : f.allTasksDone,
    }),
  });
  return fig;
}

/**
 * Un règlement validé sur l'enveloppe d'un projet, relu par la base juste après son écriture (lecture
 * `fnReglements`, procédure PROC_FN_reglements) : réglé de sa tâche avec et sans lui, part nécessaire,
 * dépassements de la part et du plafond.
 */
export function reglementDe(state, operationId) {
  const fnRow = lectureEnVigueur(state, 'fnReglements').get(operationId);
  if (fnRow) {
    return {
      ...fnRow,
      taskPaidCents: fnRow.itemPaidCents,
      taskPaidOthersCents: fnRow.itemPaidOthersCents,
      projectPaidCents: fnRow.envelopePaidCents,
      projectPaidOthersCents: fnRow.envelopePaidOthersCents,
    };
  }
  const r = lectureEnVigueur(state, 'financementReglements').get(operationId);
  if (!r) throw new DomainError('LOTS_ABSENTS', `Le règlement ${operationId} n'a pas été relu par la base pour cet état.`, { lecture: 'fnReglements', operationId });
  return r;
}

/** Modes de calcul du budget restant d'une tâche : selon le temps restant (par défaut) ou selon le temps consommé. */
export const TASK_COST_MODES = ['time-left', 'time-spent'];
/** Réglage du projet pour le budget restant de ses tâches : mode et taux horaire (en centimes par heure, ou null). */
export const taskCostOf = (b) => ({ mode: TASK_COST_MODES.includes(b?.taskCostMode) ? b.taskCostMode : 'time-left', hourlyRateCents: b?.hourlyRateCents ?? null });
