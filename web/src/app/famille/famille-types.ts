import type { Type } from '@angular/core';

/** Un écran chargé à la demande, rangé dans `pages/`. */
export type FamilleEcran = () => Promise<Type<unknown>>;

/** Une adresse de Budget Famille. Les libellés sont des clés de texte (contenus/famille/textes-du-site.json). */
export interface FamillePage {
  /** Adresse sous /famille ('' : l'accueil). */
  slug: string;
  label: string;
  /** Pictogramme de l'onglet, pris dans le jeu commun de la présentation. */
  icone: string;
  /** Phrase d'aide, sous le titre de la page. */
  aide: string;
  ecran: FamilleEcran;
}
/** Une fiche ouverte depuis une page du menu. */
export interface FamilleFiche extends FamillePage { parent: string }

/** Une rubrique du menu : ses pages forment les onglets du cadre. */
export interface FamilleRubrique {
  cle: 'foyer' | 'argent' | 'projets' | 'epargne';
  numero: number;
  label: string;
  role: string;
  /** Teinte de la rubrique, prise dans le jeu commun de la présentation. */
  /** La même partie, telle que le cadre et la colonne de droite la nomment (`data-part`, `data-to`). */
  partie: 'quotidien' | 'budget' | 'projets' | 'patrimoine';
  teinte: 'astra-quotidien' | 'astra-budget' | 'astra-projets' | 'astra-patrimoine';
  pages: readonly FamillePage[];
  fiches?: readonly FamilleFiche[];
}
