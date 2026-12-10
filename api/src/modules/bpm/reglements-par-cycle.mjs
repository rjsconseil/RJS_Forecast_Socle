// Règlements par cycle (page « Règlements par cycle » de Mes projets) : pour chaque projet de la vie, ce qui lui est
// attribué, ce qui a été réglé à chacun des derniers cycles et ce qui est prévu au cycle suivant, séparé selon la
// source de financement (modèle du 10/12/2026) :
// - financé par le BUDGET du cycle : le règlement compte dans le résultat du cycle où il est payé ;
// - financé par le PATRIMOINE : le règlement réduit le patrimoine à date dès sa validation, hors résultat du cycle.
// Les postes du quotidien n'y figurent jamais : ils sont toujours portés par le budget du cycle.
// Aucune lecture n'écrit ; les montants viennent des mêmes règles que les bilans (règlements validés, date comptable).
import { fail } from '../../socle/errors.mjs';
import { objectsWith } from '../../socle/indexes.mjs';
import { agregat } from '../../socle/calc/catalogue/index.mjs';
import { isValidatedMove, periodByIndex, projectAccountingDate, projectFundingSource, projectMoveCents, sum } from '../budget/api.mjs';

export const SOURCES_DE_FINANCEMENT = ['cycle', 'patrimoine'];
const CYCLES_PAR_DEFAUT = 3;
const CYCLES_MAX = 12;

/**
 * @param socle    socle complet
 * @param h        outils du module BPM : requireComposition, cycleState
 * @param reads    lectures communes (projectFlows, contextOf, base)
 * @param projects lectures des projets de la vie (overview)
 */
