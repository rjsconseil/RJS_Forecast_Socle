// Le réglage d'un plafond, pendant la saisie : l'échelle du curseur, le reste ou le dépassement et le niveau atteint.
// Copie des règles de la fenêtre des plafonds de BPM-Astra (bpm/ui/cap-dialog.ts et caps.ts) : les deux applications
// restent indépendantes. Les chiffres enregistrés, eux, viennent toujours de la base.
import { enCentimes, parseAmount } from '../../core/format';
import { seuils } from '../../core/seuils';
import { texteDuSite } from '../../core/textes';

export type NiveauDePlafond = 'none' | 'low' | 'mid' | 'high' | 'near' | 'over';

/** Le niveau d'un plafond qu'on est en train de régler, avec les seuils du site. */
export function niveauDuPlafond(plafondCents: number | null, consommeCents: number): NiveauDePlafond {
  if (!plafondCents) return 'none';
  const part = (consommeCents / plafondCents) * 100;
  const { mid, high, near } = seuils().jauges;
  return part > 100 ? 'over' : part >= near ? 'near' : part >= high ? 'high' : part >= mid ? 'mid' : 'low';
}

/** Où en est un poste : la couleur, un mot pour qui voit les montants, une phrase simple pour qui ne les voit pas. */
export interface EtatDePlafond { ton: 'danger' | 'attente' | 'succes'; mot: string; phrase: string }
const ETATS: Record<string, EtatDePlafond> = {
  over: { ton: 'danger', mot: 'libelle.famille.budget.niveau-depasse', phrase: 'libelle.famille.plafonds.phrase-depasse' },
  near: { ton: 'attente', mot: 'libelle.famille.plafonds.presque-atteint', phrase: 'libelle.famille.plafonds.phrase-proche' },
  high: { ton: 'attente', mot: 'libelle.famille.mois.a-surveiller', phrase: 'libelle.famille.plafonds.phrase-surveiller' },
};
const TENU: EtatDePlafond = { ton: 'succes', mot: 'libelle.famille.budget.niveau-tenu', phrase: 'libelle.famille.plafonds.phrase-tenu' };
export const etatDuPlafond = (niveau: string | null | undefined): EtatDePlafond => ETATS[niveau ?? ''] ?? TENU;

/** La légende des cinq niveaux, dans l'ordre. */
export function legendeDesNiveaux(): { niveau: NiveauDePlafond; texte: string }[] {
  const { mid, high, near } = seuils().jauges;
  const entre = (debut: number, fin: number) => texteDuSite('libelle.famille.plafonds.entre', { debut, fin });
  return [
    { niveau: 'low', texte: texteDuSite('libelle.budget.plafonds.moins-de-valeur', { valeur: mid }) }, { niveau: 'mid', texte: entre(mid, high) }, { niveau: 'high', texte: entre(high, near) },
    { niveau: 'near', texte: entre(near, 100) }, { niveau: 'over', texte: texteDuSite('libelle.budget.plafonds.au-dela-de-100') },
  ];
}

/** Pas du curseur, en centimes, selon l'étendue de l'échelle : 5 €, 10 €, 50 € ou 100 €. */
const pasDuCurseur = (maxCents: number): number => (maxCents <= 50000 ? 500 : maxCents <= 200000 ? 1000 : maxCents <= 1000000 ? 5000 : 10000);

/** Une fois et demie le plus grand du plafond et du consommé, arrondie : le curseur a toujours de la place à droite. */
export function echelleDuPlafond(plafondCents: number | null, consommeCents: number): { pas: number; max: number } {
  const brut = Math.max(plafondCents ?? 0, consommeCents, 10000) * 1.5;
  const pas = pasDuCurseur(brut);
  return { pas, max: Math.ceil(brut / (pas * 10)) * pas * 10 };
}
/** Ce que devient le poste avec le plafond saisi : ce qu'il reste à dépenser, ou de combien il dépasse. */
export function effetDuPlafond(plafondCents: number | null, consommeCents: number): { ecartCents: number | null; depasse: boolean; part: number | null; niveau: NiveauDePlafond } {
  if (!plafondCents) return { ecartCents: null, depasse: false, part: null, niveau: 'none' };
  const ecart = plafondCents - consommeCents;
  return { ecartCents: Math.abs(ecart), depasse: ecart < 0, part: (consommeCents / plafondCents) * 100, niveau: niveauDuPlafond(plafondCents, consommeCents) };
}

/** Le plafond, en euros, tel qu'on l'écrit dans la fenêtre ; vide quand il n'y en a pas. */
export const plafondEcrit = (cents: number | null): string => (cents === null ? '' : String(cents / 100).replace('.', ','));
/** Le montant écrit, en centimes : `null` s'il est vide, `invalid` s'il est illisible, nul ou négatif. */
export function plafondLu(texte: string): number | null | 'invalid' {
  const lu = parseAmount(texte);
  if (typeof lu !== 'number') return lu;
  return lu > 0 ? enCentimes(lu) : 'invalid';
}
