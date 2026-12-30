// Projection patrimoniale (simulation, aucune écriture) — façade produit adossée à l'organe moteur M10 `m_simulator.mjs`.
// Branche les types d'objectifs patrimoniaux et les formules administrées du produit sur le moteur pur de trajectoire.
import { agregat, calcul } from '../../produit/calculs/index.mjs';
import { m_simulateTrajectory } from '../../../../m_moteur/api/m_services/m_simulator.mjs';

export const GOAL_TYPES = {
  etudes: { label: 'Études', consumes: true },
  retraite: { label: 'Retraite', consumes: false },
  achat: { label: 'Achat', consumes: true },
  securite: { label: 'Sécurité', consumes: false },
  transmission: { label: 'Transmission', consumes: false },
  autre: { label: 'Autre', consumes: true },
};

export const COVERAGE_STATUS = { funded: 'Finançable', partial: 'Partiel', unfunded: 'Non financé', outOfHorizon: 'Hors horizon' };

const FORMULES_PATRIMOINE = {
  rendementReel: (p) => calcul('patrimoine.rendementReel', p),
  apportAnnuel: (p) => calcul('patrimoine.apportAnnuel', p),
  objectifNominal: (p) => calcul('patrimoine.objectifEnEurosCourants', p),
  reserve: (reservations) => agregat('patrimoine.reserve', reservations),
  couvert: (p) => calcul('patrimoine.couvert', p),
  indicePrix: (p) => calcul('patrimoine.indicePrix', p),
  capitalApresRendement: (p) => calcul('patrimoine.capitalApresRendement', p),
  valeurReelle: (p) => calcul('patrimoine.valeurReelle', p),
  erosion: (p) => calcul('patrimoine.erosion', p),
  couverture: (p) => calcul('patrimoine.couverture', p),
};

export function project({ startCents, startYear, horizonYears, ratePct, inflationPct, contributionCents, perYear, goals = [], assets = [], timeline = null }) {
  return m_simulateTrajectory({
    startCents,
    startYear,
    horizonYears,
    ratePct,
    inflationPct,
    contributionCents,
    perYear,
    goals,
    assets,
    timeline,
    decrireType: (t) => GOAL_TYPES[t] ?? GOAL_TYPES.autre,
    formules: FORMULES_PATRIMOINE,
  });
}
