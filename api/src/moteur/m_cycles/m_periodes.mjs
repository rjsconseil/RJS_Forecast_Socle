// MOTEUR M7 — Horloge pure des périodes ancrées multi-cadences (100 % agnostique des domaines métier).
// Arithmétique O(1) par index absolu (aucune énumération depuis le début, aucun plafond d'âge) :
//   · monthly   (défaut) : index = mois depuis l'an 0, clé AAAA-MM
//   · quarterly          : index = trimestre civil ancré depuis l'an 0, clé AAAA-Q1..Q4
//   · weekly / biweekly  : index = blocs de 7 ou 14 jours depuis le lundi 2000-01-03 + ((ancrage - 1) % 7), clé AAAA-MM-JJ
import { today } from '../m_horloge.mjs';
import { m_addDays, m_iso, m_utc } from '../../../../shared/moteur/m_temps.mjs';

export const m_ajouterJours = m_addDays;
export const m_veille = (ymd) => m_addDays(ymd, -1);

const M_MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const M_MOIS_LONGS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const M_MS_JOUR = 86_400_000;
const M_EPOQUE_SEMAINE = Date.UTC(2000, 0, 3); // Lundi 2000-01-03 (identique à DATE '2000-01-03' en SQL)

/** Codes mensuels et motif d'identifiant de cycle (MMMAA_NNNNN). */
export const M_MOIS_CODES_CYCLE = Object.freeze(['JAN', 'FEV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOU', 'SEP', 'OCT', 'NOV', 'DEC']);
export const M_MOTIF_ID_CYCLE = /^(JAN|FEV|MAR|AVR|MAI|JUN|JUL|AOU|SEP|OCT|NOV|DEC)\d{2}_\d{5,}$/;

export { today as m_aujourdhui };

const m_freq = (frequency) => (frequency === 'weekly' || frequency === 'biweekly' || frequency === 'quarterly' ? frequency : 'monthly');
const m_refSemaineMs = (anchorDay) => M_EPOQUE_SEMAINE + (((anchorDay - 1) % 7) * M_MS_JOUR);
const m_dateMs = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/** Index absolu d'une période à partir de sa clé (AAAA-MM, AAAA-Q1..Q4, ou AAAA-MM-JJ pour weekly/biweekly). */
export const m_indexDeCle = (key, anchorDay = 1, frequency = 'monthly') => {
  const f = m_freq(frequency);
  if (f === 'weekly' || f === 'biweekly') {
    const step = f === 'weekly' ? 7 : 14;
    return Math.floor((m_dateMs(key) - m_refSemaineMs(anchorDay)) / (step * M_MS_JOUR));
  }
  if (f === 'quarterly') {
    const [y, q] = key.split('-Q').map(Number);
    return y * 4 + (q - 1);
  }
  const [y, m] = key.split('-').map(Number);
  return y * 12 + (m - 1);
};

export function m_periodeParIndex(index, anchorDay, frequency = 'monthly') {
  const f = m_freq(frequency);
  if (f === 'weekly' || f === 'biweekly') {
    const step = f === 'weekly' ? 7 : 14;
    const start = new Date(m_refSemaineMs(anchorDay) + index * step * M_MS_JOUR);
    const end = new Date(start.getTime() + (step - 1) * M_MS_JOUR);
    const s = m_iso(start);
    const e = m_iso(end);
    const label = `${start.getUTCDate()} ${M_MOIS_COURTS[start.getUTCMonth()]} → ${end.getUTCDate()} ${M_MOIS_COURTS[end.getUTCMonth()]} ${end.getUTCFullYear()}`;
    return { key: s, index, start: s, end: e, label };
  }
  if (f === 'quarterly') {
    const year = Math.floor(index / 4);
    const q = index - year * 4;
    const startMonth = q * 3;
    const start = m_utc(year, startMonth, anchorDay);
    const end = m_utc(year, startMonth + 3, anchorDay - 1);
    const s = m_iso(start);
    const e = m_iso(end);
    const key = `${String(year).padStart(4, '0')}-Q${q + 1}`;
    const label = anchorDay === 1
      ? `T${q + 1} ${year}`
      : `${start.getUTCDate()} ${M_MOIS_COURTS[start.getUTCMonth()]} → ${end.getUTCDate()} ${M_MOIS_COURTS[end.getUTCMonth()]} ${end.getUTCFullYear()}`;
    return { key, index, start: s, end: e, label };
  }
  const year = Math.floor(index / 12);
  const month = index - year * 12;
  const start = m_utc(year, month, anchorDay);
  const end = m_utc(year, month + 1, anchorDay - 1);
  const s = m_iso(start);
  const e = m_iso(end);
  const label = anchorDay === 1
    ? `${M_MOIS_LONGS[month]} ${year}`
    : `${start.getUTCDate()} ${M_MOIS_COURTS[month]} → ${end.getUTCDate()} ${M_MOIS_COURTS[end.getUTCMonth()]} ${end.getUTCFullYear()}`;
  return { key: s.slice(0, 7), index, start: s, end: e, label };
}

