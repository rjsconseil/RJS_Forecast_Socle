// Règlements par cycle (page « Règlements par cycle » de Mes projets) : pour chaque projet de la vie, ce qui lui est
// attribué, ce qui a été réglé à chacun des derniers cycles et ce qui est prévu au cycle suivant, séparé selon la
// source de financement (modèle du 10/12/2026) :
// - financé par le BUDGET du cycle : le règlement compte dans le résultat du cycle où il est payé ;
// - financé par le PATRIMOINE : le règlement réduit le patrimoine à date dès sa validation, hors résultat du cycle.
// Les postes du quotidien n'y figurent jamais : ils sont toujours portés par le budget du cycle.
// Aucune lecture n'écrit ; les montants viennent des mêmes règles que les bilans (règlements validés, date comptable).
import { entierDAdresse } from '../../../../m_moteur/api/m_validation.mjs';
import { agregat } from '../../produit/calculs/index.mjs';
import { periodByIndex, sum } from '../budget/api.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { CODES_LISTES } from '../../../../shared/produit/listes.mjs';

export const SOURCES_DE_FINANCEMENT = [ETATS.source.cycle, ETATS.source.patrimoine];
const CYCLES_PAR_DEFAUT = 3;
const CYCLES_MAX = 12;

// ---------- fonctions pures : totaux des lignes affichées (les règlements viennent de la base) ----------

/** Rangs des cycles affichés : les n derniers jusqu'au cycle en cours (jamais avant le premier), puis le suivant. */
export function rangsAffiches(premier, enCours, n) {
  const rangs = [];
  for (let i = Math.max(premier, enCours - n + 1); i <= enCours; i++) rangs.push(i);
  return { rangs, suivant: enCours + 1, colonneEnCours: rangs.length - 1 };
}

/** Charges prévues d'une liste d'échéances. */
export const chargesPrevues = (lignes) => agregat('budget.chargesDesLignes', lignes);

/** Réglé sur l'ensemble des cycles affichés d'une ligne. */
export const regleSurLesCycles = (colonnes) => sum(colonnes, (c) => c.paidCents ?? 0);

/** Totaux d'une source de financement : somme des lignes affichées, colonne par colonne. */
export function totalDe(rows, cycles, prochain) {
  return {
    allocationCents: agregat('financement.sommeDesEnveloppes', rows),
    paidCents: sum(rows, (r) => r.paidCents),
    remainingCents: sum(rows, (r) => r.remainingCents ?? 0),
    colonnes: [
      ...cycles.map((c, i) => ({ key: c.key, etat: c.etat, paidCents: sum(rows, (r) => r.colonnes[i].paidCents) })),
      { key: prochain.key, etat: prochain.etat, pendingPaidCents: sum(rows, (r) => r.colonnes.at(-1).pendingPaidCents) },
    ],
  };
}

/** Totaux de la page : projets, enveloppes, reste, réglé au cycle en cours par source, dépassements. */
export function totauxDesReglements(sources, enCours) {
  const lignes = sources.flatMap((bloc) => bloc.projets);
  const regleEnCours = (s) => sources.find((x) => x.source === s).totaux.colonnes[enCours].paidCents;
  return {
    projectCount: new Set(lignes.map((r) => r.budgetId)).size,
    allocationCents: agregat('financement.sommeDesEnveloppes', lignes),
    remainingCents: sum(lignes, (r) => r.remainingCents ?? 0),
    // Réglé au cycle en cours : sur le budget (compte dans le résultat du cycle) ou prélevé sur le patrimoine.
    periodPaidCents: regleEnCours(ETATS.source.cycle),
    wealthChargeCents: regleEnCours(ETATS.source.patrimoine),
    depassementCents: sum(lignes.filter((r) => r.depassement), (r) => -r.remainingCents),
  };
}

