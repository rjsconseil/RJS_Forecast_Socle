-- ===================================================================================================================
-- MOTEUR 2 ("Program" + "Operations") — Procédures SQL de calcul de la Suite Exploitation Lot C (`exp`, EXP-P2).
-- 100 % des calculs de supervision, de disponibilité SLI/SLO & budget d'erreur, de comparaison aux baselines
-- officielles et de dimensionnement capacitaire T1–T4 (RJSF-ME-03 §4) s'exécutent en PostgreSQL 17.
-- ===================================================================================================================

-- 4. Disponibilité & Budget d'erreur SLO par instance (fenêtres 1 j / 7 j / 30 j / 90 j sur EP_SUP_probes + p95).
CREATE OR REPLACE FUNCTION "FUNC_EP_SUP_slo"(profil text, jour date)
RETURNS TABLE (
  id text,
  "availabilityPctX100" integer,
  "objectifDispoPct" double precision,
  "readP95Ms" integer,
  "writeP95Ms" integer,
  "maxNightAgeH" integer,
  "sondes1jTotal" integer,
  "sondes1jOk" integer,
  "disponibilite1jPct" double precision,
  "sondes7jTotal" integer,
  "sondes7jOk" integer,
  "disponibilite7jPct" double precision,
  "sondes30jTotal" integer,
  "sondes30jOk" integer,
  "disponibilite30jPct" double precision,
  "sondes90jTotal" integer,
  "sondes90jOk" integer,
  "disponibilite90jPct" double precision,
  "budgetTotalMin" double precision,
  "budgetConsommeMin" double precision,
  "budgetRestantMin" double precision,
  "budgetConsommePct" integer,
  "snapshots30jTotal" integer,
  "snapshotsP95Conformes" integer,
  "tauxConformiteLatencePct" integer,
  "derniereLatenceP95Ms" integer,
  "etatSlo" text
) LANGUAGE sql STABLE AS $$
  WITH ref_ts AS (
    SELECT
      ((jour + 1)::timestamp AT TIME ZONE 'UTC') AS borne,
      ((jour + 1)::timestamp AT TIME ZONE 'UTC') - interval '1 day' AS f1j,
      ((jour + 1)::timestamp AT TIME ZONE 'UTC') - interval '7 days' AS f7j,
      ((jour + 1)::timestamp AT TIME ZONE 'UTC') - interval '30 days' AS f30j,
      ((jour + 1)::timestamp AT TIME ZONE 'UTC') - interval '90 days' AS f90j
  ),
  base AS (
    SELECT
      inst.id,
      coalesce(t."availabilityPctX100", 9990)::integer AS avail_x100,
      coalesce(t."readP95Ms", 100)::integer AS read_p95,
      coalesce(t."writeP95Ms", 250)::integer AS write_p95,
      coalesce(t."maxNightAgeH", 26)::integer AS max_night_h,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_probes" p, ref_ts
        WHERE p.user_id = profil AND p."instanceId" = inst.id AND p."probedAt" IS NOT NULL
          AND p."probedAt" >= ref_ts.f1j AND p."probedAt" <= ref_ts.borne
      ), 0) AS s1_tot,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_probes" p, ref_ts
        WHERE p.user_id = profil AND p."instanceId" = inst.id AND coalesce(p.ok, false) AND p."probedAt" IS NOT NULL
          AND p."probedAt" >= ref_ts.f1j AND p."probedAt" <= ref_ts.borne
      ), 0) AS s1_ok,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_probes" p, ref_ts
        WHERE p.user_id = profil AND p."instanceId" = inst.id AND p."probedAt" IS NOT NULL
          AND p."probedAt" >= ref_ts.f7j AND p."probedAt" <= ref_ts.borne
      ), 0) AS s7_tot,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_probes" p, ref_ts
        WHERE p.user_id = profil AND p."instanceId" = inst.id AND coalesce(p.ok, false) AND p."probedAt" IS NOT NULL
          AND p."probedAt" >= ref_ts.f7j AND p."probedAt" <= ref_ts.borne
      ), 0) AS s7_ok,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_probes" p, ref_ts
        WHERE p.user_id = profil AND p."instanceId" = inst.id AND p."probedAt" IS NOT NULL
          AND p."probedAt" >= ref_ts.f30j AND p."probedAt" <= ref_ts.borne
      ), 0) AS s30_tot,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_probes" p, ref_ts
        WHERE p.user_id = profil AND p."instanceId" = inst.id AND coalesce(p.ok, false) AND p."probedAt" IS NOT NULL
          AND p."probedAt" >= ref_ts.f30j AND p."probedAt" <= ref_ts.borne
      ), 0) AS s30_ok,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_probes" p, ref_ts
        WHERE p.user_id = profil AND p."instanceId" = inst.id AND p."probedAt" IS NOT NULL
          AND p."probedAt" >= ref_ts.f90j AND p."probedAt" <= ref_ts.borne
      ), 0) AS s90_tot,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_probes" p, ref_ts
        WHERE p.user_id = profil AND p."instanceId" = inst.id AND coalesce(p.ok, false) AND p."probedAt" IS NOT NULL
          AND p."probedAt" >= ref_ts.f90j AND p."probedAt" <= ref_ts.borne
      ), 0) AS s90_ok,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_snapshots" s, ref_ts
        WHERE s.user_id = profil AND s."instanceId" = inst.id AND s."capturedAt" IS NOT NULL
          AND s."capturedAt" >= ref_ts.f30j AND s."capturedAt" <= ref_ts.borne
      ), 0) AS snap30_tot,
      coalesce((
        SELECT count(*)::integer FROM "Operations"."EP_SUP_snapshots" s, ref_ts
        WHERE s.user_id = profil AND s."instanceId" = inst.id AND s."capturedAt" IS NOT NULL
          AND s."capturedAt" >= ref_ts.f30j AND s."capturedAt" <= ref_ts.borne
          AND coalesce(s."p95Ms", 0) <= coalesce(t."writeP95Ms", 250)
      ), 0) AS snap30_ok,
      coalesce((
        SELECT s."p95Ms"::integer FROM "Operations"."EP_SUP_snapshots" s
        WHERE s.user_id = profil AND s."instanceId" = inst.id
        ORDER BY s."capturedAt" DESC NULLS LAST, s.ord DESC
        LIMIT 1
      ), 0) AS dern_p95
    FROM "Operations"."EP_EXP_instances" inst
    LEFT JOIN "Operations"."EP_SUP_slo_targets" t
      ON t.user_id = profil AND t."instanceId" = inst.id
    WHERE inst.user_id = profil
  ),
  calc AS (
    SELECT
      b.*,
      round((b.avail_x100::numeric / 100.0), 2) AS obj_pct,
      CASE WHEN b.s1_tot > 0 THEN round((b.s1_ok::numeric / b.s1_tot::numeric) * 100.0, 2) ELSE 100.00 END AS d1_pct,
      CASE WHEN b.s7_tot > 0 THEN round((b.s7_ok::numeric / b.s7_tot::numeric) * 100.0, 2) ELSE 100.00 END AS d7_pct,
      CASE WHEN b.s30_tot > 0 THEN round((b.s30_ok::numeric / b.s30_tot::numeric) * 100.0, 2) ELSE 100.00 END AS d30_pct,
      CASE WHEN b.s90_tot > 0 THEN round((b.s90_ok::numeric / b.s90_tot::numeric) * 100.0, 2) ELSE 100.00 END AS d90_pct,
      -- 30 jours = 43 200 minutes ; à 99,90 % (9990) -> 43,20 min de budget d'erreur mensuel.
      round(43200.0 * ((10000 - b.avail_x100)::numeric / 10000.0), 2) AS bud_tot,
      CASE
        WHEN b.s30_tot > 0 THEN round(43200.0 * ((b.s30_tot - b.s30_ok)::numeric / b.s30_tot::numeric), 2)
        ELSE 0.00
      END AS bud_cons,
      CASE
        WHEN b.snap30_tot > 0 THEN round((b.snap30_ok::numeric / b.snap30_tot::numeric) * 100.0)::integer
        ELSE 100
      END AS lat_pct
    FROM base b
  )
  SELECT
    c.id,
    c.avail_x100 AS "availabilityPctX100",
    c.obj_pct::double precision AS "objectifDispoPct",
    c.read_p95 AS "readP95Ms",
    c.write_p95 AS "writeP95Ms",
    c.max_night_h AS "maxNightAgeH",
    c.s1_tot AS "sondes1jTotal",
    c.s1_ok AS "sondes1jOk",
    c.d1_pct::double precision AS "disponibilite1jPct",
    c.s7_tot AS "sondes7jTotal",
    c.s7_ok AS "sondes7jOk",
    c.d7_pct::double precision AS "disponibilite7jPct",
    c.s30_tot AS "sondes30jTotal",
    c.s30_ok AS "sondes30jOk",
    c.d30_pct::double precision AS "disponibilite30jPct",
    c.s90_tot AS "sondes90jTotal",
    c.s90_ok AS "sondes90jOk",
    c.d90_pct::double precision AS "disponibilite90jPct",
    c.bud_tot::double precision AS "budgetTotalMin",
    c.bud_cons::double precision AS "budgetConsommeMin",
    round(GREATEST(0.0, c.bud_tot - c.bud_cons), 2)::double precision AS "budgetRestantMin",
    CASE
      WHEN c.bud_tot > 0 THEN LEAST(100, round((c.bud_cons / c.bud_tot) * 100.0))::integer
      WHEN c.bud_cons > 0 THEN 100
      ELSE 0
    END AS "budgetConsommePct",
    c.snap30_tot AS "snapshots30jTotal",
    c.snap30_ok AS "snapshotsP95Conformes",
    c.lat_pct AS "tauxConformiteLatencePct",
    c.dern_p95 AS "derniereLatenceP95Ms",
    CASE
      WHEN (c.s30_tot > 0 AND c.d30_pct < c.obj_pct)
        OR (c.bud_tot > 0 AND c.bud_cons >= c.bud_tot)
        OR (c.snap30_tot > 0 AND c.lat_pct < 80) THEN 'critical'
      WHEN (c.s30_tot > 0 AND c.bud_tot > 0 AND c.bud_cons >= c.bud_tot * 0.5)
        OR (c.s1_tot > 0 AND c.d1_pct < c.obj_pct)
        OR (c.snap30_tot > 0 AND c.lat_pct < 95) THEN 'warning'
      ELSE 'ok'
    END AS "etatSlo"
  FROM calc c
  ORDER BY c.id
