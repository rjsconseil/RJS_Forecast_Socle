// Objectifs et hypothèses patrimoniales : services du middleware, utilisables sans BPM.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import {
  date,
  expectedRevisionOf,
  integer,
  money,
  oneOf,
  percent,
  text,
} from '../../../../m_moteur/api/m_validation.mjs';
import { anneeDe, euros } from '../../../../m_moteur/api/m_clock.mjs';
import { CADENCES } from '../cycle/api.mjs';
import { patrimoineDe } from './gestes.mjs';
import { GOAL_TYPES, project } from './projection.mjs';
import { calcul } from '../../produit/calculs/index.mjs';
import { seuilEnVigueur } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
/** Le rythme des versements tant que la personne n'en a pas choisi un. */
export const CADENCE_APPORT_PARAMETER = 'patrimoine.cadenceApportParDefaut';

// Horizon et inflation par défaut : réglés dans Réglages › Paramètres du site › Bornes de saisie (lus à chaque usage).
export const DEFAULT_PROJECTION = {
  get horizonYears() { return seuilEnVigueur('defautHorizon'); },
  annualReturnPct: null,
  get inflationPct() { return seuilEnVigueur('defautInflation'); },
  inflationSource: 'Hypothèse par défaut modifiable',
  contributionCents: null,
};

function projectionFields(current, input = {}) {
  const v = { ...DEFAULT_PROJECTION, ...(current ?? {}) };
  if ('horizonYears' in input)
    v.horizonYears = integer('horizonYears', input.horizonYears, seuilEnVigueur('borneHorizon'));
  if ('annualReturnPct' in input)
    v.annualReturnPct = percent('annualReturnPct', input.annualReturnPct, {
      ...seuilEnVigueur('borneRendement'),
      nullable: true,
    });
  if ('inflationPct' in input)
    v.inflationPct = percent('inflationPct', input.inflationPct, seuilEnVigueur('borneInflation'));
  if ('inflationSource' in input)
    v.inflationSource =
      text('inflationSource', input.inflationSource, { max: 200 }) ||
      DEFAULT_PROJECTION.inflationSource;
  if ('contribution' in input)
    v.contributionCents = money('contribution', input.contribution, {
      nullable: true,
      signed: true,
    });
  if ('contributionCadence' in input)
    v.contributionCadence = oneOf(
      'contributionCadence',
      input.contributionCadence,
      CADENCES,
    );
  return v;
}

function goalFields(input = {}, i = null) {
  const f = (name) => (i === null ? name : `goals[${i}].${name}`);
  return {
    label: text(f('label'), input.label, { required: true, max: 200 }),
    type: oneOf(f('type'), input.type, Object.keys(GOAL_TYPES)),
    date: date(f('date'), input.date, { required: true }),
    targetTodayCents: money(f('targetToday'), input.targetToday, {
      positive: true,
    }),
  };
}

const monthsUntil = (from, to) => {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
};

export function goalProvisions(goals, inflationPct, now) {
  return goals
    .filter((g) => g.date > now)
    .map((g) => {
      const years = anneeDe(g.date) - anneeDe(now);
      const futureCents = calcul('patrimoine.coutFutur', { objectif: g.targetTodayCents, inflation: inflationPct, annees: years });
      const periods = monthsUntil(now, g.date);
      return {
        goalId: g.id,
        label: g.label,
        type: g.type,
        date: g.date,
        targetTodayCents: g.targetTodayCents,
        futureCostCents: futureCents,
        periodsAvailable: periods,
        provisionPerPeriodCents: calcul('patrimoine.provisionParPeriode', { cout: futureCents, periodes: periods }),
        reason: periods > 0 ? null : 'Échéance dans la période courante',
      };
    });
}

export const objectiveCents = (value) => money('objective', value, { nullable: true });

const PROJECTION_KEYS = ['horizonYears', 'annualReturnPct', 'inflationPct', 'inflationSource', 'contributionCents', 'contributionCadence'];

function readProjectionFromRecord(p, contributionCadence) {
  const out = { ...DEFAULT_PROJECTION, contributionCadence };
  if (!p) return out;
  for (const k of PROJECTION_KEYS) {
    if (p[k] !== undefined) out[k] = p[k];
  }
  out.contributionCadence ??= contributionCadence;
  return out;
}

