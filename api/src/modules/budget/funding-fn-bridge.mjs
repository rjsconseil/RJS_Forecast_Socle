// Spécialisation « Projets de la vie » (`targetType: 'coreProject'`) sur le middleware transverse Financement (zone FN_).
// Responsabilités (strictement P1/P2/P6) :
//   1. Provisionne 1-à-1 l'enveloppe `FN_envelopes` à la naissance de chaque `MP_core_projects` (hors racine de vie)
//      via l'extension `provisionProjectEnvelope` consommée par `core.buildProject`.
//   2. Expose l'adaptateur `financementTargets.coreProject` au middleware `financement` :
//      - `resolveTarget` : retrouve le projet noyau et son budget standard ;
//      - `syncEnvelope` : descend `envelopeAmountCents` sur `MP_core_projects` (via `core.setProjectEnvelope`) et
//        maintient le miroir sur `MB_budgets` le temps de la transition vers F5 ;
//      - `onRequestApproved` / `onReturnTriggered` : répercute les décisions directes `/api/financement/*` sur les tâches.
//   3. Synchronise en direct les tables `FN_*` et les 3 colonnes financières de `MP_tasks` (`allocatedShareCents`,
//      `effectiveSpentCents`, `budgetGaugeCents` non bornée — calculées par PostgreSQL `PROC_FN_ventilations`, zéro JS).
import { today } from '../../socle/clock.mjs';
import { lectureEnVigueur } from '../../socle/data/lectures.mjs';
import { isActiveReturn, isOpenRequest } from '../financement/api.mjs';
import { CADENCE_LABEL } from './recurrence.mjs';
import { toEuros } from './views.mjs';
import { fmt, returnsOf, sharesOf } from './funding-rules.mjs';

const TARGET_TYPE = 'coreProject';

/** Identifiant d'enveloppe `FN_envelopes` rattaché au projet noyau d'un budget standard, ou `null`. */
export function envelopeIdOfBudget(state, om, budget) {
  if (!budget?.coreProjectId) return null;
  return om.get(state, 'coreProject', budget.coreProjectId)?.envelopeId ?? null;
}

/** Retrouve (ou crée si un test historique a contourné `buildProject`) l'enveloppe `FN_envelopes` d'un budget standard. */
export function ensureEnvelopeOfBudget(tx, socle, budget) {
  const { om } = socle;
  const existingId = envelopeIdOfBudget(tx.draft, om, budget);
  if (existingId) {
    const existing = om.get(tx.draft, 'envelope', existingId);
    if (existing) return existing;
  }
  const env = socle.modules.financement.buildEnvelope(tx, {
    targetType: TARGET_TYPE,
    funderType: budget.parentBudgetId ? 'budget' : null,
    funderId: budget.parentBudgetId ?? null,
    fundingSource: budget.fundingSource ?? 'cycle',
    amount: budget.allocationCents == null ? null : toEuros(budget.allocationCents),
    allocationDate: budget.allocationDate ?? null,
    taskFundingRequired: Boolean(budget.taskFundingRequired),
    taskCostMode: budget.taskCostMode ?? 'time-left',
    hourlyRate: budget.hourlyRateCents == null ? null : toEuros(budget.hourlyRateCents),
    essential: budget.essential === true,
  });
  socle.modules.core.setProjectEnvelope(tx, budget.coreProjectId, {
    envelopeId: env.id,
    envelopeAmountCents: env.amountCents ?? null,
  });
  return env;
}

/** Synchronise la ligne `FN_envelopes` (et `MP_core_projects.envelopeAmountCents`) depuis un `MB_budgets` standard. */
export function syncEnvelopeFromBudget(tx, socle, budget) {
  if (!budget || budget.role !== 'standard') return null;
  const env = ensureEnvelopeOfBudget(tx, socle, budget);
  const patch = {
    funderType: budget.parentBudgetId ? 'budget' : null,
    funderId: budget.parentBudgetId ?? null,
    fundingSource: budget.fundingSource === 'patrimoine' ? 'patrimoine' : 'cycle',
    amountCents: budget.allocationCents ?? null,
    allocationDate: budget.allocationDate ?? null,
    taskFundingRequired: Boolean(budget.taskFundingRequired),
    taskCostMode: budget.taskCostMode ?? 'time-left',
    hourlyRateCents: budget.hourlyRateCents ?? null,
    essential: budget.essential === true,
    status: budget.abandonedAt ? 'abandoned' : 'active',
    abandonedAt: budget.abandonedAt ?? null,
    abandonReason: budget.abandonReason ?? null,
    abandonment: budget.abandonment ?? null,
  };
  return socle.modules.financement.patchEnvelope(tx, env.id, patch, { notifyTarget: true, keepRevision: true });
}

