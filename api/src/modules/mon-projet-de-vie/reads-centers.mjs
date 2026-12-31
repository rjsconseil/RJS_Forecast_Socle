// Lectures BPM — postes (centres de coût) et entrées, détail d'un poste.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { oneOf } from '../../../../m_moteur/api/m_validation.mjs';
import { jaugesOf } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { essentialRefsOf, natureOf } from './natures.mjs';
import { posteDe, postesDe, totauxDe } from './reads-caps.mjs';
import { costCenterRefOf, STD } from '../budget/api.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';

/** `h` : outils du module BPM ; `kit` : contexte commun des lectures (reads.mjs). */
export function createCenterReads(socle, h, kit) {
  const { budget, base, contextOf, decorate, validatedProjectLines, capsRead } = kit;

  // ---------- centres et entrées ----------

  /**
   * Postes d'un sens et base des parts de la période lue, calculés par la base (lectures `postes` et `postesTotaux`) :
   * périmètre du budget de vie, avec ses charges de projet validées réparties sur leurs postes.
   */
  function centersRead(b, direction) {
    const t = totauxDe(socle, b);
    const rows = postesDe(socle, b, direction).map((r) => ({
      ref: r.ref,
      key: r.key,
      label: r.label,
      standard: r.standard,
      paidCents: r.paidCents,
      remainingCents: r.remainingCents,
      capCents: r.capCents,
      marginCents: r.marginCents,
      sharePct: r.sharePct,
    }));
    return direction === ETATS.sens.income
      ? { rows, receivedCents: t.receivedCents, spentCents: t.spentCents, baseKind: 'received', baseCents: t.receivedCents, restCents: null, restSharePct: null }
      : { rows, receivedCents: t.receivedCents, spentCents: t.spentCents, baseKind: t.baseKind, baseCents: t.baseCents, restCents: t.restCents, restSharePct: t.restSharePct };
  }

  function centers(ctx, q = {}) {
    const b = base(ctx, { periodKey: q.period });
    if (!b.period) fail('FORBIDDEN_BY_RULE', 'Cycle à configurer : aucune période à lire.', { field: 'period' });
    const direction = oneOf('direction', q.direction, [ETATS.sens.charge, ETATS.sens.income], ETATS.sens.charge);
    const r = centersRead(b, direction);
    const rows = r.rows.filter((x) => x.paidCents || x.remainingCents || x.capCents !== null || q.all === 'true');
    const restCents = r.restCents;
    return {
      context: contextOf(b),
      direction,
      basis: {
        kind: r.baseKind,
        label: r.baseCents > 0 ? (r.baseKind === 'received' ? 'Sur 100 € reçus' : 'Sur 100 € dépensés') : 'Aucune base : pas de part calculée',
        baseCents: r.baseCents,
        receivedCents: r.receivedCents,
        spentCents: r.spentCents,
        // Reste positif : segment « non dépensé » du parcours de chaque euro (jamais un secteur négatif).
        restCents: restCents !== null && restCents > 0 ? restCents : null,
        restSharePct: restCents !== null && restCents > 0 && r.baseCents > 0 ? r.restSharePct : null,
      },
      rows,
    };
  }


  /** `sens` : sens du poste lu (`center`), pour prendre ses totaux. */
  function periodFlow(b, { direction, center, sens } = {}) {
    const { start, end } = b.period;
    const keep = (l) => (!direction || l.direction === direction) && (!center || costCenterRefOf(l) === center);
    const paid = budget().budgetLines(b.state, [b.comp.budgetId], { from: start, to: end, by: 'realized' }).map((l) => decorate(b, l));
    paid.push(...validatedProjectLines(b, { from: start, to: end, by: 'realized' }).map((l) => ({ ...decorate(b, l), projectCharge: true })));
    const unsettled = budget().budgetLines(b.state, [b.comp.budgetId], { from: start, to: end, by: 'planned' }).filter((l) => !l.settled).map((l) => decorate(b, l));
    const settledLines = paid.filter(keep);
    const pendingLines = unsettled.filter((l) => keep(l) && l.status !== 'unrealized');
    const unrealizedLines = unsettled.filter((l) => keep(l) && l.status === 'unrealized');
    const lines = [...settledLines, ...pendingLines, ...unrealizedLines].sort((a, z) => (a.realizedDate ?? a.plannedDate).localeCompare(z.realizedDate ?? z.plannedDate) || a.label.localeCompare(z.label));
    const essentials = essentialRefsOf(socle, b.state);
    for (const l of lines) l.nature = natureOf(l, essentials);
    // Totaux calculés par la base : ceux du poste lu, sinon ceux du sens lu.
    const poste = center ? posteDe(socle, b, center, sens ?? direction) : null;
    const t = center ? null : totauxDe(socle, b);
    const totalLu = (champ) => (center ? poste?.[champ] ?? 0 : t[`${direction}${champ[0].toUpperCase()}${champ.slice(1)}`]);
    return {
      lines, settledLines, pendingLines, unrealizedLines,
      selection: 'Les règlements suivent leur date réelle dans la période ; les échéances encore attendues suivent leur date prévue. Les échéances non réalisées d’une période close sont présentées séparément.',
      totals: {
        followsFilters: true,
        paidCents: totalLu('paidCents'),
        toPayCents: totalLu('remainingCents'),
        unrealizedCents: totalLu('unrealizedCents'),
        plannedCents: totalLu('plannedCents'),
        specialCents: 0,
        lineCount: lines.length,
        unfilteredCount: lines.length,
      },
    };
  }

  function centerDetail(ctx, ref, q = {}) {
    const b = base(ctx, { periodKey: q.period });
    const c = budget().costCentersOf(b.state, b.userId).find((x) => x.ref === ref || x.ref === `${STD}${ref}`);
    if (!c) fail('NOT_FOUND', 'Centre inconnu pour ce user.', { ref });
    const read = centers(ctx, { period: q.period, direction: c.direction, all: 'true' });
    const row = read.rows.find((x) => x.ref === c.ref);
    // Périmètre du budget de vie, avec ses charges de projet validées (mêmes lignes que le dépensé du poste).
    const flow = periodFlow(b, { center: c.ref, sens: c.direction });
    // Plafond du poste (jamais bloquant).
    const report = c.direction === ETATS.sens.charge ? capsRead(b) : null;
    const life = socle.om.get(b.state, 'budget', b.comp.budgetId);
    // Branches (budget de vie et projets rattachés) présentes sur ce poste dans la période lue (zéro calcul JS).
    const parBudget = new Map();
    for (const l of flow.lines) {
      let g = parBudget.get(l.budgetId);
      if (!g) {
        const bd = socle.om.get(b.state, 'budget', l.budgetId);
        g = { budgetId: l.budgetId, name: l.budgetName ?? bd?.name ?? l.budgetId, role: bd?.role ?? l.budgetRole, coreProjectId: bd?.coreProjectId ?? null, ids: [] };
        parBudget.set(l.budgetId, g);
      }
      g.ids.push(l.id);
    }
    const branches = [...parBudget.values()].map(({ ids, ...meta }) => ({ ...meta, lineCount: ids.length }));
    return {
      context: read.context,
      center: { ...c, ...row },
      basis: read.basis,
      ...flow,
      branches,
      cap: report?.centers.find((x) => x.ref === c.ref) ?? null,
      // Seuils des niveaux de consommation (Budget, seule source) : jauge et fenêtre du plafond.
      levels: jaugesOf(socle, b.state),
      lifeBudget: { budgetId: life.id, revision: life.revision },
    };
  }

  function incomes(ctx, q = {}) {
    const b = base(ctx, { periodKey: q.period });
    const read = centers(ctx, { period: q.period, direction: ETATS.sens.income });
    const flow = periodFlow(b, { direction: ETATS.sens.income });
    return {
      context: read.context,
      receivedCents: read.basis.receivedCents,
      expectedCents: flow.totals.toPayCents,
      sources: read.rows.map((r) => ({ ref: r.ref, label: r.label, receivedCents: r.paidCents, expectedCents: r.remainingCents, sharePct: r.sharePct })),
      ...flow,
    };
  }

  return { centers, centerDetail, incomes };
}
