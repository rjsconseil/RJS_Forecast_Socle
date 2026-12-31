// Sous-module EP_SUP_ : Supervision 23+ métriques Prometheus & MCO, Évaluation SQL des 12 alertes,
// Export config OBS-01 (Prometheus/Alertmanager/Grafana), 5 Sondes synthétiques & SLO/Error Budget SQL.
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { booleen, integer, oneOf, text } from '../../../../../m_moteur/api/m_validation.mjs';
import { collecterMetriquesMco } from '../../../../../scripts/exploitation/mco-metrics.mjs';
import { executerSondesSynthetiques, validerUrlSonde } from '../../../../../scripts/exploitation/rjs-probe-uptime.mjs';
import { EP_EXP_STATUTS } from '../etats.mjs';
import { EP_SUP_INITIAL } from '../seed-exp-p2.mjs';
import {
  construirePayloadSnapshot,
  construireSondesControlees,
  genererConfigsMonitoring,
  nombreOuNullSaisi,
  normaliserSondesReelles,
} from '../utilitaires-p2.mjs';

const COMPARATEURS = ['gt', 'lt', 'eq'];

const resoudreInstance = (om, draftOuState, instanceId, userId) => {
  if (instanceId) return om.owned(draftOuState, 'ep_exp_instance', instanceId, userId);
  const instances = om.list(draftOuState, 'ep_exp_instance')
    .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
  const cible = instances[0];
  if (!cible) fail('NOT_FOUND', 'Aucune instance Forecast enregistrée : initialisez d’abord la Suite Exploitation.');
  return cible;
};

const sloDefaut = (instanceId) => ({
  id: instanceId ?? 'global',
  availabilityPctX100: EP_SUP_INITIAL.sloDefaut.availabilityPctX100,
  objectifDispoPct: 99.9,
  readP95Ms: EP_SUP_INITIAL.sloDefaut.readP95Ms,
  writeP95Ms: EP_SUP_INITIAL.sloDefaut.writeP95Ms,
  maxNightAgeH: EP_SUP_INITIAL.sloDefaut.maxNightAgeH,
  sondes1jTotal: 0,
  sondes1jOk: 0,
  disponibilite1jPct: 100,
  sondes7jTotal: 0,
  sondes7jOk: 0,
  disponibilite7jPct: 100,
  sondes30jTotal: 0,
  sondes30jOk: 0,
  disponibilite30jPct: 100,
  sondes90jTotal: 0,
  sondes90jOk: 0,
  disponibilite90jPct: 100,
  budgetTotalMin: 43.2,
  budgetConsommeMin: 0,
  budgetRestantMin: 43.2,
  budgetConsommePct: 0,
  snapshots30jTotal: 0,
  snapshotsP95Conformes: 0,
  tauxConformiteLatencePct: 100,
  derniereLatenceP95Ms: 0,
  etatSlo: EP_EXP_STATUTS.controle.ok,
});