/**
 * Synchronise les 3 colonnes financières de `MP_tasks` (`allocatedShareCents`, `effectiveSpentCents`, `budgetGaugeCents`)
 * après une modification de part de tâche. Les dépenses effectives et la jauge signée viennent de PostgreSQL
 * (`PROC_FN_ventilations` : zéro arithmétique JS).
 */
export function syncTaskShareAndGauge(tx, socle, budget, taskId, shareCents) {
  const { om } = socle;
  const envId = envelopeIdOfBudget(tx.draft, om, budget);
  socle.modules.core.setTaskFinancials(tx, taskId, { allocatedShareCents: shareCents });
  if (!envId) return;
  const vent = lectureEnVigueur(tx.draft, 'fnVentilations').get(`${envId}|${taskId}`) ?? null;
  const paid = vent?.paidCents ?? 0;
  if (shareCents === null && paid === 0) {
    socle.modules.core.setTaskFinancials(tx, taskId, {
      allocatedShareCents: null,
      effectiveSpentCents: null,
      budgetGaugeCents: null,
    });
    return;
  }
  socle.modules.core.setTaskFinancials(tx, taskId, {
    allocatedShareCents: shareCents,
    effectiveSpentCents: paid,
    budgetGaugeCents: vent ? vent.computedGaugeCents : shareCents,
  });
}

/**
 * Synchronise `effectiveSpentCents` et `budgetGaugeCents` (non bornée) sur une ou plusieurs tâches d'un projet
 * standard juste après la validation, la modification ou l'annulation d'un règlement effectif.
 * Zéro calcul JS : les deux chiffres sont relus directement depuis `PROC_FN_ventilations` sur le brouillon.
 */
export function syncTasksGauges(tx, socle, budgetId, taskIds) {
  const { om } = socle;
  const ids = [...new Set((taskIds ?? []).filter(Boolean))];
  if (!ids.length) return;
  const budget = om.get(tx.draft, 'budget', budgetId);
  if (!budget || budget.role !== 'standard') return;
  const envId = envelopeIdOfBudget(tx.draft, om, budget);
  if (!envId) return;
  const lecture = lectureEnVigueur(tx.draft, 'fnVentilations');
  for (const taskId of ids) {
    const t = om.get(tx.draft, 'task', taskId);
    if (!t || t.projectId !== budget.coreProjectId) continue;
    const vent = lecture.get(`${envId}|${taskId}`) ?? null;
    const paid = vent?.paidCents ?? 0;
    const share = t.allocatedShareCents ?? null;
    if (share === null && paid === 0) {
      socle.modules.core.setTaskFinancials(tx, taskId, {
        effectiveSpentCents: null,
        budgetGaugeCents: null,
      });
    } else {
      socle.modules.core.setTaskFinancials(tx, taskId, {
        effectiveSpentCents: paid,
        budgetGaugeCents: vent ? vent.computedGaugeCents : share,
      });
    }
  }
}

/** Retrouve la demande ouverte `FN_envelope_requests` d'une tâche sur une enveloppe (unique par contrainte PG). */
function openFnRequestOf(state, om, envelopeId, taskId) {
  return om
    .by(state, 'envelopeRequest', 'envelopeId', envelopeId)
    .find((r) => r.requesterType === 'task' && r.requesterId === taskId && isOpenRequest(r)) ?? null;
}

/** Retrouve le dépassement `pending` `FN_envelope_overruns` d'une enveloppe (unique par contrainte PG). */
function pendingFnOverrunOf(state, om, envelopeId) {
  return om.by(state, 'envelopeOverrun', 'envelopeId', envelopeId).find((o) => o.status === 'pending') ?? null;
}

