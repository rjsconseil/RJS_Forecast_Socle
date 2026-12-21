// Lignes de Budget : opérations et occurrences ramenées à une même forme datée, sommes de période et rapport
// des plafonds. Fonctions pures sur l'état, sans écriture ; Budget et ses lecteurs les partagent.
import { occurrenceDates, occurrenceKey } from './recurrence.mjs';
import { fenetreEcheances, occurrencesReglees, sommesDe } from './lectures.mjs';
import { indexBy, positions } from '../../moteur/m_stockage/m_index_memoire.mjs';
import { agregat, calcul } from '../../produit/calculs/index.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/moteur/m_etats.mjs';

export const STD = 'std:';
const toEuros = (cents) => (cents === null || cents === undefined ? null : cents / 100);

// Accesseurs canoniques des champs transverses de `MQ_operations` / `MB_recurrences` / `MB_budget_caps` (Lot B.4).
export const costCenterIdOf = (entry) => entry?.costCenterId ?? null;
export const standardCostCenterOf = (entry) => entry?.standardCostCenter ?? null;
export const costCenterRefOf = (entry) =>
  entry?.costCenterRef ?? entry?.costCenterId ?? (entry?.standardCostCenter ? STD + entry.standardCostCenter : null);
export const operationRealizedDateOf = (op) => op?.realizedDate ?? null;
export const operationAccountingDateOf = (op) => op?.accountingDate ?? op?.realizedDate ?? null;
export const operationEffectiveDateOf = (op) =>
  (PREDICATS_ETATS.estMouvementRegle(op?.status) ? (operationAccountingDateOf(op) ?? op?.date ?? null) : (op?.date ?? null));
export const operationFundingSourceOf = (op) => op?.fundingSource ?? null;
export const operationPlannedFundingSourceOf = (op) => op?.plannedFundingSource ?? null;
export const effectiveOperationFundingSourceOf = (op, fallback = null) =>
  op?.fundingSource ?? op?.plannedFundingSource ?? fallback;

export const lineOfOperation = (o) => ({
  id: o.id,
  kind: 'operation',
  operationId: o.id,
  recurrenceId: o.recurrenceId ?? null,
  occurrenceDate: o.occurrenceDate ?? null,
  occurrenceKey: o.recurrenceId ? occurrenceKey(o.recurrenceId, o.occurrenceDate) : null,
  budgetId: o.budgetId,
  userId: o.userId,
  direction: o.direction,
  label: o.label,
  plannedDate: o.date,
  plannedCents: o.amountCents,
  realizedDate: operationRealizedDateOf(o),
  accountingDate: operationAccountingDateOf(o),
  fundingSource: effectiveOperationFundingSourceOf(o),
  realizedCents: o.realizedAmountCents,
  settled: PREDICATS_ETATS.estMouvementRegle(o.status),
  standardCostCenter: standardCostCenterOf(o),
  costCenterId: costCenterIdOf(o),
  categoryId: o.categoryId ?? null,
  note: o.note ?? null,
  taskId: o.taskId ?? null,
  revision: o.revision,
  // Échéance reportée d'un cycle clôturé : elle y garde sa marque et se revoit ici.
  ...(o.carriedFromLineId
    ? {
        carriedFrom: {
          lineId: o.carriedFromLineId,
          date: o.carriedFromDate ?? null,
          periodKey: o.carriedFromPeriodKey ?? null,
          ...(o.carriedFromToPeriodKey ? { toPeriodKey: o.carriedFromToPeriodKey } : {}),
        },
      }
    : {}),
});

export const lineOfOccurrence = (r, date) => ({
  id: occurrenceKey(r.id, date),
  kind: 'occurrence',
  operationId: null,
  recurrenceId: r.id,
  occurrenceDate: date,
  occurrenceKey: occurrenceKey(r.id, date),
  budgetId: r.budgetId,
  userId: r.userId,
  direction: r.direction,
  label: r.label,
  plannedDate: date,
  plannedCents: r.amountCents,
  realizedDate: null,
  fundingSource: operationPlannedFundingSourceOf(r),
  realizedCents: null,
  settled: false,
  standardCostCenter: standardCostCenterOf(r),
  costCenterId: costCenterIdOf(r),
  categoryId: r.categoryId ?? null,
  note: r.note ?? null,
  taskId: r.taskId ?? null,
  revision: null,
});

/**
 * Lignes financières de Budgets sur une fenêtre [from, to] (bornes incluses) — lecture commune à
 * toutes les sommes : `by: 'planned'` sélectionne par date prévue (opérations et occurrences
 * attendues non encore matérialisées), `by: 'realized'` par date réelle de règlement.
 * Une occurrence réglée est une opération : elle ne figure jamais deux fois.
 * `echeances` : la lecture nommée du même nom (socle.lecture). Quand la base l'a préparée et que la fenêtre y tient,
 * les dates des occurrences attendues viennent de PostgreSQL (FUNC_MB_echeances) ; sinon elles sont calculées ici.
 */
