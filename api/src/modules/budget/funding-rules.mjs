// Règles pures des réservations des projets de la vie : régime, sources, vues et chiffres d'un projet.
// Source de vérité unique (Jalon F5) : zone Financement (`FN_envelopes`, `FN_envelope_overruns`,
// `FN_envelope_requests`, `FN_envelope_returns`), `MP_core_projects.envelopeId` et `MP_tasks.allocatedShareCents`.
// Aucune écriture ici ; les commandes vivent dans funding-commands.mjs / funding-project.mjs.
import { DomainError, fail } from '../../../../m_moteur/api/m_errors.mjs';
import { booleen } from '../../../../m_moteur/api/m_validation.mjs';
import { objectsWith } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { lectureEnVigueur } from '../../../../m_moteur/api/m_readings/m_readings.mjs';
import { listeSysteme } from '../../../../m_moteur/api/m_settings/m_system_lists.mjs';
import { centsTexte, date } from '../../../../m_moteur/api/m_settings/m_number_format.mjs';
import { codesDe, ETATS, PREDICATS_ETATS, valeursDeGroupe } from '../../../../shared/produit/etats.mjs';
import { projectEnvelopeIdOf, taskAllocatedShareCentsOf } from '../core/api.mjs';
import { envelopeRulesOf, isOpenRequest, isOverrunPending } from '../financement/api.mjs';
import { effectiveOperationFundingSourceOf, operationAccountingDateOf } from './lines.mjs';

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
export const RETURN_CADENCES = codesDe('cadenceRetour');
export const FUNDING_SOURCES = valeursDeGroupe('M_envelopes', 'fundingSource', 'seule');
export const TASK_COST_MODES = codesDe('modeCoutTache');
export const REQUEST_STATUS = listeSysteme('demandes.statut');

/** Budget standard rattaché à un projet du noyau, ou null. */
export const standardOfProject = (state, coreProjectId) => objectsWith(state.budgets, 'coreProjectId', coreProjectId).find((b) => PREDICATS_ETATS.estBudgetDeProjet(b.role)) ?? null;

/** Budgets standards rattachés à un budget de vie. */
export const linkedProjectBudgets = (state, lifeBudgetId) => {
  const life = objectsWith(state.budgets, 'id', lifeBudgetId)[0];
  return objectsWith(state.budgets, 'parentBudgetId', lifeBudgetId).filter((b) => PREDICATS_ETATS.estBudgetDeProjet(b.role) && b.userId === life?.userId);
};

/** Identifiant de l'enveloppe `FN_envelopes` rattachée au projet noyau d'un budget standard, ou null. */
export const envelopeIdOf = (state, b) => (b?.coreProjectId ? projectEnvelopeIdOf(objectsWith(state.coreProjects, 'id', b.coreProjectId)[0]) : null);

/** Enveloppe `FN_envelopes` rattachée au projet noyau d'un budget standard, ou null. */
export const envelopeOf = (state, b) => {
  const id = envelopeIdOf(state, b);
  return id ? objectsWith(state.envelopes, 'id', id)[0] ?? null : null;
};

/** Budget standard rattaché à une enveloppe `FN_envelopes` (`targetType = 'coreProject'`), ou null. */
export const budgetOfEnvelope = (state, envelopeId) => {
  if (!envelopeId) return null;
  const p = objectsWith(state.coreProjects, 'envelopeId', envelopeId)[0] ?? null;
  return p ? standardOfProject(state, p.id) : null;
};

/** Date d'attribution de l'enveloppe d'un budget standard, ou null. */
export const allocationDateOf = (state, b) => envelopeOf(state, b)?.allocationDate ?? null;

/** Projet en mode financement par tâche (`FN_envelope_rules.taskFundingRequired`). */
export const taskFundingRequiredOf = (state, b) => envelopeRulesOf(envelopeOf(state, b)).taskFundingRequired;

/** Projet marqué essentiel (`FN_envelope_rules.essential`). */
export const essentialOf = (state, b) => envelopeRulesOf(envelopeOf(state, b)).essential;