export function createObjectives(socle, gestes) {
  const { om } = socle;
  /** Les hypothèses d'un patrimoine, avec ce que l'administration propose là où la personne n'a rien choisi. */
  const hypothesesDe = (state, p) => readProjectionFromRecord(p, socle.parameters.value(state, CADENCE_APPORT_PARAMETER));
  const goalsOf = (state, userId) =>
    om
      .list(state, 'lifeGoal', (g) => g.userId === userId && !g.removed && !g.shared)
      .sort((a, b) => a.date.localeCompare(b.date));
  const patrimoineFor = (state, userId) => {
    const p = patrimoineDe(om, state, userId);
    if (!p)
      fail(
        'NOT_FOUND',
        'Préparez votre patrimoine avant de définir un objectif.',
      );
    return p;
  };
  /** Portée des gestes communs : l'objectif d'une personne porte toujours une date et une nature ; une saisie partielle garde le reste. */
  const portee = {
    patrimoine: (tx) => patrimoineFor(tx.draft, tx.userId),
    lire: {
      objectif: (_tx, g, input) => goalFields(g ? { label: g.label, type: g.type, date: g.date, targetToday: euros(g.targetTodayCents), ...input } : input),
    },
  };
  return {
    project,
    goalProvisions,
    goalsOf,
    projectionSettingsOf: (state, id) => hypothesesDe(state, om.get(state, 'patrimoine', id)),
    patchProjectionSettings(tx, id, input) {
      const p = om.owned(tx.draft, 'patrimoine', id, tx.userId);
      // Une seule révision du patrimoine, même si le même formulaire change sa cible et ses hypothèses.
      const patch = {};
      if ('wealthTarget' in input) {
        const target = input.wealthTarget;
        if (!target || typeof target !== 'object' || !Object.hasOwn(target, 'objective')) {
          fail('VALIDATION', 'Indiquez le patrimoine visé ou null pour le retirer.', { field: 'wealthTarget.objective' });
        }
        // U5 : accepte le jeton unifié expectedRevisions[patrimoineId] tout en conservant wealthTarget.expectedRevision.
        const rawPatRev = target.expectedRevision !== undefined ? target.expectedRevision : input.expectedRevisions?.[p.id];
        om.checkRevision(p, expectedRevisionOf({ expectedRevision: rawPatRev }));
        patch.objectiveCents = objectiveCents(target.objective);
      }
      if (PROJECTION_KEYS.some((k) => k in input) || 'contribution' in input) {
        const next = projectionFields(hypothesesDe(tx.draft, p), input);
        for (const k of PROJECTION_KEYS) patch[k] = next[k];
      }
      if (Object.keys(patch).length) om.update(tx, p, patch);
    },
    migrateObjectives(tx, id, legacy) {
      const p = om.owned(tx.draft, 'patrimoine', id, tx.userId);
      if (legacy) {
        const patch = {};
        for (const k of PROJECTION_KEYS) {
          if (k in legacy && p[k] === undefined) patch[k] = legacy[k];
        }
        if (Object.keys(patch).length) om.update(tx, p, patch);
      }
      for (const g of om.list(
        tx.draft,
        'lifeGoal',
        (g) => g.userId === tx.userId && !g.shared,
      )) {
        if (
          (g.patrimoineId && g.patrimoineId !== p.id) ||
          (g.coreProjectId && g.coreProjectId !== p.coreProjectId)
        ) {
          fail(
            'INCOMPATIBLE_REFERENCE',
            'Un objectif est relié à une autre racine patrimoniale.',
            { goalId: g.id },
          );
        }
        if (!g.patrimoineId || !g.coreProjectId)
          om.update(tx, g, {
            patrimoineId: p.id,
            coreProjectId: p.coreProjectId,
          });
      }
    },
    buildGoal: (tx, input = {}) => gestes.saisirObjectif(tx, portee, input),
    patchGoal(tx, id, input) {
      const g = om.owned(tx.draft, 'lifeGoal', id, tx.userId);
      return om.update(tx, g, gestes.modifierObjectif(tx, portee, g, input));
    },
    goals(ctx) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      return goalsOf(state, userId).map((g) => ({
        ...g,
        typeLabel: GOAL_TYPES[g.type].label,
      }));
    },

    /** Objectif de projection : ne crée ni Budget, ni tâche, ni paiement. */
    async createGoal(ctx, input = {}) {
      const r = await om.command('createGoal', ctx, input, (tx) => ({ goalId: this.buildGoal(tx, input).id }), { creation: true });
      return {
        replayed: r.replayed,
        goal: om.get(socle.stateOf(ctx), 'lifeGoal', r.goalId),
      };
    },

    async updateGoal(ctx, id, input = {}) {
      await om.M_EXT_L_mutate('updateGoal', ctx, input, {
        kind: 'lifeGoal',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: (tx, g) => gestes.modifierObjectif(tx, portee, g, input),
        apres: () => ({ goalId: id }),
      });
      return { goal: om.get(socle.stateOf(ctx), 'lifeGoal', id) };
    },

    /** Retrait d'un objectif : conservé dans l'historique (traçabilité), exclu des projections. */
    async removeGoal(ctx, id, input = {}) {
      await om.M_EXT_L_mutate('removeGoal', ctx, input, {
        kind: 'lifeGoal',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: { removed: true },
        apres: () => ({ goalId: id }),
      });
      return { removed: true, goalId: id };
    },
  };
}
