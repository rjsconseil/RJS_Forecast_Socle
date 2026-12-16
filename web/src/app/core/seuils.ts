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
  /** Jours avant la fin du cycle où l'étape « Clôturer » du parcours passe « à surveiller ». */
  clotureProche: number;
  epargneAtteinte: number;
  /** Bornes de saisie des hypothèses (Réglages › Paramètres du site › Bornes de saisie) : `{ min, max }`. */
  borneRendement: { min: number; max: number };
  borneInflation: { min: number; max: number };
  borneHorizon: { min: number; max: number };
  defautHorizon: number;
  defautInflation: number;
  reportCycles: number;
  horizonEngage: number;
  fenetreCalendrier: number;
  /** Couleurs des signaux réglées (« #rrggbb ») ; vide : couleur d'origine du thème. */
  couleurs: CouleursDesSignaux;
  /** Couleurs des niveaux des jauges, des sections et du calendrier, de la même façon. */
  couleursJauges: CouleursDesJauges;
  couleursSections: CouleursDesSections;
  couleursCalendrier: CouleursDuCalendrier;
  /** Palette du site réglée : jeton (« palette-… ») → « #rrggbb » ou « #rrggbbaa » ; absent : couleur d'origine. */
  couleursPalette: Record<string, string>;
}

export interface CouleursDesSignaux { succes: string; attention: string; danger: string }
export interface CouleursDesJauges { bas: string; moyen: string; haut: string; proche: string; depasse: string }
export interface CouleursDesSections { quotidien: string; projets: string; budget: string; patrimoine: string; cycles: string }
export interface CouleursDuCalendrier { positif: string; negatif: string; neutre: string }

/** Couleurs d'origine du thème clair (montrées dans le réglage quand aucune couleur n'est choisie). */
export const COULEURS_ORIGINE: CouleursDesSignaux = Object.freeze({ succes: '#087657', attention: '#945b09', danger: '#b63248' });

type ChampDePalette = { champ: string; libelle: string; origine: string; variables: string[] };
type CleDePalette = 'couleurs' | 'couleursJauges' | 'couleursSections' | 'couleursCalendrier';
/**
 * Palettes réglables (Réglages › Paramètres du site › Couleurs) : pour chaque couleur, son nom, sa couleur d'origine
 * (thème clair) et les jetons de style qu'elle colore partout. Les teintes de section se posent à part (nuances déduites).
 */
export const PALETTES: { key: string; field: CleDePalette; label: string; champs: ChampDePalette[] }[] = [
  { key: 'couleur.signaux', field: 'couleurs', label: 'Couleurs des signaux', champs: [
    { champ: 'succes', libelle: 'Succès', origine: COULEURS_ORIGINE.succes, variables: ['--status-success'] },
    { champ: 'attention', libelle: 'Attention', origine: COULEURS_ORIGINE.attention, variables: ['--status-warning'] },
    { champ: 'danger', libelle: 'Danger', origine: COULEURS_ORIGINE.danger, variables: ['--status-danger'] },
  ] },
  { key: 'couleur.jauges', field: 'couleursJauges', label: 'Couleurs des niveaux des jauges', champs: [
    { champ: 'bas', libelle: 'Bas (vert)', origine: '#087657', variables: ['--cap-low', '--cap-low-ink'] },
    { champ: 'moyen', libelle: 'Moyen (bleu)', origine: '#2463a4', variables: ['--cap-mid', '--cap-mid-ink'] },
    { champ: 'haut', libelle: 'Haut (jaune)', origine: '#d9a600', variables: ['--cap-high', '--cap-high-ink'] },
    { champ: 'proche', libelle: 'Proche du plafond (orange)', origine: '#ea6a12', variables: ['--cap-near', '--cap-near-ink'] },
    { champ: 'depasse', libelle: 'Dépassé (rouge)', origine: '#b63248', variables: ['--cap-over', '--cap-over-ink'] },
  ] },
  { key: 'couleur.sections', field: 'couleursSections', label: 'Couleurs des sections', champs: [
    { champ: 'quotidien', libelle: 'Mon quotidien', origine: '#0d7a5f', variables: [] },
    { champ: 'projets', libelle: 'Mes projets', origine: '#2f5bd0', variables: [] },
    { champ: 'budget', libelle: 'Mon budget', origine: '#6a46c4', variables: [] },
    { champ: 'patrimoine', libelle: 'Patrimoine', origine: '#8f5e00', variables: [] },
    { champ: 'cycles', libelle: 'Cycles', origine: '#a83c66', variables: [] },
  ] },
  { key: 'couleur.calendrier', field: 'couleursCalendrier', label: 'Couleurs du calendrier', champs: [
    { champ: 'positif', libelle: 'Positif', origine: '#087657', variables: ['--cal-state-positive'] },
    { champ: 'negatif', libelle: 'Négatif', origine: '#b63248', variables: ['--cal-state-negative'] },
    { champ: 'neutre', libelle: 'Neutre', origine: '#2563eb', variables: ['--cal-state-neutral'] },
  ] },
];
export const paletteDe = (key: string) => PALETTES.find((p) => p.key === key) ?? null;

