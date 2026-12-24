// Le visage de chacun et l'image d'un projet : la base garde un code, l'écran le dessine. Aucune déduction sur la personne :
// sans emblème choisi, c'est l'initiale de son nom.
import { Injectable, inject } from '@angular/core';
import { FamilleFoyer } from './famille-foyer';

const EMBLEMES: Record<string, string> = {
  renard: '🦊', panda: '🐼', hibou: '🦉', tortue: '🐢', papillon: '🦋', dauphin: '🐬', lion: '🦁', lapin: '🐰',
  chat: '🐱', chien: '🐶', licorne: '🦄', ours: '🐻', tournesol: '🌻', ballon: '⚽', guitare: '🎸', fusee: '🚀',
};
const PROJETS: Record<string, string> = { voyage: '🏖️', travaux: '🔨', evenement: '🎉', achat: '🛍️', autre: '⭐' };

/** Les couleurs qu'un membre peut choisir, dans l'ordre des teintes d'une répartition (`t1` à `t8`). */
export const COULEURS = ['azur', 'corail', 'menthe', 'soleil', 'rose', 'sapin', 'violet', 'cerise'];
export type TeinteDeMembre = 't1' | 't2' | 't3' | 't4' | 't5' | 't6' | 't7' | 't8';
/** La teinte d'une part de répartition qui représente une personne : sa propre couleur. */
export const teinteDe = (couleur: string | null | undefined): TeinteDeMembre => `t${Math.max(COULEURS.indexOf(couleur ?? ''), 0) + 1}` as TeinteDeMembre;

export const signeDe = (embleme: string | null | undefined, nom: string): string => EMBLEMES[embleme ?? ''] ?? (nom.trim().slice(0, 1).toLocaleUpperCase('fr') || '?');
export const imageDuProjet = (gabarit: string | null | undefined): string => PROJETS[gabarit ?? ''] ?? PROJETS['autre'];

/** De quoi dessiner une personne ; `couleur` vaut `null` pour le pot commun ou quelqu'un qui a quitté le foyer. */
export interface Portrait { id: string | null; nom: string; couleur: string | null; signe: string }

@Injectable({ providedIn: 'root' })
export class FamillePortraits {
  private readonly foyer = inject(FamilleFoyer);
  /** Le portrait d'un membre du foyer ; `nom` sert pour une personne partie, que le foyer ne liste plus. */
  de(id: string | null | undefined, nom?: string | null): Portrait {
    const membre = id ? this.foyer.membres().find((m) => m.id === id) : undefined;
    const affiche = membre?.nom ?? nom ?? '';
    return { id: id ?? null, nom: affiche, couleur: membre?.couleur ?? null, signe: signeDe(membre?.embleme, affiche) };
  }
}
