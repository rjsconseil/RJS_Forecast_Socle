// Administration (transverse) : paramètres effectifs, formules des chiffres présentés,
// journal des écritures et supervision des erreurs. Les invariants ne sont jamais des paramètres.
import { fail } from '../../socle/errors.mjs';
import { FORMULA_FUNCTIONS, parseFormula, referencesOf } from '../../socle/calc/formula.mjs';
import { METRIC_LABEL_PREFIX, METRIC_PARAM_PREFIX } from '../../socle/calc/metrics.mjs';
import { formatsOf, registerFormats } from '../../socle/formats.mjs';

/** Une valeur jamais administrée est en révision 0 : 0 est donc une version attendue valide. */
function parameterRevisionOf(input) {
  const r = input?.expectedRevision;
  if (!Number.isInteger(r) || r < 0) fail('VALIDATION', 'La version attendue (expectedRevision) est requise.', { field: 'expectedRevision' });
  return r;
}

export default {
  id: 'administration',
  label: 'Administration',
  level: 0,
  dependsOn: [],

  setup(socle) {
    const { om, parameters, metrics } = socle;
    registerFormats(parameters);

    /** Contexte de calcul d'un user, fourni par le niveau applicatif (période, Budget, Patrimoine). */
    function metricContext(state, userId, options = {}) {
      const ext = socle.registry.extensions('metricContext')[0];
      if (!ext) return { state, userId, period: null };
      return ext(state, userId, socle, options);
    }

    function metricRow(state, key) {
      const def = metrics.metrics.get(key);
      const p = parameters.effective(state, METRIC_PARAM_PREFIX + key);
      return {
        key,
        label: metrics.labelOf(state, key),
        defaultLabel: def.label,
        unit: def.unit,
        decimals: def.decimals,
        group: def.group ?? null,
        module: def.module,
        description: def.description ?? null,
        formula: p.value,
        defaultFormula: p.defaultValue,
        references: [...referencesOf(parseFormula(p.value))],
        parameter: { key: p.key, revision: p.revision, origin: p.origin, updatedAt: p.updatedAt, history: p.history },
      };
    }

    /**
     * Les chiffres du moteur avec leurs pages, leurs reprises, leur nom réglable et leur évaluation sur la période.
     * Un chiffre est un « calcul de base » quand il est affiché ou repris au moins deux fois ; sa source est
     * « données » quand sa formule ne lit que des données saisies, « chiffres » quand elle reprend d'autres chiffres.
     */
    function chiffresDuSite(ctx, { periodKey, onlyBase = false } = {}) {
      const state = socle.stateOf(ctx);
      const rows = [...metrics.metrics.keys()].map((key) => metricRow(state, key));
      const reusedBy = (key) => rows.filter((r) => r.key !== key && r.references.includes(key)).map((r) => ({ key: r.key, label: r.label }));
      const mctx = metricContext(state, om.requireUser(state, ctx), { periodKey });
      const chiffres = rows
        .map((row) => {
          const usages = metrics.usagesOf(row.key);
          const reprises = reusedBy(row.key);
          const source = row.references.some((r) => metrics.metrics.has(r)) ? 'chiffres' : 'donnees';
          return { ...row, usages, reusedBy: reprises, source, calculDeBase: usages.length + reprises.length >= 2 };
        })
        .filter((row) => !onlyBase || row.calculDeBase)
        .map((row) => {
          const label = parameters.effective(state, METRIC_LABEL_PREFIX + row.key);
          let evaluation = null;
          try { evaluation = metrics.evaluate(mctx, row.key); } catch (error) { evaluation = { key: row.key, label: row.label, unit: row.unit, decimals: row.decimals, status: 'unavailable', unavailableReason: error.message, value: null, formula: row.formula, explanation: '', inputs: [], period: mctx.period ?? null, parameter: { ...row.parameter, isDefault: row.parameter.origin !== 'administration' } }; }
          return { ...row, labelParameter: { key: label.key, revision: label.revision, origin: label.origin, updatedAt: label.updatedAt }, evaluation };
        });
      return { period: mctx.period ?? null, chiffres, references: metrics.catalog() };
    }

    return {
      metricContext,
      modules: () => socle.registry.describe(),
      // Les formules et les libellés des chiffres sont servis par le catalogue des métriques.
      parameters: (ctx) => parameters.effectiveList(socle.stateOf(ctx)).filter((p) => p.type !== 'formula' && !p.key.startsWith(METRIC_LABEL_PREFIX)),
      parameter: (ctx, key) => parameters.effective(socle.stateOf(ctx), key),

      async setParameter(key, input) {
        parameters.definition(key);
        return om.command(
          'setParameter',
          null,
          input,
          (tx) => ({ parameter: parameters.write(tx, key, input?.value, { expectedRevision: parameterRevisionOf(input), note: input?.note }) }),
          { anonymous: true },
        );
      },

      async resetParameter(key, input) {
        parameters.definition(key);
        return om.command('resetParameter', null, input, (tx) => ({ parameter: parameters.reset(tx, key, { expectedRevision: parameterRevisionOf(input) }) }), { anonymous: true });
      },

      /**
       * Calculs de base : les calculs utilisés plus d'une fois dans le site (affichés sur plusieurs pages, ou repris
       * dans d'autres formules). Pour chacun : son nom technique, son libellé (renommable), sa formule (modifiable),
       * les pages qui l'affichent, les calculs qui le reprennent, et son évaluation sur la période avec ses données sources.
       */
      calculsDeBase(ctx, { periodKey } = {}) {
        const { period, chiffres, references } = chiffresDuSite(ctx, { periodKey, onlyBase: true });
        return { period, calculs: chiffres, functions: FORMULA_FUNCTIONS, references };
      },

      /**
       * Chiffres clés : chaque chiffre du site, nommé, avec sa source (données saisies ou autres chiffres), sa formule,
       * les pages qui l'affichent, les chiffres qui le reprennent et sa valeur sur la période avec ses données sources.
       */
      chiffresCles(ctx, { periodKey } = {}) {
        const { period, chiffres, references } = chiffresDuSite(ctx, { periodKey });
        return { period, chiffres, functions: FORMULA_FUNCTIONS, references };
      },

      /** Formats des chiffres pour tout le site (Réglage du site › Formats). Lecture ouverte : le site les lit au démarrage. */
      formats: (ctx) => formatsOf(parameters, socle.stateOf(ctx)),

      /** Nom affiché de chaque chiffre du moteur, pour toutes les pages du site (renommable dans Réglage du site). */
      metricLabels(ctx) {
        const state = socle.stateOf(ctx);
        return Object.fromEntries([...metrics.metrics.keys()].map((k) => [k, metrics.labelOf(state, k)]));
      },

      metricCatalog(ctx) {
        const state = socle.stateOf(ctx);
        return {
          metrics: [...metrics.metrics.keys()].map((k) => metricRow(state, k)),
          references: metrics.catalog(),
          functions: FORMULA_FUNCTIONS,
        };
      },

      metric: (ctx, key) => {
        if (!metrics.metrics.has(key)) fail('NOT_FOUND', 'Métrique inconnue.', { key });
        return metricRow(socle.stateOf(ctx), key);
      },

      /** Aperçu sans enregistrement : la formule proposée est évaluée sur les données du user. */
      previewMetric(ctx, key, input) {
        const state = socle.stateOf(ctx);
        const userId = om.requireUser(state, ctx);
        const formula = input?.formula;
        metrics.validateFormula(key, formula, state);
        const mctx = metricContext(state, userId, { periodKey: input?.periodKey });
        return {
          current: metrics.evaluate(mctx, key),
          preview: metrics.evaluate({ ...mctx, memo: new Map() }, key, { formulaOverride: formula }),
        };
      },

      journal(ctx, limit = 100) {
        return socle.stateOf(ctx).journal.slice(-limit).reverse();
      },

      errors: () => om.recentErrors,
    };
  },

  routes(socle) {
    const s = socle.modules.administration;
    return [
      ['GET', '/api/admin/modules', () => s.modules()],
      ['GET', '/api/admin/parameters', ({ ctx }) => s.parameters(ctx)],
      ['GET', '/api/admin/parameters/:key', ({ ctx, params }) => s.parameter(ctx, params.key)],
      ['PUT', '/api/admin/parameters/:key', ({ params, body }) => s.setParameter(params.key, body)],
      ['POST', '/api/admin/parameters/:key/reset', ({ params, body }) => s.resetParameter(params.key, body)],
      ['GET', '/api/admin/calculs-de-base', ({ ctx, query }) => s.calculsDeBase(ctx, { periodKey: query.get('period') || undefined })],
      ['GET', '/api/admin/chiffres-cles', ({ ctx, query }) => s.chiffresCles(ctx, { periodKey: query.get('period') || undefined })],
      ['GET', '/api/admin/formats', ({ ctx }) => s.formats(ctx)],
      ['GET', '/api/admin/metric-labels', ({ ctx }) => s.metricLabels(ctx)],
      ['GET', '/api/admin/metrics', ({ ctx }) => s.metricCatalog(ctx)],
      ['GET', '/api/admin/metrics/:key', ({ ctx, params }) => s.metric(ctx, params.key)],
      ['POST', '/api/admin/metrics/:key/preview', ({ ctx, params, body }) => s.previewMetric(ctx, params.key, body)],
      ['GET', '/api/admin/journal', ({ ctx, query }) => s.journal(ctx, Math.min(Number(query.get('limit')) || 100, 500))],
      ['GET', '/api/admin/errors', () => s.errors()],
    ];
  },
};
