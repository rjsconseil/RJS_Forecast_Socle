// Façade publique du middleware transverse Financement (zone FN_, niveau 2).
// Constantes canoniques du domaine Financement, partagées avec la base (schema/declarations.mjs)
// et les spécialisations consommatrices (Projets de la vie, Projet de vie, futurs domaines).
export const ENVELOPE_STATUSES = Object.freeze(['active', 'abandoned', 'closed']);
export const ENVELOPE_TARGET_TYPES = Object.freeze(['coreProject']);
export const FUNDING_SOURCES = Object.freeze(['cycle', 'patrimoine']);
export const TASK_COST_MODES = Object.freeze(['time-left', 'time-spent']);
export const OVERRUN_STATUSES = Object.freeze(['pending', 'approved', 'refused', 'billed', 'cancelled']);
export const OVERRUN_REASONS = Object.freeze(['ventilation', 'reglement']);
export const REQUEST_STATUSES = Object.freeze(['pending', 'awaiting-life', 'approved', 'refused', 'cancelled']);
export const RETURN_CADENCES = Object.freeze(['once', 'weekly', 'monthly', 'yearly']);