$$;
CALL "M_PROC_declarer_procedure"('EP', 'SUP_slo', 4, 'exp-p2-moteur2.sql', 'epSupSlo');

-- 5. Évaluation SQL des règles d'alerte : compare le dernier snapshot + état MCO + santé SQL à EP_SUP_metric_catalog.
CREATE OR REPLACE FUNCTION "FUNC_EP_SUP_evaluer_alertes"(profil text, jour date)
RETURNS TABLE (
  id text,
  "instanceId" text,
  "metricName" text,
  "ruleCode" text,
  family text,
  axis text,
  unit text,
  comparator text,
  "runbookCode" text,
  "warnThreshold" double precision,
  "critThreshold" double precision,
  "metricValue" double precision,
  "seuilFranchi" double precision,
  etat text,
  depassement boolean,
  "snapshotId" text
) LANGUAGE sql STABLE AS $$
  WITH ref_ts AS (
    SELECT ((jour + 1)::timestamp AT TIME ZONE 'UTC') AS borne
  ),
  dern_snap AS (
    SELECT DISTINCT ON (s."instanceId")
      s.id,
      s."instanceId",
      s."httpReqTotal",
      s."http5xxTotal",
      s."p50Ms",
      s."p95Ms",
      s."p99Ms",
      s."chubDemandes",
      s."chubErreurs",
      s."chub429",
      s."horsChub404",
      s."sseActive",
      s.draining,
      s."rssMb",
      s."lruLoaded",
      s."lruMax",
      s."lruEvictions",
      s."pgPoolTotal",
      s."pgPoolWaiting",
      s."pgListenOk",
      s."sqlDeadTuples",
      s."rawMetrics"
    FROM "Operations"."EP_SUP_snapshots" s
    WHERE s.user_id = profil
    ORDER BY s."instanceId", s."capturedAt" DESC NULLS LAST, s.ord DESC
  ),
  dern_nuit AS (
    SELECT DISTINCT ON (n."instanceId")
      n."instanceId",
      n."ranAt",
      n."nightState",
      coalesce(n."anomaliesCount", 0)::integer AS anomalies_count
    FROM "Operations"."EP_MCO_nights" n
    WHERE n.user_id = profil
    ORDER BY n."instanceId", n."ranAt" DESC NULLS LAST, n.ord DESC
  ),
  dern_sql AS (
    SELECT DISTINCT ON (h."instanceId")
      h."instanceId",
      h."cacheHitPctX100",
      h."deadTuplesTotal"
    FROM "Operations"."EP_PRF_sql_health" h
    WHERE h.user_id = profil
    ORDER BY h."instanceId", h."capturedAt" DESC NULLS LAST, h.ord DESC
  ),
  mesures AS (
    SELECT
      inst.id || ':' || cat."metricName" AS row_id,
      inst.id AS instance_id,
      cat."metricName" AS metric_name,
      CASE cat."metricName"
        WHEN 'rjs_http_errors_5xx_total' THEN 'ForecastTauxErreurs5xxEleve'
        WHEN 'rjs_pg_listen_connected' THEN 'ForecastPgListenDeconnecte'
        WHEN 'rjs_instance_draining' THEN 'ForecastInstanceDrainBloque'
        WHEN 'rjs_http_request_duration_ms_p95' THEN 'ForecastLatenceHttpP95Elevee'
        WHEN 'rjs_pg_pool_waiting' THEN 'ForecastPgPoolSature'
        WHEN 'rjs_store_evictions_total' THEN 'ForecastThrashingCacheLru'
        WHEN 'rjs_process_resident_memory_mb' THEN 'ForecastMemoireRssElevee'
        WHEN 'rjs_chub_hors_chub_rejected_total' THEN 'ForecastAppelHorsChubDetecte'
        WHEN 'rjs_chub_rate_limited_total' THEN 'ForecastRateLimitChubActif'
        WHEN 'rjs_mco_nuit_age_heures' THEN 'ForecastNuitEnRetardOuEchec'
        WHEN 'rjs_mco_anomalies_total' THEN 'ForecastIntegriteBaseAnomalie'
        WHEN 'rjs_mco_base_a_jour' THEN 'ForecastApiDown'
        ELSE cat."metricName"
      END AS rule_code,
      cat.family,
      cat.axis,
      coalesce(cat.unit, '') AS unit,
      coalesce(cat.comparator, 'gt') AS comparator,
      coalesce(cat."runbookCode", '') AS runbook_code,
      cat."warnThreshold"::numeric AS warn_t,
      cat."critThreshold"::numeric AS crit_t,
      ds.id AS snap_id,
      CASE
        WHEN ds.id IS NULL AND cat.family <> 'mco' THEN NULL::numeric
        WHEN cat."metricName" = 'rjs_http_requests_total' THEN ds."httpReqTotal"::numeric
        WHEN cat."metricName" = 'rjs_http_errors_5xx_total' THEN ds."http5xxTotal"::numeric
        WHEN cat."metricName" = 'rjs_http_request_duration_ms_p50' THEN ds."p50Ms"::numeric
        WHEN cat."metricName" = 'rjs_http_request_duration_ms_p95' THEN ds."p95Ms"::numeric
        WHEN cat."metricName" = 'rjs_http_request_duration_ms_p99' THEN ds."p99Ms"::numeric
        WHEN cat."metricName" = 'rjs_chub_demandes_total' THEN ds."chubDemandes"::numeric
        WHEN cat."metricName" = 'rjs_chub_erreurs_total' THEN ds."chubErreurs"::numeric
        WHEN cat."metricName" = 'rjs_chub_rate_limited_total' THEN ds."chub429"::numeric
        WHEN cat."metricName" = 'rjs_chub_hors_chub_rejected_total' THEN ds."horsChub404"::numeric
        WHEN cat."metricName" = 'rjs_sse_connections_active' THEN ds."sseActive"::numeric
        WHEN cat."metricName" = 'rjs_instance_draining' THEN (CASE WHEN coalesce(ds.draining, false) THEN 1 ELSE 0 END)::numeric
        WHEN cat."metricName" = 'rjs_process_resident_memory_mb' THEN ds."rssMb"::numeric
        WHEN cat."metricName" = 'rjs_store_partitions_loaded' THEN ds."lruLoaded"::numeric
        WHEN cat."metricName" = 'rjs_store_partitions_max' THEN ds."lruMax"::numeric
        WHEN cat."metricName" = 'rjs_store_evictions_total' THEN ds."lruEvictions"::numeric
        WHEN cat."metricName" = 'rjs_pg_pool_total' THEN ds."pgPoolTotal"::numeric
        WHEN cat."metricName" = 'rjs_pg_pool_waiting' THEN ds."pgPoolWaiting"::numeric
        WHEN cat."metricName" = 'rjs_pg_listen_connected' THEN (CASE WHEN coalesce(ds."pgListenOk", true) THEN 1 ELSE 0 END)::numeric
        WHEN cat."metricName" = 'rjs_sql_dead_tuples' THEN coalesce(ds."sqlDeadTuples", dsq."deadTuplesTotal")::numeric
        WHEN cat."metricName" = 'rjs_pg_cache_hit_pct' THEN
          CASE
            WHEN ds."rawMetrics" ? 'rjs_pg_cache_hit_pct' AND (ds."rawMetrics" ->> 'rjs_pg_cache_hit_pct') ~ '^-?[0-9]+(\.[0-9]+)?$'
              THEN (ds."rawMetrics" ->> 'rjs_pg_cache_hit_pct')::numeric
            WHEN dsq."cacheHitPctX100" IS NOT NULL THEN round(dsq."cacheHitPctX100"::numeric / 100.0, 2)
            ELSE NULL::numeric
          END
        WHEN cat."metricName" = 'rjs_mco_nuit_age_heures' THEN
          CASE
            WHEN ds."rawMetrics" ? 'rjs_mco_nuit_age_heures' AND (ds."rawMetrics" ->> 'rjs_mco_nuit_age_heures') ~ '^-?[0-9]+(\.[0-9]+)?$'
              THEN (ds."rawMetrics" ->> 'rjs_mco_nuit_age_heures')::numeric
            WHEN dn."ranAt" IS NOT NULL
              THEN GREATEST(0, floor(EXTRACT(EPOCH FROM (ref_ts.borne - dn."ranAt")) / 3600.0))::numeric
            ELSE NULL::numeric
          END
        WHEN cat."metricName" = 'rjs_mco_anomalies_total' THEN
          CASE
            WHEN ds."rawMetrics" ? 'rjs_mco_anomalies_total' AND (ds."rawMetrics" ->> 'rjs_mco_anomalies_total') ~ '^-?[0-9]+(\.[0-9]+)?$'
              THEN (ds."rawMetrics" ->> 'rjs_mco_anomalies_total')::numeric
            WHEN dn."instanceId" IS NOT NULL THEN dn.anomalies_count::numeric
            ELSE NULL::numeric
          END
        WHEN ds."rawMetrics" ? cat."metricName" AND (ds."rawMetrics" ->> cat."metricName") ~ '^-?[0-9]+(\.[0-9]+)?$'
          THEN (ds."rawMetrics" ->> cat."metricName")::numeric
        ELSE NULL::numeric
      END AS val
    FROM "Operations"."EP_EXP_instances" inst
    CROSS JOIN "Operations"."EP_SUP_metric_catalog" cat
    CROSS JOIN ref_ts
    LEFT JOIN dern_snap ds ON ds."instanceId" = inst.id
    LEFT JOIN dern_nuit dn ON dn."instanceId" = inst.id
    LEFT JOIN dern_sql dsq ON dsq."instanceId" = inst.id
    WHERE inst.user_id = profil
      AND cat.user_id = profil
      AND coalesce(cat.enabled, true)
  ),
  evalue AS (
    SELECT
      m.*,
      CASE
        WHEN m.val IS NULL THEN 'ok'
        WHEN m.comparator = 'gt' AND m.crit_t IS NOT NULL AND m.val > m.crit_t THEN 'critical'
        WHEN m.comparator = 'gt' AND m.warn_t IS NOT NULL AND m.val > m.warn_t THEN 'warning'
        WHEN m.comparator = 'lt' AND m.crit_t IS NOT NULL AND m.val < m.crit_t THEN 'critical'
        WHEN m.comparator = 'lt' AND m.warn_t IS NOT NULL AND m.val < m.warn_t THEN 'warning'
        WHEN m.comparator = 'eq' AND m.crit_t IS NOT NULL AND m.val = m.crit_t THEN 'critical'
        WHEN m.comparator = 'eq' AND m.warn_t IS NOT NULL AND m.val = m.warn_t THEN 'warning'
        ELSE 'ok'
      END AS etat_calc
    FROM mesures m
  )
  SELECT
    e.row_id AS id,
    e.instance_id AS "instanceId",
    e.metric_name AS "metricName",
    e.rule_code AS "ruleCode",
    e.family,
    e.axis,
    e.unit,
    e.comparator,
    e.runbook_code AS "runbookCode",
    e.warn_t::double precision AS "warnThreshold",
    e.crit_t::double precision AS "critThreshold",
    e.val::double precision AS "metricValue",
    CASE
      WHEN e.etat_calc = 'critical' THEN e.crit_t::double precision
      WHEN e.etat_calc = 'warning' THEN e.warn_t::double precision
      ELSE NULL::double precision
    END AS "seuilFranchi",
    e.etat_calc AS etat,
    (e.etat_calc <> 'ok') AS depassement,
    e.snap_id AS "snapshotId"
  FROM evalue e
  ORDER BY e.instance_id, e.family, e.metric_name
