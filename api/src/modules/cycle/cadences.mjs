// Cadences du temps : vocabulaire commun des répétitions, adossé aux fréquences du moteur M6 (`m_moteur/shared/m_time.mjs`).
import { listeSysteme } from '../../../../m_moteur/api/m_settings/m_system_lists.mjs';
import { codesDe } from '../../../../shared/produit/etats.mjs';
import { M_YEARLY_FREQUENCY, m_monthlyAverage } from '../../../../m_moteur/shared/m_time.mjs';

export const CADENCES = codesDe('cadence');
/** Libellés des cadences : liste système réglable. */
export const CADENCE_LABEL = listeSysteme('recurrences.cadence');
/** Fréquence annuelle d'une cadence (apport annuel = apport par période × fréquence). */
export const PER_YEAR = { weekly: M_YEARLY_FREQUENCY.weekly, monthly: M_YEARLY_FREQUENCY.monthly, yearly: M_YEARLY_FREQUENCY.yearly };
export const monthlyAverageCents = m_monthlyAverage;
