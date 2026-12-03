// Projection patrimoniale (simulation, aucune écriture). Convention annuelle explicite :
// les objectifs de l'année de départ sont traités avant le premier rendement ; ensuite, pour chaque
// année n : rendement sur le capital de l'année précédente, puis apport annuel, puis objectifs de l'année.
//   apport annuel            = apport par période × fréquence annuelle (52, 12 ou 1)
//   indice des prix[n]       = indice des prix[n-1] × (1 + inflation / 100)
//   capital avant objectifs  = capital[n-1] × (1 + rendement / 100) + apport annuel
//   cible nominale[n]        = cible en euros d'aujourd'hui × indice des prix[n]
//   capital réel[n]          = capital nominal[n] / indice des prix[n]
//   rendement réel           = (1 + rendement / 100) / (1 + inflation / 100) − 1
// Montants en centimes entiers ; arrondi au centime à chaque année.
import { agregat, calcul } from '../../socle/calc/catalogue/index.mjs';

export const GOAL_TYPES = {
  etudes: { label: 'Études', consumes: true },
  retraite: { label: 'Retraite', consumes: false },
  achat: { label: 'Achat', consumes: true },
  securite: { label: 'Sécurité', consumes: false },
  transmission: { label: 'Transmission', consumes: false },
  autre: { label: 'Autre', consumes: true },
};

export const COVERAGE_STATUS = { funded: 'Finançable', partial: 'Partiel', unfunded: 'Non financé', outOfHorizon: 'Hors horizon' };

const statusOf = (covered, target) => (covered >= target ? 'funded' : covered > 0 ? 'partial' : 'unfunded');

/**
 * @param {object} p
 * @param {number|null} p.startCents   capital de départ (null : stock inconnu → projection impossible)
 * @param {number} p.startYear         année de départ
 * @param {number} p.horizonYears      nombre d'années projetées (≥ 1)
 * @param {number} p.ratePct           rendement annuel (%)
 * @param {number} p.inflationPct      inflation annuelle (%)
 * @param {number} p.contributionCents apport par période (centimes, signé)
 * @param {number} p.perYear           fréquence annuelle de l'apport (52, 12 ou 1)
 * @param {Array}  p.goals             [{ id, label, type, date: 'AAAA-MM-JJ', targetTodayCents }]
 */