$$;
CALL "M_PROC_declarer_procedure"('EP', 'SUP_evaluer_alertes', 5, 'exp-p2-moteur2.sql', 'epSupAlertesEval');

-- 6. Comparaison SQL des bancs de performance enregistrés (EP_PRF_benchmarks) face aux baselines (EP_PRF_baselines).
CREATE OR REPLACE FUNCTION "FUNC_EP_PRF_comparer_baselines"(profil text, jour date)
RETURNS TABLE (
  id text,
  "instanceId" text,
  "benchKind" text,
  "commitSha" text,
  "ranAt" timestamptz,
  "metricKey" text,
  unit text,
  "referenceVal" double precision,
  "measuredVal" double precision,
  "regressionPctLimit" integer,
  "ecartPct" double precision,
  verdict text
) LANGUAGE sql STABLE AS $$
  WITH bl_uniques AS (
    SELECT DISTINCT ON (bl."benchKind")
      bl.id,
      bl."benchKind",
      bl."metricKey",
      bl."referenceVal",
      bl."regressionPctLimit",
      bl.unit
    FROM "Operations"."EP_PRF_baselines" bl
    WHERE bl.user_id = profil
    ORDER BY bl."benchKind", bl.ord DESC
  ),
  calc AS (
    SELECT
      b.id,
      b."instanceId",
      b."benchKind",
      coalesce(b."commitSha", '') AS commit_sha,
      b."ranAt",
      coalesce(bl."metricKey", b."benchKind") AS metric_key,
      coalesce(bl.unit, '') AS unit_val,
      coalesce(bl."referenceVal", 0)::numeric AS ref_val,
      coalesce(b."measuredVal", 0)::numeric AS mes_val,
      coalesce(bl."regressionPctLimit", 20)::integer AS reg_limit,
      (bl.id IS NOT NULL) AS has_bl
    FROM "Operations"."EP_PRF_benchmarks" b
    LEFT JOIN bl_uniques bl ON bl."benchKind" = b."benchKind"
    WHERE b.user_id = profil
  )
  SELECT
    c.id,
    c."instanceId",
    c."benchKind",
    c.commit_sha AS "commitSha",
    c."ranAt",
    c.metric_key AS "metricKey",
    c.unit_val AS unit,
    c.ref_val::double precision AS "referenceVal",
    c.mes_val::double precision AS "measuredVal",
    c.reg_limit AS "regressionPctLimit",
    CASE
      WHEN c.has_bl AND c.ref_val > 0 THEN round(((c.mes_val - c.ref_val) / c.ref_val) * 100.0, 2)::double precision
      ELSE 0.0::double precision
    END AS "ecartPct",
    CASE
      WHEN c.has_bl AND c.ref_val > 0 AND (((c.mes_val - c.ref_val) / c.ref_val) * 100.0) > c.reg_limit THEN 'regression'
      ELSE 'ok'
    END AS verdict
  FROM calc c
  ORDER BY c."ranAt" DESC NULLS LAST, c.id
