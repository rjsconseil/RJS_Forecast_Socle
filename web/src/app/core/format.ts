import { Pipe, PipeTransform } from '@angular/core';
import { TimeAggregates } from './models';

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

export function hours(value: number | null | undefined): string {
  return value === null || value === undefined ? 'Non renseigné' : `${nf.format(value)} h`;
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
  const raw = new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: true }).format(value);
  const group = formats.separateurMilliers === 'espace' ? NNBSP : formats.separateurMilliers === 'point' ? '.' : '';
  return raw.replace(/,/g, '\u0000').replace('.', formats.separateurDecimal).replace(/\u0000/g, group).replace('-', '−');
}

const eur = (decimals: number) => ({ format: (v: number) => `${formatNumber(v, decimals)}${NBSP}€` });

/** Montant en euros ; `null` est une donnée inconnue, jamais affichée comme 0. */
export function euros(value: number | null | undefined, style?: AmountStyle): string {
  return value === null || value === undefined ? 'Inconnu' : eur(decimalsOf(style)).format(value);
}

/** Valeur d'un chiffre selon son unité ('EUR' ou '%'). */
export function figureValue(value: number | null | undefined, unit: string, style?: AmountStyle): string {
  if (value === null || value === undefined) return 'Inconnu';
  if (unit === '%') return percentText(value);
  // Calculs du serveur (Réglages › Calculs de base) : heures et nombres sans unité (indices, compteurs).
  if (unit === 'h') return hours(value);
  if (unit === 'nombre') return formatNumber(value, 4, 0);
  return euros(value, style);
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Date AAAA-MM-JJ selon le format réglé : « 3 nov. 2026 », « 3 novembre 2026 » ou « 03/11/2026 ». */
export function shortDate(value: string | null | undefined): string {
  if (!value) return '—';
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return value;
  if (formats.dateStyle === 'numerique') return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  return `${d} ${(formats.dateStyle === 'long' ? MOIS_LONGS : MOIS_COURTS)[m - 1]} ${y}`;
}

/** Horodatage ISO → date au format réglé, puis l'heure : « 3 nov. 2026, 14:05 » (heure locale). */
export function dateHeure(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return iso;
  const ymd = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return `${shortDate(ymd)}, ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
}

/** Mois d'une date AAAA-MM-JJ : « novembre 2026 » (long) ou « nov. 26 » (court, axes et plannings). */
export function moisAnnee(ymd: string, long = true): string {
  const [y, m] = ymd.split('-').map(Number);
  return long ? `${MOIS_LONGS[m - 1]} ${y}` : `${MOIS_COURTS[m - 1]} ${String(y).slice(-2)}`;
}

/** Montant d'un axe de graphique (euros) : « 12,3 k€ », « 1,2 M€ » si les grands montants sont abrégés, sinon en entier. */
export function eurosAbreges(value: number): string {
  const a = Math.abs(value);
  if (formats.abregerGrandsMontants && a >= 1e6) return `${formatNumber(value / 1e6, 1, 0)} M€`;
  if (formats.abregerGrandsMontants && a >= 1e3) return `${formatNumber(value / 1e3, 1, 0)} k€`;
  return `${formatNumber(value, 0)} €`;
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
  return value === null || value === undefined ? 'Inconnu' : eur(decimalsOf(style)).format(value / 100);
}

/** Centimes signés → « +80,00 € » / « −20,00 € » ; le signe reste lisible sans couleur. */
export function signedCents(value: number | null | undefined, style?: AmountStyle): string {
  if (value === null || value === undefined) return 'Inconnu';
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
