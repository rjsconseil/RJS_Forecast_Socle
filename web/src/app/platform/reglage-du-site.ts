// Ancienne page « Réglage du site » (1/12/2026), retirée le 10/12/2026 : ses adresses mènent aux pages de Réglages.
export const REGLAGE_DU_SITE_URL = '/bpm-astra/reglage-du-site';
// ---------- Section technique « Réglages » (3/12/2026) ----------
// Le Réglage du site devient une section à part entière, bâtie comme les autres (pages, bandeau, colonne d'outils),
// isolée sous « Tous les modules » dans le menu. Ses tables portent le préfixe REG_ (catalogue `api/src/socle/sections.json`).

export const REGLAGES_URL = '/reglages';
const ANCIENNE_ZONE_REGLAGES = '/bpm-astra/reglages';
export const REGLAGES_LABEL = 'Réglages';
export const REGLAGES_ROLE = 'Le point de contrôle du site entier : ses calculs, leurs formats, ses listes, ses paramètres et son vocabulaire, réglés une fois pour toutes les pages, et les fonctionnalités transverses qui s’en servent.';

export type PageReglagesSlug = 'ensemble' | 'calculs' | 'calculs-champs' | 'calculs-saisis' | 'calculs-ecrans' | 'formats' | 'parametres' | 'champs-obligatoires' | 'vocabulaire' | 'historique' | 'etat-du-site' | 'droits' | 'textes' | 'contenus' | 'rjsf-sources' | 'rjsf-zones' | 'rjsf-termes' | 'rjsf-interfaces' | 'rjsf-generation' | 'rjsf-debug';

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
  { cle: 'controle', icone: 'historique', label: 'Contrôle', categorie: 'pilotage', role: 'Qui a changé quoi, les points de restauration, l’état du site, et qui peut régler quoi.' },
  { cle: 'rjsf', icone: 'textes', label: 'RJSF TM', categorie: 'transverse', role: 'RJSF Texte Management : comment le site compose ses phrases.' },
];

/** Anciennes adresses de la section, servies en redirection vers la page qui les a reprises. */
export const REGLAGES_REDIRECTIONS: Readonly<Record<string, PageReglagesSlug>> = { listes: 'formats' };

