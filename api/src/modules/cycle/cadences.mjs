// Cadences du temps : vocabulaire commun des répétitions, adossé aux fréquences du moteur M6 (`shared/moteur/m_temps.mjs`).
import { listeSysteme } from '../../moteur/m_reglages/m_listes_systeme.mjs';
import { codesDe } from '../../../../shared/produit/etats.mjs';
import { M_FREQUENCE_ANNUELLE, m_moyenneMensuelle } from '../../../../shared/moteur/m_temps.mjs';

export const CADENCES = codesDe('cadence');
/** Libellés des cadences : liste système réglable. */
export const CADENCE_LABEL = listeSysteme('recurrences.cadence');
/** Fréquence annuelle d'une cadence (apport annuel = apport par période × fréquence). */
export const PER_YEAR = { weekly: M_FREQUENCE_ANNUELLE.weekly, monthly: M_FREQUENCE_ANNUELLE.monthly, yearly: M_FREQUENCE_ANNUELLE.yearly };
export const monthlyAverageCents = m_moyenneMensuelle;
