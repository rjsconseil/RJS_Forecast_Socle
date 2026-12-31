// Extensions du financement des projets — middleware Budget (niveau 2) : gardes des écritures, rattachement d'une
// tâche, retour au budget de vie à la complétion d'une tâche, validation d'un règlement.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { objectsWith } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { isActiveReturn, isTriggeredReturn } from '../financement/api.mjs';
import { estTacheTerminee, taskAllocatedShareCentsOf } from '../core/api.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { CADENCE_LABEL } from './recurrence.mjs';
import { toEuros } from './views.mjs';
import {
  abandonedRefusal,
  allocationDateOf,
  envelopeIdOf,
  fmt,
  fundingFigures,
  inRegime,
  isAbandoned,
  openRequest,
  reglementDe,
  requestsOf,
  returnsOf,
  sharesOf,
  standardOfProject,
  taskFundingRequiredOf,
} from './funding-rules.mjs';
import { pendingFor } from './funding.mjs';

/** Crée le revenu de retour d'une tâche dans le budget de vie (ponctuel ou récurrent), dans la transaction. */
export function triggerReturn(tx, socle, b, task, fnRet) {
  const { budget } = socle.modules;
  const centers = budget.costCentersOf(tx.draft, tx.userId).filter((c) => c.direction === ETATS.sens.income);
  const center = centers.find((c) => c.ref === 'std:autresRevenus') ?? centers[0];
  if (!center) return { module: 'budget', kind: 'projectReturn', message: `Retour de « ${task.title} » non créé : aucun centre de revenus pour ce user.`, ids: [] };
  const now = today();
  const input = {
    budgetId: b.parentBudgetId,
    direction: ETATS.sens.income,
    label: fnRet.label,
    amount: toEuros(fnRet.amountCents),
    costCenterRef: center.ref,
    note: `Retour du projet « ${b.name} » à la complétion de « ${task.title} ».`,
  };
  const entry = fnRet.cadence === ETATS.cadenceRetour.once ? budget.buildOperation(tx, { ...input, date: now, status: ETATS.statutMouvement.planned }) : budget.buildRecurrence(tx, { ...input, cadence: fnRet.cadence, firstDate: now });
  socle.modules.financement.markReturnTriggered(tx, fnRet, { createdEntryType: entry.kind, createdEntryId: entry.id, triggeredAt: now });
  const when = fnRet.cadence === ETATS.cadenceRetour.once ? `prévu le ${now}` : `${CADENCE_LABEL[fnRet.cadence].toLowerCase()}, dès le ${now}`;
  return { module: 'budget', kind: 'projectReturn', message: `Retour au budget de vie enregistré : « ${fnRet.label} », ${fmt(fnRet.amountCents)} (${when}).`, ids: [entry.id] };
}

/** Garde M_EXT_G_ : une tâche qui porte des données du budget de son projet ne change pas de projet tant qu'elles existent. */
export function verifierDeplacementTache(tx, donnees, courant) {
  if (!courant || !('projectId' in donnees) || (donnees.projectId ?? null) === (courant.projectId ?? null)) return;
  const state = tx.draft;
  const fromProjectId = courant.projectId ?? null;
  const b = fromProjectId ? standardOfProject(state, fromProjectId) : null;
  if (!b) return;
  const links = [];
  if (courant.id in sharesOf(state, b)) links.push('une part de budget');
  if (courant.id in returnsOf(state, b)) links.push('un retour au budget de vie');
  if (requestsOf(state, b.id).some((x) => x.requesterId === courant.id && openRequest(x))) links.push('une demande de montant en attente (à annuler avant le rattachement)');
  const entries = objectsWith(state.operations, 'taskId', courant.id).length + objectsWith(state.recurrences ?? {}, 'taskId', courant.id).length;
  if (entries) links.push(entries > 1 ? `${entries} dépenses ou entrées` : 'une dépense ou entrée');
  if (links.length) {
    fail('FORBIDDEN_BY_RULE', `« ${courant.title} » porte des données de l’enveloppe du projet « ${b.name} » (${links.join(', ')}) : retirez-les avant de changer la tâche de projet.`, {
      field: 'projectId',
      taskId: courant.id,
      budgetId: b.id,
      links,
    });
  }
}