export function createReglementsParCycle(socle, h, reads, projects) {
  return function reglementsParCycle(ctx, q = {}) {
    const n = q.cycles === undefined || q.cycles === null || q.cycles === '' ? CYCLES_PAR_DEFAUT : Number(q.cycles);
    if (!Number.isInteger(n) || n < 1 || n > CYCLES_MAX) fail('VALIDATION', `Choisissez entre 1 et ${CYCLES_MAX} cycles.`, { field: 'cycles' });
    const state = socle.stateOf(ctx);
    const { cycle } = h.requireComposition(state, ctx);
    const cs = cycle ? h.cycleState(state, cycle) : null;
    const context = reads.contextOf(reads.base(ctx));
    if (!cs) return { context, cycles: [], prochain: null, sources: [], totaux: null, reason: 'Fixez l’ancrage du cycle pour lire les règlements cycle par cycle.' };

    // Les n derniers cycles jusqu'au cycle en cours (jamais avant le premier), puis le cycle suivant (prévu).
    const vue = (p, etat) => ({ key: p.key, idCycle: p.idCycle, label: p.label, start: p.start, end: p.end, status: p.status, etat });
    const cycles = [];
    for (let i = Math.max(cs.first.index, cs.current.index - n + 1); i <= cs.current.index; i++) {
      const p = cs.decorate(periodByIndex(i, cycle.anchorDay));
      cycles.push(vue(p, i === cs.current.index ? 'en-cours' : p.status === 'closed' ? 'clos' : 'a-cloturer'));
    }
    const prochain = vue(cs.decorate(periodByIndex(cs.current.index + 1, cycle.anchorDay)), 'prevu');
    const cleDe = (ymd) => cycles.find((p) => ymd >= p.start && ymd <= p.end)?.key ?? null;
    // Échéances des projets pas encore réglées, prévues au cycle suivant.
    const aVenir = reads.projectFlows(ctx, { source: 'all', until: prochain.end }).pending
      .filter((l) => l.direction === 'charge' && l.plannedDate >= prochain.start && l.plannedDate <= prochain.end);

    const ov = projects.overview(ctx);
    const lignes = Object.fromEntries(SOURCES_DE_FINANCEMENT.map((s) => [s, []]));
    for (const p of ov.projects) {
      const fig = p.budget;
      const b = state.budgets[fig.budgetId];
      if (!b) continue;
      // Règlements validés du projet, rangés par source puis par cycle (date comptable), en lignes réglées.
      const reglements = Object.fromEntries(SOURCES_DE_FINANCEMENT.map((s) => [s, Object.fromEntries(cycles.map((c) => [c.key, []]))]));
      for (const o of objectsWith(state.operations, 'budgetId', b.id)) {
        if (!isValidatedMove(o, b)) continue;
        const k = cleDe(projectAccountingDate(o));
        if (k) reglements[projectFundingSource(o, b)][k].push({ direction: 'charge', realizedCents: projectMoveCents(o, b) });
      }
      const source = fig.fundingSource ?? 'cycle';
      for (const s of SOURCES_DE_FINANCEMENT) {
        const prevu = aVenir.filter((l) => l.budgetId === b.id && l.fundingSource === s);
        const colonnes = [
          ...cycles.map((c) => ({ key: c.key, etat: c.etat, paidCents: agregat('projets.depenseNette', reglements[s][c.key]) })),
          { key: prochain.key, etat: prochain.etat, pendingPaidCents: agregat('budget.chargesDesLignes', prevu) },
        ];
        const actif = colonnes.some((c) => (c.paidCents ?? c.pendingPaidCents) !== 0);
        if (s !== source && !actif) continue;
        const principale = s === source;
        lignes[s].push({
          budgetId: fig.budgetId,
          coreProjectId: fig.coreProjectId ?? b.coreProjectId,
          name: p.project?.title ?? fig.name,
          fundingSource: s,
          // L'enveloppe, le réglé et le reste du projet se lisent sur la ligne de sa source de financement.
          allocationCents: principale ? fig.allocationCents ?? null : null,
          paidCents: principale ? fig.paidCents ?? 0 : agregat('projets.depenseNette', Object.values(reglements[s]).flat()),
          remainingCents: principale ? fig.remainingCents ?? null : null,
          depassement: principale && fig.remainingCents !== null && fig.remainingCents !== undefined && fig.remainingCents < 0,
          colonnes,
        });
      }
    }

    const totalDe = (rows) => ({
      allocationCents: agregat('projets.sommeDesEnveloppes', rows),
      paidCents: sum(rows, (r) => r.paidCents),
      remainingCents: sum(rows, (r) => r.remainingCents ?? 0),
      colonnes: [
        ...cycles.map((c, i) => ({ key: c.key, etat: c.etat, paidCents: sum(rows, (r) => r.colonnes[i].paidCents) })),
        { key: prochain.key, etat: prochain.etat, pendingPaidCents: sum(rows, (r) => r.colonnes.at(-1).pendingPaidCents) },
      ],
    });
    const sources = SOURCES_DE_FINANCEMENT.map((s) => {
      const rows = lignes[s].sort((x, y) => x.name.localeCompare(y.name, 'fr'));
      return { source: s, projets: rows, totaux: totalDe(rows) };
    });
    const tous = sources.flatMap((s) => s.projets);
    const enCours = cycles.length - 1;
    const regleEnCours = (s) => sources.find((x) => x.source === s).totaux.colonnes[enCours].paidCents;
    const totaux = {
      projectCount: new Set(tous.map((r) => r.budgetId)).size,
      allocationCents: agregat('projets.sommeDesEnveloppes', tous),
      remainingCents: sum(tous, (r) => r.remainingCents ?? 0),
      // Réglé au cycle en cours : sur le budget (compte dans le résultat du cycle) ou prélevé sur le patrimoine.
      periodPaidCents: regleEnCours('cycle'),
      wealthChargeCents: regleEnCours('patrimoine'),
      depassementCents: sum(tous.filter((r) => r.depassement), (r) => -r.remainingCents),
    };
    return { context, cycles, prochain, sources, totaux, reason: null };
  };
}
