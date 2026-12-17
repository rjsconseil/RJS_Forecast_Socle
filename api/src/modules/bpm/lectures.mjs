// Lectures nommées de BPM (voir socle/data/lectures.mjs) : lots SQL `cycles`, `allocations` et `payments`
// (socle/data/engines/sql/03-lectures.sql), avec leur calcul de secours identique.
import { objets, sansEspacesDeBord, somme } from '../../socle/data/lectures-regles.mjs';
import { forecast_dans_periode, forecast_mouvement_regle } from '../../socle/data/filtres.mjs';

/** Clé d'une ligne de règlements : un budget dans une période d'un cycle. */
export const clePaiements = (cycleLinkId, budgetId, periodStart, periodEnd) => [cycleLinkId, budgetId, periodStart, periodEnd].join('\0');

export const bpmLectures = [
  {
    // Une liaison de cycle : le bilan statistique de ses clôtures (cumul, compte des résultats, extrêmes).
    nom: 'cycles',
    cle: 'cycleLinkId',
    pages: ['/api/bpm/life-management'],
    cles: (state) => [...new Set(objets(state.closures).map((c) => c.cycleLinkId).filter((id) => id != null))],
    ligne(state, cycleLinkId) {
      const closures = objets(state.closures).filter((c) => c.cycleLinkId === cycleLinkId);
      if (!closures.length) return undefined;
      const results = closures.map((c) => c.resultCents).filter((x) => x !== null && x !== undefined);
      return {
        cycleLinkId,
        cumulativeCents: somme(results),
        negativeCount: results.filter((x) => x < 0).length,
        positiveCount: results.filter((x) => x > 0).length,
        zeroCount: results.filter((x) => x === 0).length,
        worstCents: results.length ? Math.min(...results) : null,
        bestCents: results.length ? Math.max(...results) : null,
      };
    },
  },
  {
    // Une clôture : les projets dotés dans la période, d'après son bilan enregistré (nombre, montant, trois premiers noms).
    nom: 'allocations',
    cle: 'id',
    pages: ['/api/bpm/bilans'],
    cles: (state) => objets(state.closures).map((c) => c.id),
    ligne(state, id) {
      const c = state.closures?.[id];
      if (!c) return undefined;
      const projects = Array.isArray(c.bilan?.projects) ? c.bilan.projects : [];
      const given = projects.filter((x) => x && String(x.allocatedInPeriod) === 'true');
      const names = given.slice(0, 3).map((x) => (x.name == null ? null : sansEspacesDeBord(String(x.name)))).filter((x) => x !== null);
      return {
        id: c.id,
        allocatedCents: somme(given.map((x) => (x.allocationCents == null ? null : Number(x.allocationCents)))) ?? 0,
        allocatedCount: given.length,
        allocatedNames: names.length ? names.join(', ') : null,
      };
    },
  },
  {
    // Un budget dans une période d'un cycle : ce qui a été réellement reçu, dépensé, et le solde (paiements bancaires seulement).
    nom: 'payments',
    cle: 'cycleLinkId, budgetId, periodStart, periodEnd',
    pages: ['/api/bpm/impact'],
    cles(state) {
      const keys = [];
      for (const c of objets(state.cycles)) {
        for (const b of objets(state.budgets)) {
          if (b.userId != null && b.userId === c.userId) keys.push(clePaiements(c.cycleLinkId, b.id, c.periodStart, c.periodEnd));
        }
      }
      return keys;
    },
    ligne(state, key) {
      const [cycleLinkId, budgetId, periodStart, periodEnd] = key.split('\0');
      const cycle = objets(state.cycles).find((c) => String(c.cycleLinkId) === cycleLinkId && c.periodStart === periodStart && c.periodEnd === periodEnd);
      const b = state.budgets?.[budgetId];
      if (!cycle || !b || b.userId == null || b.userId !== cycle.userId) return undefined;
      const paid = objets(state.operations).filter((o) => forecast_mouvement_regle(o.status) && o.budgetId === b.id && o.userId === b.userId
        && forecast_dans_periode(o.realizedDate, periodStart, periodEnd));
      const total = (direction) => somme(paid.filter((o) => o.direction === direction).map((o) => o.realizedAmountCents)) ?? 0;
      const signed = paid.map((o) => (o.realizedAmountCents == null ? null : o.direction === 'income' ? o.realizedAmountCents : o.direction === 'charge' ? -o.realizedAmountCents : null));
      return { cycleLinkId: cycle.cycleLinkId ?? null, budgetId: b.id, periodStart, periodEnd, receivedCents: total('income'), spentCents: total('charge'), netCents: somme(signed) ?? 0 };
    },
  },
];