/** Hook M_EXT_H_ : une tâche terminée déclenche son retour au budget de vie (`M_envelope_returns`), une seule fois. */
export function reagirStatutTache(tx, task, avant, socle) {
  if (!avant || task.status === avant.status) return;
  if (!estTacheTerminee(task.status) || !task.projectId) return;
  const b = standardOfProject(tx.draft, task.projectId);
  const envId = b ? envelopeIdOf(tx.draft, b) : null;
  if (!envId) return;
  const fnRet = socle.modules.financement.returnsOf(tx.draft, envId)
    .find((r) => r.sourceType === 'task' && r.sourceId === task.id && isActiveReturn(r) && !isTriggeredReturn(r));
  if (!fnRet) return;
  tx.effects.push(triggerReturn(tx, socle, b, task, fnRet));
}

/** Extensions consommées par Budget lui-même (garde sur projet abandonné, validation d'un règlement). */
export const fundingExtensions = {
  /** Toute écriture datée sur le budget d'un projet abandonné est refusée : il se reprend d'abord. */
  operationGuard(state, { budgetId }) {
    const b = objectsWith(state.budgets, 'id', budgetId)[0];
    if (isAbandoned(b, state)) abandonedRefusal(b);
  },

  /**
   * Valider un règlement qui ferait dépasser la part de sa tâche ou le budget du projet exige une part suffisante, ou
   * l'autorisation du budget de vie. La garde est appelée juste après l'écriture du règlement dans le brouillon
   * (`reglementId`) : ses chiffres avec ce règlement sont relus par la base (lecture `fnReglements`).
   */
  settlementGuard(state, { budgetId, direction, amountCents, realizedDate, accountingDate, authorizeTaskOverrun = false, taskId, operationId, reglementId, recurrenceId, occurrenceDate }) {
    const b = objectsWith(state.budgets, 'id', budgetId)[0];
    const regime = inRegime(b, state);
    const allocDate = allocationDateOf(state, b);
    // Une validation antérieure à la première attribution reste dans l'historique, hors enveloppe.
    if (regime && allocDate && (accountingDate ?? realizedDate) < allocDate) return;
    const task = taskId ? objectsWith(state.tasks, 'id', taskId)[0] ?? null : null;
    const strict = taskFundingRequiredOf(state, b);
    if (direction === ETATS.sens.charge && strict) {
      if (!regime) fail('FORBIDDEN_BY_RULE', `Attribuez d’abord une enveloppe au projet « ${b.name} » : ses dépenses se règlent sur les parts de ses tâches.`, { field: 'budgetId', budgetId });
      if (!task || task.projectId !== b.coreProjectId) fail('FORBIDDEN_BY_RULE', `Reliez cette dépense à une tâche du projet « ${b.name} » avant de la régler : chaque règlement consomme la part d’une tâche.`, { field: 'taskId', budgetId });
    }
    if (direction !== ETATS.sens.charge || !regime) return;
    const r = reglementDe(state, reglementId);
    if (strict) {
      const share = taskAllocatedShareCentsOf(task);
      if (!(share > 0) || (r.overShareCents > 0 && !authorizeTaskOverrun)) {
        const title = task?.title ?? 'la tâche';
        const needed = r.taskPaidCents;
        fail(
          'FORBIDDEN_BY_RULE',
          share === null
            ? `« ${title} » n’a pas encore de part de l’enveloppe : accordez-lui au moins ${fmt(needed)} pour régler cette dépense.`
            : `« ${title} » : part de ${fmt(share)}, déjà ${fmt(r.taskPaidOthersCents)} réglés ; ce règlement de ${fmt(amountCents)} la dépasserait de ${fmt(r.overShareCents)}. Portez sa part à ${fmt(needed)} pour le régler.`,
          { reason: 'task-share', field: 'taskId', budgetId, budgetRevision: b.revision, taskId, taskTitle: title, shareCents: share, paidCents: r.taskPaidOthersCents, amountCents, neededCents: needed, availableCents: r.availableCents, grantOverrunCents: r.grantOverrunCents, ...pendingFor(state, fundingFigures(state, b), taskId, needed) },
        );
      }
    }
    if (!(r.overCeilingCents > 0)) return;
    fail(
      'OVERRUN_AUTHORIZATION_REQUIRED',
      `Ce règlement porterait les dépenses réglées du projet « ${b.name} » à ${fmt(r.projectPaidCents)}, au-delà de son enveloppe (${fmt(r.ceilingCents)}) : le projet de vie doit autoriser un dépassement de ${fmt(r.overCeilingCents)}.`,
      { reason: 'reglement', budgetId, taskId: taskId ?? null, overrunCents: r.overCeilingCents, paidCents: r.projectPaidOthersCents, ceilingCents: r.ceilingCents, amountCents, operationId: operationId ?? null, recurrenceId: recurrenceId ?? null, occurrenceDate: occurrenceDate ?? null },
    );
  },
};
