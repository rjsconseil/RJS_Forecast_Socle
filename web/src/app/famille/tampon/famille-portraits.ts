// Le visage de chacun et l'image d'un projet : la base garde un code, l'écran le dessine. Aucune déduction sur la personne :
// sans emblème choisi, c'est l'initiale de son nom.
import { Injectable, inject } from '@angular/core';
import { FamilleFoyer } from './famille-foyer';

const EMBLEMES: Record<string, string> = {
  renard: '🦊', panda: '🐼', hibou: '🦉', tortue: '🐢', papillon: '🦋', dauphin: '🐬', lion: '🦁', lapin: '🐰',
  chat: '🐱', chien: '🐶', licorne: '🦄', ours: '🐻', tournesol: '🌻', ballon: '⚽', guitare: '🎸', fusee: '🚀',
};
const PROJETS: Record<string, string> = { voyage: '🏖️', travaux: '🔨', evenement: '🎉', achat: '🛍️', autre: '⭐' };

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
