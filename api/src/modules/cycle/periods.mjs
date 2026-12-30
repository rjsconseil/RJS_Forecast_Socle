// Périodes du cycle mensuel [P] (C07) — façade produit adossée à l'organe moteur M7 (`moteur/m_cycles/m_periods.mjs`).
import { PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import {
  M_CYCLE_MONTH_CODES,
  M_CYCLE_ID_PATTERN,
  m_shiftDays,
  m_today,
  m_cycleBounds,
  m_cycleIdOf,
  m_keyIndex,
  m_periodPage,
  m_periodAfterKey,
  m_periodContaining,
  m_periodAtRank,
  m_periodByKey,
  m_periodByIndex,
  m_periodsBetween,
  m_cycleRank,
  m_dayBefore,
} from '../../../../m_moteur/api/m_cycles/m_periods.mjs';

export {
  m_today as today,
  m_shiftDays as addDays,
  m_dayBefore as dayBefore,
  m_keyIndex as indexOfKey,
  m_periodByIndex as periodByIndex,
  M_CYCLE_MONTH_CODES as CYCLE_MONTH_CODES,
  M_CYCLE_ID_PATTERN as CYCLE_ID_PATTERN,
  m_cycleRank as cycleRankOf,
  m_periodAtRank as periodOfRank,
  m_periodAfterKey as periodAfterKey,
  m_periodsBetween as periodsBetween,
  m_cycleIdOf as cycleIdOf,
  m_periodContaining as periodContaining,
  m_periodByKey as periodByKey,
};

const estCycleActif = (c) => PREDICATS_ETATS.estCycleActif(c?.state);

export const cycleBounds = (cycle, now = m_today()) => m_cycleBounds(cycle, now, { estActif: estCycleActif });

export const periodsPage = (cycle, options = {}) => m_periodPage(cycle, { ...options, estActif: estCycleActif });
