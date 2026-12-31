// BPM — état du cycle et préparation d'un user : périodes et clôtures, contexte des métriques, verrou du cycle
// suivant, contrat de clôture, chiffres d'une clôture enregistrée. Fonctions pures sur l'état lu.
import { assertClosable } from '../budget/api.mjs';
import { objectsWith } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { compositionOf, cycleOf } from './composition.mjs';
import { RESULT_METRIC } from './metrics.mjs';
import { cents, euros, stockApres } from './format.mjs';
import { awaitingClosure, lockMessage, verrouActif } from './closing.mjs';
import { clePeriode } from './lectures.mjs';
import { closuresOf, cycleBounds, cycleIdOf, cyclePeriodsOf, dayBefore, periodAfterKey, periodByKey, periodsPage, today } from '../budget/api.mjs';
import { PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';


/**
 * Liaison de cycle : mensuelle [P] ; active dès que le jour d'ancrage est connu.
 * `startField` : nom du champ tel que l'appelant l'a envoyé (erreur rendue par champ, C09).
 */

/**
 * État de préparation BPM d'un user (C06), en lecture seule : exactement un Budget « Projet de vie »,
 * un Patrimoine, une composition et une liaison de cycle. Rien n'est créé pendant un diagnostic.
 */
export function preparationOf(state, userId) {
  const lifes = objectsWith(state.budgets, 'userId', userId).filter((b) => PREDICATS_ETATS.estBudgetDeVie(b.role));
  const pats = objectsWith(state.patrimoines, 'userId', userId).filter((p) => !p.shared);
  const comps = objectsWith(state.bpmCompositions, 'userId', userId);
  const cycles = comps.length === 1 ? objectsWith(state.cycleLinks, 'budgetId', comps[0].budgetId) : [];
  const parts = [
    ['lifeBudget', 'Budget « Projet de vie »', lifes],
    ['patrimoine', 'Patrimoine', pats],
    ['bpmComposition', 'Composition BPM', comps],
    ['cycleLink', 'Liaison de cycle', comps.length === 1 ? cycles : null],
  ];
  const missing = parts.filter(([, , l]) => l && !l.length).map(([code, label]) => ({ code, label }));
  const duplicates = parts.filter(([, , l]) => l && l.length > 1).map(([code, label, l]) => ({ code, label, ids: l.map((x) => x.id) }));
  const comp = comps[0];
  const life = lifes[0];
  const pat = pats[0];
  const linked = comps.length !== 1 || (comp.budgetId === life?.id && comp.patrimoineId === pat?.id && pat?.principalBudgetId === life?.id && life?.coreProjectId === comp.coreProjectId && pat?.coreProjectId === comp.coreProjectId);
  const status = duplicates.length || !linked ? 'inconsistent' : missing.length ? 'to-prepare' : 'ready';
  return { status, missing, duplicates, linked, ids: [...lifes, ...pats, ...comps, ...cycles].map((x) => x.id) };
}

export const periodStatus = (p, now, closure) => (closure ? 'closed' : p.end < now ? 'ended' : p.start > now ? 'future' : 'current');

/**
 * État du cycle sans énumération (C10) : bornes, clôtures par clé, première période ouverte
 * (les clôtures sont séquentielles : celle qui suit la dernière close).
 */
export function cycleState(state, cycle, now = today(), { periodes = null } = {}) {
  const bounds = cycleBounds(cycle, now);
  if (!bounds) return null;
  const closures = closuresOf(state, cycle.id);
  const byKey = new Map(closures.map((c) => [c.periodKey, c]));
  const opened = cyclePeriodsOf(state, cycle.id);
  // ID_CYCLE : celui enregistré à l'ouverture (CL_cycles), sinon le même, calculé, tant que le cycle n'est pas enregistré.
  // Quand la base a préparé la lecture `periodes`, l'identifiant et l'ouverture viennent d'elle (FUNC_CL_periodes) ;
  // une période hors de la lecture (après la courante) garde le calcul.
  const enBase = periodes;
  const decorate = (p) => {
    const c = byKey.get(p.key);
    const lue = enBase?.get(clePeriode(cycle.id, p.key));
    if (lue) return { ...p, status: periodStatus(p, now, c), closureId: c?.id ?? null, idCycle: lue.idCycle, opened: lue.opened };
    const rec = opened.get(p.key);
    return { ...p, status: periodStatus(p, now, c), closureId: c?.id ?? null, idCycle: rec?.idCycle ?? cycleIdOf(p, bounds.first.index), opened: !!rec };
  };
  const freq = cycle.frequency ?? 'monthly';
  const last = closures.at(-1);
  const firstOpen = decorate(last ? periodAfterKey(last.periodKey, cycle.anchorDay, freq) : bounds.first);
  return {
    ...bounds,
    current: decorate(bounds.current),
    firstOpen,
    decorate,
    /** Période du cycle par clé, entre la première et la courante ; null sinon. */
    find(key) {
      const p = periodByKey(key, cycle.anchorDay, freq);
      return p && p.index >= bounds.first.index && p.index <= bounds.current.index ? decorate(p) : null;
    },
    page: (opts) => {
      const r = periodsPage(cycle, { ...opts, now });
      return { ...r, periods: r.periods.map(decorate) };
    },
  };
}

/** Contexte de calcul : Budget « Projet de vie », Patrimoine, période et date d'arrêté du Patrimoine. */
export function metricContext(state, userId, socle, { periodKey } = {}) {
  const comp = compositionOf(state, userId);
  if (!comp) return { state, userId, period: null, budgetId: null, patrimoineId: null };
  const cs = cycleState(state, cycleOf(state, comp.id));
  let period = null;
  if (periodKey) {
    period = cs?.find(periodKey) ?? null;
    if (!period) fail('NOT_FOUND', 'Période inconnue pour ce cycle.', { periodKey });
  } else if (cs) {
    period = cs.current;
  }
  return { state, userId, budgetId: comp.budgetId, patrimoineId: comp.patrimoineId, period, asOf: period ? dayBefore(period.start) : today() };
}

/**
 * Verrou du cycle suivant [P] (paramètre `bpm.verrouCycleSuivant`) : tant qu'un cycle terminé attend sa clôture,
 * le budget du projet de vie et ses projets ne reçoivent aucune entrée datée du cycle d'aujourd'hui ou après.
 */
export function nextCycleLock(state, socle, userId, budgetId) {
  if (!verrouActif(socle, state)) return null;
  const comp = compositionOf(state, userId);
  const cycle = comp ? cycleOf(state, comp.id) : null;
  const b = socle.om.get(state, 'budget', budgetId);
  if (!cycle || !b || (b.id !== comp.budgetId && b.parentBudgetId !== comp.budgetId)) return null;
  return awaitingClosure(cycleState(state, cycle));
}

export const lockRefusal = (lock, date) => fail('CYCLE_AWAITING_CLOSURE', lockMessage(lock), { periodKey: lock.periodKey, from: lock.from, date });

/**
 * Contrat commun de la clôture (C02) : conditions et montant qui sera effectivement capitalisé.
 * La confirmation affichée et la commande utilisent exactement ce calcul.
 */
export function closingContract(state, userId, socle, periodKey) {
  const comp = compositionOf(state, userId);
  if (!comp) fail('NOT_FOUND', 'Ce user n’a pas de composition BPM.');
  const cycle = cycleOf(state, comp.id);
  const cs = cycleState(state, cycle);
  if (!cs) fail('FORBIDDEN_BY_RULE', 'Le cycle est à configurer : aucune période à clôturer.');
  const period = cs.find(periodKey);
  if (!period) fail('NOT_FOUND', 'Période inconnue pour ce cycle.', { periodKey });
  assertClosable(period, cs.firstOpen);
  const mctx = metricContext(state, userId, socle, { periodKey: period.key });
  const result = socle.metrics.evaluate(mctx, RESULT_METRIC);
  if (result.value === null) fail('FORBIDDEN_BY_RULE', `Résultat inconnu : ${result.unavailableReason}`, { metric: RESULT_METRIC });
  const resultCents = cents(result.value);
  const stockBefore = socle.metrics.evaluate(mctx, 'bpm.patrimoineConstitue').value;
  return {
    comp,
    cycle,
    period,
    mctx,
    result,
    preview: {
      periodKey: period.key,
      periodLabel: period.label,
      capitalizationDate: period.end,
      resultCents,
      result: euros(resultCents),
      formula: result.formula,
      parameter: result.parameter,
      explanation: result.explanation,
      stockBefore,
      stockAfter: stockApres(stockBefore, resultCents),
      conditions: ['Période terminée', 'Périodes précédentes closes', 'Résultat connu', 'Capitalisation unique, même si le résultat est nul ou négatif'],
    },
  };
}


/** Clôture antérieure à l'instantané des chiffres : seul le résultat capitalisé est enregistré. */
export function legacyResultFigure(closure, current, calculation = closure.calculation) {
  const c = calculation ?? {};
  return { key: RESULT_METRIC, label: current.label, unit: current.unit, status: 'ok', value: closure.resultCents / 100, formula: c.formula ?? null, parameter: c.parameter ?? null, explanation: c.explanation ?? null, inputs: c.inputs ?? [] };
}

/** Objets sources d'une explication, à toute profondeur (variables et métriques imbriquées). */
export function collectSources(inputs) {
  return inputs.flatMap((i) => [...(i.sources ?? []), ...collectSources(i.inputs ?? [])]);
}