/** Miroir transactionnel : crée un `FN_envelope_overruns` synchronisé avec la commande Budget. */
export function mirrorOverrunCreate(tx, socle, budget, { taskId = null, reason, amountCents, note = null, approve = false, linkedTaskRequest = false }) {
  const env = ensureEnvelopeOfBudget(tx, socle, budget);
  const fnReq = linkedTaskRequest && taskId ? openFnRequestOf(tx.draft, socle.om, env.id, taskId) : null;
  return socle.modules.financement.buildOverrun(tx, env, {
    requestId: fnReq?.id ?? null,
    requesterType: taskId ? 'task' : null,
    requesterId: taskId ?? null,
    reason,
    amountCents,
    note,
    approve,
  });
}

/** Miroir transactionnel : met à jour le dépassement `pending` de l'enveloppe. */
export function mirrorPendingOverrunUpdate(tx, socle, budget, patch) {
  const envId = envelopeIdOfBudget(tx.draft, socle.om, budget);
  if (!envId) return null;
  const fnOvr = pendingFnOverrunOf(tx.draft, socle.om, envId);
  if (!fnOvr) return null;
  return socle.modules.financement.updateOverrun(tx, fnOvr.id, patch);
}

/** Miroir transactionnel : facture les dépassements `approved` arrivés à échéance sur `FN_envelope_overruns` + enveloppe. */
export function mirrorBillOverruns(tx, socle, budgetIds, now) {
  const { om } = socle;
  for (const budgetId of budgetIds) {
    const budget = om.get(tx.draft, 'budget', budgetId);
    if (!budget) continue;
    const envId = envelopeIdOfBudget(tx.draft, om, budget);
    if (!envId) continue;
    const billable = om
      .by(tx.draft, 'envelopeOverrun', 'envelopeId', envId)
      .filter((o) => o.status === 'approved' && (!o.billingDate || o.billingDate <= now));
    for (const o of billable) {
      socle.modules.financement.updateOverrun(tx, o.id, { status: 'billed', billedAt: now });
    }
    syncEnvelopeFromBudget(tx, socle, budget);
  }
}

/** Miroir transactionnel : crée une `FN_envelope_requests` pour une tâche. */
export function mirrorRequestCreate(tx, socle, budget, { taskId, amountCents, note = null }) {
  const env = ensureEnvelopeOfBudget(tx, socle, budget);
  return socle.modules.financement.buildRequest(tx, env, {
    requesterType: 'task',
    requesterId: taskId,
    amountCents,
    note,
  });
}

/** Miroir transactionnel : met à jour la demande ouverte `FN_envelope_requests` d'une tâche. */
export function mirrorOpenRequestUpdate(tx, socle, budget, taskId, patch) {
  const envId = envelopeIdOfBudget(tx.draft, socle.om, budget);
  if (!envId) return null;
  const fnReq = openFnRequestOf(tx.draft, socle.om, envId, taskId);
  if (!fnReq) return null;
  return socle.modules.financement.updateRequest(tx, fnReq.id, patch);
}

/** Miroir transactionnel : crée, met à jour ou annule (`cancelledAt`) le retour `FN_envelope_returns` d'une tâche. */
export function mirrorReturnSet(tx, socle, budget, taskId, ret) {
  const env = ensureEnvelopeOfBudget(tx, socle, budget);
  if (!ret) {
    const existing = socle.om
      .by(tx.draft, 'envelopeReturn', 'envelopeId', env.id)
      .find((x) => x.sourceType === 'task' && x.sourceId === taskId);
    if (existing && isActiveReturn(existing)) {
      socle.modules.financement.cancelReturn(tx, existing.id, today());
    }
    return null;
  }
  return socle.modules.financement.upsertReturn(tx, env, {
    sourceType: 'task',
    sourceId: taskId,
    label: ret.label,
    amountCents: ret.amountCents,
    cadence: ret.cadence,
  });
}

/** Miroir transactionnel : marque déclenché le retour `FN_envelope_returns` d'une tâche. */
export function mirrorReturnTriggered(tx, socle, budget, taskId, { createdEntryType, createdEntryId, triggeredAt }) {
  const envId = envelopeIdOfBudget(tx.draft, socle.om, budget);
  if (!envId) return null;
  const existing = socle.om
    .by(tx.draft, 'envelopeReturn', 'envelopeId', envId)
    .find((x) => x.sourceType === 'task' && x.sourceId === taskId);
  if (!existing || existing.createdEntryId) return existing ?? null;
  return socle.modules.financement.markReturnTriggered(tx, existing, {
    createdEntryType,
    createdEntryId,
    triggeredAt,
  });
}

