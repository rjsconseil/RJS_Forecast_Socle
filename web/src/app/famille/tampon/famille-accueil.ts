import { Injectable, computed, inject } from '@angular/core';
import { FamilleFoyer } from './famille-foyer';
import { avecLien, relaisLecture } from './famille-relais';
import { lienVers } from '../famille-parcours';
import type { Attente } from './famille-modeles';

/** Une question qui attend à la fois un avis et un vote ne compte qu'une fois : le vote passe devant. */
export function parSujet(attentes: readonly Attente[]): (Attente & { vote: boolean })[] {
  const sujets = new Map<string, Attente & { vote: boolean }>();
  for (const a of attentes) {
    const deja = sujets.get(a.sujetId);
    sujets.set(a.sujetId, { ...(deja ?? a), vote: a.type === 'vote' || !!deja?.vote, relance: a.relance || !!deja?.relance });
  }
  return [...sujets.values()];
}

/** La synthèse du foyer, lue une fois par le cadre : l'accueil l'affiche en entier, les autres pages en tirent la priorité et les liens. */
@Injectable()
export class FamilleAccueil {
  private readonly foyer = inject(FamilleFoyer);
  readonly relais = relaisLecture('CHUB.FAMILLE.COCKPIT.LIRE', () => (this.foyer.foyer() ? {} : null), (brut) => ({
    ...brut, alertes: avecLien(brut.alertes), attentes: parSujet(brut.attentes).map((a) => ({ ...a, ...lienVers('sujet', a.sujetId, a.projetId) })),
  }));
  /** Ce qui presse le plus : un avis attendu de la personne, sinon le premier point d'attention du foyer. */
  readonly priorite = computed(() => {
    const lu = this.relais.vue().donnees;
    return { attente: lu?.attentes[0] ?? null, alerte: lu?.attentes.length ? null : lu?.alertes[0] ?? null };
  });
}
