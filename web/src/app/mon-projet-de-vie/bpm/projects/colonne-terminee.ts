import { computed, type Signal, signal } from '@angular/core';

/** Nombre de cartes terminées montrées avant de demander la suite. */
const CARTES_TERMINEES = 3;

/**
 * La colonne « Terminé » montre ses premières cartes ; les suivantes s'ouvrent à la demande.
 * Une carte `aSignaler` (un dépassement à facturer) passe devant et reste visible, même au-delà de trois.
 */
export function creerColonneTerminee<T>(toutes: Signal<T[]>, aSignaler: (carte: T) => boolean) {
  const signalees = computed(() => toutes().filter(aSignaler));
  const terminees = computed(() => [...signalees(), ...toutes().filter((carte) => !aSignaler(carte))]);
  const montrees = computed(() => Math.max(CARTES_TERMINEES, signalees().length));
  const depliee = signal(false);
  return {
    depliee,
    cartes: computed(() => (depliee() ? terminees() : terminees().slice(0, montrees()))),
    suite: computed(() => Math.max(0, terminees().length - montrees())),
    basculer: () => depliee.update((ouverte) => !ouverte),
  };
}
