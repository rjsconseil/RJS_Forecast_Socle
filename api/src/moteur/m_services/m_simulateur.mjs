// MOTEUR M10b — Simulateur générique de trajectoire composée (rendement, inflation, apports, cibles consommatrices ou réservantes).
// 100 % pur moteur : les formules numériques sont injectées (par défaut arithmétique standard ou formules administrées du produit).
import { anneeDe } from '../m_horloge.mjs';

const M_FORMULES_SIMULATEUR_DEFAUT = Object.freeze({
  rendementReel: ({ taux, inflation }) => Math.round((((1 + taux / 100) / (1 + inflation / 100) - 1) * 100) * 100) / 100,
  apportAnnuel: ({ apport, frequence }) => Math.round(apport * frequence),
  objectifNominal: ({ objectif, indice }) => Math.round(objectif * indice),
  reserve: (reservations) => reservations.reduce((s, r) => s + r.cents, 0),
  couvert: ({ capital, reserve, objectif }) => Math.max(0, Math.min(Math.max(0, capital - reserve), objectif)),
  indicePrix: ({ indice, inflation, annees }) => indice * ((1 + inflation / 100) ** annees),
  capitalApresRendement: ({ capital, taux, annees }) => Math.round(capital * ((1 + taux / 100) ** annees)),
  valeurReelle: ({ capital, indice }) => Math.round(capital / indice),
  erosion: ({ depart, indice }) => Math.round(depart - depart / indice),
  couverture: ({ couvert, objectif }) => (objectif > 0 ? Math.round((couvert * 100) / objectif) : 100),
});

const m_statutCouverture = (couvert, cible) => (couvert >= cible ? 'funded' : couvert > 0 ? 'partial' : 'unfunded');

/**
 * Valorisation déterministe d'un actif à une date cible (miroir exact de `M_FUNC_valeur_actif` en SQL) :
 * gère appréciation (`annualRateBps > 0`) et dépréciation (`annualRateBps < 0`), composée ou linéaire, avec plancher.
 */
export function m_valeurActifDate(actif, dateCible) {
  const base = actif.baseValueCents ?? 0;
  const plancher = actif.residualValueCents ?? 0;
  const bps = actif.annualRateBps ?? 0;
  if (!actif.baseDate || !dateCible || dateCible <= actif.baseDate || bps === 0) return Math.max(plancher, base);
  const annees = (Date.parse(dateCible) - Date.parse(actif.baseDate)) / (365.2425 * 86_400_000);
  const taux = bps / 10000;
  const brut = actif.valuationMethod === 'linear'
    ? Math.round(base * (1 + taux * annees))
    : Math.round(base * (Math.max(0, 1 + taux) ** annees));
  return Math.max(plancher, brut);
}

/**
 * Simule une trajectoire financière/patrimoniale sur un horizon annuel ou une chronologie fine par dates exactes.
 *
 * @param {{
 *   startCents: number | null,
 *   startYear: number,
 *   horizonYears: number,
 *   ratePct: number,
 *   inflationPct: number,
 *   contributionCents: number,
 *   perYear: number,
 *   goals?: any[],
 *   assets?: Array<{ id: string, label?: string, assetType?: string, baseValueCents: number, baseDate: string, annualRateBps: number, valuationMethod?: string, residualValueCents?: number }>,
 *   timeline?: { startDate: string, cycleEnds: string[], checkpoints: string[] } | null,
 *   decrireType?: (type: string) => { label: string, consumes: boolean },
 *   raisonInconnu?: string,
 *   formules?: Partial<typeof M_FORMULES_SIMULATEUR_DEFAUT>,
 * }} params
 */
