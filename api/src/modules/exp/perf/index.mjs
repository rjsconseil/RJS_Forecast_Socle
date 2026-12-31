// Sous-module EP_PRF_ : Performances, Baselines officielles (`RJSF-ME-03`), Import de bancs avec verdict SQL
// (`PROC_EP_PRF_comparer_baselines`), Santé SQL PostgreSQL 17, Recherche `x-request-id` et Simulateur capacitaire T1–T4
// exécuté directement en PostgreSQL via `"FUNC_EP_PRF_dimensionner"($1, $2, $3)` (zéro calcul JS).
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { integer, oneOf, text } from '../../../../../m_moteur/api/m_validation.mjs';
import { EP_EXP_STATUTS } from '../etats.mjs';
import { extraireValeurBanc, nombreOuNullSaisi } from '../utilitaires-p2.mjs';

const BENCH_KINDS = ['volumetrie_10k', 'volumetrie_50k', 'chub_bench', 'charge_haute', 'build_budgets'];
const texteOptionnel = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());

const resoudreInstance = (om, draftOuState, instanceId, userId) => {
  if (instanceId) return om.owned(draftOuState, 'ep_exp_instance', instanceId, userId);
  const instances = om.list(draftOuState, 'ep_exp_instance')
    .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
  const cible = instances[0];
  if (!cible) fail('NOT_FOUND', 'Aucune instance Forecast enregistrée : initialisez d’abord la Suite Exploitation.');
  return cible;
};

export function ep_prf_creerServicePerf({ om, stateOf, lecture, observabilite, exige }) {
  return {
    listerBaselines(ctx) {
      exige(ctx);
      const state = stateOf(ctx);
      const items = om.list(state, 'ep_prf_baseline')
        .sort((a, b) => a.benchKind.localeCompare(b.benchKind));
      return { items };
    },

    modifierBaseline(ctx, id, input = {}) {
      exige(ctx);
      const regressionPctLimit = input.regressionPctLimit !== undefined
        ? integer('regressionPctLimit', input.regressionPctLimit, { min: 0, max: 500 }) // limite de structure
        : undefined;
      return om.M_EXT_L_mutate('exp.perf.baseline.modifier', ctx, input, {
        kind: 'ep_prf_baseline',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: () => ({
          ...(input.metricKey !== undefined ? { metricKey: text('metricKey', input.metricKey, { required: true }) } : {}),
          ...(input.referenceVal !== undefined ? { referenceVal: nombreOuNullSaisi(input.referenceVal) } : {}),
          ...(regressionPctLimit !== undefined ? { regressionPctLimit } : {}),
          ...(input.unit !== undefined ? { unit: texteOptionnel(input.unit) } : {}),
        }),
        apres: (_tx, obj) => ({ baseline: obj }),
      });
    },

    listerBancs(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const instanceId = query.instanceId || instances[0]?.id || null;
      const compMap = lecture(state, 'epPrfBaselinesComp').toutes();
      const items = om.list(state, 'ep_prf_benchmark')
        .filter((b) => (!instanceId || b.instanceId === instanceId)
          && (!query.benchKind || b.benchKind === query.benchKind))
        .sort((a, b) => String(b.ranAt ?? '').localeCompare(String(a.ranAt ?? '')))
        .map((b) => ({ ...b, comparaison: compMap.get(b.id) ?? null }));
      const comparaisons = [...compMap.values()]
        .filter((c) => (!instanceId || c.instanceId === instanceId)
          && (!query.benchKind || c.benchKind === query.benchKind));
      return { instanceId, items, comparaisons };
    },

    importerBanc(ctx, input = {}) {
      exige(ctx);
      const benchKind = oneOf('benchKind', input.benchKind, BENCH_KINDS);
      const measuredVal = extraireValeurBanc(benchKind, input);
      const ranAt = input.ranAt || new Date().toISOString();

      return om.command('exp.perf.banc.importer', ctx, input, (tx) => {
        const instance = resoudreInstance(om, tx.draft, input.instanceId, tx.userId);
        const created = om.create(tx, 'ep_prf_benchmark', {
          instanceId: instance.id,
          benchKind,
          commitSha: texteOptionnel(input.commitSha),
          ranAt,
          measuredVal,
          metrics: input.metrics && typeof input.metrics === 'object' ? input.metrics : {},
          status: EP_EXP_STATUTS.benchmark.ok,
          notes: texteOptionnel(input.notes),
        });

        // Comparaison SQL transactionnelle via PROC_EP_PRF_comparer_baselines (zéro calcul JS !)
        const comparaison = lecture(tx.draft, 'epPrfBaselinesComp').get(created.id) ?? null;
        const benchmark = comparaison?.verdict === EP_EXP_STATUTS.benchmark.regression
          ? om.update(tx, created, { status: EP_EXP_STATUTS.benchmark.regression })
          : created;

        return {
          benchmarkId: benchmark.id,
          benchmark,
          comparaison,
        };
      }, { creation: true });
    },

    async lireSqlSante(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const instanceId = query.instanceId || instances[0]?.id || null;
      const live = observabilite?.pgSante ? await observabilite.pgSante() : null;
      const historique = om.list(state, 'ep_prf_sql_health')
        .filter((h) => !instanceId || h.instanceId === instanceId)
        .sort((a, b) => String(b.capturedAt ?? '').localeCompare(String(a.capturedAt ?? '')))
        .slice(0, 30);
      return { instanceId, live, historique };
    },

    async rechercherReqId(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const reqId = texteOptionnel(query.reqId).replace(/^rjs:/i, '');
      const instanceId = query.instanceId || null;
      const activitesPg = observabilite?.pgActivite ? await observabilite.pgActivite(reqId) : [];
      const snapshotsCorrespondants = om.list(state, 'ep_sup_snapshot')
        .filter((s) => (!instanceId || s.instanceId === instanceId)
          && (!reqId || JSON.stringify(s.rawMetrics ?? {}).toLowerCase().includes(reqId.toLowerCase())))
        .sort((a, b) => String(b.capturedAt ?? '').localeCompare(String(a.capturedAt ?? '')))
        .slice(0, 15);
      return {
        reqId,
        applicationNamePattern: reqId ? `rjs:${reqId}` : 'rjs:*',
        activitesPg,
        snapshotsCorrespondants,
      };
    },

    /** Appelle directement `"FUNC_EP_PRF_dimensionner"($1, $2, $3)` en PostgreSQL — 0 calcul JS ! */
    async simulerCapacite(ctx, input = {}) {
      exige(ctx);
      const users = integer('users', input.users ?? 5, { min: 1, max: 100000 }); // limite de structure
      const opsTotal = integer('opsTotal', input.opsTotal ?? 50000, { min: 0, max: 100000000 }); // limite de structure
      const replicas = input.replicas === undefined || input.replicas === null || input.replicas === ''
        ? null
        : integer('replicas', input.replicas, { min: 1, max: 64 }); // limite de structure

      if (!observabilite?.appelerFonctionSql) {
        fail('DATA_ENGINE_UNAVAILABLE', 'Le pont SQL lecture seule est indisponible pour FUNC_EP_PRF_dimensionner.');
      }
      const rows = await observabilite.appelerFonctionSql('FUNC_EP_PRF_dimensionner', [users, opsTotal, replicas]);
      const recommandation = rows[0] ?? null;
      if (!recommandation) {
        fail('INTERNAL', 'FUNC_EP_PRF_dimensionner n’a retourné aucune recommandation.');
      }
      return {
        entree: { users, opsTotal, replicas },
        recommandation,
      };
    },
  };
}
