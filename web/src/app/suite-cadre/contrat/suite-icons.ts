/**
 * Les icônes du site (`presentation/styles/_icons.scss`). Un nom qui n'y est pas ne compile pas : une icône absente ne se
 * voit qu'à l'écran. Le garde-fou `npm run controle:poupees` vérifie que les deux listes restent les mêmes.
 */
export const SUITE_ICONS = [
  'bilans', 'bpm-astra', 'budget', 'calculs', 'calendrier', 'cloture', 'conseil', 'continuer', 'cycle', 'depense',
  'droits', 'echeance', 'entree', 'epingle', 'famille', 'financement', 'formats', 'historique', 'listes', 'maison',
  'membres', 'menu', 'meteo', 'mon-projet-de-vie', 'mouvements', 'nouveau', 'objectif', 'objectifs', 'ouvrir',
  'panneau', 'parametres', 'patrimoine', 'pilotage', 'plafonds', 'plus', 'precedent', 'profil', 'projection',
  'projets', 'quotidien', 'recapitulatif', 'recherche', 'reglages', 'reglements', 'suivant', 'taches', 'textes',
  'vocabulaire', 'votes',
] as const;

export type SuiteIcon = (typeof SUITE_ICONS)[number];
