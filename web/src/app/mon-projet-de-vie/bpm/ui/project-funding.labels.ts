import { listeDuSite } from '../../../core/listes';
import { texteDuSite, textesALaLecture } from '../../../core/rjsf-texte/textes';
import { cents } from '../../../core/format';
import type { ProjectBudgetState } from '../../../platform/connexion';

/** Libellés d'état budgétaire d'un projet (source unique RJSF). */
export const BUDGET_STATE_LABEL = listeDuSite<ProjectBudgetState>('projets.etatBudget');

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