export function ep_sup_creerServiceSupervision({ om, stateOf, lecture, observabilite, exige }) {
  return {
    lireCatalogueMetriques(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const instanceId = query.instanceId || instances[0]?.id || null;
      const evals = instanceId ? lecture(state, 'epSupAlertesEval').par('instanceId', instanceId) : [];
      const evalParMetrique = new Map(evals.map((e) => [e.metricName, e]));

      const items = om.list(state, 'ep_sup_metric_def')
        .filter((m) => (!query.family || m.family === query.family)
          && (!query.axis || m.axis === query.axis)
          && (query.enabled === undefined || query.enabled === '' || String(Boolean(m.enabled)) === String(query.enabled)))
        .sort((a, b) => a.family.localeCompare(b.family) || a.metricName.localeCompare(b.metricName))
        .map((m) => ({ ...m, evaluation: evalParMetrique.get(m.metricName) ?? null }));

      return { instanceId, items, evaluations: evals };
    },

    modifierSeuilsMetrique(ctx, id, input = {}) {
      exige(ctx);
      return om.M_EXT_L_mutate('exp.supervision.seuils.modifier', ctx, input, {
        kind: 'ep_sup_metric_def',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: () => ({
          ...(input.warnThreshold !== undefined ? { warnThreshold: nombreOuNullSaisi(input.warnThreshold) } : {}),
          ...(input.critThreshold !== undefined ? { critThreshold: nombreOuNullSaisi(input.critThreshold) } : {}),
          ...(input.comparator !== undefined ? { comparator: oneOf('comparator', input.comparator, COMPARATEURS) } : {}),
          ...(input.runbookCode !== undefined ? { runbookCode: text('runbookCode', input.runbookCode) } : {}),
          ...(input.enabled !== undefined ? { enabled: booleen('enabled', input.enabled) } : {}),
        }),
        apres: (_tx, obj) => ({ metricDef: obj }),
      });
    },

    /**
     * Collecte live les métriques du processus + `collecterMetriquesMco` + santé PG 17,
     * archive le snapshot, évalue les règles en SQL (`PROC_EP_SUP_evaluer_alertes`) dans la même transaction
     * et ouvre/résout les alertes `EP_SUP_alerts` correspondantes.
     */
    async capturerMetriques(ctx, input = {}) {
      exige(ctx);
      const live = observabilite?.metriquesLive?.() ?? null;
      const mco = collecterMetriquesMco();
      const pgHealth = observabilite?.pgSante ? await observabilite.pgSante().catch(() => null) : null;
      const payload = construirePayloadSnapshot({ live, mco, pgHealth, overrides: input });
      const capturedAt = input.capturedAt || new Date().toISOString();

      return om.command('exp.supervision.capturer', ctx, input, (tx) => {
        const instance = resoudreInstance(om, tx.draft, input.instanceId, tx.userId);
        const snapshot = om.create(tx, 'ep_sup_snapshot', {
          instanceId: instance.id,
          capturedAt,
          ...payload,
        });

        if (pgHealth) {
          om.create(tx, 'ep_prf_sql_health', {
            instanceId: instance.id,
            capturedAt,
            cacheHitPctX100: pgHealth.cacheHitPctX100,
            dbSizeMb: pgHealth.dbSizeMb,
            activeConns: pgHealth.activeConns,
            maxConns: pgHealth.maxConns,
            deadTuplesTotal: pgHealth.deadTuplesTotal,
            topBloat: pgHealth.topBloat,
            topQueries: pgHealth.topQueries,
          });
        }

        // Relecture SQL transactionnelle (SAVEPOINT) via PROC_EP_SUP_evaluer_alertes — 0 calcul JS !
        const evaluations = lecture(tx.draft, 'epSupAlertesEval').par('instanceId', instance.id);
        const alertesExistantes = om.list(tx.draft, 'ep_sup_alert').filter((a) => a.instanceId === instance.id);
        const ouvertesParRegle = new Map(
          alertesExistantes
            .filter((a) => a.status === EP_EXP_STATUTS.alerte.active || a.status === EP_EXP_STATUTS.alerte.acknowledged)
            .map((a) => [a.ruleCode, a]),
        );

        const alertesDeclenchees = [];
        const alertesResolues = [];

        for (const ev of evaluations) {
          const existante = ouvertesParRegle.get(ev.ruleCode) ?? null;
          if (ev.depassement) {
            const severity = ev.etat === EP_EXP_STATUTS.severiteAlerte.critical
              ? EP_EXP_STATUTS.severiteAlerte.critical
              : EP_EXP_STATUTS.severiteAlerte.warning;
            const summary = `${ev.ruleCode} : ${ev.metricName} = ${ev.metricValue} ${ev.unit} (seuil ${ev.seuilFranchi})`.trim();
            if (!existante) {
              const created = om.create(tx, 'ep_sup_alert', {
                instanceId: instance.id,
                ruleCode: ev.ruleCode,
                axis: ev.axis,
                severity,
                metricValue: ev.metricValue,
                threshold: ev.seuilFranchi,
                status: EP_EXP_STATUTS.alerte.active,
                runbookCode: ev.runbookCode || null,
                summary,
                firedAt: capturedAt,
                resolvedAt: null,
                linkedTicketId: null,
              });
              alertesDeclenchees.push(created);
            } else if (existante.status === EP_EXP_STATUTS.alerte.active && existante.severity !== severity) {
              const maj = om.update(tx, existante, {
                severity,
                metricValue: ev.metricValue,
                threshold: ev.seuilFranchi,
                summary,
              });
              alertesDeclenchees.push(maj);
            }
          } else if (existante && existante.status === EP_EXP_STATUTS.alerte.active) {
            const resolue = om.update(tx, existante, {
              status: EP_EXP_STATUTS.alerte.resolved,
              resolvedAt: capturedAt,
            });
            alertesResolues.push(resolue);
          }
        }

        return {
          snapshotId: snapshot.id,
          snapshot,
          alertesDeclenchees,
          alertesResolues,
          evaluations,
        };
      }, { creation: true });
    },

    listerSnapshots(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const instanceId = query.instanceId || instances[0]?.id || null;
      const items = om.list(state, 'ep_sup_snapshot')
        .filter((s) => !instanceId || s.instanceId === instanceId)
        .sort((a, b) => String(b.capturedAt ?? '').localeCompare(String(a.capturedAt ?? '')))
        .slice(0, 60);
      const evaluations = instanceId ? lecture(state, 'epSupAlertesEval').par('instanceId', instanceId) : [];
      return { instanceId, items, evaluations };
    },

    listerAlertes(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const instanceId = query.instanceId || instances[0]?.id || null;
      const items = om.list(state, 'ep_sup_alert')
        .filter((a) => (!instanceId || a.instanceId === instanceId)
          && (!query.status || a.status === query.status)
          && (!query.severity || a.severity === query.severity)
          && (!query.axis || a.axis === query.axis))
        .sort((a, b) => String(b.firedAt ?? '').localeCompare(String(a.firedAt ?? '')));
      const evaluations = instanceId ? lecture(state, 'epSupAlertesEval').par('instanceId', instanceId) : [];
      return { instanceId, items, evaluations };
    },

    acquitterAlerte(ctx, id, input = {}) {
      exige(ctx);
      return om.M_EXT_L_mutate('exp.supervision.alerte.acquitter', ctx, input, {
        kind: 'ep_sup_alert',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: (tx, cur) => {
          const cible = input.status ?? EP_EXP_STATUTS.alerte.acknowledged;
          if (input.linkedTicketId) {
            om.owned(tx.draft, 'ep_inc_ticket', input.linkedTicketId, tx.userId);
          }
          return {
            status: cible,
            ...(cible === EP_EXP_STATUTS.alerte.resolved ? { resolvedAt: cur.resolvedAt ?? tx.now } : {}),
            ...(input.linkedTicketId !== undefined ? { linkedTicketId: input.linkedTicketId || null } : {}),
          };
        },
        apres: (_tx, obj) => ({ alert: obj }),
      });
    },

    exporterConfigMonitoring(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instance = resoudreInstance(om, state, query.instanceId, ctx.userId);
      const catalogue = om.list(state, 'ep_sup_metric_def');
      const configs = genererConfigsMonitoring(instance, catalogue);
      return {
        schema: 'rjs-forecast-monitoring-config/1.0',
        exportedAt: new Date().toISOString(),
        instance: {
          id: instance.id,
          code: instance.code,
          label: instance.label,
          environment: instance.environment,
          baseUrl: instance.baseUrl,
        },
        ...configs,
      };
    },

    async executerSondes(ctx, input = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instance = resoudreInstance(om, state, input.instanceId, ctx.userId);
      const baseUrlBrute = String(input.baseUrl || instance.baseUrl || 'http://127.0.0.1:4300').trim();
      const checkUrl = validerUrlSonde(baseUrlBrute);
      if (!checkUrl.ok) {
        fail('VALIDATION_ERROR', checkUrl.message, { baseUrl: baseUrlBrute });
      }
      const originesAutorisees = new Set();
      for (const inst of om.list(state, 'ep_exp_instance')) {
        if (!inst.baseUrl) continue;
        const v = validerUrlSonde(inst.baseUrl);
        if (v.ok) originesAutorisees.add(v.origin);
      }
      const autorisee = originesAutorisees.has(checkUrl.origin)
        || (Boolean(instance.isLocal) && checkUrl.loopback);
      if (!autorisee) {
        fail('FORBIDDEN_BY_RULE', `URL de sonde refusée : origine « ${checkUrl.origin} » non enregistrée parmi les instances autorisées.`, {
          instanceId: instance.id,
          origin: checkUrl.origin,
        });
      }
      const baseUrl = checkUrl.base;
      const modeControle = input.mode === 'simule' || Array.isArray(input.resultats);
      const probedAt = input.probedAt || new Date().toISOString();

      let sondesPayload;
      if (modeControle) {
        sondesPayload = construireSondesControlees(baseUrl, input.resultats);
      } else {
        const rapport = await executerSondesSynthetiques(baseUrl, {
          timeoutMs: 4000,
          fetchImpl: (url, init = {}) => fetch(url, { ...init, redirect: 'error' }),
        });
        sondesPayload = normaliserSondesReelles(rapport);
      }

      return om.command('exp.supervision.sondes.executer', ctx, input, (tx) => {
        const inst = om.owned(tx.draft, 'ep_exp_instance', instance.id, tx.userId);
        const probes = sondesPayload.map((s) => om.create(tx, 'ep_sup_probe', {
          instanceId: inst.id,
          probedAt,
          probeType: s.probeType,
          httpStatus: s.httpStatus,
          latencyMs: s.latencyMs,
          ok: s.ok,
          details: s.details,
        }));
        const reussies = probes.filter((p) => p.ok).length;
        return {
          instanceId: inst.id,
          probedAt,
          ok: reussies === probes.length,
          reussies,
          total: probes.length,
          probes,
        };
      }, { creation: true });
    },

    listerSondes(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const instanceId = query.instanceId || instances[0]?.id || null;
      const items = om.list(state, 'ep_sup_probe')
        .filter((p) => (!instanceId || p.instanceId === instanceId)
          && (!query.probeType || p.probeType === query.probeType))
        .sort((a, b) => String(b.probedAt ?? '').localeCompare(String(a.probedAt ?? '')))
        .slice(0, 100);
      const vus = new Set();
      const dernierLot = [];
      for (const p of items) {
        if (vus.has(p.probeType)) continue;
        vus.add(p.probeType);
        dernierLot.push(p);
      }
      return { instanceId, items, dernierLot };
    },

    lireSlo(ctx, query = {}) {
      exige(ctx);
      const state = stateOf(ctx);
      const instances = om.list(state, 'ep_exp_instance')
        .sort((a, b) => (b.isLocal ? 1 : 0) - (a.isLocal ? 1 : 0) || a.code.localeCompare(b.code));
      const instanceId = query.instanceId || instances[0]?.id || null;
      const sloMap = lecture(state, 'epSupSlo').toutes();
      const slo = instanceId ? (sloMap.get(instanceId) ?? sloDefaut(instanceId)) : sloDefaut(null);
      const target = instanceId
        ? (om.list(state, 'epSupSlo_target').find((t) => t.instanceId === instanceId) ?? null)
        : null;
      return { instanceId, target, slo };
    },

    modifierSlo(ctx, input = {}) {
      exige(ctx);
      const availabilityPctX100 = input.availabilityPctX100 !== undefined
        ? integer('availabilityPctX100', input.availabilityPctX100, { min: 9000, max: 10000 }) // limite de structure
        : undefined;
      const readP95Ms = input.readP95Ms !== undefined
        ? integer('readP95Ms', input.readP95Ms, { min: 1, max: 60000 }) // limite de structure
        : undefined;
      const writeP95Ms = input.writeP95Ms !== undefined
        ? integer('writeP95Ms', input.writeP95Ms, { min: 1, max: 60000 }) // limite de structure
        : undefined;
      const maxNightAgeH = input.maxNightAgeH !== undefined
        ? integer('maxNightAgeH', input.maxNightAgeH, { min: 1, max: 168 }) // limite de structure
        : undefined;

      return om.command('exp.supervision.slo.modifier', ctx, input, (tx) => {
        const instance = resoudreInstance(om, tx.draft, input.instanceId, tx.userId);
        const existant = om.list(tx.draft, 'epSupSlo_target').find((t) => t.instanceId === instance.id) ?? null;
        if (existant) {
          if (input.expectedRevision !== undefined) om.checkRevision(existant, input.expectedRevision);
          const updated = om.update(tx, existant, {
            ...(availabilityPctX100 !== undefined ? { availabilityPctX100 } : {}),
            ...(readP95Ms !== undefined ? { readP95Ms } : {}),
            ...(writeP95Ms !== undefined ? { writeP95Ms } : {}),
            ...(maxNightAgeH !== undefined ? { maxNightAgeH } : {}),
          });
          return { target: updated };
        }
        const created = om.create(tx, 'epSupSlo_target', {
          instanceId: instance.id,
          availabilityPctX100: availabilityPctX100 ?? EP_SUP_INITIAL.sloDefaut.availabilityPctX100,
          readP95Ms: readP95Ms ?? EP_SUP_INITIAL.sloDefaut.readP95Ms,
          writeP95Ms: writeP95Ms ?? EP_SUP_INITIAL.sloDefaut.writeP95Ms,
          maxNightAgeH: maxNightAgeH ?? EP_SUP_INITIAL.sloDefaut.maxNightAgeH,
        });
        return { target: created };
      });
    },
  };
}