/**
 * @param socle    socle complet
 * @param h        outils du module BPM : requireComposition, cycleState
 * @param reads    lectures communes (projectFlows, contextOf, base)
 * @param projects lectures des projets de la vie (overview)
 */
export function createReglementsParCycle(socle, h, reads, projects) {
  return function reglementsParCycle(ctx, q = {}) {
    const n = entierDAdresse('cycles', q.cycles, { defaut: CYCLES_PAR_DEFAUT, min: 1, max: CYCLES_MAX, message: `Choisissez entre 1 et ${CYCLES_MAX} cycles.` });
    const state = socle.stateOf(ctx);
    const { cycle } = h.requireComposition(state, ctx);
    const cs = cycle ? h.cycleState(state, cycle) : null;
    const context = reads.contextOf(reads.base(ctx));
    if (!cs) return { context, cycles: [], prochain: null, sources: [], totaux: null, reason: 'Fixez l’ancrage du cycle pour lire les règlements cycle par cycle.' };

    // Les n derniers cycles jusqu'au cycle en cours (jamais avant le premier), puis le cycle suivant (prévu).
    const vue = (p, etat) => ({ key: p.key, idCycle: p.idCycle, label: p.label, start: p.start, end: p.end, status: p.status, etat });
    const affiches = rangsAffiches(cs.first.index, cs.current.index, n);
    const cycles = affiches.rangs.map((i) => {
      const p = cs.decorate(periodByIndex(i, cycle.anchorDay));
      return vue(p, i === cs.current.index ? 'en-cours' : p.status === CODES_LISTES['bilans.statut'].closed ? 'clos' : 'a-cloturer');
    });
    const prochain = vue(cs.decorate(periodByIndex(affiches.suivant, cycle.anchorDay)), 'prevu');
    // Échéances des projets pas encore réglées, prévues au cycle suivant.
    const aVenir = reads.projectFlows(ctx, { source: 'all', until: prochain.end }).pending
      .filter((l) => l.direction === ETATS.sens.charge && !l.awaitingEnvelope && l.plannedDate >= prochain.start && l.plannedDate <= prochain.end);

    const reglements = socle.lecture(state, 'reglementsCycles');
    const ov = projects.overview(ctx);
    const lignes = Object.fromEntries(SOURCES_DE_FINANCEMENT.map((s) => [s, []]));
    for (const p of ov.projects) {
      const fig = p.budget;
      const b = socle.om.get(state, 'budget', fig.budgetId);
      if (!b) continue;
      // Règlements validés du projet par source et par cycle (date d'imputation) : calculés par la base.
      const regle = (s, k) => reglements.get(`${b.id}|${s}|${k}`)?.paidCents ?? 0;
      const source = fig.fundingSource ?? ETATS.source.cycle;
      for (const s of SOURCES_DE_FINANCEMENT) {
        const prevu = aVenir.filter((l) => l.budgetId === b.id && l.fundingSource === s);
        const colonnes = [
          ...cycles.map((c) => ({ key: c.key, etat: c.etat, paidCents: regle(s, c.key) })),
          { key: prochain.key, etat: prochain.etat, pendingPaidCents: chargesPrevues(prevu) },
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
          paidCents: principale ? fig.paidCents ?? 0 : regleSurLesCycles(colonnes.slice(0, -1)),
          remainingCents: principale ? fig.remainingCents ?? null : null,
          depassement: principale && fig.remainingCents !== null && fig.remainingCents !== undefined && fig.remainingCents < 0,
          colonnes,
        });
      }
    }

    const sources = SOURCES_DE_FINANCEMENT.map((s) => {
      const rows = lignes[s].sort((x, y) => x.name.localeCompare(y.name, 'fr'));
      return { source: s, projets: rows, totaux: totalDe(rows, cycles, prochain) };
    });
    const totaux = totauxDesReglements(sources, affiches.colonneEnCours);
    return { context, cycles, prochain, sources, totaux, reason: null };
  };
}
