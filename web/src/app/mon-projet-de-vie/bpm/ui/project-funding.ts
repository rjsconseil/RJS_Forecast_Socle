import { Injectable, inject } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmApi, ProjectOverrun, TaskBudgetRequest, newRequestKey } from '../../../platform/connexion';
import { FUNDING, FUNDING_ACTIONS, FUNDING_RESULTS } from './project-funding.labels';

export { FUNDING, FUNDING_ACTIONS, FUNDING_RESULTS };

export interface OverrunReason {
  taskId?: string | null;
  reason: 'ventilation' | 'reglement';
  overrunCents: number;
  note?: string;
}

/**
 * Gestes de financement d'un projet de la vie, du côté de l'interface : un geste, une commande du middleware Budget
 * (`budget/funding.mjs`), qui porte les règles et enchaîne lui-même ce qu'il faut (part et dépassement, règlement
 * financé). Ce service ne fait que nommer les gestes et rendre leurs messages, identiques sur toutes les pages.
 */
@Injectable({ providedIn: 'root' })
export class ProjectFunding {
  private readonly bpm = inject(BpmApi);

  /** Demande seulement : la décision reste à prendre côté projet de vie. */
  request(budgetId: string, o: OverrunReason) {
    return this.bpm.requestOverrun(budgetId, {
      requestKey: newRequestKey('overrun'),
      taskId: o.taskId ?? null,
      reason: o.reason,
      amount: o.overrunCents / 100,
      note: o.note,
    });
  }

  /** Décision du projet de vie ; le message rendu explique si une demande liée revient au projet. */
  async decide(o: Pick<ProjectOverrun, 'id' | 'revision'>, decision: 'approve' | 'refuse') {
    const r = await this.bpm.decideOverrun(o.id, decision, o.revision);
    return { ...r, message: r.notice ?? (decision === 'approve' ? FUNDING_RESULTS.approved : FUNDING_RESULTS.refused) };
  }

  /**
   * Décision du projet sur la demande de part d'une tâche. Si la part dépasse l'enveloppe, le middleware ouvre une
   * demande de dépassement : le message dit où la décider (« Décisions attendues » ou la carte du projet).
   */
  async decideTaskRequest(
    r: Pick<TaskBudgetRequest, 'id' | 'revision' | 'taskTitle' | 'amountCents'>,
    decision: 'approve' | 'refuse' | 'cancel',
    budgetRevision?: number,
  ) {
    const x = await this.bpm.decideTaskBudget(r.id, decision, r.revision, budgetRevision);
    const title = x.request.taskTitle ?? r.taskTitle;
    const message =
      x.request.status === 'approved'
        ? FUNDING_RESULTS.granted(title, x.request.grantedCents ?? r.amountCents, 0)
        : x.request.status === 'awaiting-life'
          ? FUNDING_RESULTS.awaitingLife(title, r.amountCents, x.detail.budget?.pendingOverrun?.amountCents ?? null)
          : x.request.status === 'refused'
            ? texteDuSite('libelle.bpm.project-funding.demande-de-titre-refusee-sa-part', { titre: title })
            : texteDuSite('libelle.bpm.project-funding.demande-de-titre-annulee', { titre: title });
    return { ...x, message };
  }

  /** Tâche terminée : la part non consommée revient à l'enveloppe (le middleware la calcule et la vérifie). */
  async releaseShare(g: { budgetId: string; taskId: string; revision: number }) {
    const detail = await this.bpm.releaseTaskShare(g.budgetId, g.taskId, g.revision);
    const r = detail.released;
    return { detail, message: FUNDING_RESULTS.released(r.releasedCents, r.taskTitle, r.shareCents ?? 0) };
  }
}
