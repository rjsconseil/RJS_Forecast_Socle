import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';
import { type HttpInterceptorFn } from '@angular/common/http';
import { ChubClient, estUrlChub } from '../../chub/chub-client.service';
// Clé → texte d'origine, tiré de api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json par « npm run textes:site » (sans les familles).
import catalogue from './textes-initiaux.site.json';
import dictionnaire from '../../../../../shared/rjsf-texte/dictionnaire-du-socle.json';
import { composer, REGLAGES_DU_MOTEUR_ORIGINE, type FormatDeValeur, type OutilsDuMoteur, type ReglagesDuMoteur, type Termes, type TermeDuDictionnaire } from '../../../../../shared/moteur/m_texte.mjs';
import { cents, euros, formatNumber, heure, percentText, shortDate } from '../format';
import { listeDuSite } from '../listes';
import { NOMS_D_ORIGINE } from '../noms-des-chiffres';

/**
 * RJSF Texte Management › textes de l'interface (Réglages › RJSF Texte Management) : les textes des écrans, déclarés une
 * fois par une clé dans api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json (lu aussi par le serveur), et réglables par un administrateur.
 * Les textes en vigueur, le dictionnaire du socle et les réglages du moteur sont lus au démarrage (GET /api/reglages/textes) ;
 * sans réponse, ceux d'origine s'appliquent. Un texte est une phrase à trous composée par le moteur commun au serveur
 * (api/src/socle/rjsf-texte/moteur.mjs) : valeurs `{nom}`, termes standard du dictionnaire `{terme:TS_Poste|le}`, accords
 * `{accord:nombre|singulier|pluriel}`.
 */
export let TEXTES_D_ORIGINE: Readonly<Record<string, string>> = Object.freeze({ ...(catalogue.textes as Record<string, string>) });

/** Anciennes clés des termes (ancienne → nouvelle), après un renommage de clé générique (version majeure). */
export const CLES_RENOMMEES: Readonly<Record<string, string>> = Object.freeze({ ...((dictionnaire as { clesRenommees?: Record<string, string> }).clesRenommees ?? {}) });

/** Le dictionnaire du socle d'origine : clé générique (TS_…) → { mot, genre, pluriel }. */
export const DICTIONNAIRE_D_ORIGINE: Termes = Object.freeze(
  Object.fromEntries(
    (dictionnaire.mots as { cle: string; mot: string; genre?: string; pluriel?: string }[]).map((m) => [
      m.cle,
      { mot: m.mot, genre: m.genre === 'f' ? 'f' : 'm', ...(m.pluriel ? { pluriel: m.pluriel } : {}) } as TermeDuDictionnaire,
    ]),
  ),
);

// ---------- Le moteur branché sur les autres réglages (formats, noms des calculs, listes) ----------

const chiffre = (v: string | number): number | undefined =>
  typeof v === 'number' ? v : v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined;
const siChiffre = (f: (n: number) => string) => (v: string | number) => { const n = chiffre(v); return n === undefined ? undefined : f(n); };
/** Les formats d'un trou `{valeur|format}`, écrits selon Réglages › Formats et listes (mêmes règles que le serveur). */
const FORMATEURS: Record<FormatDeValeur, (v: string | number) => string | undefined> = {
  montant: siChiffre((c) => cents(c)),
  'montant-carte': siChiffre((c) => cents(c, 'carte')),
  euros: siChiffre((v) => euros(v)),
  pourcentage: siChiffre((v) => percentText(v)),
  nombre: siChiffre((v) => formatNumber(v, 2, 0)),
  date: (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v)) ? shortDate(String(v)) : undefined),
  heure: (v) => heure(String(v)) || undefined,
};

/** Noms des champs, calculs et saisies ({nom:…}) : ceux d'origine, puis ceux réglés, posés par FigureLabels (noms des chiffres). */
let noms: Record<string, string> = { ...NOMS_D_ORIGINE };
export function appliquerNoms(lus: Record<string, string> | null | undefined) {
  noms = { ...NOMS_D_ORIGINE, ...(lus ?? {}) };
}

/** Les outils du moteur côté site. */
export const OUTILS: OutilsDuMoteur = {
  formater: (format, v) => FORMATEURS[format]?.(v),
  nom: (cle) => noms[cle],
  liste: (cle, valeur) => { try { return listeDuSite(cle)[valeur]; } catch { return undefined; } },
};

// ---------- Contenu standard et forks des interfaces spécifiques (api/src/socle/rjsf-texte/contenus/) ----------

/** Un terme réécrit par un fork : son mot, son genre (sinon celui du standard), son pluriel s'il en donne un. */
export interface MotDuFork { mot: string; genre?: 'm' | 'f'; pluriel?: string }
/** Le fork d'une interface spécifique : les textes qu'elle ajoute ou réécrit, les termes qu'elle écrit autrement. */
export interface ContenuDuFork { textes: Record<string, string>; mots: Record<string, MotDuFork> }

