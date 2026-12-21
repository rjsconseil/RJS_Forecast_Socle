// MOTEUR M7 — Horloge pure des périodes mensuelles ancrées (100 % agnostique des domaines métier).
// Arithmétique par index absolu (mois depuis l'an 0) : aucune énumération depuis le début, aucun plafond d'âge.
import { today } from '../m_horloge.mjs';
import { m_addDays, m_iso, m_utc } from '../../../../shared/moteur/m_temps.mjs';

export const m_ajouterJours = m_addDays;
export const m_veille = (ymd) => m_addDays(ymd, -1);

const M_MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const M_MOIS_LONGS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

/** Codes mensuels et motif d'identifiant de cycle (MMMAA_NNNNN). */
export const M_MOIS_CODES_CYCLE = Object.freeze(['JAN', 'FEV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOU', 'SEP', 'OCT', 'NOV', 'DEC']);
export const M_MOTIF_ID_CYCLE = /^(JAN|FEV|MAR|AVR|MAI|JUN|JUL|AOU|SEP|OCT|NOV|DEC)\d{2}_\d{5,}$/;

export { today as m_aujourdhui };

/** Index absolu d'une période (mois de son début, depuis l'an 0). */
export const m_indexDeCle = (key) => {
  const [y, m] = key.split('-').map(Number);
  return y * 12 + (m - 1);
};

export function m_periodeParIndex(index, anchorDay) {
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
export const m_periodeDuRang = (firstIndex, rank, anchorDay) => m_periodeParIndex(firstIndex + rank - 1, anchorDay);

/** Période qui suit celle d'une clé (AAAA-MM). */
export const m_periodeApresCle = (key, anchorDay) => m_periodeParIndex(m_indexDeCle(key) + 1, anchorDay);

/** Périodes d'un index à un autre (inclus), dans l'ordre. */
export function m_periodesEntre(fromIndex, toIndex, anchorDay) {
  const out = [];
  for (let index = fromIndex; index <= toIndex; index++) out.push(m_periodeParIndex(index, anchorDay));
  return out;
}

/** Identifiant canonique d'un cycle (MMMAA_NNNNN). */
export function m_idCycleDe(period, firstIndex) {
  const rank = m_rangCycle(period, firstIndex);
  if (!(rank >= 1)) return null;
  const [y, m] = period.start.split('-').map(Number);
  return `${M_MOIS_CODES_CYCLE[m - 1]}${String(y % 100).padStart(2, '0')}_${String(rank).padStart(5, '0')}`;
}

/** Période contenant une date AAAA-MM-JJ pour un jour d'ancrage (1 à 28). */
export function m_periodeContenant(ymd, anchorDay) {
  const [y, m, d] = ymd.split('-').map(Number);
  return m_periodeParIndex(y * 12 + (m - 1) - (d < anchorDay ? 1 : 0), anchorDay);
}

/** Période d'une clé AAAA-MM (ou null si format invalide). */
export function m_periodeParCle(key, anchorDay) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}$/.test(key)) return null;
  const [, m] = key.split('-').map(Number);
  if (m < 1 || m > 12) return null;
  return m_periodeParIndex(m_indexDeCle(key), anchorDay);
}

/**
 * Bornes d'un cycle actif : première période (date de début) et période courante (aujourd'hui, ou la première).
 * `estActif` par défaut vérifie `cycle?.state === 'active'`.
 */
export function m_bornesCycle(cycle, now = today(), { estActif = (c) => c?.state === 'active' } = {}) {
  if (!cycle || !estActif(cycle)) return null;
  const first = m_periodeContenant(cycle.startDate, cycle.anchorDay);
  const current = now < cycle.startDate ? first : m_periodeContenant(now, cycle.anchorDay);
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
  const top = Math.min(before ?? b.current.index + 1, b.current.index + 1);
  const bottom = Math.max(b.first.index, top - limit);
  const periods = [];
  for (let i = top - 1; i >= bottom; i--) periods.push(m_periodeParIndex(i, cycle.anchorDay));
  return { periods, total: b.count, nextBefore: bottom > b.first.index ? bottom : null };
}
