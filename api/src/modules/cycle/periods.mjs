// Périodes du cycle mensuel [P] (C07) : une période commence le jour d'ancrage (1 à 28) d'un mois
// et finit la veille du même jour le mois suivant. Sa clé est le mois de son début (AAAA-MM).
// Les périodes sont calculées par index (mois depuis l'an 0) : aucune énumération depuis le début
// du cycle, donc aucun plafond quel que soit l'âge du projet de vie (C10). L'historique se lit par pages.

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${String(d.getUTCFullYear()).padStart(4, '0')}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MONTHS_LONG = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

import { today } from '../../moteur/m_horloge.mjs';
import { PREDICATS_ETATS } from '../../../../shared/moteur/m_etats.mjs';

export { today };

/** Date UTC à minuit ; mois et jour hors bornes sont reportés (setUTCFullYear, sans l'ambiguïté 0–99 de Date.UTC). */
const utc = (y, m, d) => {
  const r = new Date(0);
  r.setUTCFullYear(y, m, d);
  return r;
};

export function addDays(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  return iso(utc(y, m - 1, d + n));
}

export const dayBefore = (ymd) => addDays(ymd, -1);

/** Index absolu d'une période (mois de son début). */
export const indexOfKey = (key) => {
  const [y, m] = key.split('-').map(Number);
  return y * 12 + (m - 1);
};

export function periodByIndex(index, anchorDay) {
  const year = Math.floor(index / 12);
  const month = index - year * 12;
  const start = utc(year, month, anchorDay);
  const end = utc(year, month + 1, anchorDay - 1);
  const s = iso(start);
  const e = iso(end);
  const label =
    anchorDay === 1
      ? `${MONTHS_LONG[month]} ${year}`
      : `${start.getUTCDate()} ${MONTHS[month]} → ${end.getUTCDate()} ${MONTHS[end.getUTCMonth()]} ${end.getUTCFullYear()}`;
  return { key: s.slice(0, 7), index, start: s, end: e, label };
}

/**
 * Identifiant d'un cycle (ID_CYCLE, règle de Roosevelt du 10/12/2026) : MMMAA_NNNNN — code du mois où le cycle commence,
 * année sur deux chiffres, puis son rang depuis le premier cycle de l'utilisateur, sur cinq chiffres (NOV26_00001,
 * DEC26_00002, JAN27_00003). Le rang ne coupe pas au-delà de 99 999.
 */
export const CYCLE_MONTH_CODES = ['JAN', 'FEV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOU', 'SEP', 'OCT', 'NOV', 'DEC'];
export const CYCLE_ID_PATTERN = /^(JAN|FEV|MAR|AVR|MAI|JUN|JUL|AOU|SEP|OCT|NOV|DEC)\d{2}_\d{5,}$/;

/** Rang d'une période dans le cycle (1 pour la première période). */
export const cycleRankOf = (period, firstIndex) => period.index - firstIndex + 1;

/** Période d'un rang du cycle (1 pour la première période). */
export const periodOfRank = (firstIndex, rank, anchorDay) => periodByIndex(firstIndex + rank - 1, anchorDay);

/** Période qui suit celle d'une clé (YYYY-MM). */
export const periodAfterKey = (key, anchorDay) => periodByIndex(indexOfKey(key) + 1, anchorDay);

/** Périodes d'un index à un autre (inclus), dans l'ordre. */
export function periodsBetween(fromIndex, toIndex, anchorDay) {
  const out = [];
  for (let index = fromIndex; index <= toIndex; index++) out.push(periodByIndex(index, anchorDay));
  return out;
}

export function cycleIdOf(period, firstIndex) {
  const rank = cycleRankOf(period, firstIndex);
  if (!(rank >= 1)) return null;
  const [y, m] = period.start.split('-').map(Number);
  return `${CYCLE_MONTH_CODES[m - 1]}${String(y % 100).padStart(2, '0')}_${String(rank).padStart(5, '0')}`;
}

export function periodContaining(ymd, anchorDay) {
  const [y, m, d] = ymd.split('-').map(Number);
  return periodByIndex(y * 12 + (m - 1) - (d < anchorDay ? 1 : 0), anchorDay);
}

export function periodByKey(key, anchorDay) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}$/.test(key)) return null;
  const [, m] = key.split('-').map(Number);
  if (m < 1 || m > 12) return null;
  return periodByIndex(indexOfKey(key), anchorDay);
}

/**
 * Bornes du cycle : première période (celle de la date de début) et période courante
 * (celle d'aujourd'hui, ou la première si le cycle commence plus tard).
 */
export function cycleBounds(cycle, now = today()) {
  if (!PREDICATS_ETATS.estCycleActif(cycle?.state)) return null;
  const first = periodContaining(cycle.startDate, cycle.anchorDay);
  const current = now < cycle.startDate ? first : periodContaining(now, cycle.anchorDay);
  return { first, current, count: cycleRankOf(current, first.index) };
}

/** Une page de l'historique, du plus récent au plus ancien : `limit` périodes avant l'index `before` (exclu). */
export function periodsPage(cycle, { before, limit = 24, now = today() } = {}) {
  const b = cycleBounds(cycle, now);
  if (!b) return { periods: [], total: 0, nextBefore: null };
  const top = Math.min(before ?? b.current.index + 1, b.current.index + 1);
  const bottom = Math.max(b.first.index, top - limit);
  const periods = [];
  for (let i = top - 1; i >= bottom; i--) periods.push(periodByIndex(i, cycle.anchorDay));
  return { periods, total: b.count, nextBefore: bottom > b.first.index ? bottom : null };
}
