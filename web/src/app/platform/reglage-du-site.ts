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

export type PageReglagesSlug = 'calculs' | 'formats' | 'parametres' | 'vocabulaire' | 'historique' | 'droits' | 'textes' | 'contenus';

/**
 * Deux catégories de pages dans la section :
 * - `pilotage` : les pages qui rendent le site pilotable par les données qu'elles règlent (calculs, formats, listes…) ;
 * - `transverse` : les MÉTA-FONCTIONNALITÉS du grand noyau, qui ne servent aucun besoin métier mais la capacité du socle
 *   à écrire ses écrans, en s'appuyant sur ces données (RJSF Texte Management).
 */
export type CategorieReglages = 'pilotage' | 'transverse';
export const CATEGORIES_REGLAGES: Readonly<Record<CategorieReglages, string>> = { pilotage: 'Pilotage du site', transverse: 'Fonctionnalités transverses' };

/** Anciennes adresses de la section, servies en redirection vers la page qui les a reprises. */
export const REGLAGES_REDIRECTIONS: Readonly<Record<string, PageReglagesSlug>> = { listes: 'formats' };

export interface PageReglages {
  slug: PageReglagesSlug;
  label: string;
  /** Une phrase sous le titre de la page. */
  lead: string;
  /** Vrai : page de l'administration seule (les droits eux-mêmes), proposée à aucun autre compte. */
  administration?: boolean;
  /** Catégorie de la page (pilotage par défaut). */
  categorie?: CategorieReglages;
  /** Famille de droits de la page, quand elle n'a pas la sienne (par défaut : son slug). */
  famille?: 'calculs' | 'formats' | 'parametres' | 'vocabulaire' | 'historique';
  /** Page mère : la page est une sous-page, montrée sous sa mère (menu latéral, liste sous l'onglet). */
  parent?: PageReglagesSlug;
}

/** Les pages de la section, dans l'ordre d'importance (menu, onglets, parcours). */
export const REGLAGES_PAGES: readonly PageReglages[] = [
  { slug: 'calculs', label: 'Calculs de base', lead: 'Tous les calculs du site : leur nom, leur source, leur formule et partout où ils apparaissent.' },
  { slug: 'formats', label: 'Formats et listes', lead: 'Comment tout le site écrit ses chiffres, et les listes qu’il propose partout.' },
  { slug: 'parametres', label: 'Paramètres du site', lead: 'Les autres réglages communs : profils, cycles, tableau de bord, calendriers, navigation, seuils et règles.' },
  { slug: 'vocabulaire', label: 'Vocabulaire', lead: 'Les mots qui ont dans le site le sens que RJS_Forecast leur donne, et les verbes des boutons.' },
  { slug: 'historique', label: 'Historique', lead: 'Qui a changé quel réglage et quand, et les points de restauration pour revenir en arrière.' },
  { slug: 'droits', label: 'Droits', lead: 'Qui peut voir ou régler chaque famille de réglages. Un administrateur règle tout.', administration: true },
  { slug: 'textes', label: 'RJSF TM', categorie: 'transverse', famille: 'vocabulaire',
    lead: 'RJSF Texte Management : comment le site écrit ses phrases, phrases à trous complétées par le dictionnaire du socle, accords et situations.' },
  { slug: 'contenus', label: 'Content Management', categorie: 'transverse', famille: 'vocabulaire', parent: 'textes',
    lead: 'Tous les contenus écrits du site (titres, explications, libellés, messages), rangés par bloc et modifiables ici.' },
];

/** Les pages du premier niveau (onglets, menu latéral) ; les sous-pages se montrent sous leur mère. */
export const pagesDuHaut = (pages: readonly PageReglages[]): PageReglages[] => pages.filter((p) => !p.parent);
/** Les sous-pages d'une page, parmi celles données. */
export const sousPagesDe = (slug: PageReglagesSlug, pages: readonly PageReglages[]): PageReglages[] => pages.filter((p) => p.parent === slug);

/** Catégorie d'une page de la section. */
export const categorieDe = (page: PageReglages): CategorieReglages => page.categorie ?? 'pilotage';

export const reglagesUrl = (slug: PageReglagesSlug): string => `${REGLAGES_URL}/${slug}`;
