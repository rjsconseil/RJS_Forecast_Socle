import { computed, inject } from '@angular/core';
import { creerRelaisEcran, type RelaisEcran } from '../../platform/tampon';
import { lienVers, type LienFamille } from '../famille-parcours';
import { FamilleAcces, type Entree } from './famille-acces';
import type { Alerte, LecturesFamille } from './famille-modeles';

type Lecture<D extends keyof LecturesFamille> = LecturesFamille[D];

/**
 * Le relais d'une lecture `CHUB.FAMILLE.*` : relu quand `entree` change, après chaque geste et à chaque changement fait
 * par un autre membre du foyer. `entree` rend `null` tant qu'il n'y a rien à lire ; `projeter` prépare l'affichage.
 */
export function relaisLecture<D extends keyof LecturesFamille>(demande: D, entree?: () => Entree | null): RelaisEcran<Lecture<D> | null, Lecture<D>>;
export function relaisLecture<D extends keyof LecturesFamille, V>(demande: D, entree: () => Entree | null, projeter: (brut: Lecture<D>) => V): RelaisEcran<Lecture<D> | null, V>;
export function relaisLecture<D extends keyof LecturesFamille>(demande: D, entree: () => Entree | null = () => ({}), projeter: (brut: Lecture<D>) => unknown = (brut) => brut) {
  const acces = inject(FamilleAcces);
  const relais = creerRelaisEcran<Entree | null, Lecture<D> | null, unknown>({
    cle: entree,
    charger: async (demandee) => (demandee ? acces.lire(demande, demandee) : null),
    projeter: (brut) => ({ donnees: brut === null ? null : projeter(brut) }),
  });
  // Une page réservée aux parents n'est pas une panne : l'écran le dit sans proposer de réessayer.
  const reservee = () => ['FORBIDDEN', 'FORBIDDEN_BY_RULE'].includes(relais.erreurTraduite()?.diagnostic.code ?? '');
  return { ...relais, vue: computed(() => ({ ...relais.vue(), reservee: reservee() })) };
}

/** Les champs renseignés seulement : une adresse sans filtre ne demande rien de plus au serveur. */
export const renseignes = (entree: Record<string, string | undefined>): Entree => Object.fromEntries(Object.entries(entree).filter(([, valeur]) => valeur));

export type AlerteVue = Alerte & LienFamille;
/** Une alerte sait où elle se règle. */
export const avecLien = (alertes: readonly Alerte[]): AlerteVue[] => alertes.map((a) => ({ ...a, ...lienVers(a.cibleType, a.cibleId, a.projetId) }));
