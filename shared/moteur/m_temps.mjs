// MOTEUR M6 — Primitives pures du temps civil (AAAA-MM-JJ en UTC), des cadences et des occurrences récurrentes.
// Source unique partagée par le moteur calendrier (`m_calendrier`), les cycles (`M7`) et les modules métier
// (remplace les 3 duplications antérieures dans budget/recurrence, calendar/dates et cycle/cadences).

export const M_CADENCES = Object.freeze(['daily', 'weekly', 'monthly', 'quarterly', 'yearly']);
export const M_FREQUENCE_ANNUELLE = Object.freeze({ daily: 365, weekly: 52, monthly: 12, quarterly: 4, yearly: 1 });

/** Mois entre deux occurrences d'une cadence en mois (mensuelle, trimestrielle, annuelle). */
const moisParPas = (cadence) => (cadence === 'yearly' ? 12 : cadence === 'quarterly' ? 3 : 1);

export const m_pad = (n) => String(n).padStart(2, '0');
export const m_iso = (d) => `${String(d.getUTCFullYear()).padStart(4, '0')}-${m_pad(d.getUTCMonth() + 1)}-${m_pad(d.getUTCDate())}`;
export const m_utc = (y, m, d) => {
  const r = new Date(0);
  r.setUTCFullYear(y, m, d);
  return r;
};
export const m_parts = (ymd) => ymd.split('-').map(Number);

export function m_estDateCivile(value) {
  const m = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1 || mo < 1 || mo > 12 || d < 1) return false;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  return d <= days;
}

export const m_dayNumber = (ymd) => {
  const [y, m, d] = m_parts(ymd);
  return Math.round(m_utc(y, m - 1, d).getTime() / 86400000);
};

export const m_addDays = (ymd, n) => {
  const [y, m, d] = m_parts(ymd);
  return m_iso(m_utc(y, m - 1, d + n));
};

export const m_daysInMonth = (y, m) => m_utc(y, m + 1, 0).getUTCDate();

/** Moyenne mensuelle d'un montant entier selon sa cadence (`Math.round(montant * freq / 12)`). */
export const m_moyenneMensuelle = (montant, cadence) => Math.round((montant * M_FREQUENCE_ANNUELLE[cadence]) / 12);

/** Clé canonique d'une occurrence attendue : `<serieId>@<AAAA-MM-JJ>`. */
export const m_cleOccurrence = (serieId, date) => `${serieId}@${date}`;

export function m_parserCleOccurrence(cle) {
  const i = typeof cle === 'string' ? cle.lastIndexOf('@') : -1;
  return i > 0 ? { recurrenceId: cle.slice(0, i), serieId: cle.slice(0, i), date: cle.slice(i + 1) } : null;
}

/**
 * n-ième date (n >= 0) d'une répétition : mensuelle et annuelle conservent le jour d'origine,
 * ramené au dernier jour du mois quand il n'existe pas (31 → 30, 29 février → 28 février).
 */
export function m_niemeDate(first, cadence, n) {
  const [y, m, d] = m_parts(first);
  if (cadence === 'daily') return m_iso(m_utc(y, m - 1, d + n));
  if (cadence === 'weekly') return m_iso(m_utc(y, m - 1, d + 7 * n));
  const months = (m - 1) + n * moisParPas(cadence);
  const year = y + Math.floor(months / 12);
  const month = months - Math.floor(months / 12) * 12;
  return m_iso(m_utc(year, month, Math.min(d, m_daysInMonth(year, month))));
}

/** Date du jour `day` du mois de `ymd`, ou du mois précédent si ce jour n'est pas encore atteint. */
export function m_alignToDay(ymd, day) {
  if (!m_estDateCivile(ymd) || !Number.isInteger(day) || day < 1 || day > 31) return ymd;
  const [y, m, d] = m_parts(ymd);
  const month = d >= day ? m - 1 : m - 2;
  const year = y + Math.floor(month / 12);
  const mm = month - Math.floor(month / 12) * 12;
  return m_iso(m_utc(year, mm, Math.min(day, m_daysInMonth(year, mm))));
}

/** Rang O(1) de départ pour atteindre `from` sans énumérer depuis `first` (marge de sécurité de 1 pas). */
export function m_rangDepart(first, cadence, from) {
  if (from <= first) return 0;
  const days = m_dayNumber(from) - m_dayNumber(first);
  if (cadence === 'daily') return Math.max(0, days - 1);
  if (cadence === 'weekly') return Math.max(0, Math.floor(days / 7) - 1);
  const [fy, fm] = m_parts(first);
  const [y, m] = m_parts(from);
  return Math.max(0, Math.floor(((y - fy) * 12 + (m - fm)) / moisParPas(cadence)) - 1);
}

/**
 * Dates d'une série récurrente comprises dans `[from, to]` (bornes incluses).
 * `position: 'veilleSuivante'` place chaque repère la veille de l'occurrence suivante.
 */
export function m_datesOccurrences({ first, last = null, cadence, position = 'occurrence', maxIter = 5000 }, from, to) {
  if (!m_estDateCivile(first) || !M_CADENCES.includes(cadence)) return [];
  const borne = last && last < to && position === 'occurrence' ? last : to;
  if (position === 'occurrence' && (borne < first || borne < from)) return [];
  const out = [];
  const dateOf = (n) => (position === 'veilleSuivante' ? m_addDays(m_niemeDate(first, cadence, n + 1), -1) : m_niemeDate(first, cadence, n));
  for (let n = m_rangDepart(first, cadence, from), d = dateOf(n); d <= borne; d = dateOf(++n)) {
    if (last && m_niemeDate(first, cadence, n) > last) break;
    if (d >= from) out.push(d);
    if (n > maxIter) break;
  }
  return out;
}

/** Vrai si `date` est une occurrence exacte de la série `{ firstDate|first, endDate|last, cadence }`. */
export const m_estOccurrence = (serie, date) =>
  m_datesOccurrences({ first: serie.firstDate ?? serie.first, last: serie.endDate ?? serie.last ?? null, cadence: serie.cadence }, date, date).length === 1;