type ForksDuSite = Record<string, ContenuDuFork>;
/** Les forks d'origine, tels que le dépôt les déclare (contenus/<interface>/). */
export let FORKS_D_ORIGINE: Readonly<ForksDuSite> = Object.freeze({ ...((catalogue as { interfaces?: ForksDuSite }).interfaces ?? {}) });

let forks: ForksDuSite = { ...FORKS_D_ORIGINE };

/** Tous les textes d'origine du site : le standard, puis les textes propres de chaque interface spécifique. */
export let TEXTES_DE_TOUT_LE_SITE: Readonly<Record<string, string>> = Object.freeze(
  Object.assign({}, ...Object.values(FORKS_D_ORIGINE).map((f) => f.textes), TEXTES_D_ORIGINE) as Record<string, string>,
);
/** L'interface ouverte : son fork s'applique d'abord, puis le standard (null : interface standard). */
let interfaceActive: string | null = null;
const cacheDesTermes = new Map<string, { base: Termes; termes: Termes }>();

/** Signal de version des textes/forks/dictionnaire : rend réactifs les `computed()` lisant `texteDuSite()`. */
export const versionDesTextes = signal(0);
const toucherVersionTextes = () => versionDesTextes.update((n) => n + 1);

/** L'interface dont le contenu s'applique (une interface sans fork, comme BPM-Astra : le standard). */
export function choisirInterface(id: string | null | undefined) {
  const next = id && Object.hasOwn(forks, id) ? id : null;
  if (next === interfaceActive) return;
  interfaceActive = next;
  toucherVersionTextes();
}
export const interfaceEnCours = (): string | null => interfaceActive;

/** Le dictionnaire de l'interface ouverte (standard, ou fork par-dessus le standard). */
export const dictionnaireDeLInterface = (): Termes => termesDe(interfaceActive);

/**
 * Chaque appel à l'API dit l'interface ouverte (en-tête x-interface) : les phrases que le serveur écrit (météo,
 * messages) prennent le contenu de son fork. Sans interface spécifique, rien n'est ajouté (contenu standard).
 */
export const interfaceInterceptor: HttpInterceptorFn = (req, next) =>
  next(interfaceActive && estUrlChub(req.url) ? req.clone({ setHeaders: { 'x-interface': interfaceActive } }) : req);

/** Remplace les forks en vigueur (lus au démarrage) ; une interface absente garde son fork d'origine. */
export function appliquerForks(lus: ForksDuSite | null | undefined) {
  forks = { ...FORKS_D_ORIGINE, ...(lus ?? {}) };
  cacheDesTermes.clear();
  toucherVersionTextes();
}

/** Le fork qui possède un texte absent du standard (texte propre à une interface). */
function forkProprietaire(cle: string): ContenuDuFork | undefined {
  for (const f of Object.values(forks)) if (Object.hasOwn(f.textes, cle)) return f;
  return undefined;
}

/** Le dictionnaire d'une interface : le standard en vigueur, ses termes réécrits par-dessus. */
function termesDe(id: string | null): Termes {
  const mots = id ? forks[id]?.mots : undefined;
  if (!id || !mots || !Object.keys(mots).length) return termes;
  const deja = cacheDesTermes.get(id);
  if (deja?.base === termes) return deja.termes;
  const fusion: Record<string, TermeDuDictionnaire> = { ...termes };
  for (const [cle, m] of Object.entries(mots)) {
    if (!Object.hasOwn(termes, cle)) continue;
    fusion[cle] = { mot: m.mot, genre: m.genre ?? termes[cle].genre ?? 'm', ...(m.pluriel ? { pluriel: m.pluriel } : {}) } as TermeDuDictionnaire;
  }
  cacheDesTermes.set(id, { base: termes, termes: fusion });
  return fusion;
}

let enVigueur: Record<string, string> = { ...TEXTES_D_ORIGINE };
let termes: Termes = DICTIONNAIRE_D_ORIGINE;
let reglages: ReglagesDuMoteur = REGLAGES_DU_MOTEUR_ORIGINE;

/** Remplace le dictionnaire et les réglages du moteur en vigueur (null : ceux d'origine). */
export function appliquerDictionnaire(t: Termes | null | undefined, r?: ReglagesDuMoteur | null) {
  termes = t && Object.keys(t).length ? t : DICTIONNAIRE_D_ORIGINE;
  cacheDesTermes.clear();
  reglages = r?.accordZero === 'pluriel' || r?.accordZero === 'singulier' ? r : REGLAGES_DU_MOTEUR_ORIGINE;
  toucherVersionTextes();
}
export const dictionnaireEnVigueur = (): Termes => termes;
export const reglagesEnVigueur = (): ReglagesDuMoteur => reglages;

/** Remplace les textes en vigueur (toute clé non vide servie par le serveur s'applique même avant chargerOriginaux). */
export function appliquerTextes(textes: Record<string, string> | null | undefined) {
  enVigueur = { ...TEXTES_D_ORIGINE };
  for (const [cle, texte] of Object.entries(textes ?? {})) if (typeof texte === 'string' && texte.trim()) enVigueur[cle] = texte;
  toucherVersionTextes();
}

