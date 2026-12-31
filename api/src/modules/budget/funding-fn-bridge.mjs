// Spécialisation « Projets de la vie » (`targetType: 'coreProject'`) sur le middleware transverse Financement (zone FN_).
// Responsabilités (strictement P1/P2/P6, source de vérité unique FN_ — zéro miroir legacy) :
//   1. Provisionne 1-à-1 l'enveloppe `FN_envelopes` à la naissance de chaque `MP_core_projects` (hors racine de vie)
//      via l'extension `provisionProjectEnvelope` consommée par `core.buildProject`.
//   2. Expose l'adaptateur `financementTargets.coreProject` au middleware `financement` :
//      - `resolveTarget` : retrouve le projet noyau et son budget standard ;
//      - `syncEnvelope` : descend `envelopeId` et `envelopeAmountCents` sur `MP_core_projects` (via `core.setProjectEnvelope`) ;
//      - `onRequestApproved` / `onReturnTriggered` : répercute les décisions directes `/api/financement/*` sur les tâches
//        (`MP_tasks.allocatedShareCents` + jauge) et sur le budget parent (création du revenu de retour).
//   3. Maintient les 3 colonnes financières de `MP_tasks` (`allocatedShareCents`, `effectiveSpentCents`, `budgetGaugeCents`
//      non bornée) directement depuis PostgreSQL (`PROC_FN_ventilations`, zéro calcul JS).
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { lectureEnVigueur } from '../../../../m_moteur/api/m_readings/m_readings.mjs';
import { CADENCE_LABEL } from './recurrence.mjs';
import { toEuros } from './views.mjs';
import { fmt } from './funding-rules.mjs';
import { projectEnvelopeIdOf, taskAllocatedShareCentsOf } from '../core/api.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

const TARGET_TYPE = 'coreProject';

/** Identifiant d'enveloppe `FN_envelopes` rattaché au projet noyau d'un budget standard, ou `null`. */
export function envelopeIdOfBudget(state, om, budget) {
  if (!budget?.coreProjectId) return null;
  return projectEnvelopeIdOf(om.get(state, 'coreProject', budget.coreProjectId));
}

/** Retrouve (ou crée si un test historique a contourné `buildProject`) l'enveloppe `FN_envelopes` d'un budget standard. */
export function ensureEnvelopeOfBudget(tx, socle, budget, init = {}) {
  const { om } = socle;
  const existingId = envelopeIdOfBudget(tx.draft, om, budget);
  if (existingId) {
    const existing = socle.modules.financement.getEnvelope(tx.draft, existingId);
    if (existing) return existing;
  }
  const env = socle.modules.financement.buildEnvelope(tx, {
    targetType: TARGET_TYPE,
    funderType: budget.parentBudgetId ? 'budget' : null,
    funderId: budget.parentBudgetId ?? null,
    ...init,
  });
  socle.modules.core.setProjectEnvelope(tx, budget.coreProjectId, {
    envelopeId: env.id,
    envelopeAmountCents: env.amountCents ?? null,
  });
  return env;
}

/** Relie l'enveloppe `FN_envelopes` d'un projet à son budget standard (parent financeur + réglages initiaux). */
export function linkBudgetEnvelope(tx, socle, budget, { hourlyRateCents, taskCostMode, essential } = {}) {
  if (!budget || !PREDICATS_ETATS.estBudgetDeProjet(budget.role)) return null;
  const env = ensureEnvelopeOfBudget(tx, socle, budget);
  const patch = {
    funderType: budget.parentBudgetId ? 'budget' : null,
    funderId: budget.parentBudgetId ?? null,
    ...(hourlyRateCents !== undefined ? { hourlyRateCents } : {}),
    ...(taskCostMode !== undefined ? { taskCostMode } : {}),
    ...(essential !== undefined ? { essential } : {}),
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
  if (!budget || !PREDICATS_ETATS.estBudgetDeProjet(budget.role)) return;
  const envId = envelopeIdOfBudget(tx.draft, om, budget);
  if (!envId) return;
  const lecture = lectureEnVigueur(tx.draft, 'fnVentilations');
  for (const taskId of ids) {
    const t = om.get(tx.draft, 'task', taskId);
    if (!t || t.projectId !== budget.coreProjectId) continue;
    const vent = lecture.get(`${envId}|${taskId}`) ?? null;
    const paid = vent?.paidCents ?? 0;
    const share = taskAllocatedShareCentsOf(t);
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
          const b = budgetSocle.om.by(state, 'budget', 'coreProjectId', p.id).find((x) => PREDICATS_ETATS.estBudgetDeProjet(x.role)) ?? null;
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
        },

        onRequestApproved(tx, envelope, req) {
          if (req.requesterType !== 'task') return;
          const p = budgetSocle.om.by(tx.draft, 'coreProject', 'envelopeId', envelope.id)[0] ?? null;
          if (!p) return;
          const b = budgetSocle.om.by(tx.draft, 'budget', 'coreProjectId', p.id).find((x) => PREDICATS_ETATS.estBudgetDeProjet(x.role)) ?? null;
          if (b) {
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
          const b = budgetSocle.om.by(tx.draft, 'budget', 'coreProjectId', p.id).find((x) => PREDICATS_ETATS.estBudgetDeProjet(x.role)) ?? null;
          if (!b?.parentBudgetId) return null;
          const task = budgetSocle.om.get(tx.draft, 'task', ret.sourceId);
          if (!task) return null;
          const budget = budgetSocle.modules.budget;
          const centers = budget.costCentersOf(tx.draft, tx.userId).filter((c) => c.direction === ETATS.sens.income);
          const center = centers.find((c) => c.ref === 'std:autresRevenus') ?? centers[0];
          if (!center) return null;
          const now = today();
          const input = {
            budgetId: b.parentBudgetId,
            direction: ETATS.sens.income,
            label: ret.label,
            amount: toEuros(ret.amountCents),
            costCenterRef: center.ref,
            note: `Retour du projet « ${b.name} » à la complétion de « ${task.title} ».`,
          };
          const entry = ret.cadence === ETATS.cadenceRetour.once
            ? budget.buildOperation(tx, { ...input, date: now, status: ETATS.statutMouvement.planned })
            : budget.buildRecurrence(tx, { ...input, cadence: ret.cadence, firstDate: now });
          const when = ret.cadence === ETATS.cadenceRetour.once ? `prévu le ${now}` : `${CADENCE_LABEL[ret.cadence].toLowerCase()}, dès le ${now}`;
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