/** Projet standard financé par le budget de vie : son enveloppe a reçu un montant et une date d'attribution. */
export const inRegime = (b, state = null) => {
  if (!PREDICATS_ETATS.estBudgetDeProjet(b?.role)) return false;
  const e = state ? envelopeOf(state, b) : b;
  const cents = e && 'amountCents' in e ? e.amountCents : e?.allocationCents;
  return cents != null && e?.allocationDate != null;
};

/**
 * Source de financement d'un projet de la vie [P] (docs/COMPTABILITE-PROJET-DE-VIE.md) :
 * - « cycle » (par défaut) : ses dépenses validées comptent dans le cycle budgétaire où elles sont réglées ;
 * - « patrimoine » : projet hors cycle ; ses dépenses validées sont prélevées directement sur le patrimoine.
 */
export const fundingSourceOf = (b, state = null) => {
  const src = state ? envelopeOf(state, b)?.fundingSource : b?.fundingSource;
  return src === ETATS.source.patrimoine ? ETATS.source.patrimoine : ETATS.source.cycle;
};

/** Source et date d'imputation figées sur le flux ; repli sur l'enveloppe du projet. */
export const projectFundingSource = (o, b, state = null) => {
  const source = effectiveOperationFundingSourceOf(o);
  return FUNDING_SOURCES.includes(source) ? source : fundingSourceOf(b, state);
};
export const projectAccountingDate = (o) => operationAccountingDateOf(o);
export const countsInCycle = (b, state = null) => inRegime(b, state) && fundingSourceOf(b, state) === ETATS.source.cycle;
export const drawsOnPatrimoine = (b, state = null) => inRegime(b, state) && fundingSourceOf(b, state) === ETATS.source.patrimoine;

/** Carte `{ [taskId]: allocatedShareCents }` lue relationnellement depuis `MP_tasks` (zéro JSONB). */
export function sharesOf(state, b) {
  if (!b?.coreProjectId) return {};
  const out = {};
  for (const t of objectsWith(state.tasks, 'projectId', b.coreProjectId)) {
    const share = taskAllocatedShareCentsOf(t);
    if (share != null) out[t.id] = share;
  }
  return out;
}

/** Carte `{ [taskId]: retour }` lue relationnellement depuis `FN_envelope_returns` (actifs uniquement, zéro JSONB). */
export function returnsOf(state, b) {
  const envId = envelopeIdOf(state, b);
  if (!envId) return {};
  const out = {};
  for (const r of objectsWith(state.envelopeReturns, 'envelopeId', envId)) {
    if (r.sourceType !== 'task' || r.cancelledAt) continue;
    out[r.sourceId] = {
      id: r.id,
      label: r.label,
      amountCents: r.amountCents,
      cadence: r.cadence,
      entryId: r.createdEntryId ?? null,
      entryKind: r.createdEntryType ?? null,
      triggeredAt: r.triggeredAt ?? null,
    };
  }
  return out;
}

/** Dépassements `FN_envelope_overruns` de l'enveloppe rattachée à un budget standard. */
export function overrunsOf(state, budgetId) {
  const b = objectsWith(state.budgets, 'id', budgetId)[0];
  const envId = envelopeIdOf(state, b);
  return envId ? objectsWith(state.envelopeOverruns, 'envelopeId', envId) : [];
}

/** Demandes de part `FN_envelope_requests` (`requesterType = 'task'`) de l'enveloppe d'un budget standard. */
export function requestsOf(state, budgetId) {
  const b = objectsWith(state.budgets, 'id', budgetId)[0];
  const envId = envelopeIdOf(state, b);
  return envId ? objectsWith(state.envelopeRequests, 'envelopeId', envId).filter((r) => r.requesterType === 'task') : [];
}

export const openRequest = (x) => isOpenRequest(x);

/** Projet abandonné : son enveloppe est ramenée à ce qu'il a réglé, il ne reçoit plus d'écriture tant qu'il n'est pas repris. */
export const isAbandoned = (b, state = null) => Boolean(state ? envelopeOf(state, b)?.abandonedAt : b?.abandonedAt);