// Les pages ordinaires disposent déjà du contenu complet en vigueur dans la réponse du serveur.
// Le paquet des originaux n'est demandé qu'en secours ou pour examiner les sources dans Réglages.
let originaux: Promise<void> | undefined;
export function chargerOriginaux(): Promise<void> {
  return originaux ??= import('./textes-du-site.site.json').then(({ default: site }) => {
    TEXTES_D_ORIGINE = Object.freeze(site.textes);
    FORKS_D_ORIGINE = Object.freeze(site.interfaces as ForksDuSite);
    TEXTES_DE_TOUT_LE_SITE = Object.freeze(Object.assign({}, ...Object.values(FORKS_D_ORIGINE).map(f => f.textes), TEXTES_D_ORIGINE));
    enVigueur = { ...TEXTES_D_ORIGINE, ...enVigueur };
    for (const [id, fork] of Object.entries(FORKS_D_ORIGINE)) {
      forks[id] = { textes: { ...fork.textes, ...forks[id]?.textes }, mots: { ...fork.mots, ...forks[id]?.mots } };
    }
    cacheDesTermes.clear();
    toucherVersionTextes();
  });
}

export function texteBrut(cle: string): string {
  versionDesTextes();
  const fork = interfaceActive ? forks[interfaceActive] : undefined;
  return fork?.textes[cle] ?? enVigueur[cle] ?? forkProprietaire(cle)?.textes[cle] ?? cle;
}

/** Un texte de l'interface en vigueur, composé (valeurs, termes du dictionnaire, accords). Une clé inconnue s'affiche telle quelle. */
export function texteDuSite(cle: string, valeurs: Record<string, string | number | null | undefined> = {}): string {
  // Le fork de l'interface ouverte, puis le standard ; un texte propre à une interface s'écrit avec le fork qui le possède.
  return composer(texteBrut(cle), valeurs, termesDe(interfaceActive), reglages, OUTILS);
}

/** Compose un texte libre avec le dictionnaire et les réglages en vigueur (essai de la page de réglage). */
export const composerEnVigueur = (texte: string, valeurs: Record<string, string | number | null | undefined> = {}): string => composer(texte, valeurs, termesDe(interfaceActive), reglages, OUTILS);

@Pipe({ name: 'texte' })
export class TextePipe implements PipeTransform {
  transform(cle: string, valeurs?: Record<string, string | number>): string {
    return texteDuSite(cle, valeurs);
  }
}

@Injectable({ providedIn: 'root' })
export class TextesDuSiteService {
  private readonly chub = inject(ChubClient);

  async apply(r: { textes: Record<string, string>; termes?: Termes; reglages?: ReglagesDuMoteur; interfaces?: ForksDuSite }): Promise<void> {
    if (Object.keys(r.textes ?? {}).length < catalogue.nombre || !r.interfaces) {
      await chargerOriginaux();
      appliquerTextes(r.textes);
    } else {
      enVigueur = { ...TEXTES_D_ORIGINE, ...r.textes };
    }
    appliquerDictionnaire(r.termes, r.reglages);
    appliquerForks(r.interfaces);
  }

  /** Lit les textes en vigueur via CHUB ; sans réponse, les textes d'origine restent en place. */
  async load(): Promise<void> {
    try {
      const r = await this.chub.lire<{ textes: Record<string, string>; termes?: Termes; reglages?: ReglagesDuMoteur; interfaces?: ForksDuSite }>('CHUB.REGLAGES.TEXTES.LIRE');
      await this.apply(r);
    } catch {
      await chargerOriginaux();
    }
  }
}

/**
 * Une table déclarée au chargement du module (libellés, repères…) garde des clés du contenu ;
 * chaque lecture d'une clé `libelle.*` rend le texte en vigueur (réglages, interface ouverte).
 * Les autres valeurs (chemins, nombres, fonctions) restent telles quelles.
 */
const CLE_DE_TEXTE = /^libelle\.[a-z0-9.-]+$/;
export function textesALaLecture<T>(table: T): T {
  if (Array.isArray(table)) {
    const lue: unknown[] = [];
    table.forEach((valeur, i) => {
      if (typeof valeur === 'string' && CLE_DE_TEXTE.test(valeur)) Object.defineProperty(lue, i, { get: () => texteDuSite(valeur), enumerable: true });
      else lue[i] = textesALaLecture(valeur);
    });
    return lue as T;
  }
  if (!table || typeof table !== 'object' || Object.getPrototypeOf(table) !== Object.prototype) return table;
  const lue = {} as Record<string, unknown>;
  for (const [nom, valeur] of Object.entries(table as Record<string, unknown>)) {
    if (typeof valeur === 'string' && CLE_DE_TEXTE.test(valeur)) Object.defineProperty(lue, nom, { get: () => texteDuSite(valeur), enumerable: true });
    else lue[nom] = textesALaLecture(valeur);
  }
  return lue as T;
}
