// Façade publique du middleware transverse Financement (zone FN_, niveau 2).
// Constantes canoniques, prédicats purs et noms d'extensions partagés avec la base (schema/declarations.mjs)
// et les spécialisations consommatrices (Projets de la vie, Projet de vie, et tout futur domaine financé).
import { listeSysteme } from '../../socle/listes-systeme.mjs';
import { codesDe, estDansGroupe, libellesDe } from '../../../../shared/etats.mjs';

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

/** Source de financement normalisée d'une enveloppe (`'patrimoine'` ou `'cycle'` par défaut). */
export const envelopeSourceOf = (envelope) => (envelope?.fundingSource === 'patrimoine' ? 'patrimoine' : 'cycle');

/** Mode de coût des sous-éléments (`'time-spent'` ou `'time-left'` par défaut). */
export const taskCostModeOf = (envelope) => (TASK_COST_MODES.includes(envelope?.taskCostMode) ? envelope.taskCostMode : 'time-left');

export const isEnvelopeActive = (envelope) => envelope?.status === 'active' && !envelope?.abandonedAt;
export const isEnvelopeAbandoned = (envelope) => envelope?.status === 'abandoned' || Boolean(envelope?.abandonedAt);
export const isEnvelopeClosed = (envelope) => envelope?.status === 'closed';
export const isOpenRequest = (request) => estDansGroupe('FN_envelope_requests', 'status', request?.status, 'ouverte');
export const isActiveReturn = (ret) => Boolean(ret) && !ret.cancelledAt;
export const isTriggeredReturn = (ret) => Boolean(ret?.createdEntryId);
