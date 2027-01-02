import type { EffectiveParameter } from '../../core/models';

/** Les familles de règles de Programme, dans l'ordre de leurs onglets ; une règle suit le service qui la porte. */
const FAMILLES = {
  argent: ['financement.', 'budget.'],
  cycles: ['cycle.', 'bpm.', 'seuil.', 'defaut.'],
  capital: ['patrimoine.'],
  gouvernance: ['opsGouv.', 'core.'],
  tickets: ['opsTickets.', 'programme.'],
  mco: ['opsMco.', 'exp.'],
  outils: ['opsEtatsOutils.', 'ops2iam.'],
  savoir: ['opsSavoir.'],
} as const;

export type FamilleDeRegles = keyof typeof FAMILLES;
export const FAMILLES_DE_REGLES = Object.keys(FAMILLES) as FamilleDeRegles[];

/** Ce qu'une carte sait régler : oui ou non, un nombre, un choix. Une liste ou un objet garde son propre écran. */
const seRegleIci = (p: EffectiveParameter): boolean =>
  p.type === 'boolean' || p.type === 'integer' || p.type === 'number' || (p.type === 'text' && Boolean(p.choices?.length));

/** La famille d'une règle ; null pour ce qui règle le site entier (couleurs, formats, mots) ou une autre application. */
export function familleDeLaRegle(p: EffectiveParameter): FamilleDeRegles | null {
  if (!seRegleIci(p)) return null;
  return FAMILLES_DE_REGLES.find((f) => FAMILLES[f].some((debut) => p.key.startsWith(debut))) ?? null;
}
