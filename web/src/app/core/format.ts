import { Pipe, PipeTransform } from '@angular/core';
import { TimeAggregates } from './models';

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
let localeFormat: 'fr-FR' | 'en-US' = 'fr-FR';

/** Active la locale de formatage des dates/libellés d'absence (`fr` par défaut, `en` sur choix explicite). */
export function appliquerLocaleFormat(langue: 'fr' | 'en'): void {
  localeFormat = langue === 'en' ? 'en-US' : 'fr-FR';
}

export function localeFormatActive(): 'fr-FR' | 'en-US' {
  return localeFormat;
}

const inconnu = (): string => (localeFormat === 'en-US' ? 'Unknown' : 'Inconnu');

export function hours(value: number | null | undefined): string {
  return value === null || value === undefined ? (localeFormat === 'en-US' ? 'Not set' : 'Non renseigné') : `${nf.format(value)} h`;
}

/** Prévu agrégé : un total incomplet est présenté comme partiel, jamais comme certain. */
export function plannedTotal(t: TimeAggregates): string {
  if (t.taskCount === 0) return '—';
  if (t.estimatedTaskCount === 0) return 'Non renseigné';
  const base = `${nf.format(t.plannedHoursKnown)} h`;
  return t.plannedIsPartial ? `${base} (partiel : ${t.estimatedTaskCount}/${t.taskCount} estimées)` : base;
}

export function shortId(id: string | null | undefined): string {
  return id ? id.slice(0, 12) + '…' : '—';
}

@Pipe({ name: 'hours' })
export class HoursPipe implements PipeTransform {
  transform = hours;
}

@Pipe({ name: 'plannedTotal' })
export class PlannedTotalPipe implements PipeTransform {
  transform = plannedTotal;
}

@Pipe({ name: 'shortId' })
export class ShortIdPipe implements PipeTransform {
  transform = shortId;
}

export function parseHours(raw: string | number | null | undefined): number | null | 'invalid' {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : 'invalid';
}

// ---------- chiffres présentés (métriques) ----------

// ---------- formats réglables (Réglage du site › Formats) ----------

/**
 * Formats des chiffres, réglés une fois pour tout le site dans Réglage du site › Formats (paramètres `format.*` du
 * grand noyau, lus au démarrage). Deux styles de montant : « tableau » (tableaux et saisies, centimes par défaut) et
 * « carte » (grandes cartes et projections, euro arrondi par défaut).
 */
export interface NumberFormats {
  /** Décimales des montants dans les tableaux et les saisies. */
  tableauDecimales: number;
  /** Décimales des montants dans les grandes cartes et les projections. */
  carteDecimales: number;
  /** Décimales au plus des pourcentages. */
  pourcentageDecimales: number;
  /** Séparateur décimal. */
  separateurDecimal: ',' | '.';
  /** Séparateur des milliers. */
  separateurMilliers: 'espace' | 'aucun' | 'point';
  /** Espace entre le nombre et « % ». */
  espaceAvantPourcentage: boolean;
  /** Dates : « 3 nov. 2026 » (court), « 3 novembre 2026 » (long) ou « 03/11/2026 » (numérique). */
  dateStyle: 'court' | 'long' | 'numerique';
  /** Grands montants des axes de graphiques abrégés (« 12,3 k€ ») ou écrits en entier. */
  abregerGrandsMontants: boolean;
  /** Heures : « 14 h 05 » (h) ou « 14:05 » (deux-points). */
  heureStyle: 'h' | 'deux-points';
}

export const FORMATS_ORIGINE: NumberFormats = {
  tableauDecimales: 2,
  carteDecimales: 0,
  pourcentageDecimales: 1,
  separateurDecimal: ',',
  separateurMilliers: 'espace',
  espaceAvantPourcentage: true,
  dateStyle: 'court',
  abregerGrandsMontants: true,
  heureStyle: 'h',
};

let formats: NumberFormats = { ...FORMATS_ORIGINE };

/** Applique les formats réglés (au démarrage, puis après un réglage). */
export function applyFormats(next: Partial<NumberFormats> | null | undefined): void {
  formats = { ...FORMATS_ORIGINE, ...(next ?? {}) };
}

export function currentFormats(): NumberFormats {
  return formats;
}

/** Style d'un montant : « tableau » (par défaut), « carte », ou un nombre de décimales imposé (0 = style carte). */
export type AmountStyle = 'tableau' | 'carte' | number;

function decimalsOf(style: AmountStyle | undefined): number {
  if (style === 'carte' || style === 0) return formats.carteDecimales;
  if (style === undefined || style === 'tableau' || style === 2) return formats.tableauDecimales;
  return style;
}

const NBSP = '\u00a0';
const NNBSP = '\u202f';

/** Nombre selon les formats réglés (séparateurs), avec `min` à `max` décimales. */
export function formatNumber(value: number, max: number, min = max): string {
  const raw = new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: true }).format(value)
    .replace(/^-(?=[0.,]+$)/, ''); // un montant arrondi à zéro ne garde pas son moins (« -0 € »)
  const group = formats.separateurMilliers === 'espace' ? NNBSP : formats.separateurMilliers === 'point' ? '.' : '';
  return raw.replace(/,/g, '\u0000').replace('.', formats.separateurDecimal).replace(/\u0000/g, group).replace('-', '−');
}

