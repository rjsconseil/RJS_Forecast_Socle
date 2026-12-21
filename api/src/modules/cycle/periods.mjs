// Périodes du cycle mensuel [P] (C07) — façade produit adossée à l'organe moteur M7 (`moteur/m_cycles/m_periodes.mjs`).
import { PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import {
  M_MOIS_CODES_CYCLE,
  M_MOTIF_ID_CYCLE,
  m_ajouterJours,
  m_aujourdhui,
  m_bornesCycle,
  m_idCycleDe,
  m_indexDeCle,
  m_pagePeriodes,
  m_periodeApresCle,
  m_periodeContenant,
  m_periodeDuRang,
  m_periodeParCle,
  m_periodeParIndex,
  m_periodesEntre,
  m_rangCycle,
  m_veille,
} from '../../moteur/m_cycles/m_periodes.mjs';

export {
  m_aujourdhui as today,
  m_ajouterJours as addDays,
  m_veille as dayBefore,
  m_indexDeCle as indexOfKey,
  m_periodeParIndex as periodByIndex,
  M_MOIS_CODES_CYCLE as CYCLE_MONTH_CODES,
  M_MOTIF_ID_CYCLE as CYCLE_ID_PATTERN,
  m_rangCycle as cycleRankOf,
  m_periodeDuRang as periodOfRank,
  m_periodeApresCle as periodAfterKey,
  m_periodesEntre as periodsBetween,
  m_idCycleDe as cycleIdOf,
  m_periodeContenant as periodContaining,
  m_periodeParCle as periodByKey,
};

const estCycleActif = (c) => PREDICATS_ETATS.estCycleActif(c?.state);

export const cycleBounds = (cycle, now = m_aujourdhui()) => m_bornesCycle(cycle, now, { estActif: estCycleActif });

export const periodsPage = (cycle, options = {}) => m_pagePeriodes(cycle, { ...options, estActif: estCycleActif });
