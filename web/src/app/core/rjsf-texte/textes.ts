import { Injectable, Pipe, PipeTransform, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import catalogue from '../../../../../api/src/socle/rjsf-texte/textes-du-site.json';
import dictionnaire from '../../../../../api/src/socle/rjsf-texte/dictionnaire-du-socle.json';
import { composer, REGLAGES_DU_MOTEUR_ORIGINE, type ReglagesDuMoteur, type Termes, type TermeDuDictionnaire } from '../../../../../api/src/socle/rjsf-texte/moteur.mjs';

/**
 * RJSF Texte Management › textes de l'interface (Réglages › RJSF Texte Management) : les textes des écrans, déclarés une
 * fois par une clé dans api/src/socle/rjsf-texte/textes-du-site.json (lu aussi par le serveur), et réglables par un administrateur.
 * Les textes en vigueur, le dictionnaire du socle et les réglages du moteur sont lus au démarrage (GET /api/reglages/textes) ;
 * sans réponse, ceux d'origine s'appliquent. Un texte est une phrase à trous composée par le moteur commun au serveur
 * (api/src/socle/rjsf-texte/moteur.mjs) : valeurs `{nom}`, termes standard du dictionnaire `{terme:TS_Poste|le}`, accords
 * `{accord:nombre|singulier|pluriel}`.
 */
export const TEXTES_D_ORIGINE: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(catalogue.textes.map((x) => [x.cle, x.texte])),
);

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
export function texteDuSite(cle: string, valeurs: Record<string, string | number> = {}): string {
  const brut = enVigueur[cle] ?? cle;
  return composer(brut, valeurs, termes, reglages);
}

/** Compose un texte libre avec le dictionnaire et les réglages en vigueur (essai de la page de réglage). */
export const composerEnVigueur = (texte: string, valeurs: Record<string, string | number> = {}): string => composer(texte, valeurs, termes, reglages);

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
