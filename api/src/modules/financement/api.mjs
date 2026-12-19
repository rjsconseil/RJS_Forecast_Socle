// Façade publique du middleware transverse Financement (zone FN_, niveau 2).
// Constantes canoniques, prédicats purs et noms d'extensions partagés avec la base (schema/declarations.mjs)
// et les spécialisations consommatrices (Projets de la vie, Projet de vie, et tout futur domaine financé).
import { listeSysteme } from '../../socle/listes-systeme.mjs';

export const ENVELOPE_STATUSES = Object.freeze(['active', 'abandoned', 'closed']);
export const ENVELOPE_TARGET_TYPES = Object.freeze(['coreProject']);
export const FUNDING_SOURCES = Object.freeze(['cycle', 'patrimoine']);
export const TASK_COST_MODES = Object.freeze(['time-left', 'time-spent']);
export const OVERRUN_STATUSES = Object.freeze(['pending', 'approved', 'refused', 'billed', 'cancelled']);
export const OVERRUN_REASONS = Object.freeze(['ventilation', 'reglement']);
export const REQUEST_STATUSES = Object.freeze(['pending', 'awaiting-life', 'approved', 'refused', 'cancelled']);
export const RETURN_CADENCES = Object.freeze(['once', 'weekly', 'monthly', 'yearly']);

export const ENVELOPE_STATUS_LABELS = Object.freeze({
  active: 'Active',
  abandoned: 'Abandonnée',
  closed: 'Clôturée',
});

export const OVERRUN_REASON_LABELS = Object.freeze({
  ventilation: 'Part de budget d’un sous-élément',
  reglement: 'Règlement d’une dépense',
});

export const OVERRUN_STATUS_LABELS = Object.freeze({
  pending: 'En attente de décision',
  approved: 'Autorisé · moyens réservés, sans dépense',
  refused: 'Refusé',
  billed: 'Consolidé dans l’enveloppe, sans dépense',
  cancelled: 'Annulé · enveloppe abandonnée ou clôturée',
});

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
export const isOpenRequest = (request) => request?.status === 'pending' || request?.status === 'awaiting-life';
export const isActiveReturn = (ret) => Boolean(ret) && !ret.cancelledAt;
export const isTriggeredReturn = (ret) => Boolean(ret?.createdEntryId);
