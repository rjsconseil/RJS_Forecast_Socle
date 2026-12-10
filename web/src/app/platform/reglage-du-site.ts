// Réglage du site : le point de contrôle du site entier. Adresse et onglets déclarés une fois, pour le cadre commun
// (lien du bas du menu latéral) et pour la page servie par BPM-Astra.

export const REGLAGE_DU_SITE_URL = '/bpm-astra/reglage-du-site';
export const REGLAGE_DU_SITE_LABEL = 'Réglage du site';

export interface OngletReglage {
  /** Adresse sous la page ('' : vue d'ensemble). */
  slug: string;
  label: string;
  /** Ce que l'onglet réunit, en une phrase. */
  role: string;
  /** Faux tant que son contenu n'est pas construit : l'onglet est visible mais inactif. */
  pret: boolean;
}

export const REGLAGE_DU_SITE_ONGLETS: OngletReglage[] = [
  { slug: '', label: 'Vue d’ensemble', role: 'Ce que réunit le réglage du site.', pret: true },
  { slug: 'calculs', label: 'Calculs de base', role: 'Tous les calculs du site, rangés par famille : leur nom, leur source, leur formule avec les données sources, et leurs occurrences (les pages qui les affichent, les calculs qui les reprennent).', pret: true },
  { slug: 'formats', label: 'Formats', role: 'Comment tout le site écrit ses montants (tableaux et saisies, grandes cartes et projections) et ses pourcentages.', pret: true },
  { slug: 'parametres', label: 'Paramètres du site', role: 'Les autres réglages du grand noyau : types de profil, verrou du cycle suivant, sections du tableau de bord, calendriers, navigation, seuils et règles de décision.', pret: true },
  { slug: 'listes', label: 'Listes standard', role: 'Les postes standard proposés à tous les profils et les postes dont les dépenses sont indispensables, tenus ici pour tout le site.', pret: true },
];

// ---------- Section technique « Réglages » (3/12/2026) ----------
// Le Réglage du site devient une section à part entière, bâtie comme les autres (pages, bandeau, colonne d'outils),
// isolée sous « Tous les modules » dans le menu. Ses tables portent le préfixe REG_ (catalogue `api/src/socle/sections.json`).
// L'ancienne page (REGLAGE_DU_SITE_URL) reste servie en secours.

export const REGLAGES_URL = '/bpm-astra/reglages';
export const REGLAGES_LABEL = 'Réglages';
export const REGLAGES_ROLE = 'Le point de contrôle du site entier : ses calculs, leurs formats, ses listes, ses paramètres et son vocabulaire, réglés une fois pour toutes les pages, et les fonctionnalités transverses qui s’en servent.';

export type PageReglagesSlug = 'ensemble' | 'calculs' | 'formats' | 'parametres' | 'vocabulaire' | 'historique' | 'droits' | 'textes' | 'contenus' | 'rjsf-zones' | 'rjsf-termes' | 'rjsf-generation' | 'rjsf-debug';

/**
 * Deux catégories de pages dans la section :
 * - `pilotage` : les pages qui rendent le site pilotable par les données qu'elles règlent (calculs, formats, listes…) ;
 * - `transverse` : les MÉTA-FONCTIONNALITÉS du grand noyau, qui ne servent aucun besoin métier mais la capacité du socle
 *   à écrire ses écrans, en s'appuyant sur ces données (RJSF Texte Management).
 */
export type CategorieReglages = 'pilotage' | 'transverse';
export const CATEGORIES_REGLAGES: Readonly<Record<CategorieReglages, string>> = { pilotage: 'Pilotage du site', transverse: 'Fonctionnalités transverses' };

/**
 * Les onglets de la section (9/12/2026) : une famille de réglages par onglet, ses pages dessous. On entre par la Vue
 * d'ensemble, qui part des pages du site ; RJSF TM reste à part, en fonctionnalité transverse.
 */
export type OngletReglagesCle = 'ensemble' | 'calculs' | 'ecriture' | 'regles' | 'controle' | 'rjsf';
export interface OngletReglages {
  cle: OngletReglagesCle;
  label: string;
  /** Ce que l'onglet réunit, en une phrase (bulle de l'onglet, Vue d'ensemble). */
  role: string;
  categorie: CategorieReglages;
  /** Icône de l'onglet (jeu d'icônes de BPM-Astra). */
  icone: string;
}
export const ONGLETS_REGLAGES: readonly OngletReglages[] = [
  { cle: 'ensemble', icone: 'pilotage', label: 'Vue d’ensemble', categorie: 'pilotage', role: 'Chaque page du site et les réglages qui la pilotent.' },
  { cle: 'calculs', icone: 'calculs', label: 'Calculs', categorie: 'pilotage', role: 'Ce que le site calcule : les calculs, leurs noms et leurs sources.' },
  { cle: 'ecriture', icone: 'vocabulaire', label: 'Écriture', categorie: 'pilotage', role: 'Comment le site écrit : formats des chiffres, listes, vocabulaire et textes des pages.' },
  { cle: 'regles', icone: 'parametres', label: 'Règles et paramètres', categorie: 'pilotage', role: 'Comment le site décide : seuils, couleurs, profils, cycles, calendriers et navigation.' },
  { cle: 'controle', icone: 'historique', label: 'Contrôle', categorie: 'pilotage', role: 'Qui a changé quoi, les points de restauration, et qui peut régler quoi.' },
  { cle: 'rjsf', icone: 'textes', label: 'RJSF TM', categorie: 'transverse', role: 'RJSF Texte Management : comment le site compose ses phrases.' },
];