const estCouleur = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const estCouleurDePalette = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(v);

/** Déclarations des couleurs réglées de la palette du site (jetons `--palette-…`). */
export function declarationsDeLaPalette(p: Record<string, string> | null | undefined): string[] {
  return Object.entries(p ?? {}).filter(([k, c]) => /^palette-[a-z0-9-]+$/.test(k) && estCouleurDePalette(c)).map(([k, c]) => `--${k}: ${c} !important;`);
}

/** Déclarations des jetons d'une palette réglée (couleurs vides ou mal écrites : rien). */
function declarations(field: CleDePalette, valeurs: Record<string, string> | null | undefined): string[] {
  const palette = PALETTES.find((p) => p.field === field)!;
  return palette.champs.filter((c) => estCouleur(valeurs?.[c.champ])).flatMap((c) => c.variables.map((v) => `${v}: ${valeurs![c.champ]} !important;`));
}

/** Feuille qui impose les couleurs des signaux réglées partout (thèmes clair et sombre compris) ; vide si aucune. */
export function feuilleDesCouleurs(c: CouleursDesSignaux | null | undefined): string {
  const decl = declarations('couleurs', c as unknown as Record<string, string>);
  return decl.length ? `:root, :root * { ${decl.join(' ')} }` : '';
}

/**
 * Teinte d'une section : couleur principale, et ses nuances déduites (lien, survol, fond léger, filet, anneau du
 * focus en thème clair ; couleur principale seule en thème sombre).
 */
export function feuilleDUneSection(section: string, c: string): string {
  const sel = `[data-section-tone='astra-${section}']`;
  return [
    `:root, :root * { --teinte-${section}: ${c} !important; }`,
    `${sel} { --astra-iris: ${c} !important; }`,
    `${sel}:not(.editorial-style) { --astra-link: color-mix(in srgb, ${c} 85%, black) !important; --astra-iris-hover: color-mix(in srgb, ${c} 75%, black) !important; `
      + `--astra-wash: color-mix(in srgb, ${c} 10%, white) !important; --astra-keyline: color-mix(in srgb, ${c} 30%, white) !important; --app-focus-ring: color-mix(in srgb, ${c} 75%, white) !important; }`,
    `.astra-nav-group[data-tone='astra-${section}'] { --nav-part: ${c} !important; }`,
  ].join(' ');
}