export function abandonedRefusal(b) {
  fail('FORBIDDEN_BY_RULE', `Le projet « ${b.name} » est abandonné : reprenez-le avant d’y saisir une dépense ou de modifier son financement.`, { budgetId: b.id, reason: 'abandoned' });
}

export function requestView(state, x) {
  const b = budgetOfEnvelope(state, x.envelopeId);
  const taskId = x.requesterType === 'task' ? x.requesterId : null;
  const task = taskId ? objectsWith(state.tasks, 'id', taskId)[0] ?? null : null;
  return {
    ...x,
    budgetId: b?.id ?? null,
    taskId,
    statusLabel: REQUEST_STATUS[x.status],
    taskTitle: task?.title ?? '',
    budgetName: b?.name ?? '',
    coreProjectId: b?.coreProjectId ?? null,
    grantedCents: taskAllocatedShareCentsOf(task),
  };
}

/** Charge d'un projet validée comme réglée pour ses besoins, depuis l'attribution : comptée dans le budget de vie. */
export const isValidatedCharge = (o, b, state = null) => {
  if (!inRegime(b, state) || o.budgetId !== b.id || o.direction !== ETATS.sens.charge || !PREDICATS_ETATS.estMouvementRegle(o.status)) return false;
  const alloc = state ? allocationDateOf(state, b) : b.allocationDate;
  return alloc != null && projectAccountingDate(o) >= alloc;
};

/**
 * Remboursement d'un projet financé [P] : entrée reçue sur le budget du projet depuis l'attribution (prestation annulée,
 * avoir…). Il se déduit des charges réglées du projet, de sa tâche et de ce que le projet coûte au budget de vie, à sa date réelle.
 */
export const isValidatedRefund = (o, b, state = null) => {
  if (!inRegime(b, state) || o.budgetId !== b.id || o.direction !== ETATS.sens.income || !PREDICATS_ETATS.estMouvementRegle(o.status)) return false;
  const alloc = state ? allocationDateOf(state, b) : b.allocationDate;
  return alloc != null && projectAccountingDate(o) >= alloc;
};

/** Un gain peut être validé avant l'enveloppe. Le marqueur est posé à l'écriture, sans reprendre l'historique. */
export const isValidatedMove = (o, b, state = null) => isValidatedCharge(o, b, state) || isValidatedRefund(o, b, state) ||
  (PREDICATS_ETATS.estBudgetDeProjet(b?.role) && o.budgetId === b.id && PREDICATS_ETATS.estMouvementRegle(o.status) && o.direction === ETATS.sens.income && o.independentIncome === true);

/** Coût signé pur (dépense positive, remboursement négatif). */
const signedMoveCents = (direction, cents) => (direction === ETATS.sens.income ? -cents : cents);

/** Dépenses moins entrées pour les agrégats de coût des projets. */
export const projectMoveCents = (o, b, state = null) => (isValidatedMove(o, b, state) ? signedMoveCents(o.direction, o.realizedAmountCents) : 0);

export function overrunView(state, x) {
  const b = budgetOfEnvelope(state, x.envelopeId);
  const taskId = x.requesterType === 'task' ? x.requesterId : null;
  const taskTitle = taskId ? objectsWith(state.tasks, 'id', taskId)[0]?.title ?? null : null;
  return {
    ...x,
    budgetId: b?.id ?? null,
    taskId,
    taskBudgetRequestId: x.requestId ?? null,
    statusLabel: OVERRUN_STATUS[x.status],
    reasonLabel: OVERRUN_REASONS[x.reason],
    taskTitle,
    budgetName: b?.name ?? null,
    coreProjectId: b?.coreProjectId ?? null,
  };
}

/** Réglage du projet pour le budget restant de ses tâches : mode et taux horaire (en centimes par heure, ou null). */
export const taskCostOf = (b, state = null) => {
  const r = envelopeRulesOf(state ? envelopeOf(state, b) : b);
  return { mode: r.taskCostMode, hourlyRateCents: r.hourlyRateCents };
};

