// Utilitaires purs de la vue « Gestion du projet de vie » (extraits de bpm/life.mjs).
import { listeSysteme } from '../../socle/listes-systeme.mjs';
import { centsInsecables } from '../../socle/format-chiffres.mjs';
import { centerRefOf, natureOf } from './natures.mjs';

export const RESULT = 'bpm.resultatPeriode';
export const KEYS = [
  'bpm.revenus', 'bpm.charges', 'bpm.chargesProjets', 'bpm.revenusProjets', RESULT, 'bpm.resteARecevoir', 'bpm.resteAPayer', 'bpm.soldeAttendu', 'bpm.resultatPrevu',
  'bpm.recuAvance', 'bpm.payeAvance', 'bpm.soldeAvecAvances', 'bpm.revenusPrevus',
  'bpm.tauxEpargne', 'bpm.consommationCharges', 'bpm.patrimoineConstitue', 'bpm.patrimoineDisponible', 'bpm.patrimoineFinPeriode', 'bpm.progressionObjectif', 'bpm.resteObjectif',
  'bpm.ecartResultat',
];
export const OPEN = ['late', 'due', 'pending'];
export const eur = (c) => centsInsecables(c);
export const signed = (c) => (c > 0 ? '+' : '') + eur(c);
/** Libellés des états d'un signal : liste système réglable, la même pour le projet de vie et la météo. */
export const HEALTH_LABEL = listeSysteme('signaux.sante');
export const INITIAL_GAP_PCT = 2;
export const INITIAL_GAP_MIN_CENTS = 1000;
export const SURPLUS_USE_NOTE = 'L’usage de l’excédent capitalisé (placements, affectations) relève d’un module à venir : cette page constate ce qui s’accumule et pilote ce qui l’alimente.';
export const DUE_ELEMENTS = new Set(['revenu', 'revenu-recurrent', 'depense', 'depense-recurrente', 'reglement-projet']);

export const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
export const pct = (part, whole) => (whole > 0 && part !== null ? Math.round((part / whole) * 1000) / 10 : null);
/** Jours d'une période au jour donné : total, écoulés (bornés à la période), restants, part écoulée. */
export function joursDeLaPeriode(debut, fin, jour) {
  const total = days(debut, fin) + 1;
  const elapsed = Math.min(Math.max(days(debut, jour) + 1, 0), total);
  return { total, elapsed, left: total - elapsed, elapsedPct: pct(elapsed, total) };
}
export const pad = (n) => String(n).padStart(2, '0');
export const addMonthsKey = (key, n) => {
  const [y, m] = key.split('-').map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
};
/** Un résultat atteint l'épargne visée à partir de la part réglée (`atteinte`, en %, Réglages › Seuils et règles). */
export const atteint = (resultatCents, cibleCents, atteinte) => resultatCents * 100 >= cibleCents * atteinte;
/**
 * Manque du solde attendu sur le budget initial quand il dépasse le seuil de vigilance (au moins INITIAL_GAP_MIN_CENTS,
 * ou INITIAL_GAP_PCT % des revenus prévus) ; null sinon. `ecartCents` = solde attendu − budget initial.
 */
export function manqueSurLeBudgetInitial(ecartCents, revenusPrevusCents) {
  if (ecartCents === null) return null;
  const seuil = Math.max(INITIAL_GAP_MIN_CENTS, Math.round(((revenusPrevusCents ?? 0) * INITIAL_GAP_PCT) / 100));
  return -ecartCents > seuil ? -ecartCents : null;
}
export const health = (state, alert = null) => ({ health: state, healthLabel: HEALTH_LABEL[state], alert });

/** Ligne réduite pour l'affichage (le détail complet se lit par `/api/bpm/lines/:id`). */
export const lineOf = (l, essentials) => ({
  id: l.id,
  label: l.label,
  direction: l.direction,
  nature: natureOf(l, essentials),
  plannedDate: l.plannedDate,
  plannedCents: l.plannedCents,
  realizedDate: l.realizedDate ?? null,
  realizedCents: l.realizedCents ?? null,
  settled: !!l.settled,
  status: l.status,
  statusLabel: l.statusLabel,
  costCenterRef: centerRefOf(l),
  costCenterLabel: l.costCenterLabel ?? null,
  cadenceLabel: l.cadenceLabel ?? null,
});
