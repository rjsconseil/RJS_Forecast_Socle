import { Injectable, Pipe, PipeTransform, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
// Clé → texte d'origine, tiré de api/src/socle/rjsf-texte/textes-du-site.json par « npm run textes:site » (sans les familles).
import catalogue from './textes-du-site.site.json';
import dictionnaire from '../../../../../api/src/socle/rjsf-texte/dictionnaire-du-socle.json';
import { composer, REGLAGES_DU_MOTEUR_ORIGINE, type FormatDeValeur, type OutilsDuMoteur, type ReglagesDuMoteur, type Termes, type TermeDuDictionnaire } from '../../../../../api/src/socle/rjsf-texte/moteur.mjs';
import { cents, euros, formatNumber, heure, percentText, shortDate } from '../format';
import { listeDuSite } from '../listes';
import { NOMS_D_ORIGINE } from '../noms-des-chiffres';

/**
 * RJSF Texte Management › textes de l'interface (Réglages › RJSF Texte Management) : les textes des écrans, déclarés une
 * fois par une clé dans api/src/socle/rjsf-texte/textes-du-site.json (lu aussi par le serveur), et réglables par un administrateur.
 * Les textes en vigueur, le dictionnaire du socle et les réglages du moteur sont lus au démarrage (GET /api/reglages/textes) ;
 * sans réponse, ceux d'origine s'appliquent. Un texte est une phrase à trous composée par le moteur commun au serveur
 * (api/src/socle/rjsf-texte/moteur.mjs) : valeurs `{nom}`, termes standard du dictionnaire `{terme:TS_Poste|le}`, accords
 * `{accord:nombre|singulier|pluriel}`.
 */
export const TEXTES_D_ORIGINE: Readonly<Record<string, string>> = Object.freeze({ ...(catalogue.textes as Record<string, string>) });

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

let enVigueur: Record<string, string> = { ...TEXTES_D_ORIGINE };
let termes: Termes = DICTIONNAIRE_D_ORIGINE;
let reglages: ReglagesDuMoteur = REGLAGES_DU_MOTEUR_ORIGINE;

/** Remplace le dictionnaire et les réglages du moteur en vigueur (null : ceux d'origine). */
export function appliquerDictionnaire(t: Termes | null | undefined, r?: ReglagesDuMoteur | null) {
  termes = t && Object.keys(t).length ? t : DICTIONNAIRE_D_ORIGINE;
  reglages = r?.accordZero === 'pluriel' || r?.accordZero === 'singulier' ? r : REGLAGES_DU_MOTEUR_ORIGINE;
}
export const dictionnaireEnVigueur = (): Termes => termes;
export const reglagesEnVigueur = (): ReglagesDuMoteur => reglages;

/** Remplace les textes en vigueur (les clés inconnues sont ignorées ; une clé absente garde son texte d'origine). */
export function appliquerTextes(textes: Record<string, string> | null | undefined) {
  enVigueur = { ...TEXTES_D_ORIGINE };
  for (const [cle, texte] of Object.entries(textes ?? {})) if (cle in TEXTES_D_ORIGINE && typeof texte === 'string' && texte.trim()) enVigueur[cle] = texte;
}

/** Un texte de l'interface en vigueur, composé (valeurs, termes du dictionnaire, accords). Une clé inconnue s'affiche telle quelle. */
export function texteDuSite(cle: string, valeurs: Record<string, string | number | null | undefined> = {}): string {
  const brut = enVigueur[cle] ?? cle;
  return composer(brut, valeurs, termes, reglages, OUTILS);
}

/** Compose un texte libre avec le dictionnaire et les réglages en vigueur (essai de la page de réglage). */
export const composerEnVigueur = (texte: string, valeurs: Record<string, string | number | null | undefined> = {}): string => composer(texte, valeurs, termes, reglages, OUTILS);

@Pipe({ name: 'texte' })
export class TextePipe implements PipeTransform {
  transform(cle: string, valeurs?: Record<string, string | number>): string {
    return texteDuSite(cle, valeurs);
  }
}

@Injectable({ providedIn: 'root' })
export class TextesDuSiteService {
  private readonly http = inject(HttpClient);

  /** Lit les textes en vigueur ; sans réponse, les textes d'origine restent en place. */
  async load(): Promise<void> {
    try {
      const r = await firstValueFrom(this.http.get<{ textes: Record<string, string>; termes?: Termes; reglages?: ReglagesDuMoteur }>('/api/reglages/textes'));
      appliquerTextes(r.textes);
      appliquerDictionnaire(r.termes, r.reglages);
    } catch {
      /* textes d'origine */
    }
  }
}