const eur = (decimals: number) => ({ format: (v: number) => `${formatNumber(v, decimals)}${NBSP}€` });

/** Montant en euros ; `null` est une donnée inconnue, jamais affichée comme 0. */
export function euros(value: number | null | undefined, style?: AmountStyle): string {
  return value === null || value === undefined ? inconnu() : eur(decimalsOf(style)).format(value);
}

/** Valeur d'un chiffre selon son unité ('EUR' ou '%'). */
export function figureValue(value: number | null | undefined, unit: string, style?: AmountStyle): string {
  if (value === null || value === undefined) return inconnu();
  if (unit === '%') return percentText(value);
  // Calculs du serveur (Réglages › Calculs de base) : heures et nombres sans unité (indices, compteurs).
  if (unit === 'h') return hours(value);
  if (unit === 'nombre') return formatNumber(value, 4, 0);
  return euros(value, style);
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURTS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MOIS_LONGS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Date AAAA-MM-JJ selon le format réglé et la locale active (`fr-FR` par défaut, `en-US` en anglais). */
export function shortDate(value: string | null | undefined): string {
  if (!value) return '—';
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return value;
  if (localeFormat === 'en-US') {
    if (formats.dateStyle === 'numerique') return `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}/${y}`;
    return `${(formats.dateStyle === 'long' ? MOIS_LONGS_EN : MOIS_COURTS_EN)[m - 1]} ${d}, ${y}`;
  }
  if (formats.dateStyle === 'numerique') return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  return `${d} ${(formats.dateStyle === 'long' ? MOIS_LONGS : MOIS_COURTS)[m - 1]} ${y}`;
}

/** Horodatage ISO → date au format réglé, puis l'heure au format réglé : « 3 nov. 2026, 14 h 05 » (heure locale). */
export function dateHeure(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return iso;
  const ymd = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return `${shortDate(ymd)}, ${heure(t)}`;
}

/** Heure d'un horodatage, au format réglé (heure locale) : « 14 h 05 » ou « 14:05 ». */
export function heure(at: Date | string): string {
  const t = at instanceof Date ? at : new Date(at);
  if (Number.isNaN(t.getTime())) return '';
  const mm = String(t.getMinutes()).padStart(2, '0');
  return formats.heureStyle === 'deux-points' ? `${String(t.getHours()).padStart(2, '0')}:${mm}` : `${t.getHours()} h ${mm}`;
}

/** Mois d'une date AAAA-MM-JJ : « novembre 2026 » / « November 2026 » (long) ou « nov. 26 » / « Nov 26 » (court). */
export function moisAnnee(ymd: string, long = true): string {
  const [y, m] = ymd.split('-').map(Number);
  const courts = localeFormat === 'en-US' ? MOIS_COURTS_EN : MOIS_COURTS;
  const longs = localeFormat === 'en-US' ? MOIS_LONGS_EN : MOIS_LONGS;
  return long ? `${longs[m - 1]} ${y}` : `${courts[m - 1]} ${String(y).slice(-2)}`;
}

/**
 * Formes d'affichage d'une date, les seules du site (Réglages › Formats et listes règle le style des dates) :
 *   jourMois « 3 nov. » · jourMoisAnnee « 3 nov. 2026 » · dateLongue « 3 novembre 2026 » · jourMoisChiffres « 03/11 »
 *   mois « novembre » · moisCourt « nov. » · moisAnnee « novembre 2026 » · moisCourtAnnee « nov. 2026 »
 *   annee « 2026 » · complete « mardi 3 novembre 2026 ».
 * Avec le style « numérique », les formes datées au jour avec l'année s'écrivent « 03/11/2026 ».
 */
export type FormeDeDate =
  | 'jourMois' | 'jourMoisAnnee' | 'dateLongue' | 'jourMoisChiffres'
  | 'mois' | 'moisCourt' | 'moisAnnee' | 'moisCourtAnnee' | 'annee' | 'complete';
const FORMES_DE_DATE: Record<FormeDeDate, Intl.DateTimeFormatOptions> = {
  jourMois: { day: 'numeric', month: 'short' },
  jourMoisAnnee: { day: 'numeric', month: 'short', year: 'numeric' },
  dateLongue: { day: 'numeric', month: 'long', year: 'numeric' },
  jourMoisChiffres: { day: '2-digit', month: '2-digit' },
  mois: { month: 'long' },
  moisCourt: { month: 'short' },
  moisAnnee: { month: 'long', year: 'numeric' },
  moisCourtAnnee: { month: 'short', year: 'numeric' },
  annee: { year: 'numeric' },
  complete: { dateStyle: 'full' },
};
const FORMES_NUMERIQUES: Partial<Record<FormeDeDate, Intl.DateTimeFormatOptions>> = {
  jourMoisAnnee: { day: '2-digit', month: '2-digit', year: 'numeric' },
  dateLongue: { day: '2-digit', month: '2-digit', year: 'numeric' },
};
const formateurs = new Map<string, Intl.DateTimeFormat>();
function formateurDeDate(forme: FormeDeDate, utc: boolean): Intl.DateTimeFormat {
  const numerique = formats.dateStyle === 'numerique' && FORMES_NUMERIQUES[forme];
  const cle = `${localeFormat}|${forme}|${utc}|${numerique ? 'n' : ''}`;
  let f = formateurs.get(cle);
  if (!f) {
    f = new Intl.DateTimeFormat(localeFormat, { ...(numerique || FORMES_DE_DATE[forme]), ...(utc ? { timeZone: 'UTC' } : {}) });
    formateurs.set(cle, f);
  }
  return f;
}
/** AAAA-MM-JJ ou AAAA-MM → midi UTC ; un horodatage ou une Date passent tels quels. */
function enDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  if (/^\d{4}-\d{2}$/.test(value)) return new Date(value + '-01T12:00:00Z');
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(value + 'T12:00:00Z');
  return new Date(value);
}
/**
 * Une date dans une forme du site. `local: true` lit la date à l'heure locale (horodatages) ; sinon une date
 * AAAA-MM-JJ est lue telle quelle, sans décalage de fuseau.
 */
