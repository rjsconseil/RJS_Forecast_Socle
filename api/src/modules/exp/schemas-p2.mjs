// Schémas déclaratifs additifs M_EXT_C_schema de la Suite Exploitation (`exp`, Lot C / EXP-P2) :
//   - 8 tables additionnelles dans le schéma isolé "Operations" sous les sous-préfixes exclusifs
//     EP_SUP_* (Supervision, Métriques, Alertes, Sondes & SLO) et EP_PRF_* (Performances, Baselines & Santé SQL).
//   - Préfixes OM uniques (`esm`, `ess`, `esa`, `esp`, `est`, `epb`, `epc`, `epq`) — zéro collision.
//   - Aucune colonne nommée `kind` (réservée à M_OM_BASE).

/** Collections EXP-P2 résidant physiquement dans le schéma "Operations". */
export const EP_SUP_COLLECTIONS_OPERATIONS = Object.freeze([
  'ep_sup_metric_catalog',
  'ep_sup_snapshots',
  'ep_sup_alerts',
  'ep_sup_probes',
  'epSupSlo_targets',
  'ep_prf_baselines',
  'ep_prf_benchmarks',
  'ep_prf_sql_health',
]);

/** Natures d'objets EXP-P2 avec préfixes OM uniques (`esm`, `ess`, `esa`, `esp`, `est`, `epb`, `epc`, `epq`). */
export const EP_SUP_KINDS = Object.freeze({
  ep_sup_metric_def: {
    prefix: 'esm',
    collection: 'ep_sup_metric_catalog',
    label: 'Définition de métrique',
  },
  ep_sup_snapshot: {
    prefix: 'ess',
    collection: 'ep_sup_snapshots',
    label: 'Instantané de supervision',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_sup_alert: {
    prefix: 'esa',
    collection: 'ep_sup_alerts',
    label: 'Alerte de supervision',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
      linkedTicketId: { kind: 'ep_inc_ticket', required: false },
    },
  },
  ep_sup_probe: {
    prefix: 'esp',
    collection: 'ep_sup_probes',
    label: 'Sonde synthétique de disponibilité',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  epSupSlo_target: {
    prefix: 'est',
    collection: 'epSupSlo_targets',
    label: 'Objectif SLO d’instance',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_prf_baseline: {
    prefix: 'epb',
    collection: 'ep_prf_baselines',
    label: 'Baseline officielle de performance',
  },
  ep_prf_benchmark: {
    prefix: 'epc',
    collection: 'ep_prf_benchmarks',
    label: 'Campagne de banc de performance',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_prf_sql_health: {
    prefix: 'epq',
    collection: 'ep_prf_sql_health',
    label: 'Relevé de santé PostgreSQL 17',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
});

/** Schémas déclaratifs M_EXT_C_schema (8 tables EP_SUP_* / EP_PRF_* dans "Operations"). */
export const EP_SUP_SCHEMAS = Object.freeze({
  ep_sup_metric_catalog: {
    table: 'EP_SUP_metric_catalog',
    champs: {
      metricName: 'text!',
      family: 'text!',
      axis: 'enum:perf|mco|dispo',
      unit: 'text',
      warnThreshold: 'numeric',
      critThreshold: 'numeric',
      comparator: 'enum:gt|lt|eq',
      runbookCode: 'text',
      enabled: 'boolean',
    },
    index: [{ field: 'metricName', parUtilisateur: true, unique: true }],
  },
  ep_sup_snapshots: {
    table: 'EP_SUP_snapshots',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      capturedAt: 'timestamptz',
      httpReqTotal: 'int>=0',
      http5xxTotal: 'int>=0',
      p50Ms: 'int>=0',
      p95Ms: 'int>=0',
      p99Ms: 'int>=0',
      chubDemandes: 'int>=0',
      chubErreurs: 'int>=0',
      chub429: 'int>=0',
      horsChub404: 'int>=0',
      sseActive: 'int>=0',
      draining: 'boolean',
      rssMb: 'int>=0',
      lruLoaded: 'int>=0',
      lruMax: 'int>=0',
      lruEvictions: 'int>=0',
      pgPoolTotal: 'int>=0',
      pgPoolWaiting: 'int>=0',
      pgListenOk: 'boolean',
      sqlDeadTuples: 'int>=0',
      rawMetrics: 'jsonb',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_sup_alerts: {
    table: 'EP_SUP_alerts',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      ruleCode: 'text!',
      axis: 'enum:perf|mco|dispo',
      severity: 'enum:warning|critical',
      metricValue: 'numeric',
      threshold: 'numeric',
      status: 'enum:active|acknowledged|resolved',
      runbookCode: 'text',
      summary: 'text!',
      firedAt: 'timestamptz',
      resolvedAt: 'timestamptz',
      linkedTicketId: 'fk:ep_inc_tickets',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_sup_probes: {
    table: 'EP_SUP_probes',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      probedAt: 'timestamptz',
      probeType: 'enum:healthz|api_health|chub_session_etat|etancheite_hors_chub_404|csp_nonce_headers',
      httpStatus: 'int>=0',
      latencyMs: 'int>=0',
      ok: 'boolean',
      details: 'jsonb',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  epSupSlo_targets: {
    table: 'EP_SUP_slo_targets',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      availabilityPctX100: 'int:9000..10000',
      readP95Ms: 'int>0',
      writeP95Ms: 'int>0',
      maxNightAgeH: 'int>0',
    },
    index: [{ field: 'instanceId', parUtilisateur: true, unique: true }],
  },
  ep_prf_baselines: {
    table: 'EP_PRF_baselines',
    champs: {
      benchKind: 'enum:volumetrie_10k|volumetrie_50k|chub_bench|charge_haute|build_budgets',
      metricKey: 'text!',
      referenceVal: 'numeric>=0',
      regressionPctLimit: 'int>=0',
      unit: 'text',
    },
    index: [{ field: 'benchKind', parUtilisateur: true }],
  },
  ep_prf_benchmarks: {
    table: 'EP_PRF_benchmarks',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      benchKind: 'enum:volumetrie_10k|volumetrie_50k|chub_bench|charge_haute|build_budgets',
      commitSha: 'text',
      ranAt: 'timestamptz',
      measuredVal: 'numeric>=0',
      metrics: 'jsonb',
      status: 'enum:ok|regression',
      notes: 'text',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_prf_sql_health: {
    table: 'EP_PRF_sql_health',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      capturedAt: 'timestamptz',
      cacheHitPctX100: 'int>=0',
      dbSizeMb: 'int>=0',
      activeConns: 'int>=0',
      maxConns: 'int>=0',
      deadTuplesTotal: 'int>=0',
      topBloat: 'jsonb',
      topQueries: 'jsonb',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
});