$$;
CALL "M_PROC_declarer_procedure"('EP', 'PRF_comparer_baselines', 6, 'exp-p2-moteur2.sql', 'epPrfBaselinesComp');

-- 7. Simulateur capacitaire SQL pur selon les 4 abaques officiels RJSF-ME-03 §4 (T1, T2, T3, T4).
CREATE OR REPLACE FUNCTION "FUNC_EP_PRF_dimensionner"(
  p_users integer,
  p_ops_total integer,
  p_replicas integer DEFAULT NULL
)
RETURNS TABLE (
  profil text,
  "instancesApi" integer,
  "soclePgPool" integer,
  "soclePartitionCache" integer,
  "sharedBuffersMb" integer,
  "workMemMb" integer,
  "maxConnections" integer,
  "ramTotaleGo" integer,
  "pgBouncerRequis" boolean
) LANGUAGE sql STABLE AS $$
  WITH entrees AS (
    SELECT
      GREATEST(1, coalesce(p_users, 1))::integer AS u,
      GREATEST(0, coalesce(p_ops_total, 0))::integer AS ops,
      CASE WHEN p_replicas IS NOT NULL AND p_replicas > 0 THEN p_replicas::integer ELSE NULL::integer END AS rep
  ),
  palier AS (
    SELECT
      e.u,
      e.ops,
      e.rep,
      CASE
        WHEN e.u <= 5 AND e.ops <= 50000 AND coalesce(e.rep, 1) <= 1 THEN 'T1'
        WHEN e.u <= 30 AND e.ops <= 250000 AND coalesce(e.rep, 1) <= 2 THEN 'T2'
        WHEN e.u <= 150 AND e.ops <= 1000000 AND coalesce(e.rep, 2) <= 3 THEN 'T3'
        ELSE 'T4'
      END AS code_profil
    FROM entrees e
  ),
  calc AS (
    SELECT
      p.code_profil AS profil,
      CASE p.code_profil
        WHEN 'T1' THEN GREATEST(1, coalesce(p.rep, 1))
        WHEN 'T2' THEN GREATEST(CASE WHEN p.u > 15 THEN 2 ELSE 1 END, coalesce(p.rep, 1))
        WHEN 'T3' THEN GREATEST(CASE WHEN p.u > 80 THEN 3 ELSE 2 END, coalesce(p.rep, 2))
        ELSE GREATEST(4, ceil(p.u::numeric / 125.0)::integer, coalesce(p.rep, 4))
      END::integer AS instances_api,
      CASE p.code_profil
        WHEN 'T4' THEN 8
        ELSE 10
      END::integer AS pg_pool,
      CASE p.code_profil
        WHEN 'T1' THEN CASE WHEN p.u >= 4 THEN 64 ELSE 32 END
        WHEN 'T2' THEN 64
        WHEN 'T3' THEN 96
        ELSE 128
      END::integer AS part_cache,
      CASE p.code_profil
        WHEN 'T1' THEN 256
        WHEN 'T2' THEN 1024
        WHEN 'T3' THEN 4096
        ELSE 8192
      END::integer AS shared_buffers_mb,
      CASE p.code_profil
        WHEN 'T1' THEN 16
        WHEN 'T2' THEN 16
        WHEN 'T3' THEN 32
        ELSE 64
      END::integer AS work_mem_mb,
      CASE p.code_profil
        WHEN 'T1' THEN 1
        WHEN 'T2' THEN 4
        WHEN 'T3' THEN CASE WHEN p.u > 80 OR p.ops > 500000 THEN 16 ELSE 8 END
        ELSE GREATEST(32, ceil(p.u::numeric / 16.0)::integer)
      END::integer AS ram_go
    FROM palier p
  )
  SELECT
    c.profil,
    c.instances_api AS "instancesApi",
    c.pg_pool AS "soclePgPool",
    c.part_cache AS "soclePartitionCache",
    c.shared_buffers_mb AS "sharedBuffersMb",
    c.work_mem_mb AS "workMemMb",
    GREATEST(
      CASE c.profil WHEN 'T1' THEN 100 WHEN 'T2' THEN 100 WHEN 'T3' THEN 150 ELSE 200 END,
      (c.instances_api * c.pg_pool) + c.instances_api + 15
    )::integer AS "maxConnections",
    c.ram_go AS "ramTotaleGo",
    (c.profil = 'T4' OR c.instances_api > 6) AS "pgBouncerRequis"
  FROM calc c
$$;
