// Deux petites fabriques de la Zone Tampon (`platform/tampon/`), pour les gestes trop simples pour un relais complet :
//   - `creerEcriture` : une écriture à la fois, son état d'attente et son erreur prête à afficher ;
//   - `creerDerniereLecture` : de plusieurs lectures lancées à la suite, seule la dernière compte.
// Une écriture qui porte une clé d'idempotence ou des révisions passe par `creerRelaisAction` ; un écran entier, par `creerRelaisEcran`.
import { signal, type Signal } from '@angular/core';
import { traduireErreurTampon, type ErreurTraduite } from './relais-erreur';

export interface Ecriture<TErreur> {
  /** Vrai pendant l'écriture ; une seconde demande est alors ignorée. */
  readonly enCours: Signal<boolean>;
  /** Erreur affichée : `aucune` au départ et à chaque nouvel essai. */
  readonly erreur: Signal<TErreur>;
  /** Pose (saisie refusée avant l'envoi) ou efface l'erreur affichée. */
  signaler(erreur: TErreur): void;
  /** Exécute l'écriture. Rend son résultat, ou `null` si elle est refusée ou si une autre est en cours. */
  lancer<T>(ecrire: () => Promise<T>): Promise<T | null>;
}

/** Une écriture simple ; `traduire` donne à l'écran l'erreur dont il a besoin (un message, un champ, un conflit). */
export function creerEcriture<TErreur>(aucune: TErreur, traduire: (erreur: ErreurTraduite) => TErreur): Ecriture<TErreur> {
  const enCours = signal(false);
  const erreur = signal<TErreur>(aucune);
  return {
    enCours: enCours.asReadonly(),
    erreur: erreur.asReadonly(),
    signaler: (nouvelle) => erreur.set(nouvelle),
    async lancer(ecrire) {
      if (enCours()) return null;
      enCours.set(true);
      erreur.set(aucune);
      try {
        return await ecrire();
      } catch (refus) {
        erreur.set(traduire(traduireErreurTampon(refus)));
        return null;
      } finally {
        enCours.set(false);
      }
    },
  };
}

export interface SuiteLecture<T> {
  readonly recu: (reponse: T) => void;
  readonly echec: (erreur: unknown) => void;
  /** Appelée après l'une ou l'autre, pour lever l'état de chargement. */
  readonly fin?: () => void;
}

/** Lecture relancée au fil des changements : une réponse dépassée par une demande plus récente est ignorée. */
export function creerDerniereLecture(): <T>(lire: () => Promise<T>, suite: SuiteLecture<T>) => Promise<void> {
  let derniere = 0;
  return async (lire, suite) => {
    const demande = ++derniere;
    const actuelle = () => demande === derniere;
    try {
      const reponse = await lire();
      if (actuelle()) suite.recu(reponse);
    } catch (erreur) {
      if (actuelle()) suite.echec(erreur);
    } finally {
      if (actuelle()) suite.fin?.();
    }
  };
}