/** Rang d'une période dans le cycle (1 pour la première période). */
export const m_rangCycle = (period, firstIndex) => period.index - firstIndex + 1;

/** Période d'un rang du cycle (1 pour la première période). */
export const m_periodeDuRang = (firstIndex, rank, anchorDay, frequency = 'monthly') =>
  m_periodeParIndex(firstIndex + rank - 1, anchorDay, frequency);

/** Période qui suit celle d'une clé. */
export const m_periodeApresCle = (key, anchorDay, frequency = 'monthly') =>
  m_periodeParIndex(m_indexDeCle(key, anchorDay, frequency) + 1, anchorDay, frequency);

/** Périodes d'un index à un autre (inclus), dans l'ordre. */
export function m_periodesEntre(fromIndex, toIndex, anchorDay, frequency = 'monthly') {
  const out = [];
  for (let index = fromIndex; index <= toIndex; index++) out.push(m_periodeParIndex(index, anchorDay, frequency));
  return out;
}

/** Identifiant canonique d'un cycle (MMMAA_NNNNN). */
export function m_idCycleDe(period, firstIndex) {
  const rank = m_rangCycle(period, firstIndex);
  if (!(rank >= 1)) return null;
  const [y, m] = period.start.split('-').map(Number);
  return `${M_MOIS_CODES_CYCLE[m - 1]}${String(y % 100).padStart(2, '0')}_${String(rank).padStart(5, '0')}`;
}

/** Période contenant une date AAAA-MM-JJ pour un jour d'ancrage (1 à 28) et une cadence. */
export function m_periodeContenant(ymd, anchorDay, frequency = 'monthly') {
  const f = m_freq(frequency);
  if (f === 'weekly' || f === 'biweekly') {
    const step = f === 'weekly' ? 7 : 14;
    const idx = Math.floor((m_dateMs(ymd) - m_refSemaineMs(anchorDay)) / (step * M_MS_JOUR));
    return m_periodeParIndex(idx, anchorDay, f);
  }
  const [y, m, d] = ymd.split('-').map(Number);
  const monthIdx = y * 12 + (m - 1) - (d < anchorDay ? 1 : 0);
  if (f === 'quarterly') return m_periodeParIndex(Math.floor(monthIdx / 3), anchorDay, f);
  return m_periodeParIndex(monthIdx, anchorDay, f);
}

/** Période d'une clé (AAAA-MM, AAAA-Q1..Q4 ou AAAA-MM-JJ selon la cadence), ou null si format invalide. */
export function m_periodeParCle(key, anchorDay, frequency = 'monthly') {
  if (typeof key !== 'string') return null;
  const f = m_freq(frequency);
  if (f === 'weekly' || f === 'biweekly') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
    const p = m_periodeContenant(key, anchorDay, f);
    return p.key === key ? p : null;
  }
  if (f === 'quarterly') {
    if (!/^\d{4}-Q[1-4]$/.test(key)) return null;
    return m_periodeParIndex(m_indexDeCle(key, anchorDay, f), anchorDay, f);
  }
  if (!/^\d{4}-\d{2}$/.test(key)) return null;
  const [, m] = key.split('-').map(Number);
  if (m < 1 || m > 12) return null;
  return m_periodeParIndex(m_indexDeCle(key, anchorDay, f), anchorDay, f);
}

/**
 * Bornes d'un cycle actif : première période (date de début) et période courante (aujourd'hui, ou la première).
 * `estActif` par défaut vérifie `cycle?.state === 'active'`.
 */
export function m_bornesCycle(cycle, now = today(), { estActif = (c) => c?.state === 'active' } = {}) {
  if (!cycle || !estActif(cycle)) return null;
  const freq = m_freq(cycle.frequency);
  const first = m_periodeContenant(cycle.startDate, cycle.anchorDay, freq);
  const current = now < cycle.startDate ? first : m_periodeContenant(now, cycle.anchorDay, freq);
  return { first, current, count: m_rangCycle(current, first.index) };
}

/**
 * Page de l'historique des périodes, du plus récent au plus ancien.
 * @param {any} cycle
 * @param {{ before?: number, limit?: number, now?: string, estActif?: (c: any) => boolean }} [options]
 */
export function m_pagePeriodes(cycle, { before, limit = 24, now = today(), estActif } = {}) {
  const b = m_bornesCycle(cycle, now, estActif ? { estActif } : undefined);
  if (!b) return { periods: [], total: 0, nextBefore: null };
  const freq = m_freq(cycle.frequency);
  const top = Math.min(before ?? b.current.index + 1, b.current.index + 1);
  const bottom = Math.max(b.first.index, top - limit);
  const periods = [];
  for (let i = top - 1; i >= bottom; i--) periods.push(m_periodeParIndex(i, cycle.anchorDay, freq));
  return { periods, total: b.count, nextBefore: bottom > b.first.index ? bottom : null };
}
