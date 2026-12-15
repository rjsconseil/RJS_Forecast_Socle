import type { Type } from '@angular/core';

/**
 * Mon projet de vie : le contrat d'une étape du parcours. Chaque étape est déclarée dans son propre fichier
 * (`parcours/<etape>.ts`), possédé par un seul lot de travail ; `mpv-parcours.ts` les assemble dans l'ordre.
 *
 * Les libellés sont des clés de texte (famille « Textes des écrans : Mon projet de vie », clés `libelle.mpv.…`) :
 * ils se règlent dans Réglages › Écriture, avec les termes standard du dictionnaire (`{terme:TS_Cycle}`…).
 */

/** Les étapes, dans l'ordre du parcours : la page principale, puis les cinq étapes du cycle. */
export type MpvEtapeCle = 'quotidien' | 'preparer' | 'vivre' | 'projets' | 'cloturer' | 'patrimoine';

/** Teinte d'Astra qui repère une étape dans le bandeau (la page entière garde la teinte de Mon quotidien). */
export type MpvTeinte = 'quotidien' | 'projets' | 'budget' | 'patrimoine' | 'cycles';

/** Un écran chargé à la demande (copie propre à Mon projet de vie, rangée dans `pages/<etape>/`). */
export type MpvEcranCharge = () => Promise<Type<unknown>>;

/** Une page du menu. */
export interface MpvPage {
  /** Adresse sous /mon-projet-de-vie ('' : la page principale). */
  slug: string;
  /** Clé du libellé (menu, onglet, titre). */
  label: string;
  /** Clé de la phrase d'aide, sous le titre de la page. */
  aide: string;
  /** Adresse métier pour adapter les liens et les métadonnées du contrat commun. */
  source?: string;
  /** Chaque route possède son propre écran chargé à la demande. */
  ecran: MpvEcranCharge;
  /** Données de route propres à la page (lues par l'écran). */
  donnees?: Readonly<Record<string, unknown>>;
}

/** Un écran secondaire, ouvert depuis une page du menu : il en suit les onglets. */
export interface MpvEcranSecondaire extends MpvPage {
  parent: string;
  source: string;
}

/** Une fiche ou un détail suit la page qui l'ouvre. */
export type MpvFiche = MpvEcranSecondaire;

export interface MpvEtape {
  cle: MpvEtapeCle;
  /** Rang dans le parcours : 0 pour la page principale, 1 à 5 pour les étapes du cycle. */
  numero: number;
  /** Clé du nom de l'étape. */
  label: string;
  /** Clé de la phrase qui dit à quoi sert l'étape. */
  role: string;
  teinte: MpvTeinte;
  /** Icône du jeu d'Astra (`data-astra-icon`). */
  icone: string;
  pages: MpvPage[];
  ecrans?: MpvEcranSecondaire[];
  fiches?: MpvFiche[];
}
