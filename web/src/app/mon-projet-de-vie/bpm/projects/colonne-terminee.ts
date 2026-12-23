import { computed, type Signal, signal } from '@angular/core';

/** Nombre de cartes terminées montrées avant de demander la suite. */
const CARTES_TERMINEES = 3;

/** La colonne « Terminé » montre ses premières cartes ; les suivantes s'ouvrent à la demande. */
export function creerColonneTerminee<T>(terminees: Signal<T[]>) {
  const depliee = signal(false);
  return {
    depliee,
    cartes: computed(() => (depliee() ? terminees() : terminees().slice(0, CARTES_TERMINEES))),
    suite: computed(() => Math.max(0, terminees().length - CARTES_TERMINEES)),
    basculer: () => depliee.update((ouverte) => !ouverte),
  };
}
