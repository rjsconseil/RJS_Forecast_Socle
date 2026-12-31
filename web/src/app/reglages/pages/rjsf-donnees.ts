import { inject, Injectable, signal } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { CarteDesReglages, RjsfTexte, TexteDeLInterface } from '../../core/models';
import { composerEnVigueur } from '../../core/rjsf-texte';

/**
 * Les données de RJSF TM (GET /api/reglages/rjsf-texte), relues à chaque ouverture d'une de ses pages (une seule
 * lecture à la fois) et après un réglage du moteur. Les dernières données lues restent affichées pendant la relecture.
 */
@Injectable({ providedIn: 'root' })
export class RjsfTexteDonnees {
  private readonly api = inject(Api);
  readonly donnees = signal<RjsfTexte | null>(null);
  readonly erreur = signal<string | null>(null);
  private lecture: Promise<void> | null = null;

  charger(): Promise<void> {
    this.lecture ??= this.relire().finally(() => { this.lecture = null; });
    return this.lecture;
  }

  async relire(): Promise<void> {
    try {
      this.donnees.set(await this.api.rjsfTexte());
      this.erreur.set(null);
    } catch (e) {
      this.erreur.set('RJSF Texte Management n’a pas pu être lu : ' + toApiError(e).message);
    }
  }
}

/** Les quatre natures de zones où RJSF TM écrit, tirées du début de la clé. */
export type NatureDeZone = 'ecran' | 'aide' | 'meteo' | 'message' | 'autre';
export const NATURES_DE_ZONE: readonly NatureDeZone[] = ['ecran', 'aide', 'meteo', 'message', 'autre'];
export function natureDuTexte(cle: string): NatureDeZone {
  const debut = cle.split('.')[0];
  return debut === 'libelle' ? 'ecran' : debut === 'aide' || debut === 'meteo' || debut === 'message' ? debut : 'autre';
}

/** Un texte a des trous s'il reçoit des valeurs, des termes du dictionnaire ou des accords. */
export const aDesTrous = (t: TexteDeLInterface) => t.valeurs.length > 0 || (t.termes?.length ?? 0) > 0 || (t.accords ?? 0) > 0;

/** Une page du site et le nombre de textes d'un ensemble qu'elle affiche. */
export interface PageDesTextes { url: string; label: string; textes: number }

/** Les pages du site (hors Réglages) qui affichent des textes donnés, celles qui en affichent le plus d'abord. */
export function pagesDesTextes(carte: CarteDesReglages | null, cles: readonly string[]): PageDesTextes[] {
  if (!carte) return [];
  const parUrl = new Map<string, number>();
  const index = carte.reglages.textes ?? {};
  for (const cle of cles) for (const url of index[cle] ?? []) parUrl.set(url, (parUrl.get(url) ?? 0) + 1);
  return carte.pages
    .filter((p) => p.section !== 'reglages' && parUrl.has(p.url))
    .map((p) => ({ url: p.url, label: p.label, textes: parUrl.get(p.url)! }))
    .sort((a, b) => b.textes - a.textes || a.label.localeCompare(b.label, 'fr'));
}

/** Une zone du site : une famille du catalogue, sa nature, ses chiffres et ses pages. */
export interface ZoneDeTexte {
  famille: string;
  nature: NatureDeZone;
  textes: number;
  aTrous: number;
  avecTermes: number;
  modifies: number;
  cles: string[];
  pages: PageDesTextes[];
}

/** Les zones du site, dans l'ordre des familles du catalogue (les familles vides sont omises). */
export function zonesDuSite(familles: readonly string[], textes: readonly TexteDeLInterface[], carte: CarteDesReglages | null): ZoneDeTexte[] {
  return familles.map((famille) => {
    const liste = textes.filter((t) => t.famille === famille);
    const natures = new Map<NatureDeZone, number>();
    for (const t of liste) natures.set(natureDuTexte(t.cle), (natures.get(natureDuTexte(t.cle)) ?? 0) + 1);
    const nature = [...natures].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'autre';
    const cles = liste.map((t) => t.cle);
    return {
      famille, nature, cles,
      textes: liste.length,
      aTrous: liste.filter(aDesTrous).length,
      avecTermes: liste.filter((t) => t.termes?.length).length,
      modifies: liste.filter((t) => t.texte !== t.origine).length,
      pages: pagesDesTextes(carte, cles),
    };
  }).filter((z) => z.textes);
}

/** Les phrases du catalogue qui emploient un terme. */
export const phrasesDuTerme = (textes: readonly TexteDeLInterface[], terme: string) => textes.filter((t) => t.termes?.includes(terme));

/** Valeur d'exemple donnée à chaque trou de valeur pour montrer une phrase composée. */
export const VALEUR_D_EXEMPLE = 2;

/** Le chemin d'une phrase : du texte du catalogue (réglé ou d'origine) à la phrase que le site écrit. */
export function cheminDeLaPhrase(t: TexteDeLInterface) {
  const valeurs = Object.fromEntries(t.valeurs.map((v) => [v, VALEUR_D_EXEMPLE]));
  return {
    cle: t.cle,
    zone: t.famille,
    nature: natureDuTexte(t.cle),
    texte: t.texte,
    origine: t.texte !== t.origine ? t.origine : null,
    valeurs: t.valeurs,
    termes: t.termes ?? [],
    accords: t.accords ?? 0,
    rendu: composerEnVigueur(t.texte, valeurs),
  };
}

const plie = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Les textes qui répondent à une recherche (clé ou texte), les clés exactes d'abord. */
export function textesCherches(textes: readonly TexteDeLInterface[], recherche: string, limite = 8): TexteDeLInterface[] {
  const q = plie(recherche.trim());
  if (!q) return [];
  const exacts = textes.filter((t) => plie(t.cle) === q);
  const autres = textes.filter((t) => plie(t.cle) !== q && (plie(t.cle).includes(q) || plie(t.texte).includes(q)));
  return [...exacts, ...autres].slice(0, limite);
}
