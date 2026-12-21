// Façade publique du middleware transverse Financement (zone FN_, niveau 2).
// Constantes canoniques, prédicats purs et noms d'extensions partagés avec la base (schema/declarations.mjs)
// et les spécialisations consommatrices (Projets de la vie, Projet de vie, et tout futur domaine financé).
import { listeSysteme } from '../../moteur/m_reglages/m_listes_systeme.mjs';
import { codesDe, ETATS, libellesDe, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

export const ENVELOPE_STATUSES = codesDe('statutEnveloppe');
export const ENVELOPE_TARGET_TYPES = Object.freeze(['coreProject']);
export const FUNDING_SOURCES = codesDe('source');
export const TASK_COST_MODES = codesDe('modeCoutTache');
export const OVERRUN_STATUSES = codesDe('statutDepassement');
export const OVERRUN_REASONS = codesDe('raisonDepassement');
export const REQUEST_STATUSES = codesDe('statutDemande');
export const RETURN_CADENCES = codesDe('cadenceRetour');

export const ENVELOPE_STATUS_LABELS = libellesDe('statutEnveloppe');
export const OVERRUN_REASON_LABELS = libellesDe('raisonDepassement');
export const OVERRUN_STATUS_LABELS = libellesDe('statutDepassement');

/** Table vivante des libellés de statuts de demandes (Réglages › Listes système). */
export const REQUEST_STATUS_LABELS = listeSysteme('demandes.statut');

/** Extensions consommées par le middleware Financement (sens unique : Financement ignore ses consommateurs). */
export const FINANCEMENT_TARGET_EXTENSION = 'financementTargets';
export const FINANCEMENT_PERIOD_EXTENSION = 'financementPeriod';

/** Enveloppe en régime : montant attribué et date d'attribution présents (miroir exact de FUNC_FN_enveloppe_en_regime). */
export const inEnvelopeRegime = (envelope) => envelope?.amountCents != null && envelope?.allocationDate != null;

/** Source de financement normalisée d'une enveloppe (`ETATS.source.patrimoine` ou `ETATS.source.cycle` par défaut). */
export const envelopeSourceOf = (envelope) =>
  (envelope?.fundingSource === ETATS.source.patrimoine ? ETATS.source.patrimoine : ETATS.source.cycle);

/** Règles tâches/projets d'une enveloppe (table détail N2 `FN_envelope_rules`, champ `envelope.rules`). */
export function envelopeRulesOf(envelope) {
  const src = envelope?.rules ?? envelope ?? {};
  return {
    taskFundingRequired: Boolean(src.taskFundingRequired),
    taskCostMode: TASK_COST_MODES.includes(src.taskCostMode) ? src.taskCostMode : ETATS.modeCoutTache.timeLeft,
    hourlyRateCents: src.hourlyRateCents ?? null,
    essential: src.essential === true,
  };
}

/** Mode de coût des sous-éléments (`'time-spent'` ou `'time-left'` par défaut). */
export const taskCostModeOf = (envelope) => envelopeRulesOf(envelope).taskCostMode;

export const isEnvelopeActive = (envelope) => PREDICATS_ETATS.estEnveloppeActive(envelope?.status) && !envelope?.abandonedAt;
export const isEnvelopeAbandoned = (envelope) => envelope?.status === ETATS.statutEnveloppe.abandoned || Boolean(envelope?.abandonedAt);
export const isEnvelopeClosed = (envelope) => PREDICATS_ETATS.estEnveloppeTerminee(envelope?.status);
export const isOpenRequest = (request) => PREDICATS_ETATS.estDemandeOuverte(request?.status);
export const isRequestPending = (request) => request?.status === ETATS.statutDemande.pending;
export const isRequestAwaitingLife = (request) => request?.status === ETATS.statutDemande.awaitingLife;
export const isOverrunPending = (overrun) => PREDICATS_ETATS.estDepassementEnAttente(overrun?.status);
export const isOverrunApproved = (overrun) => PREDICATS_ETATS.estDepassementAccorde(overrun?.status);
export const isOverrunBilled = (overrun) => PREDICATS_ETATS.estDepassementFacture(overrun?.status);
export const isOverrunEngaged = (overrun) => PREDICATS_ETATS.estDepassementEngage(overrun?.status);
export const isActiveReturn = (ret) => Boolean(ret) && !ret.cancelledAt;
export const isTriggeredReturn = (ret) => Boolean(ret?.createdEntryId);