/** Feuille de toutes les couleurs réglées du site (palette, signaux, jauges, calendrier, sections) ; vide si aucune. */
export function feuilleDuSite(s: Partial<Seuils> | null | undefined): string {
  const decl = [
    ...declarations('couleurs', s?.couleurs as unknown as Record<string, string>),
    ...declarations('couleursJauges', s?.couleursJauges as unknown as Record<string, string>),
    ...declarations('couleursCalendrier', s?.couleursCalendrier as unknown as Record<string, string>),
  ];
  const sections = Object.entries(s?.couleursSections ?? {}).filter(([, c]) => estCouleur(c)).map(([k, c]) => feuilleDUneSection(k, c));
  const palette = declarationsDeLaPalette(s?.couleursPalette);
  return [palette.length ? `:root { ${palette.join(' ')} }` : '', decl.length ? `:root, :root * { ${decl.join(' ')} }` : '', ...sections].filter(Boolean).join('\n');
}

const FEUILLE_ID = 'couleurs-des-signaux';

/** Pose (ou retire) la feuille des couleurs réglées dans la page. */
export function appliquerCouleurs(s: Partial<Seuils> | null | undefined, doc: Document | null = typeof document === 'undefined' ? null : document) {
  if (!doc) return;
  const css = feuilleDuSite(s);
  let el = doc.getElementById(FEUILLE_ID);
  if (!css) { el?.remove(); return; }
  if (!el) {
    el = doc.createElement('style');
    el.id = FEUILLE_ID;
    const nonce = doc.querySelector('app-root[ngCspNonce]')?.getAttribute('ngCspNonce')
      ?? doc.querySelector('style[nonce]')?.getAttribute('nonce')
      ?? '';
    if (nonce) el.setAttribute('nonce', nonce);
    doc.head.appendChild(el);
  }
  el.textContent = css;
}

export interface SeuilsResponse {
  seuils: Seuils;
  parameters: { key: string; field: keyof Seuils; label: string; description: string | null; unit: string | null; value: unknown; defaultValue: unknown; revision: number; origin: string }[];
  /** Limites de structure : bornes gardées dans le code, montrées en lecture seule dans Réglages. */
  limites?: LimiteDeStructure[];
}

/** Une borne qui tient à la forme des données (jour d'ancrage d'un cycle…) : elle ne se règle pas. */
export interface LimiteDeStructure { cle: string; label: string; min: number; max: number; unit: string; raison: string }

/** Valeurs d'origine, en place tant que le serveur n'a pas répondu. */
export const SEUILS_ORIGINE: Seuils = Object.freeze({
  jauges: Object.freeze({ mid: 50, high: 75, near: 90 }),
  meteoOrage: 2,
  horizonPrevisions: 30,
  horizonObjectifs: 365,
  retardEcart: 25,
  clotureProche: 3,
  epargneAtteinte: 100,
  borneRendement: Object.freeze({ min: -50, max: 50 }),
  borneInflation: Object.freeze({ min: -20, max: 50 }),
  borneHorizon: Object.freeze({ min: 1, max: 80 }),
  defautHorizon: 20,
  defautInflation: 2,
  reportCycles: 24,
  horizonEngage: 365,
  fenetreCalendrier: 400,
  couleurs: Object.freeze({ succes: '', attention: '', danger: '' }),
  couleursJauges: Object.freeze({ bas: '', moyen: '', haut: '', proche: '', depasse: '' }),
  couleursSections: Object.freeze({ quotidien: '', projets: '', budget: '', patrimoine: '', cycles: '' }),
  couleursCalendrier: Object.freeze({ positif: '', negatif: '', neutre: '' }),
  couleursPalette: Object.freeze({}),
}) as Seuils;

let courants: Seuils = SEUILS_ORIGINE;

/** Les seuils en vigueur pour tout le site. */
export const seuils = (): Seuils => courants;

/** Remplace les seuils en vigueur (au démarrage, puis après un réglage). */
export function applySeuils(s: Partial<Seuils> | null | undefined) {
  courants = { ...SEUILS_ORIGINE, ...(s ?? {}) };
  appliquerCouleurs(courants);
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
