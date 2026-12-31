// P3 · Façade publique du middleware Patrimoine : la seule porte d'import pour les modules qui en dépendent.
export { GOAL_TYPES } from './projection.mjs';
export { percent } from '../../../../m_moteur/api/m_validation.mjs';

/** Stock d'ouverture d'un patrimoine en centimes (`PT_patrimoines.openingStockCents`), ou `null` si non renseigné. */
export const openingStockCentsOf = (patrimoine) => patrimoine?.openingStockCents ?? null;

/** Vrai si le stock d'ouverture du patrimoine est renseigné (`openingStockCents !== null`). */
export const hasOpeningStock = (patrimoine) => openingStockCentsOf(patrimoine) !== null;