/** Les adresses de l'ancienne page Réglage du site ('' : la page elle-même) et la page de Réglages qui les a reprises. */
export const ANCIENNES_ADRESSES_REGLAGE_DU_SITE: Readonly<Record<string, PageReglagesSlug>> = {
  '': 'ensemble', calculs: 'calculs', chiffres: 'calculs', formats: 'formats', listes: 'formats', parametres: 'parametres',
};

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
  // Calculs : une seule notion, découpée en parties (bande « Calculs, en parties » en tête de chacune).
  { slug: 'calculs', label: 'Formules', onglet: 'calculs', lead: 'Calculs, partie formules : chaque calcul du site, son nom, sa source, sa formule et partout où il apparaît.' },
  { slug: 'calculs-champs', label: 'Champs calculés', onglet: 'calculs', famille: 'calculs',
    lead: 'Calculs, partie champs calculés : chaque chiffre que le site affiche tel qu’il le reçoit, son nom réglable et sa source.' },
  { slug: 'calculs-saisis', label: 'Champs saisis', onglet: 'calculs', famille: 'calculs',
    lead: 'Calculs, partie champs saisis : chaque entrée demandée à l’utilisateur, son nom, sa description, ses valeurs possibles et les pages où on la saisit.' },
  { slug: 'calculs-ecrans', label: 'Contrôle des écrans', onglet: 'calculs', famille: 'calculs',
    lead: 'Calculs, partie contrôle : écran par écran, la part des chiffres tirés du registre face à ceux que l’écran calcule lui-même.' },
  { slug: 'formats', label: 'Formats et listes', onglet: 'ecriture', lead: 'Comment tout le site écrit ses chiffres, et les listes qu’il propose partout.' },
  { slug: 'vocabulaire', label: 'Vocabulaire', onglet: 'ecriture', lead: 'Les mots qui ont dans le site le sens que RJS_Forecast leur donne, et les verbes des boutons.' },
  { slug: 'contenus', label: 'Textes des pages', onglet: 'ecriture', famille: 'vocabulaire',
    lead: 'Tous les textes écrits du site (titres, explications, libellés, messages), rangés par page du site ou par bloc, et modifiables ici.' },
  { slug: 'parametres', label: 'Paramètres du site', onglet: 'regles', lead: 'Les autres réglages communs : profils, cycles, tableau de bord, calendriers, navigation, seuils et règles.' },
  { slug: 'champs-obligatoires', label: 'Champs obligatoires', onglet: 'regles', famille: 'parametres',
    lead: 'Chaque formulaire du site et ses champs : ceux que le système exige, ceux qu’il remplit seul, et ceux que tu rends obligatoires.' },
  { slug: 'historique', label: 'Historique', onglet: 'controle', lead: 'Qui a changé quel réglage et quand, et les points de restauration pour revenir en arrière.' },
  { slug: 'etat-du-site', label: 'État du site', onglet: 'controle', administration: true,
    lead: 'Les sauvegardes de la nuit, leur restauration d’essai et le contrôle des données de tous les profils.' },
  { slug: 'droits', label: 'Droits', onglet: 'controle', lead: 'Qui peut voir ou régler chaque famille de réglages. Un administrateur règle tout.', administration: true },
  { slug: 'textes', label: 'RJSF TM', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'RJSF Texte Management : comment le site écrit ses phrases, phrases à trous complétées par le dictionnaire du socle, accords et situations.' },
  { slug: 'rjsf-sources', label: 'Sources du contenu', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'D’où vient chaque morceau d’un texte : statique, terme standard, valeur saisie, lue en base, calculée ou comptée par l’écran, format et accord, et le réglage qui le pilote.' },
  { slug: 'rjsf-zones', label: 'Textes et zones', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'Les zones du site où RJSF TM écrit : écrans, aides, météo et messages, leurs textes et les pages où ils s’affichent.' },
  { slug: 'rjsf-termes', label: 'Dictionnaire et termes', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'Chaque terme du dictionnaire du socle : ses formes, les phrases qui l’emploient et les pages où il apparaît.' },
  { slug: 'rjsf-interfaces', label: 'Contenus des interfaces', onglet: 'rjsf', famille: 'vocabulaire',
    lead: 'Le contenu standard (BPM-Astra) et le fork de chaque interface spécifique : ses textes propres, les textes et les mots du dictionnaire qu’elle réécrit. Tout le reste suit le standard.' },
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

// Les routes et le plan du site partagent la même résolution des anciens favoris, même sans l’application Astra.
export const REDIRECTIONS_REGLAGES: Readonly<Record<string, string>> = {
  [REGLAGES_URL]: reglagesUrl('ensemble'),
  [ANCIENNE_ZONE_REGLAGES]: reglagesUrl('ensemble'),
  ...Object.fromEntries(REGLAGES_PAGES.map(({ slug }) => [ANCIENNE_ZONE_REGLAGES + '/' + slug, reglagesUrl(slug)])),
  ...Object.fromEntries([REGLAGES_URL, ANCIENNE_ZONE_REGLAGES].flatMap(zone =>
    Object.entries(REGLAGES_REDIRECTIONS).map(([ancien, slug]) => [zone + '/' + ancien, reglagesUrl(slug)]))),
  ...Object.fromEntries(Object.entries(ANCIENNES_ADRESSES_REGLAGE_DU_SITE).map(([ancien, slug]) =>
    [REGLAGE_DU_SITE_URL + (ancien ? '/' + ancien : ''), reglagesUrl(slug)])),
};

/**
 * Bouton « Réglages de cette page » : l'adresse de la page affichée, à passer à la Vue d'ensemble (`?page=`). Rien
 * hors d'une page du site, dans Réglages ou l'ancienne page Réglage du site, ou sans accès à la Vue d'ensemble.
 */
export function pageAReglerDepuis(chemin: string, dansUnePageDuSite: boolean, pagesVisibles: readonly Pick<PageReglages, 'slug'>[]): string | null {
  if (!dansUnePageDuSite || chemin.startsWith(REGLAGES_URL) || chemin.startsWith(ANCIENNE_ZONE_REGLAGES) || chemin.startsWith(REGLAGE_DU_SITE_URL)) return null;
  return pagesVisibles.some((p) => p.slug === 'ensemble') ? chemin : null;
}
