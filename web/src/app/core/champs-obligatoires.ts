import { Pipe, type PipeTransform } from '@angular/core';

/**
 * Champs rendus obligatoires dans Réglages › Champs obligatoires. Le contrôle est fait par le serveur, à l'entrée du
 * CHUB ; le site les lit au démarrage pour les annoncer dans ses formulaires avant l'envoi.
 */
export type StatutDeChamp = 'systeme' | 'defaut' | 'choix';
export interface ChampDeFormulaire {
  champ: string;
  nom: string;
  statut: StatutDeChamp;
  /** Une condition (« demandée à la création ») ou, pour un champ rempli par défaut, la valeur posée. */
  precision: string | null;
  obligatoire: boolean;
}
export interface FormulaireDuSite {
  cle: string;
  nom: string;
  section: string;
  /** Saisie rapide qui n'a pas tous les champs : elle est refusée quand un champ obligatoire lui manque. */
  ajoutRapide: string | null;
  demandes: string[];
  champs: ChampDeFormulaire[];
}
/** Les choix de l'administration : `{ operation: ['note'] }`. */
export type ChoixDesChamps = Record<string, string[]>;
export interface ChampsObligatoires {
  parametre: { key: string; revision: number; origin: string; updatedAt: string | null; value: ChoixDesChamps };
  formulaires: FormulaireDuSite[];
}

let enVigueur: ChoixDesChamps = {};

/** Remplace les choix en vigueur (au démarrage, puis après un réglage). */
export function applyChampsObligatoires(choix: ChoixDesChamps | null | undefined): void {
  enVigueur = choix ?? {};
}

export const estObligatoire = (formulaire: string, champ: string): boolean => enVigueur[formulaire]?.includes(champ) ?? false;

/** Le libellé d'un champ, avec « obligatoire » à la place de « facultatif » (ou à la suite) quand il l'est devenu. */
export function avecMention(libelle: string, formulaire: string, champ: string): string {
  if (!estObligatoire(formulaire, champ)) return libelle;
  return /facultati(?:f|ve)/.test(libelle) ? libelle.replace(/facultati(?:f|ve)/, 'obligatoire') : `${libelle} (obligatoire)`;
}

/** Après le pipe `texte` : `mention: 'operation' : 'note'`. */
@Pipe({ name: 'mention' })
export class MentionPipe implements PipeTransform {
  transform = avecMention;
}
