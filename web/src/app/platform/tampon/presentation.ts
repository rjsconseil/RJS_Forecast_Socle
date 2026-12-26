/**
 * Point d'entrée réservé à la Présentation pure (côté gauche de la Frontière #1).
 *
 * Expose UNIQUEMENT les contrats visibles de Classe 1 (`VueUtilisateur`, `DirectivesNeutres`, `TonNeutre`)
 * et de Classe 2 (`CollecteUtilisateur`, `creerCollecte`). Zéro dépendance vers HTTP, `MpvAcces`, `Api`,
 * `TamponRafraichissement`, `TargetNavigation`, ni les types invisibles de Classe 3 / Classe 4.
 */
export type {
  CollecteUtilisateur,
  DirectivesNeutres,
  TonNeutre,
  VueUtilisateur,
} from './contrats-flux';
export {
  DIRECTIVES_VIDES,
  creerCollecte,
  projeterDirectivesNeutres,
  vueInitiale,
} from './contrats-flux';
