// Lectures BPM — constantes et conversions communes aux lectures (périmètres, statuts, natures, montants d'adresse).
import { money, nombreSaisi } from '../../../../m_moteur/api/m_validation.mjs';
import { NATURES } from './natures.mjs';
import { listeSysteme } from '../../../../m_moteur/api/m_settings/m_system_lists.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';

export const RESULT = 'bpm.resultatPeriode';
export const SUMMARY_KEYS = ['bpm.revenus', 'bpm.charges', RESULT, 'bpm.resteARecevoir', 'bpm.resteAPayer', 'bpm.soldeAttendu', 'bpm.resultatPrevu', 'bpm.tauxEpargne', 'bpm.patrimoineConstitue', 'bpm.patrimoineDisponible', 'bpm.patrimoineFinPeriode', 'bpm.progressionObjectif', 'bpm.resteObjectif'];
/** Libellés des statuts d'échéance : liste système réglable. */
export const STATUS_LABEL = listeSysteme('echeances.statut');
export const NATURE_ORDER = ['entrees', ...NATURES];
export const WITH_PROJECTS = 'life-with-projects';
export const SCOPE_LABELS = {
  principal: 'Budget du projet de vie',
  consolidated: 'Tous les Budgets du user (chaque Budget une fois ; aucun flux père/enfant calculé)',
  [WITH_PROJECTS]: 'Quotidien et projets de la vie',
};

export const sign = (direction) => (direction === ETATS.sens.income ? 1 : -1);

/** Montant venant d'une adresse (texte « 12,50 » ou « 12.50 ») : converti à la frontière, puis validé en centimes. */
export const queryMoney = (field, value, opts) => money(field, nombreSaisi(value), opts);