export function budgetLines(state, budgetIds, { from, to, by = 'planned', echeances = null }) {
  const ids = [...new Set(budgetIds)];
  const out = [];
  // Index mémorisés par version de partition : opérations et définitions par Budget, occurrences déjà réglées.
  const ofBudgets = (collection) => {
    const index = indexBy(collection, 'budgetId');
    const list = ids.flatMap((id) => index.get(id) ?? []);
    if (ids.length > 1) { const at = positions(collection); list.sort((a, b) => at.get(a.id) - at.get(b.id)); }
    return list;
  };
  const materialized = occurrencesReglees(state);
  for (const o of ofBudgets(state.operations)) {
    if (PREDICATS_ETATS.estMouvementAnnule(o.status)) continue;
    const d = by === 'planned' ? o.date : PREDICATS_ETATS.estMouvementRegle(o.status) ? operationRealizedDateOf(o) : null;
    if (d && d >= from && d <= to) out.push(lineOfOperation(o));
  }
  if (by === 'planned') {
    const fenetre = echeances ? fenetreEcheances(echeances.jour) : null;
    const enBase = fenetre && from >= fenetre.debut && to <= fenetre.fin;
    for (const r of ofBudgets(state.recurrences ?? {})) {
      if (r.cancelledAt) continue;
      if (enBase) {
        for (const x of echeances.par('recurrenceId', r.id)) if (x.occurrenceDate >= from && x.occurrenceDate <= to) out.push(lineOfOccurrence(r, x.occurrenceDate));
      } else {
        for (const d of occurrenceDates(r, from, to)) if (!materialized.has(occurrenceKey(r.id, d))) out.push(lineOfOccurrence(r, d));
      }
    }
  }
  const dateOf = (l) => (by === 'planned' ? l.plannedDate : l.realizedDate);
  return out.sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || a.label.localeCompare(b.label));
}

/**
 * Plafonds de dépenses sur une période [P] : deux niveaux indépendants, jamais bloquants.
 * - centre de coût : plafond du Budget (`capsCents[ref]`) ;
 * - catégorie personnalisée (dans un centre) : plafond de la catégorie.
 * Engagé = charges réglées dans la période (date réelle) + charges prévues de la période non réglées.
 * Une ligne compte dans son centre ET dans sa catégorie : chaque niveau est lu pour lui-même.
 * @param realized lignes `by: 'realized'` de la période ; @param planned lignes `by: 'planned'` de la période.
 */
/**
 * Niveaux de consommation d'un plafond [P] (part du plafond engagée) : valeurs d'origine du réglage `seuil.jauges`
 * (socle/seuils.mjs), qui colore toutes les jauges du site (moins de 50 % vert, 50 à 75 % bleu, 75 à 90 % jaune, 90 à
 * 100 % orange, au-delà rouge). Les lectures passent les niveaux réglés ; ces valeurs ne servent qu'à défaut.
 * Au-delà de 100 %, le plafond est dépassé : ce n'est pas un seuil, c'est la définition du dépassement.
 */
export const CAP_LEVEL_PCT = Object.freeze({ mid: 50, high: 75, near: 90 });
/** Seuil d'approche d'un plafond [P] d'origine : à partir de 90 % engagés (zone orange), « proche du plafond ». */
export const NEAR_CAP_USED_PCT = CAP_LEVEL_PCT.near;
export const isNearCap = (capCents, engagedCents, levels = CAP_LEVEL_PCT) => capCents !== null && capCents > 0 && engagedCents <= capCents && (engagedCents / capCents) * 100 >= levels.near;
/** Niveau d'un plafond : none (sans plafond), low, mid, high, near (100 % compris) ou over (dépassé). */
export function capLevelOf(capCents, engagedCents, levels = CAP_LEVEL_PCT) {
  if (capCents === null || capCents === undefined || capCents <= 0) return 'none';
  if (engagedCents > capCents) return 'over';
  const used = (engagedCents / capCents) * 100;
  return used >= levels.near ? 'near' : used >= levels.high ? 'high' : used >= levels.mid ? 'mid' : 'low';
}

