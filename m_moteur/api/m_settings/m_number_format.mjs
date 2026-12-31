// Écriture des chiffres et des dates par le serveur, selon les formats réglés pour tout le site (Réglages › Formats
// et listes, paramètres `format.*`). Mêmes règles que le site (web/src/app/core/format.ts) : un seul jeu de formats,
// deux écritures. Le serveur écrit des phrases (bilans, météo, messages) : ses espaces sont des espaces simples et son
// moins est le tiret « - », pour rester lisibles dans un message ou un export.
//
// Les formats sont une table vivante, alignée sur les réglages à chaque lecture de l'état (`socle.lecteurs`, une
// comparaison de révisions), comme les listes système. Avant tout réglage, les formats d'origine.

import { m_settingCache } from '../m_context.mjs';

export const FORMATS_ORIGINE = Object.freeze({
  tableauDecimales: 2,
  carteDecimales: 0,
  pourcentageDecimales: 1,
  separateurDecimal: ',',
  separateurMilliers: 'espace',
  espaceAvantPourcentage: true,
  dateStyle: 'court',
  abregerGrandsMontants: true,
  heureStyle: 'h',
});

const m_formatCache = m_settingCache('m_active_formats', { creer: () => ({ ...FORMATS_ORIGINE }) });
const activeFormats = () => m_formatCache.get();

/** Les formats en vigueur côté serveur (scopés à l'instance socle active via AsyncLocalStorage). */
export const formatsEnVigueur = () => ({ ...activeFormats() });

/** Remplace les formats en place (champs inconnus ignorés, champs absents remis à l'origine). */
export function appliquerFormats(next) {
  const target = activeFormats();
  for (const k of Object.keys(FORMATS_ORIGINE)) target[k] = next?.[k] ?? FORMATS_ORIGINE[k];
}

const decimalesDu = (style) => {
  const f = activeFormats();
  return style === 'carte' || style === 0 ? f.carteDecimales : style === undefined || style === 'tableau' || style === 2 ? f.tableauDecimales : style;
};

/** Nombre selon les formats réglés, de `min` à `max` décimales (`insecable` : espace fine insécable des milliers). */
export function nombre(value, max = 2, min = 0, insecable = false) {
  const f = activeFormats();
  const raw = new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: true }).format(value)
    .replace(/^-(?=[0.,]+$)/, ''); // un montant arrondi à zéro ne garde pas son moins (« -0 € »)
  const groupe = f.separateurMilliers === 'espace' ? (insecable ? '\u202f' : ' ') : f.separateurMilliers === 'point' ? '.' : '';
  return raw.replace(/,/g, '\u0000').replace('.', f.separateurDecimal).replace(/\u0000/g, groupe);
}

/**
 * Euros → « 1 234,50 € » (style « tableau » par défaut, « carte » pour un montant mis en avant). `insecable` : les
 * espaces ne se coupent pas en fin de ligne (phrases affichées telles quelles par le site : bilans, météo).
 */
export function euros(value, style, insecable = false) {
  const d = decimalesDu(style);
  return `${nombre(value, d, d, insecable)}${insecable ? '\u00a0' : ' '}€`;
}

/** Centimes → « 1 234,50 € » (espaces simples). */
export const centsTexte = (c, style) => euros(c / 100, style);
/** Centimes → « 1 234,50 € » avec espaces insécables, pour une phrase que le site affiche telle quelle. */
export const centsInsecables = (c, style) => euros(c / 100, style, true);

/** Pourcentage → « 20,5 % ». */
export const pourcentage = (value, decimales) => {
  const f = activeFormats();
  return `${nombre(value, decimales ?? f.pourcentageDecimales, 0)}${f.espaceAvantPourcentage ? ' ' : ''}%`;
};

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 2026-11-03 » → « 3 nov. 2026 » (court), « 3 novembre 2026 » (long) ou « 03/11/2026 » (numérique). */
export function date(ymd) {
  if (!ymd) return '';
  const f = activeFormats();
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
  if (f.dateStyle === 'numerique') return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  return `${d} ${(f.dateStyle === 'long' ? MOIS_LONGS : MOIS_COURTS)[m - 1]} ${y}`;
}

/** Montant d'un axe de graphique : « 12,3 k€ », « 1,2 M€ » quand les grands montants sont abrégés, sinon « 12 300 € ». */
/** Heure d'un horodatage (heure locale) : « 14 h 05 » (style h) ou « 14:05 » (style deux-points). */
export function heure(at) {
  const t = at instanceof Date ? at : new Date(at);
  if (Number.isNaN(t.getTime())) return '';
  const mm = String(t.getMinutes()).padStart(2, '0');
  return activeFormats().heureStyle === 'deux-points' ? `${String(t.getHours()).padStart(2, '0')}:${mm}` : `${t.getHours()} h ${mm}`;
}

export function eurosAbreges(value) {
  const f = activeFormats();
  const a = Math.abs(value);
  if (f.abregerGrandsMontants && a >= 1e6) return `${nombre(value / 1e6, 1)} M€`;
  if (f.abregerGrandsMontants && a >= 1e3) return `${nombre(value / 1e3, 1)} k€`;
  return `${nombre(value, 0, 0)} €`;
}
