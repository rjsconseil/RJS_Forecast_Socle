/**
 * Point d'entrée unique de la Zone Tampon (`platform/tampon/`) — Frontière #1 ⇄ Back-Office.
 *
 * Contient le Cadre Relais invariant (`creerRelaisEcran`, `creerRelaisAction`, `creerRelaisNavigation`,
 * `traduireErreurTampon`) et la taxonomie normative des 4 classes de flux (`VueUtilisateur`, `CollecteUtilisateur`,
 * `ContexteTechniqueEntrant`, `PilotageInterface` en 6 sous-types `4a`–`4f`).
 *
 * Les composants de Présentation pure ne doivent importer d'ici QUE les types de Classe 1 (`VueUtilisateur`,
 * `DirectivesNeutres`, `TonNeutre`) et de Classe 2 (`CollecteUtilisateur`, `creerCollecte`).
 */
export * from './contrats-flux';
export * from './tampon-contexte';
export * from './tampon-brouillons';
export * from './relais-erreur';
export * from './relais-navigation';
export * from './relais-ecran';
export * from './relais-action';
export * from './relais-simple';