/** Miroir transactionnel : applique le plan d'abandon sur `FN_*`, `MP_core_projects` et `MP_tasks`. */
export function mirrorAbandon(tx, socle, budget, plan, now) {
  const { om } = socle;
  const envId = envelopeIdOfBudget(tx.draft, om, budget);
  if (envId) {
    for (const req of om.by(tx.draft, 'envelopeRequest', 'envelopeId', envId).filter(isOpenRequest)) {
      socle.modules.financement.updateRequest(tx, req.id, { status: 'cancelled', decidedAt: now });
    }
    for (const ovr of om.by(tx.draft, 'envelopeOverrun', 'envelopeId', envId).filter((o) => o.status === 'pending')) {
      socle.modules.financement.updateOverrun(tx, ovr.id, { status: 'refused', decidedAt: now });
    }
    for (const fnOvrId of plan.fnCancelledOverrunIds ?? []) {
      socle.modules.financement.updateOverrun(tx, fnOvrId, { status: 'cancelled', cancelledAt: now });
    }
    if (plan.fnTrimmedOverrun) {
      socle.modules.financement.updateOverrun(tx, plan.fnTrimmedOverrun.id, { amountCents: plan.fnTrimmedOverrun.amountCents });
    }
    for (const ret of om.by(tx.draft, 'envelopeReturn', 'envelopeId', envId).filter((x) => isActiveReturn(x) && !x.createdEntryId)) {
      socle.modules.financement.cancelReturn(tx, ret.id, now);
    }
    syncEnvelopeFromBudget(tx, socle, om.get(tx.draft, 'budget', budget.id));
  }
  const tasks = om.by(tx.draft, 'task', 'projectId', budget.coreProjectId);
  for (const t of tasks) {
    const nextShare = Object.hasOwn(plan.sharesAfter, t.id) ? plan.sharesAfter[t.id] : null;
    if ((t.allocatedShareCents ?? null) !== nextShare) {
      syncTaskShareAndGauge(tx, socle, budget, t.id, nextShare);
    }
  }
}

/**
 * Extensions déclarées par Budget pour relier le noyau (`coreProject`) au middleware Financement (`FN_`).
 */