export function capReport({ centers, caps = {}, categories = [], realized, planned, withLines = false, levels = CAP_LEVEL_PCT }) {
  const charges = (ls) => ls.filter((l) => l.direction === ETATS.sens.charge);
  const measure = (match, capCents) => {
    const paid = charges(realized).filter(match);
    const toPay = charges(planned).filter((l) => !l.settled && match(l));
    const paidCents = agregat('budget.paye', paid);
    const toPayCents = agregat('budget.chargesDesLignes', toPay);
    const engagedCents = calcul('budget.engage', { paye: paidCents, aPayer: toPayCents });
    const cap = capCents ?? null;
    return {
      // Composition exacte de l'engagé (sur demande) : la somme des lignes vaut `engagedCents`.
      ...(withLines
        ? {
            lines: [
              ...paid.map((l) => ({ line: l, engagedCents: l.realizedCents, engagedDate: l.realizedDate, engagedAs: 'paid' })),
              ...toPay.map((l) => ({ line: l, engagedCents: l.plannedCents, engagedDate: l.plannedDate, engagedAs: 'toPay' })),
            ],
          }
        : {}),
      paidCents,
      toPayCents,
      engagedCents,
      capCents: cap,
      marginCents: calcul('budget.marge', { plafond: cap, paye: paidCents, aPayer: toPayCents }),
      usedPct: calcul('budget.consommationPlafond', { engage: engagedCents, plafond: cap }),
      over: cap !== null && engagedCents > cap,
      // Dépassement constaté : la part des charges déjà payées au-delà du plafond (fait du cycle, jamais bloquant).
      paidOverCents: calcul('budget.depassementPaye', { paye: paidCents, plafond: cap }),
      near: isNearCap(cap, engagedCents, levels),
      level: capLevelOf(cap, engagedCents, levels),
      lineCount: charges(realized).filter(match).length + charges(planned).filter((l) => !l.settled && match(l)).length,
    };
  };
  const centerRows = centers
    .filter((c) => c.direction === ETATS.sens.charge)
    .map((c) => ({ ref: c.ref, label: c.label, standard: c.standard, ...measure((l) => costCenterRefOf(l) === c.ref, caps[c.ref]) }));
  const categoryRows = categories.map((k) => ({
    id: k.id,
    label: k.label,
    costCenterRef: k.costCenterRef,
    costCenterLabel: centers.find((c) => c.ref === k.costCenterRef)?.label ?? k.costCenterRef,
    archived: !!k.archived,
    revision: k.revision,
    ...measure((l) => l.categoryId === k.id, k.capCents),
  }));
  const overCenters = centerRows.filter((r) => r.over);
  const overCategories = categoryRows.filter((r) => r.over);
  return {
    centers: centerRows,
    categories: categoryRows,
    overCount: overCenters.length + overCategories.length,
    levels,
    alerts: [
      ...overCenters.map((r) => ({ level: 'center', ref: r.ref, id: null, label: r.label, capCents: r.capCents, engagedCents: r.engagedCents, overCents: calcul('budget.depassement', { marge: r.marginCents }) })),
      ...overCategories.map((r) => ({ level: 'category', ref: r.costCenterRef, id: r.id, label: r.label, capCents: r.capCents, engagedCents: r.engagedCents, overCents: calcul('budget.depassement', { marge: r.marginCents }) })),
    ],
  };
}

export const sourceOf = (l, realized) => ({
  id: l.id,
  kind: l.kind,
  label: l.label,
  amount: toEuros(realized ? l.realizedCents : l.plannedCents),
  date: realized ? l.realizedDate : l.plannedDate,
  status: l.settled ? 'realized' : 'planned',
});

/**
 * Somme du Budget du contexte sur la période : réalisé par date réelle, prévu par date prévue,
 * restant = prévu non réglé (C04). Toutes passent par `budgetLines`.
 */
export function periodSum(ctx, socle, { direction, realized, remaining = false, advance = false }) {
  if (!ctx.budgetId) return { value: null, sources: [], note: 'Aucun Budget dans le contexte' };
  if (!ctx.period) return { value: null, sources: [], note: 'Aucune période : cycle à configurer' };
  const { start, end } = ctx.period;
  // `advance` : prévu dans la période mais déjà réglé avant son début (compté dans le réalisé d'une période antérieure).
  const lines = budgetLines(ctx.state, [ctx.budgetId], { from: start, to: end, by: realized ? 'realized' : 'planned' }).filter(
    (l) => l.direction === direction && (!remaining || !l.settled) && (!advance || (l.settled && l.realizedDate < start)),
  );
  // La somme vient de la base (lecture `sommesPeriodes`) ; les lignes servent de détail.
  const colonne = `${direction}${realized ? 'Realized' : advance ? 'Advance' : remaining ? 'Remaining' : 'Planned'}Cents`;
  return {
    value: toEuros(sommesDe(ctx.state, ctx.budgetId, ctx.period)[colonne]),
    sources: lines.map((l) => sourceOf(l, realized || advance)),
    note: lines.length ? null : advance ? 'Rien de réglé d’avance pour la période' : remaining ? 'Rien en attente sur la période' : `Aucune opération ${realized ? 'réalisée' : 'prévue'} sur la période`,
  };
}