export function m_simulerTrajectoire({
  startCents,
  startYear,
  horizonYears,
  ratePct,
  inflationPct,
  contributionCents,
  perYear,
  goals = [],
  assets = [],
  timeline = null,
  decrireType = (t) => ({ label: String(t ?? 'autre'), consumes: true }),
  raisonInconnu = 'Stock initial à renseigner : aucune projection fiable sans valeur de départ.',
  formules = {},
}) {
  const f = { ...M_FORMULES_SIMULATEUR_DEFAUT, ...formules };
  const realReturnPct = f.rendementReel({ taux: ratePct, inflation: inflationPct });
  const outOfHorizonResult = (g) => ({
    goalId: g.id,
    label: g.label,
    type: g.type,
    typeLabel: decrireType(g.type).label,
    date: g.date,
    targetTodayCents: g.targetTodayCents,
    nominalTargetCents: null,
    coveredCents: null,
    status: 'outOfHorizon',
  });

  if (startCents === null || startCents === undefined) {
    return {
      status: 'unknown',
      reason: raisonInconnu,
      realReturnPct,
      rows: [],
      goals: goals.map((g) => {
        const y = anneeDe(g.date);
        return y > startYear + horizonYears || y < startYear
          ? { ...outOfHorizonResult(g), coveragePct: null }
          : { ...outOfHorizonResult(g), status: 'unknown', coveragePct: null };
      }),
    };
  }

  const annualContribution = f.apportAnnuel({ apport: contributionCents, frequence: perYear });
  const sorted = [...goals].sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
  const results = new Map();
  const reservations = [];
  let capital = startCents;
  let index = 1;
  const rows = [];

  const avecActifs = Array.isArray(assets) && assets.length > 0;
  const valeurActifsAu = (dateCible) => assets.reduce((s, a) => s + m_valeurActifDate(a, dateCible), 0);

  const rowOf = (year, n, dateCible = `${year}-12-31`) => {
    const base = {
      year,
      n,
      nominalCents: capital,
      realCents: f.valeurReelle({ capital, indice: index }),
      priceIndex: Math.round(index * 1e6) / 1e6,
      reservedCents: f.reserve(reservations),
    };
    if (!avecActifs) return base;
    const assetsValueCents = valeurActifsAu(dateCible);
    const totalNominalCents = capital + assetsValueCents;
    return {
      ...base,
      assetsValueCents,
      totalNominalCents,
      totalRealCents: f.valeurReelle({ capital: totalNominalCents, indice: index }),
    };
  };

  const applyGoals = (due) => {
    for (const g of due) {
      const nominalTarget = f.objectifNominal({ objectif: g.targetTodayCents, indice: index });
      const reserved = f.reserve(reservations);
      const covered = f.couvert({ capital, reserve: reserved, objectif: nominalTarget });
      const type = decrireType(g.type);
      if (type.consumes) capital -= covered;
      else if (covered > 0) reservations.push({ goalId: g.id, cents: covered });
      results.set(g.id, {
        goalId: g.id,
        label: g.label,
        type: g.type,
        typeLabel: type.label,
        consumes: type.consumes,
        date: g.date,
        year: anneeDe(g.date),
        targetTodayCents: g.targetTodayCents,
        nominalTargetCents: nominalTarget,
        coveredCents: covered,
        status: m_statutCouverture(covered, nominalTarget),
      });
    }
  };

  const recheckReservations = () => {
    let excess = reservations.reduce((s, r) => s + r.cents, 0) - Math.max(0, capital);
    for (let i = reservations.length - 1; i >= 0 && excess > 0; i--) {
      const cut = Math.min(reservations[i].cents, excess);
      reservations[i].cents -= cut;
      excess -= cut;
      const res = results.get(reservations[i].goalId);
      res.coveredCents = reservations[i].cents;
      res.status = m_statutCouverture(res.coveredCents, res.nominalTargetCents);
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
    for (const date of dates) {
      const elapsedYears = (Date.parse(date) - Date.parse(previous)) / (365.2425 * 86_400_000);
      index = f.indicePrix({ indice: index, inflation: inflationPct, annees: elapsedYears });
      capital = f.capitalApresRendement({ capital, taux: ratePct, annees: elapsedYears });
      if (contributions.has(date)) capital += contributionCents;
      applyGoals(due.get(date) ?? []);
      recheckReservations();
      if (checkpointsByDate.has(date)) rows.push({ ...rowOf(anneeDe(date), checkpointsByDate.get(date), date), date });
      previous = date;
    }
  } else {
    applyGoals(sorted.filter((g) => anneeDe(g.date) === startYear));
    rows.push(rowOf(startYear, 0));
    for (let n = 1; n <= horizonYears; n++) {
      index = f.indicePrix({ indice: index, inflation: inflationPct, annees: 1 });
      capital = f.capitalApresRendement({ capital, taux: ratePct, annees: 1 }) + annualContribution;
      applyGoals(sorted.filter((g) => anneeDe(g.date) === startYear + n));
      recheckReservations();
      rows.push(rowOf(startYear + n, n));
    }
  }

  for (const g of sorted) if (!results.has(g.id)) results.set(g.id, outOfHorizonResult(g));
  const last = rows.at(-1);
  return {
    status: 'estimate',
    realReturnPct,
    annualContributionCents: annualContribution,
    rows,
    goals: sorted.map((g) => {
      const r = results.get(g.id);
      return { ...r, coveragePct: r.status === 'outOfHorizon' ? null : f.couverture({ couvert: r.coveredCents, objectif: r.nominalTargetCents }) };
    }),
    keyFigures: {
      nominalAtHorizonCents: last.nominalCents,
      realAtHorizonCents: last.realCents,
      realReturnPct,
      erosionWithoutReturnCents: f.erosion({ depart: startCents, indice: last.priceIndex }),
      ...(avecActifs && 'assetsValueCents' in last ? {
        assetsAtHorizonCents: last.assetsValueCents,
        totalNominalAtHorizonCents: last.totalNominalCents,
        totalRealAtHorizonCents: last.totalRealCents,
      } : {}),
    },
  };
}
