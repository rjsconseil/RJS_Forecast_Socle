// Budget Management — cadre du cycle d'un budget : sa liaison (jour d'ancrage, date de départ), ses cycles ouverts et ses
// clôtures. Un budget de vie et un budget tenu à plusieurs ont le même cadre, dans les mêmes tables (M_cycle_links, M_cycles,
// M_closures) ; une ligne d'un budget partagé y porte `shared`. L'application décide quand configurer, ouvrir et clore.
//
// ID_CYCLE (règle de Roosevelt du 10/12/2026) : chaque cycle ouvert reçoit, une seule fois, un identifiant MMMAA_NNNNN
// (NOV26_00001, DEC26_00002…). Le format et le rang viennent du middleware Cycle. Un cycle s'ouvre quand le cadre est
// configuré, quand la clôture du précédent lance le suivant, ou simplement quand le temps passe. Tant qu'un cycle n'est pas
// enregistré, les lectures donnent le même identifiant, calculé de la même façon.
import { objectsWith } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { assertCycleChange, cycleBounds, cycleIdOf, cycleRankOf, periodOfRank, periodsBetween } from '../cycle/api.mjs';

/** Liaison de cycle d'un budget, ou `null`. */
export const cycleLinkOf = (state, budgetId) => (budgetId ? objectsWith(state.cycleLinks, 'budgetId', budgetId)[0] ?? null : null);

/** Clôtures d'une liaison de cycle, de la plus ancienne à la plus récente. */
export const closuresOf = (state, cycleLinkId) => [...objectsWith(state.closures, 'cycleLinkId', cycleLinkId)].sort((a, b) => a.periodStart.localeCompare(b.periodStart));

/** Cycles ouverts et enregistrés (table M_cycles) d'une liaison de cycle, par clé de période (AAAA-MM). */
export const cyclePeriodsOf = (state, cycleLinkId) => new Map(objectsWith(state.cycles, 'cycleLinkId', cycleLinkId).map((c) => [c.periodKey, c]));

/** Identifiant d'une période du cycle : celui enregistré, sinon celui qu'elle recevra à son ouverture. */
export function idCycleOf(state, cycle, period) {
  if (!cycle || !period) return null;
  const stored = cyclePeriodsOf(state, cycle.id).get(period.key);
  if (stored) return stored.idCycle;
  const bounds = cycleBounds(cycle);
  return bounds ? cycleIdOf(period, bounds.first.index) : null;
}

export function cycleCommands(socle) {
  const { om } = socle;
  return {
    /** Relie un budget à son cadre de cycle ; `champs` vient de `cycleFields` (middleware Cycle). */
    lier(tx, budgetId, champs, options) {
      const frequency = socle.modules.cycle.exigerCadenceAutorisee(tx.draft, champs.frequency);
      return om.create(tx, 'cycleLink', { budgetId, ...champs, frequency }, options);
    },

    /** Refuse un autre jour d'ancrage, une autre cadence ou une autre date de départ dès qu'une période est close. */
    exigerReglable: (etat, cycle, champs, champ, message) => assertCycleChange(cycle, { ...cycle, ...champs }, closuresOf(etat, cycle.id), champ, message),

    /** Change le cadre d'un budget. */
    regler(tx, cycle, champs, champ, message) {
      const frequency = socle.modules.cycle.exigerCadenceAutorisee(tx.draft, champs.frequency ?? cycle.frequency);
      const next = { ...champs, frequency };
      this.exigerReglable(tx.draft, cycle, next, champ, message);
      return om.update(tx, cycle, next);
    },

    /** Fait avancer la version du cadre : une décision de l'application vient de s'y attacher. */
    marquer: (tx, cycle) => om.update(tx, cycle, {}),

    /**
     * Enregistre (dans une commande) les cycles ouverts qui ne le sont pas encore : de la première période jusqu'à la
     * courante, ou jusqu'à `upToIndex` (le cycle que lance une clôture). Avant toute clôture, un cycle reconfiguré
     * (jour d'ancrage, date de début) renumérote ses cycles enregistrés ; après une clôture, l'identifiant ne change plus.
     * @returns le nombre de cycles créés ou renumérotés
     */
    ouvrirPeriodes(tx, cycle, { upToIndex = null } = {}) {
      const bounds = cycle ? cycleBounds(cycle) : null;
      if (!bounds) return 0;
      const stored = cyclePeriodsOf(tx.draft, cycle.id);
      const frozen = closuresOf(tx.draft, cycle.id).length > 0;
      // Chaque écriture (cycle renuméroté ou créé) est notée : leur nombre est rendu.
      const writes = [];
      const freq = cycle.frequency ?? 'monthly';
      if (!frozen) {
        // Cycle reconfiguré avant toute clôture : chaque cycle enregistré prend le rang de sa nouvelle période.
        const byRank = [...stored.values()].sort((a, b) => a.rank - b.rank);
        for (const rec of byRank) {
          const p = periodOfRank(bounds.first.index, rec.rank, cycle.anchorDay, freq);
          const fields = { periodKey: p.key, periodStart: p.start, periodEnd: p.end, idCycle: cycleIdOf(p, bounds.first.index) };
          if (Object.entries(fields).some(([k, v]) => rec[k] !== v)) {
            const opened = om.get(tx.draft, 'cyclePeriod', rec.id);
            om.update(tx, opened, fields);
            writes.push(rec.id);
          }
        }
      }
      const known = new Set(cyclePeriodsOf(tx.draft, cycle.id).keys());
      // Jusqu'à la courante, ou jusqu'au cycle que lance une clôture s'il vient après.
      const upTo = upToIndex !== null && upToIndex > bounds.current.index ? upToIndex : bounds.current.index;
      for (const p of periodsBetween(bounds.first.index, upTo, cycle.anchorDay, freq)) {
        if (known.has(p.key)) continue;
        const created = om.create(tx, 'cyclePeriod', {
          cycleLinkId: cycle.id,
          periodKey: p.key,
          periodStart: p.start,
          periodEnd: p.end,
          rank: cycleRankOf(p, bounds.first.index),
          idCycle: cycleIdOf(p, bounds.first.index),
          openedAt: tx.now,
        }, { userId: cycle.userId });
        writes.push(created?.id ?? p.key);
      }
      return writes.length;
    },

    /** Clôture une période : ce que l'application en fige (`champs`, dont `resultCents`) ne se recalcule plus. */
    clore(tx, cycle, { key, start, end }, champs) {
      socle.modules.cycle.exigerCloture(tx.draft);
      return om.create(tx, 'closure', {
        cycleLinkId: cycle.id, budgetId: cycle.budgetId, periodKey: key, periodStart: start, periodEnd: end,
        idCycle: cyclePeriodsOf(tx.draft, cycle.id).get(key)?.idCycle ?? null, ...champs,
      });
    },
  };
}
