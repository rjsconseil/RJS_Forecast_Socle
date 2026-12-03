// Cadences du temps : le vocabulaire commun des répétitions (récurrences de Budget, apports de Patrimoine).
import { listeSysteme } from '../../socle/listes-systeme.mjs';
export const CADENCES = ['weekly', 'monthly', 'yearly'];
/** Libellés des cadences : liste système réglable. */
export const CADENCE_LABEL = listeSysteme('recurrences.cadence');
/** Fréquence annuelle d'une cadence (apport annuel = apport par période × fréquence). */
export const PER_YEAR = { weekly: 52, monthly: 12, yearly: 1 };
export const monthlyAverageCents = (amountCents, cadence) => Math.round((amountCents * PER_YEAR[cadence]) / 12);