/**
 * Chiffres de financement d'un projet standard (centimes) : attribué, dépassements, parts, engagé, réglé validé, reste.
 * Calculés exclusivement par PostgreSQL via le moteur générique FN_ (`PROC_FN_enveloppes` / `PROC_FN_ventilations`).
 */
export function fundingFigures(state, b) {
  const env = envelopeOf(state, b);
  const envId = env?.id ?? null;
  const f = envId ? lectureEnVigueur(state, 'fnEnveloppes').get(envId) : null;
  if (!f) throw new DomainError('LOTS_ABSENTS', `Le financement du projet ${b.id} n'a pas été calculé par la base pour cet état.`, { lecture: 'fnEnveloppes', budgetId: b.id, envelopeId: envId });
  const pending = overrunsOf(state, b.id).find(isOverrunPending) ?? null;
  const byTask = {};
  const beforeByTask = {};
  for (const t of lectureEnVigueur(state, 'fnVentilations').par('envelopeId', envId)) {
    if (t.hasCharges) byTask[t.requesterId] = { engagedCents: t.engagedCents, paidCents: t.paidCents, unbounded: t.unbounded };
    if (t.hasPaidBefore) beforeByTask[t.requesterId] = t.paidBeforeCents;
  }
  const rules = envelopeRulesOf(env);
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
    taskFundingRequired: rules.taskFundingRequired,
    /** Projet essentiel (classement du budget : dépense essentielle ou non) ; non essentiel par défaut. */
    essential: rules.essential,
    /** Nature du projet (consommation par défaut, ou investissement si financement.modeInvestissementActif). */
    projectKind: rules.projectKind,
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
    shares: sharesOf(state, b),
    returns: returnsOf(state, b),
    abandoned: env.abandonedAt ? { at: env.abandonedAt, reason: env.abandonReason ?? null, ...(env.abandonment ?? {}) } : null,
    taskCost: taskCostOf(env),
    spread: f.provisionPeriods ? {
      periods: f.provisionPeriods,
      perPeriodCents: f.provisionPerPeriodCents,
      startKey: f.provisionStartKey ?? null,
      provisionedCents: f.provisionedCents ?? 0,
      earmarkedCents: f.earmarkedCents ?? 0,
      periodProvisionCents: f.periodProvisionCents ?? 0,
    } : null,
    life: null,
  };
  Object.defineProperty(fig, 'guards', {
    value: Object.freeze({
      sharesOverCeilingCents: f.sharesOverCeilingCents,
      paidOverCeilingCents: f.paidOverCeilingCents,
      minAllocationForSharesCents: f.minAllocationForSharesCents,
      minAllocationForPaidCents: f.minAllocationForPaidCents,
      allocationAfterBillingCents: f.allocationAfterBillingCents,
      allocationAfterAbandonCents: f.allocationAfterAbandonCents,
      releasedByAbandonCents: f.releasedByAbandonCents,
      gapCents: f.gapCents,
      keepCents: f.keepCents,
      giveBackCents: f.giveBackCents,
      allTasksDone: f.allSubItemsDone,
    }),
  });
  return fig;
}

/**
 * Un règlement validé sur l'enveloppe d'un projet, relu par la base juste après son écriture (lecture
 * `fnReglements`, procédure `PROC_FN_reglements`) : réglé de sa tâche avec et sans lui, part nécessaire,
 * dépassements de la part et du plafond.
 */
export function reglementDe(state, operationId) {
  const fnRow = lectureEnVigueur(state, 'fnReglements').get(operationId);
  if (!fnRow) throw new DomainError('LOTS_ABSENTS', `Le règlement ${operationId} n'a pas été relu par la base pour cet état.`, { lecture: 'fnReglements', operationId });
  return {
    ...fnRow,
    taskPaidCents: fnRow.itemPaidCents,
    taskPaidOthersCents: fnRow.itemPaidOthersCents,
    projectPaidCents: fnRow.envelopePaidCents,
    projectPaidOthersCents: fnRow.envelopePaidOthersCents,
  };
}