export const financementBridgeExtensions = {
  /** Provisionne 1-à-1 une enveloppe `FN_envelopes` à la naissance de chaque projet noyau (hors racine de vie). */
  provisionProjectEnvelope(tx, { options }, socle) {
    const envOpts = options?.envelope ?? {};
    const env = socle.modules.financement.buildEnvelope(tx, {
      targetType: TARGET_TYPE,
      ...envOpts,
    });
    return {
      envelopeId: env.id,
      envelopeAmountCents: env.amountCents ?? null,
    };
  },

  /** Adaptateur de cible `coreProject` découvert dynamiquement par le middleware `financement`. */
  financementTargets(budgetSocle) {
    return {
      [TARGET_TYPE]: {
        label: 'Projet de la vie',

        resolveTarget(state, _userId, envelopeId) {
          const p = budgetSocle.om.by(state, 'coreProject', 'envelopeId', envelopeId)[0] ?? null;
          if (!p) return null;
          const b = budgetSocle.om.by(state, 'budget', 'coreProjectId', p.id).find((x) => x.role === 'standard') ?? null;
          return {
            targetType: TARGET_TYPE,
            projectId: p.id,
            title: p.title,
            budgetId: b?.id ?? null,
            budgetName: b?.name ?? null,
          };
        },

        syncEnvelope(tx, envelope) {
          const p = budgetSocle.om.by(tx.draft, 'coreProject', 'envelopeId', envelope.id)[0] ?? null;
          if (!p) return;
          budgetSocle.modules.core.setProjectEnvelope(tx, p.id, {
            envelopeId: envelope.id,
            envelopeAmountCents: envelope.amountCents ?? null,
          });
          // Miroir de transition vers MB_budgets (supprimé au Jalon F5) : uniquement si un champ diffère.
          const b = budgetSocle.om.by(tx.draft, 'budget', 'coreProjectId', p.id).find((x) => x.role === 'standard') ?? null;
          if (!b) return;
          const mirror = {};
          const pairs = [
            ['allocationCents', b.allocationCents ?? null, envelope.amountCents ?? null],
            ['allocationDate', b.allocationDate ?? null, envelope.allocationDate ?? null],
            ['fundingSource', b.fundingSource ?? 'cycle', envelope.fundingSource === 'patrimoine' ? 'patrimoine' : 'cycle'],
            ['taskFundingRequired', b.taskFundingRequired === true, Boolean(envelope.taskFundingRequired)],
            ['taskCostMode', b.taskCostMode ?? 'time-left', envelope.taskCostMode ?? 'time-left'],
            ['hourlyRateCents', b.hourlyRateCents ?? null, envelope.hourlyRateCents ?? null],
            ['essential', b.essential === true, envelope.essential === true],
            ['abandonedAt', b.abandonedAt ?? null, envelope.abandonedAt ?? null],
            ['abandonReason', b.abandonReason ?? null, envelope.abandonReason ?? null],
            ['abandonment', b.abandonment ?? null, envelope.abandonment ?? null],
          ];
          for (const [k, cur, next] of pairs) {
            if (cur !== next) mirror[k] = next;
          }
          if (Object.keys(mirror).length) budgetSocle.om.update(tx, b, mirror, { keepRevision: true });
        },

        onRequestApproved(tx, envelope, req) {
          if (req.requesterType !== 'task') return;
          const p = budgetSocle.om.by(tx.draft, 'coreProject', 'envelopeId', envelope.id)[0] ?? null;
          if (!p) return;
          const b = budgetSocle.om.by(tx.draft, 'budget', 'coreProjectId', p.id).find((x) => x.role === 'standard') ?? null;
          if (b) {
            budgetSocle.om.update(tx, b, { taskSharesCents: { ...sharesOf(b), [req.requesterId]: req.amountCents } }, { keepRevision: true });
            syncTaskShareAndGauge(tx, budgetSocle, b, req.requesterId, req.amountCents);
          } else {
            budgetSocle.modules.core.setTaskFinancials(tx, req.requesterId, {
              allocatedShareCents: req.amountCents,
              budgetGaugeCents: req.amountCents,
              effectiveSpentCents: 0,
            });
          }
        },

        onReturnTriggered(tx, envelope, ret) {
          if (ret.sourceType !== 'task') return null;
          const p = budgetSocle.om.by(tx.draft, 'coreProject', 'envelopeId', envelope.id)[0] ?? null;
          if (!p) return null;
          const b = budgetSocle.om.by(tx.draft, 'budget', 'coreProjectId', p.id).find((x) => x.role === 'standard') ?? null;
          if (!b?.parentBudgetId) return null;
          const task = budgetSocle.om.get(tx.draft, 'task', ret.sourceId);
          if (!task) return null;
          const budget = budgetSocle.modules.budget;
          const centers = budget.costCentersOf(tx.draft, tx.userId).filter((c) => c.direction === 'income');
          const center = centers.find((c) => c.ref === 'std:autresRevenus') ?? centers[0];
          if (!center) return null;
          const now = today();
          const input = {
            budgetId: b.parentBudgetId,
            direction: 'income',
            label: ret.label,
            amount: toEuros(ret.amountCents),
            costCenterRef: center.ref,
            note: `Retour du projet « ${b.name} » à la complétion de « ${task.title} ».`,
          };
          const entry = ret.cadence === 'once'
            ? budget.buildOperation(tx, { ...input, date: now, status: 'planned' })
            : budget.buildRecurrence(tx, { ...input, cadence: ret.cadence, firstDate: now });
          budgetSocle.om.update(
            tx,
            b,
            {
              taskReturns: {
                ...returnsOf(b),
                [task.id]: {
                  label: ret.label,
                  amountCents: ret.amountCents,
                  cadence: ret.cadence,
                  entryId: entry.id,
                  entryKind: entry.kind,
                  triggeredAt: now,
                },
              },
            },
            { keepRevision: true },
          );
          const when = ret.cadence === 'once' ? `prévu le ${now}` : `${CADENCE_LABEL[ret.cadence].toLowerCase()}, dès le ${now}`;
          return {
            createdEntryType: entry.kind,
            createdEntryId: entry.id,
            effects: [{
              module: 'budget',
              kind: 'projectReturn',
              message: `Retour au budget de vie enregistré : « ${ret.label} », ${fmt(ret.amountCents)} (${when}).`,
              ids: [entry.id],
            }],
          };
        },
      },
    };
  },
};
