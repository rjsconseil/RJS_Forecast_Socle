import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/** Seuils et règles de décision réglés côté grand noyau (Réglages › Paramètres du site › Seuils et règles). */
export interface Seuils {
  /** Niveaux des jauges, en % consommé : vert sous `mid`, bleu, jaune dès `high`, orange dès `near`, rouge au-delà de 100. */
  jauges: { mid: number; high: number; near: number };
  meteoOrage: number;
  horizonPrevisions: number;
  horizonObjectifs: number;
  retardEcart: number;
  epargneAtteinte: number;
  /** Couleurs des signaux réglées (« #rrggbb ») ; vide : couleur d'origine du thème. */
  couleurs: CouleursDesSignaux;
}

export interface CouleursDesSignaux { succes: string; attention: string; danger: string }

/** Couleurs d'origine du thème clair (montrées dans le réglage quand aucune couleur n'est choisie). */
export const COULEURS_ORIGINE: CouleursDesSignaux = Object.freeze({ succes: '#087657', attention: '#945b09', danger: '#b63248' });

/** Variables de style que chaque signal colore, dans tout le site. */
const VARIABLES_DES_SIGNAUX: Record<keyof CouleursDesSignaux, string[]> = {
  succes: ['--status-success'],
  attention: ['--status-warning'],
  danger: ['--status-danger'],
};

/** Feuille qui impose les couleurs réglées partout (thèmes clair et sombre compris) ; vide si aucune n'est réglée. */
export function feuilleDesCouleurs(c: CouleursDesSignaux | null | undefined): string {
  const decl = (Object.keys(VARIABLES_DES_SIGNAUX) as (keyof CouleursDesSignaux)[])
    .filter((k) => /^#[0-9a-f]{6}$/i.test(c?.[k] ?? ''))
    .flatMap((k) => VARIABLES_DES_SIGNAUX[k].map((v) => `${v}: ${c![k]} !important;`));
  return decl.length ? `:root, :root * { ${decl.join(' ')} }` : '';
}

const FEUILLE_ID = 'couleurs-des-signaux';

/** Pose (ou retire) la feuille des couleurs réglées dans la page. */
export function appliquerCouleurs(c: CouleursDesSignaux | null | undefined, doc: Document | null = typeof document === 'undefined' ? null : document) {
  if (!doc) return;
  const css = feuilleDesCouleurs(c);
  let el = doc.getElementById(FEUILLE_ID);
  if (!css) { el?.remove(); return; }
  if (!el) {
    el = doc.createElement('style');
    el.id = FEUILLE_ID;
    doc.head.appendChild(el);
  }
  el.textContent = css;
}

export interface SeuilsResponse {
  seuils: Seuils;
  parameters: { key: string; field: keyof Seuils; label: string; description: string | null; unit: string | null; value: unknown; defaultValue: unknown; revision: number; origin: string }[];
}

/** Valeurs d'origine, en place tant que le serveur n'a pas répondu. */
export const SEUILS_ORIGINE: Seuils = Object.freeze({
  jauges: Object.freeze({ mid: 50, high: 75, near: 90 }),
  meteoOrage: 2,
  horizonPrevisions: 30,
  horizonObjectifs: 365,
  retardEcart: 25,
  epargneAtteinte: 100,
  couleurs: Object.freeze({ succes: '', attention: '', danger: '' }),
}) as Seuils;

let courants: Seuils = SEUILS_ORIGINE;

/** Les seuils en vigueur pour tout le site. */
export const seuils = (): Seuils => courants;

/** Remplace les seuils en vigueur (au démarrage, puis après un réglage). */
export function applySeuils(s: Partial<Seuils> | null | undefined) {
  courants = { ...SEUILS_ORIGINE, ...(s ?? {}) };
  appliquerCouleurs(courants.couleurs);
}

/** Une épargne est « atteinte » à partir de la part réglée de l'épargne visée (100 % d'origine). */
export const epargneAtteinte = (resultCents: number, targetCents: number) => resultCents * 100 >= targetCents * courants.epargneAtteinte;

/** Ton d'une jauge de consommation (part consommée en %) : n1 sous le seuil jaune, n2 jaune, n3 orange, n4 au-delà de 100 %. */
export function toneDeConsommation(usedPct: number): 'n1' | 'n2' | 'n3' | 'n4' {
  const { high, near } = courants.jauges;
  return usedPct > 100 ? 'n4' : usedPct >= near ? 'n3' : usedPct >= high ? 'n2' : 'n1';
}

/**
 * Seuils lus au démarrage (avant le premier affichage), sur une route ouverte à tout compte connecté. Sans réponse du
 * serveur, les valeurs d'origine restent en place.
 */
@Injectable({ providedIn: 'root' })
export class SeuilsService {
  private readonly http = inject(HttpClient);

  async load(): Promise<SeuilsResponse | null> {
    try {
      const r = await firstValueFrom(this.http.get<SeuilsResponse>('/api/reglages/seuils'));
      applySeuils(r.seuils);
      return r;
    } catch {
      return null;
    }
  }
}
