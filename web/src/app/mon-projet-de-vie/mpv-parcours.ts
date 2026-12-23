import { texteDuSite } from '../core/textes';
import { ETAPE_QUOTIDIEN } from './parcours/quotidien';
import { ETAPE_PREPARER } from './parcours/preparer';
import { ETAPE_VIVRE } from './parcours/vivre';
import { ETAPE_PROJETS } from './parcours/projets';
import { ETAPE_CLOTURER } from './parcours/cloturer';
import { ETAPE_PATRIMOINE } from './parcours/patrimoine';
import type { MpvEcranSecondaire, MpvEtape, MpvEtapeCle, MpvFiche, MpvPage, MpvTeinte } from './mpv-types';

// Mon projet de vie : le parcours de bout en bout, autour de la page principale « Mon quotidien ».
// Une déclaration par étape (parcours/<etape>.ts) ; ce fichier les assemble et en tire le menu, les onglets, l'ordre de
// lecture (précédent / suivant) et la traduction des adresses métier de BPM vers les adresses de l'interface.

/** Adresse de base de l'interface. */
export const MPV_BASE = '/mon-projet-de-vie';
/** Identifiant de l'application et de sa zone (plan du site, coquille). */
export const MPV_ID = 'mon-projet-de-vie';

/** Les étapes dans l'ordre du parcours : la page principale, puis les cinq étapes du cycle. */
export const MPV_ETAPES: readonly MpvEtape[] = [ETAPE_QUOTIDIEN, ETAPE_PREPARER, ETAPE_VIVRE, ETAPE_PROJETS, ETAPE_CLOTURER, ETAPE_PATRIMOINE];
/** Les cinq étapes du cycle (sans la page principale). */
export const MPV_ETAPES_DU_CYCLE: readonly MpvEtape[] = MPV_ETAPES.filter(e => e.numero > 0);

export const mpvUrl = (slug: string): string => (slug ? MPV_BASE + '/' + slug : MPV_BASE);

// La navigation regroupe les usages quotidiens. Le bandeau conserve les cinq étapes métier du cycle.
// Chaque ligne commence par la page principale, suivie de ses sous-pages.
export const MPV_RUBRIQUES = [
  { id: 'quotidien', label: 'libelle.mpv.menu.quotidien', lignes: [['', 'budget', 'mouvements'], ['patrimoine', 'objectif'], ['calendrier', 'taches']] },
  { id: 'projets', label: 'libelle.mpv.menu.projets', lignes: [['projets']] },
  { id: 'cycles', label: 'libelle.mpv.menu.cycles', lignes: [['cloture', 'bilans']] },
] as const;
const pages = new Map(MPV_ETAPES.flatMap(e => e.pages).map(p => [p.slug, p]));
const lignes: readonly (readonly string[])[] = MPV_RUBRIQUES.flatMap(r => [...r.lignes]);
export const MPV_PAGES: readonly MpvPage[] = lignes.flat().map(slug => pages.get(slug)!);
export const MPV_ECRANS: readonly MpvEcranSecondaire[] = MPV_ETAPES.flatMap(e => e.ecrans ?? []);
export const MPV_FICHES: readonly MpvFiche[] = MPV_ETAPES.flatMap(e => e.fiches ?? []);

const parentOf = new Map<string, string>([
  ...MPV_ECRANS.map((e): [string, string] => [e.slug, e.parent]),
  ...MPV_FICHES.map((f): [string, string] => [f.slug, f.parent]),
]);

/** Page du menu à laquelle se rattache une adresse (« projets/:id/budget » → « projets »). */
export const mpvMenuSlug = (slug: string): string => parentOf.get(slug) ?? slug;

/** Étape d'une adresse de l'interface. */
export function mpvEtapeOf(slug: string): MpvEtape {
  const page = mpvMenuSlug(slug);
  return MPV_ETAPES.find(e => e.pages.some(p => p.slug === page)) ?? MPV_ETAPES[0];
}

/** Étape par sa clé. */
export const mpvEtape = (cle: MpvEtapeCle): MpvEtape => MPV_ETAPES.find(e => e.cle === cle)!;

/** La déclaration d'une adresse : page du menu, écran secondaire ou fiche. */
const declarationDe = (slug: string): MpvPage | MpvEcranSecondaire | MpvFiche | undefined =>
  MPV_PAGES.find(p => p.slug === slug) ?? MPV_ECRANS.find(e => e.slug === slug) ?? MPV_FICHES.find(f => f.slug === slug);

/** Clé du libellé d'une adresse (page, écran secondaire ou fiche). */
export const mpvLibelle = (slug: string): string => declarationDe(slug)?.label ?? slug;

/** Clé de la phrase d'aide d'une adresse. */
export const mpvAide = (slug: string): string | null => declarationDe(slug)?.aide ?? null;

/** Le nom d'une étape tel qu'il s'affiche, numéro compris (« 1. Préparer le cycle »). */
export const mpvNomDEtape = (etape: MpvEtape): string =>
  etape.numero ? texteDuSite('libelle.mpv.cadre.etape-numerotee', { numero: etape.numero, etape: texteDuSite(etape.label) }) : texteDuSite(etape.label);

/**
 * Ordre de lecture de tout le parcours : chaque page du menu, suivie de ses fiches puis de ses écrans secondaires.
 * Les flèches « précédent / suivant » le suivent d'une étape à l'autre ; après la dernière page, on revient à Mon quotidien.
 */
export const MPV_ORDRE: readonly string[] = MPV_PAGES.flatMap(page => [
  page.slug,
  ...MPV_FICHES.filter(f => f.parent === page.slug).map(f => f.slug),
  ...MPV_ECRANS.filter(e => e.parent === page.slug).map(e => e.slug),
]);