export function dateEnClair(value: string | Date, forme: FormeDeDate, options: { local?: boolean; majuscule?: boolean } = {}): string {
  const texte = formateurDeDate(forme, !options.local).format(enDate(value));
  return options.majuscule ? texte.charAt(0).toLocaleUpperCase('fr') + texte.slice(1) : texte;
}
/** Une plage de dates dans une forme du site : « 2–8 nov. », « 30 nov. – 6 déc. ». */
export function plageDeDates(debut: string | Date, fin: string | Date, forme: FormeDeDate): string {
  return formateurDeDate(forme, true).formatRange(enDate(debut), enDate(fin));
}

/** Montant d'un axe de graphique (euros) : « 12,3 k€ », « 1,2 M€ » si les grands montants sont abrégés, sinon en entier. */
export function eurosAbreges(value: number): string {
  const a = Math.abs(value);
  if (formats.abregerGrandsMontants && a >= 1e6) return `${formatNumber(value / 1e6, 1, 0)} M€`;
  if (formats.abregerGrandsMontants && a >= 1e3) return `${formatNumber(value / 1e3, 1, 0)} k€`;
  return `${formatNumber(value, 0)} €`;
}

/** Montant saisi en euros → centimes (au centime près), la seule conversion des saisies du site. */
export function enCentimes(euros: number): number {
  return Math.round(euros * 100);
}

/** Saisie d'un montant en euros (virgule acceptée) → nombre, null si vide, 'invalid' sinon. */
export function parseAmount(raw: string | number | null | undefined): number | null | 'invalid' {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().replace(/\s/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && Math.abs(n) < 1e12 && Math.round(n * 100) === Math.round(n * 100 * 1e6) / 1e6 ? n : 'invalid';
}

@Pipe({ name: 'euros' })
export class EurosPipe implements PipeTransform {
  transform = euros;
}

@Pipe({ name: 'figureValue' })
export class FigureValuePipe implements PipeTransform {
  transform = figureValue;
}

@Pipe({ name: 'shortDate' })
export class ShortDatePipe implements PipeTransform {
  transform = shortDate;
}

// ---------- centimes (contrats BPM) ----------

/** Centimes → « 1 234,56 € » ; `null` reste inconnu (jamais 0). */
export function cents(value: number | null | undefined, style?: AmountStyle): string {
  return value === null || value === undefined ? inconnu() : eur(decimalsOf(style)).format(value / 100);
}

/** Centimes signés → « +80,00 € » / « −20,00 € » ; le signe reste lisible sans couleur. */
export function signedCents(value: number | null | undefined, style?: AmountStyle): string {
  if (value === null || value === undefined) return inconnu();
  const d = decimalsOf(style);
  if (value === 0) return eur(d).format(0);
  return `${value > 0 ? '+' : '−'}${eur(d).format(Math.abs(value) / 100)}`;
}

/** Classe d'état financier d'un montant signé : excédent, déficit, neutre ou inconnu. */
export function tone(value: number | null | undefined): 'pos' | 'neg' | 'zero' | 'unknown' {
  return value === null || value === undefined ? 'unknown' : value > 0 ? 'pos' : value < 0 ? 'neg' : 'zero';
}

/** Pourcentage selon les formats réglés (« 20,5 % » par défaut). */
export function percentText(value: number | null | undefined, decimals?: number): string {
  if (value === null || value === undefined) return '—';
  return `${formatNumber(value, decimals ?? formats.pourcentageDecimales, 0)}${formats.espaceAvantPourcentage ? NBSP : ''}%`;
}

@Pipe({ name: 'cents' })
export class CentsPipe implements PipeTransform {
  transform = cents;
}

@Pipe({ name: 'signedCents' })
export class SignedCentsPipe implements PipeTransform {
  transform = signedCents;
}

@Pipe({ name: 'pct' })
export class PercentPipe implements PipeTransform {
  transform = percentText;
}