export function project({ startCents, startYear, horizonYears, ratePct, inflationPct, contributionCents, perYear, goals = [], timeline = null }) {
  const realReturnPct = calcul('patrimoine.rendementReel', { taux: ratePct, inflation: inflationPct });
  if (startCents === null || startCents === undefined) {
    return { status: 'unknown', reason: 'Stock initial à renseigner : aucune projection fiable sans valeur de départ.', realReturnPct, rows: [], goals: goalsOutOfReach(goals, startYear, horizonYears) };
  }
  const annualContribution = calcul('patrimoine.apportAnnuel', { apport: contributionCents, frequence: perYear });
  const sorted = [...goals].sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
  const results = new Map();
  const reservations = []; // { goalId, cents } dans l'ordre de réservation
  let capital = startCents;
  let index = 1;
  const rows = [];

  const applyGoals = (due) => {
    for (const g of due) {
      const nominalTarget = calcul('patrimoine.objectifEnEurosCourants', { objectif: g.targetTodayCents, indice: index });
      const reserved = agregat('patrimoine.reserve', reservations);
      const covered = calcul('patrimoine.couvert', { capital, reserve: reserved, objectif: nominalTarget });
      const type = GOAL_TYPES[g.type] ?? GOAL_TYPES.autre;
      if (type.consumes) capital -= covered;
      else if (covered > 0) reservations.push({ goalId: g.id, cents: covered });
      results.set(g.id, { goalId: g.id, label: g.label, type: g.type, typeLabel: type.label, consumes: type.consumes, date: g.date, year: Number(g.date.slice(0, 4)), targetTodayCents: g.targetTodayCents, nominalTargetCents: nominalTarget, coveredCents: covered, status: statusOf(covered, nominalTarget) });
    }
  };
  /** Un déficit ultérieur remet en cause les réservations, de la plus récente à la plus ancienne. */
  const recheckReservations = () => {
    let excess = reservations.reduce((s, r) => s + r.cents, 0) - Math.max(0, capital);
    for (let i = reservations.length - 1; i >= 0 && excess > 0; i--) {
      const cut = Math.min(reservations[i].cents, excess);
      reservations[i].cents -= cut;
      excess -= cut;
      const res = results.get(reservations[i].goalId);
      res.coveredCents = reservations[i].cents;
      res.status = statusOf(res.coveredCents, res.nominalTargetCents);
      res.revised = true;
    }
  };

  if (timeline) {
    const { startDate, cycleEnds, checkpoints } = timeline;
    const end = checkpoints.at(-1);
    const due = new Map();
    for (const g of sorted) {
      if (g.date < startDate || g.date > end) continue;
      if (!due.has(g.date)) due.set(g.date, []);
      due.get(g.date).push(g);
    }
    const contributions = new Set(cycleEnds);
    const checkpointsByDate = new Map(checkpoints.map((date, n) => [date, n]));
    const dates = [...new Set([...checkpoints, ...cycleEnds, ...due.keys()])].sort();
    let previous = startDate;
    // Rendement et inflation sont appliqués au temps écoulé. Un apport devient disponible à la fin de son cycle.
    for (const date of dates) {
      const elapsedYears = (Date.parse(date) - Date.parse(previous)) / (365.2425 * 86_400_000);
      index = calcul('patrimoine.indicePrix', { indice: index, inflation: inflationPct, annees: elapsedYears });
      capital = calcul('patrimoine.capitalApresRendement', { capital, taux: ratePct, annees: elapsedYears });
      if (contributions.has(date)) capital += contributionCents;
      applyGoals(due.get(date) ?? []);
      recheckReservations();
      if (checkpointsByDate.has(date)) rows.push({ ...rowOf(Number(date.slice(0, 4)), checkpointsByDate.get(date), capital, index, reservations), date });
      previous = date;
    }
  } else {
    applyGoals(sorted.filter(g => Number(g.date.slice(0, 4)) === startYear));
    rows.push(rowOf(startYear, 0, capital, index, reservations));
    for (let n = 1; n <= horizonYears; n++) {
      index = calcul('patrimoine.indicePrix', { indice: index, inflation: inflationPct, annees: 1 });
      capital = calcul('patrimoine.capitalApresRendement', { capital, taux: ratePct, annees: 1 }) + annualContribution;
      applyGoals(sorted.filter(g => Number(g.date.slice(0, 4)) === startYear + n));
      recheckReservations();
      rows.push(rowOf(startYear + n, n, capital, index, reservations));
    }
  }
  for (const g of sorted) if (!results.has(g.id)) results.set(g.id, outOfHorizonResult(g));
  const last = rows.at(-1);
  return {
    status: 'estimate',
    realReturnPct,
    annualContributionCents: annualContribution,
    rows,
    goals: sorted.map((g) => ({ ...results.get(g.id), coveragePct: pct(results.get(g.id)) })),
    keyFigures: {
      nominalAtHorizonCents: last.nominalCents,
      realAtHorizonCents: last.realCents,
      realReturnPct,
      // Perte de pouvoir d'achat du capital de départ s'il ne rapportait rien.
      erosionWithoutReturnCents: calcul('patrimoine.erosion', { depart: startCents, indice: last.priceIndex }),
    },
  };
}

function rowOf(year, n, capital, index, reservations) {
  const reserved = agregat('patrimoine.reserve', reservations);
  return { year, n, nominalCents: capital, realCents: calcul('patrimoine.valeurReelle', { capital, indice: index }), priceIndex: Math.round(index * 1e6) / 1e6, reservedCents: reserved };
}

const pct = (r) => (r.status === 'outOfHorizon' ? null : calcul('patrimoine.couverture', { couvert: r.coveredCents, objectif: r.nominalTargetCents }));

const outOfHorizonResult = (g) => ({ goalId: g.id, label: g.label, type: g.type, typeLabel: (GOAL_TYPES[g.type] ?? GOAL_TYPES.autre).label, date: g.date, targetTodayCents: g.targetTodayCents, nominalTargetCents: null, coveredCents: null, status: 'outOfHorizon' });

function goalsOutOfReach(goals, startYear, horizonYears) {
  return goals.map((g) => {
    const y = Number(g.date.slice(0, 4));
    return y > startYear + horizonYears || y < startYear ? { ...outOfHorizonResult(g), coveragePct: null } : { ...outOfHorizonResult(g), status: 'unknown', coveragePct: null };
  });
}