/** Pages qui lisent la situation à date : pas de choix de période. */
const A_DATE = /^(previsions|objectif|patrimoine|cloture\/reglages|cloture$|calendrier)/;

export interface MpvOnglet { slug: string; label: string; current: boolean }

/** Onglets de la famille ouverte. Les flèches parcourent le menu et ses détails, sans inventer d'identifiant. */
export function mpvOngletsDe(slug: string): { onglets: MpvOnglet[]; periode: boolean; precedent: string; suivant: string } {
  const famille = lignes.find(ligne => ligne.includes(mpvMenuSlug(slug))) ?? [];
  const ordre = MPV_ORDRE.filter(s => !s.includes(':') || slug.includes(':'));
  const rang = ordre.indexOf(slug);
  const onglets = ordre.filter(s => famille.includes(mpvMenuSlug(s)))
    .map(s => ({ slug: s, label: mpvLibelle(s), current: s === slug }));
  return { onglets, periode: !A_DATE.test(slug), precedent: ordre.at(rang - 1)!, suivant: ordre[(rang + 1) % ordre.length] };
}

/** Teinte d'une étape, au nom du jeu de teintes d'Astra (`astra-<teinte>`). */
export const mpvTeinte = (teinte: MpvTeinte) => `astra-${teinte}` as const;

/**
 * Traduction des adresses métier de BPM (celles que les écrans écrivent dans leurs liens) vers les adresses de
 * l'interface. Les nouvelles pages utilisent directement leurs adresses propres. Fourni aux composants comme
 * `BPM_PAGE_PATH`. Une adresse inconnue reste telle quelle.
 */
const ADRESSES_METIER = new Map<string, string>([
  ...MPV_PAGES.filter(p => p.source).map((p): [string, string] => ['/' + p.source, mpvUrl(p.slug)]),
  ...MPV_ECRANS.map((e): [string, string] => ['/' + e.source, mpvUrl(e.slug)]),
  ...MPV_FICHES.filter(f => !f.slug.includes(':')).map((f): [string, string] => ['/' + f.source, mpvUrl(f.slug)]),
  // Compatibilité des liens émis par les composants du contrat partagé et les anciens favoris.
  ...([
    ['/projet-de-vie', ''], ['/tableau-de-bord', ''], ['/projet-de-vie/cycle', ''], ['/projet-de-vie/pilotage', ''], ['/piloter', ''],
    ['/app', ''], ['/app/bienvenue', ''], ['/zones/bpm', ''], ['/zones/bpm/ensemble', ''], ['/bpm/espaces', ''], ['/bpm/structure', ''],
    ['/meteo', 'previsions'], ['/meteo/projet-de-vie', 'previsions'], ['/meteo/gestion-de-projet', 'previsions'], ['/meteo/patrimoine', 'previsions'], ['/meteo/tendances', 'bilans'],
    ['/projet-de-vie/patrimoine', 'patrimoine'], ['/zones/bpm/patrimoine', 'patrimoine'], ['/app/reglages/patrimoine', 'patrimoine'],
    ['/vision', 'objectif/echeances'], ['/vision/projection', 'objectif'], ['/vision/reperes', 'objectif'], ['/zones/bpm/vision', 'objectif'],
    ['/projet-de-vie/financement', 'projets'], ['/app/gestion-projet/financement', 'projets'], ['/app/gestion-projet', 'projets'],
    ['/app/gestion-projet/decisions', 'projets'], ['/app/projets', 'projets'], ['/projet-de-la-vie', 'projets'], ['/zones/bpm/projets-vie', 'projets'],
    ['/zones/bpm/gestion', 'projets'], ['/plafonds', 'plafonds'], ['/app/reglages/postes', 'plafonds/postes'], ['/argent/postes', 'plafonds'], ['/plafonds/reglages', 'plafonds'], ['/plafonds/categories', 'plafonds'],
    ['/app/projets/suivi', 'reglements'],
    ['/app/gestion-projet/nouveau', 'nouveau'], ['/app/taches/nouvelle', 'taches/nouvelle'], ['/app/taches/rattacher', 'taches/rattacher'],
    ['/projet-de-vie/charges-indispensables', 'mouvements'], ['/projet-de-vie/charges-courantes', 'mouvements'], ['/depenses', 'mouvements'],
    ['/depenses/registre', 'mouvements'], ['/argent/entrees', 'mouvements'], ['/app/operations', 'mouvements'], ['/piloter/agir', 'mouvements'],
    ['/app/gestion-projet/cycle/echeances', 'mouvements'], ['/projet-de-vie/echeances', 'mouvements'],
    ['/argent/reste', 'cloture'], ['/tableau-de-bord/rapprochement', 'cloture'], ['/app/gestion-projet/cycle', 'cloture'],
    ['/app/gestion-projet/cycle/cloture', 'cloture'], ['/app/reglages', 'cloture/reglages'],
    ['/app/gestion-projet/planning', 'calendrier'], ['/app/gestion-projet/planning/agenda', 'calendrier'], ['/zones/bpm/calendrier', 'calendrier'],
    ['/calendrier-budget/sources', 'calendrier'], ['/calendrier-budget/agenda', 'calendrier'],
  ] as const).map(([from, to]): [string, string] => [from, mpvUrl(to)]),
]);

export function mpvPagePath(path: string): string {
  const exact = ADRESSES_METIER.get(path);
  if (exact) return exact;
  const projet = /^\/app\/(?:gestion-projet|projets)\/(prj_[^/?#]+)(\/(?:budget|taches))?$/.exec(path);
  if (projet) return mpvUrl('projets/' + projet[1] + (projet[2] ?? ''));
  const poste = /^\/argent\/postes\/([^/?#]+)$/.exec(path);
  return poste ? mpvUrl('plafonds/' + poste[1]) : path;
}