/** Anciennes adresses de la section, servies en redirection vers la page qui les a reprises. */
export const REGLAGES_REDIRECTIONS: Readonly<Record<string, PageReglagesSlug>> = { listes: 'formats' };

export interface PageReglages {
  slug: PageReglagesSlug;
  label: string;
  /** Une phrase sous le titre de la page. */
  lead: string;
  /** Onglet de la page : une famille de réglages. */
  onglet: OngletReglagesCle;
  /** Vrai : page de l'administration seule (les droits eux-mêmes), proposée à aucun autre compte. */
  administration?: boolean;
  /** Vrai : page de toute la section, visible dès qu'une famille de réglages l'est (Vue d'ensemble). */
  touteLaSection?: boolean;
  /** Famille de droits de la page, quand elle n'a pas la sienne (par défaut : son slug). */
  famille?: 'calculs' | 'formats' | 'parametres' | 'vocabulaire' | 'historique';
}

/** Les pages de la section, dans l'ordre des onglets puis de leurs pages (menu, onglets, parcours). */
export const REGLAGES_PAGES: readonly PageReglages[] = [
  { slug: 'ensemble', label: 'Vue d’ensemble', onglet: 'ensemble', touteLaSection: true,
    lead: 'Chaque page du site et ce qui la pilote : calculs, textes, termes, formats, listes, seuils et paramètres.' },
  { slug: 'calculs', label: 'Calculs de base', onglet: 'calculs', lead: 'Tous les calculs du site : leur nom, leur source, leur formule et partout où ils apparaissent.' },
  { slug: 'formats', label: 'Formats et listes', onglet: 'ecriture', lead: 'Comment tout le site écrit ses chiffres, et les listes qu’il propose partout.' },
  { slug: 'vocabulaire', label: 'Vocabulaire', onglet: 'ecriture', lead: 'Les mots qui ont dans le site le sens que RJS_Forecast leur donne, et les verbes des boutons.' },
  { slug: 'contenus', label: 'Textes des pages', onglet: 'ecriture', famille: 'vocabulaire',
    lead: 'Tous les textes écrits du site (titres, explications, libellés, messages), rangés par page du site ou par bloc, et modifiables ici.' },
  { slug: 'parametres', label: 'Paramètres du site', onglet: 'regles', lead: 'Les autres réglages communs : profils, cycles, tableau de bord, calendriers, navigation, seuils et règles.' },
  { slug: 'historique', label: 'Historique', onglet: 'controle', lead: 'Qui a changé quel réglage et quand, et les points de restauration pour revenir en arrière.' },
  { slug: 'droits', label: 'Droits', onglet: 'controle', lead: 'Qui peut voir ou régler chaque famille de réglages. Un administrateur règle tout.', administration: true },
  { slug: 'textes', label: 'RJSF TM', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'RJSF Texte Management : comment le site écrit ses phrases, phrases à trous complétées par le dictionnaire du socle, accords et situations.' },
  { slug: 'rjsf-zones', label: 'Textes et zones', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'Les zones du site où RJSF TM écrit : écrans, aides, météo et messages, leurs textes et les pages où ils s’affichent.' },
  { slug: 'rjsf-termes', label: 'Dictionnaire et termes', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'Chaque terme du dictionnaire du socle : ses formes, les phrases qui l’emploient et les pages où il apparaît.' },
  { slug: 'rjsf-generation', label: 'Génération de texte', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'Comment le site choisit une phrase selon la situation : les cas lus dans l’ordre, le ton, la phrase et ses valeurs.' },
  { slug: 'rjsf-debug', label: 'Débug', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'Les emplois des termes à relire : mots à plusieurs sens, mots qui ne suivent pas le genre, affichages changés.' },
];

/** Un onglet et ses pages visibles. */
export interface OngletVisible { onglet: OngletReglages; pages: PageReglages[] }

/** Les onglets qui ont au moins une page parmi celles données, dans leur ordre, avec ces pages. */
export const ongletsDe = (pages: readonly PageReglages[]): OngletVisible[] =>
  ONGLETS_REGLAGES.map((onglet) => ({ onglet, pages: pages.filter((p) => p.onglet === onglet.cle) })).filter((o) => o.pages.length);

/** L'onglet d'une page. */
export const ongletDe = (page: PageReglages): OngletReglages => ONGLETS_REGLAGES.find((o) => o.cle === page.onglet)!;

/** Catégorie d'une page de la section. */
export const categorieDe = (page: PageReglages): CategorieReglages => ongletDe(page).categorie;

export const reglagesUrl = (slug: PageReglagesSlug): string => `${REGLAGES_URL}/${slug}`;

/**
 * Bouton « Réglages de cette page » : l'adresse de la page affichée, à passer à la Vue d'ensemble (`?page=`). Rien
 * hors d'une page du site, dans Réglages ou l'ancienne page Réglage du site, ou sans accès à la Vue d'ensemble.
 */
export function pageAReglerDepuis(chemin: string, dansUnePageDuSite: boolean, pagesVisibles: readonly Pick<PageReglages, 'slug'>[]): string | null {
  if (!dansUnePageDuSite || chemin.startsWith(REGLAGES_URL) || chemin.startsWith(REGLAGE_DU_SITE_URL)) return null;
  return pagesVisibles.some((p) => p.slug === 'ensemble') ? chemin : null;
}
