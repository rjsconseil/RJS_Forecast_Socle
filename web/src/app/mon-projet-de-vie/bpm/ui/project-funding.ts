import { Injectable, inject } from '@angular/core';
import { texteDuSite, textesALaLecture } from '../../../core/rjsf-texte/textes';
import { BpmApi } from '../data/bpm-api.service';
import { ProjectOverrun, TaskBudgetRequest } from '../data/bpm-projects.models';
import { cents } from '../../../core/format';
import { newRequestKey } from './page-context';

/**
 * Vocabulaire unique du financement des projets de la vie.
 * Pages sources (projet, projet de vie) et raccourcis (fiche d'échéance) l'emploient tel quel.
 */
export const FUNDING = textesALaLecture({
  envelope: 'libelle.bpm.bilans.enveloppe-attribuee',
  envelopeWithOverrun: 'Enveloppe + dépassement',
  paidOnEnvelope: 'libelle.bpm.project-funding.regle-sur-lenveloppe',
  paidOutside: 'libelle.bpm.project-funding.regle-hors-budget-de-vie',
  remaining: 'Reste à consommer',
  toPay: 'Encore à régler',
  share: 'libelle.bpm.project-funding.part-accordee',
  /** Budget d'une tâche selon le calcul choisi par le projet : restant (part × temps restant) ou consommé (taux × heures). */
  shareRest: 'libelle.bpm.project-funding.budget-restant',
  shareSpent: 'libelle.bpm.project-funding.budget-consomme',
  sharePaid: 'libelle.bpm.project-funding.depenses-nettes-validees',
  noShare: 'À demander',
  /** Lecture agrégée côté projet de vie (plusieurs projets). */
  envelopes: 'libelle.bpm.project-funding.enveloppes-attribuees',
  paidOnEnvelopes: 'libelle.bpm.project-funding.regle-sur-les-enveloppes',
  /** Enveloppe pas encore accordée en parts de tâches. */
  toShare: 'libelle.bpm.project-funding.a-repartir-entre-les-taches',
  /** Somme des parts accordées. */
  shared: 'libelle.bpm.project-funding.accorde-aux-taches',
  engaged: 'Engagé',
  overrunApproved: 'libelle.bpm.project-funding.depassement-autorise',
} as const);

/** Libellés des actions de financement : un même geste porte le même nom partout. */
export const FUNDING_ACTIONS = textesALaLecture({
  grantShare: (amountCents: number, task: string) => `Accorder ${cents(amountCents)} à « ${task} »`,
  authorize: (amountCents: number) => `Autoriser ${cents(amountCents)} de dépassement`,
  approveRequest: 'libelle.bpm.project-funding.autoriser-la-demande',
  refuseRequest: 'libelle.bpm.project-funding.refuser-la-demande',
  releaseShare: 'Rendre à l’enveloppe',
  requestOnly: 'libelle.bpm.project-funding.demander-sans-decider-maintenant',
  /** Suffixe quand l'action enchaîne l'écriture refusée (règlement, part…). */
  andSettle: ' et régler',
  andSave: ' et enregistrer',
} as const);

/** Messages de résultat, identiques quelle que soit la page d'où part la décision. */
export const FUNDING_RESULTS = textesALaLecture({
  approved: 'libelle.bpm.project-funding.moyens-supplementaires-autorises-seule-la-validation',
  refused: 'libelle.bpm.project-funding.depassement-refuse-la-demande-associee-est',
  released: (amountCents: number, task: string, paidCents: number) =>
    texteDuSite('libelle.bpm.project-funding.montant-rendus-a-lenveloppe-la-part', { montant: cents(amountCents), nombre: task, montantB: cents(paidCents) }),
  awaitingLife: (task: string, amountCents: number, overrunCents: number | null) =>
    `La part demandée pour « ${task} » (${cents(amountCents)}) dépasse l’enveloppe : ${overrunCents === null ? 'un dépassement attend' : `${cents(overrunCents)} de dépassement attendent`} l’accord du projet de vie, dans « Décisions attendues ».`,
  granted: (task: string, shareCents: number, overrunCents: number) =>
    `Part de « ${task} » portée à ${cents(shareCents)}${overrunCents ? `, dont ${cents(overrunCents)} autorisés en dépassement` : ''}.`,
} as const);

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
