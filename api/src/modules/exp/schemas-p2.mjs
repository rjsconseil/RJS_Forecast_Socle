// Schémas déclaratifs additifs M_EXT_C_schema de la Suite Exploitation (`exp`, Lot C / EXP-P2) :
//   - 8 tables additionnelles dans le schéma isolé "Operations" sous les sous-préfixes exclusifs
//     EXP_S_* (Supervision, Métriques, Alertes, Sondes & SLO) et EXP_P_* (Performances, Baselines & Santé SQL).
//   - Préfixes OM uniques (`esm`, `ess`, `esa`, `esp`, `est`, `epb`, `epc`, `epq`) — zéro collision.
//   - Aucune colonne nommée `kind` (réservée à M_OM_BASE).

/** Collections EXP-P2 résidant physiquement dans le schéma "Operations". */
export const COLLECTIONS_EXP_P2_OPERATIONS = Object.freeze([
  'expMetricDefs',
  'expSnapshots',
  'expAlerts',
  'expProbes',
  'expSloTargets',
  'expBaselines',
  'expBenchmarks',
  'expSqlHealth',
]);

/** Natures d'objets EXP-P2 avec préfixes OM uniques (`esm`, `ess`, `esa`, `esp`, `est`, `epb`, `epc`, `epq`). */
export const KINDS_EXP_P2 = Object.freeze({
  expMetricDef: {
    prefix: 'esm',
    collection: 'expMetricDefs',
    label: 'Définition de métrique',
  },
  expSnapshot: {
    prefix: 'ess',
    collection: 'expSnapshots',
    label: 'Instantané de supervision',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expAlert: {
    prefix: 'esa',
    collection: 'expAlerts',
    label: 'Alerte de supervision',
    references: {
      instanceId: { kind: 'expInstance', required: true },
      linkedTicketId: { kind: 'expIncident', required: false },
    },
  },
  expProbe: {
    prefix: 'esp',
    collection: 'expProbes',
    label: 'Sonde synthétique de disponibilité',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expSloTarget: {
    prefix: 'est',
    collection: 'expSloTargets',
    label: 'Objectif SLO d’instance',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expBaseline: {
    prefix: 'epb',
    collection: 'expBaselines',
    label: 'Baseline officielle de performance',
  },
  expBenchmark: {
    prefix: 'epc',
    collection: 'expBenchmarks',
    label: 'Campagne de banc de performance',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expSqlHealth: {
    prefix: 'epq',
    collection: 'expSqlHealth',
    label: 'Relevé de santé PostgreSQL 17',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
});

/** Schémas déclaratifs M_EXT_C_schema (8 tables EXP_S_* / EXP_P_* dans "Operations"). */
export const SCHEMAS_EXP_P2 = Object.freeze({
  expMetricDefs: {
    table: 'EXP_S_metric_catalog',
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
  expSnapshots: {
    table: 'EXP_S_snapshots',
    champs: {
      instanceId: 'fk!:expInstances',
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
  expAlerts: {
    table: 'EXP_S_alerts',
    champs: {
      instanceId: 'fk!:expInstances',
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
      linkedTicketId: 'fk:expIncidents',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  expProbes: {
    table: 'EXP_S_probes',
    champs: {
      instanceId: 'fk!:expInstances',
      probedAt: 'timestamptz',
      probeType: 'enum:healthz|api_health|chub_session_etat|etancheite_hors_chub_404|csp_nonce_headers',
      httpStatus: 'int>=0',
      latencyMs: 'int>=0',
      ok: 'boolean',
      details: 'jsonb',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  expSloTargets: {
    table: 'EXP_S_slo_targets',
    champs: {
      instanceId: 'fk!:expInstances',
      availabilityPctX100: 'int:9000..10000',
      readP95Ms: 'int>0',
      writeP95Ms: 'int>0',
      maxNightAgeH: 'int>0',
    },
    index: [{ field: 'instanceId', parUtilisateur: true, unique: true }],
  },
  expBaselines: {
    table: 'EXP_P_baselines',
    champs: {
      benchKind: 'enum:volumetrie_10k|volumetrie_50k|chub_bench|charge_haute|build_budgets',
      metricKey: 'text!',
      referenceVal: 'numeric>=0',
      regressionPctLimit: 'int>=0',
      unit: 'text',
    },
    index: [{ field: 'benchKind', parUtilisateur: true }],
  },
  expBenchmarks: {
    table: 'EXP_P_benchmarks',
    champs: {
      instanceId: 'fk!:expInstances',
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
  expSqlHealth: {
    table: 'EXP_P_sql_health',
    champs: {
      instanceId: 'fk!:expInstances',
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
