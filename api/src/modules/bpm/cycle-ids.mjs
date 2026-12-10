// Identifiant des cycles (ID_CYCLE, règle de Roosevelt du 10/12/2026) : chaque cycle ouvert reçoit, une seule fois, un
// identifiant MMMAA_NNNNN (NOV26_00001, DEC26_00002…) enregistré dans la section Cycles (table CL_cycles). Le format et le
// rang viennent du middleware Cycle (grand noyau) ; BPM, propriétaire des cycles d'un projet de vie, les enregistre.
//
// Un cycle s'ouvre quand le cycle est configuré, quand la clôture du précédent lance le suivant, ou simplement quand le
// temps passe : le site demande alors l'ouverture (commande `openCycles`, sans effet si tout est déjà enregistré). Tant
// qu'un cycle n'est pas enregistré, les lectures donnent le même identifiant, calculé de la même façon.
import { cycleBounds, cycleIdOf, cycleRankOf, periodByIndex } from '../budget/api.mjs';
import { closuresOf, cyclePeriodsOf } from './composition.mjs';

/** Identifiant d'une période du cycle : celui enregistré, sinon celui qu'elle recevra à son ouverture. */
export function idCycleOf(state, cycle, period) {
  if (!cycle || !period) return null;
  const stored = cyclePeriodsOf(state, cycle.id).get(period.key);
  if (stored) return stored.idCycle;
  const bounds = cycleBounds(cycle);
  return bounds ? cycleIdOf(period, bounds.first.index) : null;
}

/**
 * Enregistre (dans une commande) les cycles ouverts qui ne le sont pas encore : de la première période jusqu'à la
 * courante, ou jusqu'à `upToIndex` (le cycle que lance une clôture). Avant toute clôture, un cycle reconfiguré
 * (jour d'ancrage, date de début) renumérote ses cycles enregistrés ; après une clôture, l'identifiant ne change plus.
 * @returns le nombre de cycles créés ou renumérotés
 */
export function ensureCyclePeriods(tx, socle, cycle, { upToIndex = null } = {}) {
  const bounds = cycle ? cycleBounds(cycle) : null;
  if (!bounds) return 0;
  const { om } = socle;
  const stored = cyclePeriodsOf(tx.draft, cycle.id);
  const frozen = closuresOf(tx.draft, cycle.id).length > 0;
  const last = Math.max(bounds.current.index, upToIndex ?? bounds.current.index);
  let changes = 0;
  if (!frozen) {
    // Cycle reconfiguré avant toute clôture : chaque cycle enregistré prend le rang de sa nouvelle période.
    const byRank = [...stored.values()].sort((a, b) => a.rank - b.rank);
    for (const rec of byRank) {
      const p = periodByIndex(bounds.first.index + rec.rank - 1, cycle.anchorDay);
      const fields = { periodKey: p.key, periodStart: p.start, periodEnd: p.end, idCycle: cycleIdOf(p, bounds.first.index) };
      if (Object.entries(fields).some(([k, v]) => rec[k] !== v)) {
        const opened = tx.draft.cycles[rec.id];
        om.update(tx, opened, fields);
        changes += 1;
      }
    }
  }
  const known = new Set(cyclePeriodsOf(tx.draft, cycle.id).keys());
  for (let index = bounds.first.index; index <= last; index++) {
    const p = periodByIndex(index, cycle.anchorDay);
    if (known.has(p.key)) continue;
    om.create(tx, 'cyclePeriod', {
      cycleLinkId: cycle.id,
      periodKey: p.key,
      periodStart: p.start,
      periodEnd: p.end,
      rank: cycleRankOf(p, bounds.first.index),
      idCycle: cycleIdOf(p, bounds.first.index),
      openedAt: tx.now,
    }, { userId: cycle.userId });
    changes += 1;
  }
  return changes;
}
