-- ===================================================================================================================
-- MOTEUR 2 ("Program" + "Operations") — Procédures SQL de calcul de l'application Suite Exploitation (`exp`, EXP-P1).
-- 100 % des indicateurs (santé globale par instance, âge dernière nuit, règle 3-2-1, RPO effectif, taux réussite
-- nuits 30 j, rituels MCO en retard, rotations de secrets dues, MTTR et couverture des 12 runbooks I-01 à I-12)
-- sont calculés en PostgreSQL 17 avec invalidation O(1) multi-schémas sur "Operations"."EP_*".
-- ===================================================================================================================

-- 1. Synthèse globale de santé par instance Forecast (EP_EXP_instances + EP_INS_* + EP_MCO_* + EP_INC_*).
CREATE OR REPLACE FUNCTION "FUNC_EP_EXP_synthese"(profil text, jour date)
RETURNS TABLE (
  id text,
  code text,
  label text,
  environment text,
  "installMode" text,
  status text,
  "isLocal" boolean,
  "nuitsTotal" integer,
  "ageDerniereNuitHeures" integer,
  "dernierEtatNuit" text,
  "sauvegardesLocales" integer,
  "sauvegardesExternesChiffrees" integer,
  "sauvegardesVerifiees" integer,
  "regle321Conforme" boolean,
  "rituelsActifs" integer,
  "rituelsEnRetard" integer,
  "incidentsOuverts" integer,
  "incidentsP1P2Ouverts" integer,
  "dernierDeploiementStatut" text,
  "dernierControleStatut" text,
  "manifestesValides" integer,
  "scoreSante" integer,
  "niveauSante" text
) LANGUAGE sql STABLE AS $$
  WITH ref_ts AS (
    SELECT ((jour + 1)::timestamp AT TIME ZONE 'UTC') AS borne
  ),
  base AS (
    SELECT
      inst.id,
      inst.code,
      inst.label,
      inst.environment,
      inst."installMode",
      inst.status,
      coalesce(inst."isLocal", false) AS is_local,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_MCO_nights" n WHERE n.user_id = profil AND n."instanceId" = inst.id), 0) AS nuits_tot,
      (SELECT max(n."ranAt") FROM "Operations"."EP_MCO_nights" n WHERE n.user_id = profil AND n."instanceId" = inst.id) AS dern_nuit_at,
      coalesce((
        SELECT n."nightState"
        FROM "Operations"."EP_MCO_nights" n
        WHERE n.user_id = profil AND n."instanceId" = inst.id
        ORDER BY n."ranAt" DESC NULLS LAST, n.ord DESC
        LIMIT 1
      ), 'aucune') AS dern_nuit_etat,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_backups" b
        WHERE b.user_id = profil AND b."instanceId" = inst.id AND b.location = 'local'
      ), 0) AS bkp_loc,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_backups" b
        WHERE b.user_id = profil AND b."instanceId" = inst.id AND b.location IN ('external_disk', 's3') AND coalesce(b.encrypted, false)
      ), 0) AS bkp_ext_enc,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_backups" b
        WHERE b.user_id = profil AND b."instanceId" = inst.id AND coalesce(b."verifiedRestore", false)
      ), 0) AS bkp_verif,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_rituals" r
        WHERE r.user_id = profil AND r."instanceId" = inst.id AND r.status = 'actif'
      ), 0) AS rit_actifs,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_rituals" r
        WHERE r.user_id = profil AND r."instanceId" = inst.id AND r.status = 'actif' AND r."nextDueAt" IS NOT NULL AND r."nextDueAt" < jour
      ), 0) AS rit_retard,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_INC_tickets" t
        WHERE t.user_id = profil AND t."instanceId" = inst.id AND t.status IN ('ouvert', 'diagnostic', 'remediation')
      ), 0) AS inc_ouv,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_INC_tickets" t
        WHERE t.user_id = profil AND t."instanceId" = inst.id AND t.status IN ('ouvert', 'diagnostic', 'remediation') AND t.severity IN ('P1', 'P2')
      ), 0) AS inc_p1p2,
      coalesce((
        SELECT d.status
        FROM "Operations"."EP_INS_deployments" d
        WHERE d.user_id = profil AND d."instanceId" = inst.id
        ORDER BY d."startedAt" DESC NULLS LAST, d.ord DESC
        LIMIT 1
      ), 'aucun') AS dern_dep,
      coalesce((
        SELECT c.status
        FROM "Operations"."EP_INS_checks" c
        WHERE c.user_id = profil AND c."instanceId" = inst.id
        ORDER BY c."checkedAt" DESC NULLS LAST, c.ord DESC
        LIMIT 1
      ), 'aucun') AS dern_chk,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_EXP_manifests" m
        WHERE m.user_id = profil AND m."instanceId" = inst.id AND coalesce(m."validationOk", false)
      ), 0) AS man_ok
    FROM "Operations"."EP_EXP_instances" inst
    WHERE inst.user_id = profil
  ),
  calc AS (
    SELECT
      b.*,
      CASE
        WHEN b.dern_nuit_at IS NULL THEN NULL::integer
        ELSE GREATEST(0, floor(EXTRACT(EPOCH FROM (ref_ts.borne - b.dern_nuit_at)) / 3600.0))::integer
      END AS age_h,
      (b.bkp_loc >= 1 AND b.bkp_ext_enc >= 1 AND b.bkp_verif >= 1) AS conforme_321
    FROM base b, ref_ts
  ),
  note AS (
    SELECT
      c.*,
      LEAST(100, GREATEST(0, (
        100
        - CASE WHEN c.inc_p1p2 > 0 THEN LEAST(40, c.inc_p1p2 * 25) ELSE 0 END
        - CASE WHEN c.dern_nuit_etat = 'echec' THEN 20 WHEN c.dern_nuit_etat = 'anomalies' THEN 10 ELSE 0 END
        - CASE WHEN c.age_h IS NOT NULL AND c.age_h > 36 THEN 15 ELSE 0 END
        - CASE WHEN NOT c.conforme_321 THEN 10 ELSE 0 END
        - LEAST(20, c.rit_retard * 5)
        - CASE WHEN c.dern_dep = 'echec' THEN 15 ELSE 0 END
        - CASE WHEN c.dern_chk = 'fail' THEN 15 WHEN c.dern_chk = 'warning' THEN 5 ELSE 0 END
      )))::integer AS score
    FROM calc c
  )
  SELECT
    n.id,
    n.code,
    n.label,
    n.environment,
    n."installMode",
    n.status,
    n.is_local AS "isLocal",
    n.nuits_tot AS "nuitsTotal",
    n.age_h AS "ageDerniereNuitHeures",
    n.dern_nuit_etat AS "dernierEtatNuit",
    n.bkp_loc AS "sauvegardesLocales",
    n.bkp_ext_enc AS "sauvegardesExternesChiffrees",
    n.bkp_verif AS "sauvegardesVerifiees",
    n.conforme_321 AS "regle321Conforme",
    n.rit_actifs AS "rituelsActifs",
    n.rit_retard AS "rituelsEnRetard",
    n.inc_ouv AS "incidentsOuverts",
    n.inc_p1p2 AS "incidentsP1P2Ouverts",
    n.dern_dep AS "dernierDeploiementStatut",
    n.dern_chk AS "dernierControleStatut",
    n.man_ok AS "manifestesValides",
    n.score AS "scoreSante",
    CASE
      WHEN n.inc_p1p2 > 0 OR n.score < 50 OR n.dern_nuit_etat = 'echec' OR n.dern_chk = 'fail' THEN 'critique'
      WHEN n.score < 80 OR n.rit_retard > 0 OR NOT n.conforme_321 OR n.dern_nuit_etat = 'anomalies' THEN 'attention'
      ELSE 'en_ordre'
    END AS "niveauSante"
  FROM note n
  ORDER BY n.is_local DESC, n.code, n.id
$$;
CALL "M_PROC_declarer_procedure"('EP', 'EXP_synthese', 1, 'exp-moteur2.sql', 'epExpSynthese');

-- 2. État MCO détaillé par instance : RPO effectif (heures), taux de réussite des nuits sur 30 j, rituels & rotations de secrets.
CREATE OR REPLACE FUNCTION "FUNC_EP_MCO_etat"(profil text, jour date)
RETURNS TABLE (
  id text,
  "rpoEffectifHeures" integer,
  "nuitsTotal30j" integer,
  "nuitsOk30j" integer,
  "tauxReussiteNuits30jPct" integer,
  "sauvegardesTotal" integer,
  "sauvegardesRestaurationVerifiee" integer,
  "regle321Conforme" boolean,
  "rituelsTotal" integer,
  "rituelsEnRetard" integer,
  "rotationsTotal" integer,
  "rotationsDues" integer,
  "secretsEnAttenteRetrait" integer
) LANGUAGE sql STABLE AS $$
  WITH ref_ts AS (
    SELECT
      ((jour + 1)::timestamp AT TIME ZONE 'UTC') AS borne,
      ((jour - 30)::timestamp AT TIME ZONE 'UTC') AS fenetre_30j
  ),
  base AS (
    SELECT
      inst.id,
      GREATEST(
        (SELECT max(n."ranAt") FROM "Operations"."EP_MCO_nights" n WHERE n.user_id = profil AND n."instanceId" = inst.id AND coalesce(n."restoreOk", false)),
        (SELECT max(b."capturedAt") FROM "Operations"."EP_MCO_backups" b WHERE b.user_id = profil AND b."instanceId" = inst.id AND coalesce(b."verifiedRestore", false))
      ) AS dern_point_sain,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_nights" n, ref_ts
        WHERE n.user_id = profil AND n."instanceId" = inst.id AND n."ranAt" IS NOT NULL AND n."ranAt" >= ref_ts.fenetre_30j AND n."ranAt" <= ref_ts.borne
      ), 0) AS nuits_30j,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_nights" n, ref_ts
        WHERE n.user_id = profil AND n."instanceId" = inst.id AND n."nightState" = 'ok' AND n."ranAt" IS NOT NULL AND n."ranAt" >= ref_ts.fenetre_30j AND n."ranAt" <= ref_ts.borne
      ), 0) AS nuits_ok_30j,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_MCO_backups" b WHERE b.user_id = profil AND b."instanceId" = inst.id), 0) AS bkp_tot,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_MCO_backups" b WHERE b.user_id = profil AND b."instanceId" = inst.id AND coalesce(b."verifiedRestore", false)), 0) AS bkp_verif,
      (
        EXISTS (SELECT 1 FROM "Operations"."EP_MCO_backups" b WHERE b.user_id = profil AND b."instanceId" = inst.id AND b.location = 'local')
        AND EXISTS (SELECT 1 FROM "Operations"."EP_MCO_backups" b WHERE b.user_id = profil AND b."instanceId" = inst.id AND b.location IN ('external_disk', 's3') AND coalesce(b.encrypted, false))
        AND EXISTS (SELECT 1 FROM "Operations"."EP_MCO_backups" b WHERE b.user_id = profil AND b."instanceId" = inst.id AND coalesce(b."verifiedRestore", false))
      ) AS conforme_321,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_MCO_rituals" r WHERE r.user_id = profil AND r."instanceId" = inst.id AND r.status = 'actif'), 0) AS rit_tot,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_MCO_rituals" r WHERE r.user_id = profil AND r."instanceId" = inst.id AND r.status = 'actif' AND r."nextDueAt" IS NOT NULL AND r."nextDueAt" < jour), 0) AS rit_ret,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_MCO_secret_rotations" s WHERE s.user_id = profil AND s."instanceId" = inst.id), 0) AS rot_tot,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_MCO_secret_rotations" s WHERE s.user_id = profil AND s."instanceId" = inst.id AND s."nextDueAt" IS NOT NULL AND s."nextDueAt" <= jour), 0) AS rot_dues,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_MCO_secret_rotations" s WHERE s.user_id = profil AND s."instanceId" = inst.id AND s."previousRemovedAt" IS NULL), 0) AS rot_prev_actif
    FROM "Operations"."EP_EXP_instances" inst
    WHERE inst.user_id = profil
  )
  SELECT
    b.id,
    CASE
      WHEN b.dern_point_sain IS NULL THEN NULL::integer
      ELSE GREATEST(0, floor(EXTRACT(EPOCH FROM (ref_ts.borne - b.dern_point_sain)) / 3600.0))::integer
    END AS "rpoEffectifHeures",
    b.nuits_30j AS "nuitsTotal30j",
    b.nuits_ok_30j AS "nuitsOk30j",
    CASE
      WHEN b.nuits_30j > 0 THEN round((b.nuits_ok_30j::numeric / b.nuits_30j::numeric) * 100)::integer
      ELSE 100
    END AS "tauxReussiteNuits30jPct",
    b.bkp_tot AS "sauvegardesTotal",
    b.bkp_verif AS "sauvegardesRestaurationVerifiee",
    b.conforme_321 AS "regle321Conforme",
    b.rit_tot AS "rituelsTotal",
    b.rit_ret AS "rituelsEnRetard",
    b.rot_tot AS "rotationsTotal",
    b.rot_dues AS "rotationsDues",
    b.rot_prev_actif AS "secretsEnAttenteRetrait"
  FROM base b, ref_ts
  ORDER BY b.id
$$;
CALL "M_PROC_declarer_procedure"('EP', 'MCO_etat', 2, 'exp-moteur2.sql', 'epMcoEtat');

-- 3. Statistiques Incidents & Couverture des 12 runbooks I-01 à I-12 (par instance + agrégat 'global').
CREATE OR REPLACE FUNCTION "FUNC_EP_INC_statistiques"(profil text, jour date)
RETURNS TABLE (
  id text,
  "ticketsTotal" integer,
  "incidentsOuverts" integer,
  "incidentsP1Ouverts" integer,
  "incidentsP2Ouverts" integer,
  "incidentsP3Ouverts" integer,
  "incidentsResolus" integer,
  "incidentsClos" integer,
  "exercicesTotal" integer,
  "mttrMinutes" integer,
  "runbooksTotal" integer,
  "runbooksEprouves" integer,
  "couvertureRunbooksPct" integer
) LANGUAGE sql STABLE AS $$
  WITH rb AS (
    SELECT count(*)::integer AS total
    FROM "Operations"."EP_INC_runbooks"
    WHERE user_id = profil
  ),
  par_instance AS (
    SELECT
      inst.id,
      count(t.id)::integer AS total,
      count(t.id) FILTER (WHERE t.status IN ('ouvert', 'diagnostic', 'remediation'))::integer AS ouverts,
      count(t.id) FILTER (WHERE t.status IN ('ouvert', 'diagnostic', 'remediation') AND t.severity = 'P1')::integer AS p1_ouv,
      count(t.id) FILTER (WHERE t.status IN ('ouvert', 'diagnostic', 'remediation') AND t.severity = 'P2')::integer AS p2_ouv,
      count(t.id) FILTER (WHERE t.status IN ('ouvert', 'diagnostic', 'remediation') AND t.severity = 'P3')::integer AS p3_ouv,
      count(t.id) FILTER (WHERE t.status = 'resolu')::integer AS resolus,
      count(t.id) FILTER (WHERE t.status = 'clos')::integer AS clos,
      count(t.id) FILTER (WHERE coalesce(t."isDrill", false))::integer AS drills,
      coalesce(round(avg(GREATEST(0, EXTRACT(EPOCH FROM (t."resolvedAt" - t."openedAt")) / 60.0)) FILTER (WHERE t."resolvedAt" IS NOT NULL AND t."openedAt" IS NOT NULL))::integer, 0) AS mttr_min,
      rb.total AS rb_tot,
      count(DISTINCT t."runbookCode") FILTER (
        WHERE t."runbookCode" IS NOT NULL AND EXISTS (
          SELECT 1 FROM "Operations"."EP_INC_runbooks" r WHERE r.user_id = profil AND r.code = t."runbookCode"
        )
      )::integer AS rb_epr
    FROM "Operations"."EP_EXP_instances" inst
    CROSS JOIN rb
    LEFT JOIN "Operations"."EP_INC_tickets" t ON t.user_id = profil AND t."instanceId" = inst.id
    WHERE inst.user_id = profil
    GROUP BY inst.id, rb.total
  ),
  global_agg AS (
    SELECT
      'global'::text AS id,
      count(t.id)::integer AS total,
      count(t.id) FILTER (WHERE t.status IN ('ouvert', 'diagnostic', 'remediation'))::integer AS ouverts,
      count(t.id) FILTER (WHERE t.status IN ('ouvert', 'diagnostic', 'remediation') AND t.severity = 'P1')::integer AS p1_ouv,
      count(t.id) FILTER (WHERE t.status IN ('ouvert', 'diagnostic', 'remediation') AND t.severity = 'P2')::integer AS p2_ouv,
      count(t.id) FILTER (WHERE t.status IN ('ouvert', 'diagnostic', 'remediation') AND t.severity = 'P3')::integer AS p3_ouv,
      count(t.id) FILTER (WHERE t.status = 'resolu')::integer AS resolus,
      count(t.id) FILTER (WHERE t.status = 'clos')::integer AS clos,
      count(t.id) FILTER (WHERE coalesce(t."isDrill", false))::integer AS drills,
      coalesce(round(avg(GREATEST(0, EXTRACT(EPOCH FROM (t."resolvedAt" - t."openedAt")) / 60.0)) FILTER (WHERE t."resolvedAt" IS NOT NULL AND t."openedAt" IS NOT NULL))::integer, 0) AS mttr_min,
      rb.total AS rb_tot,
      count(DISTINCT t."runbookCode") FILTER (
        WHERE t."runbookCode" IS NOT NULL AND EXISTS (
          SELECT 1 FROM "Operations"."EP_INC_runbooks" r WHERE r.user_id = profil AND r.code = t."runbookCode"
        )
      )::integer AS rb_epr
    FROM rb
    LEFT JOIN "Operations"."EP_INC_tickets" t ON t.user_id = profil
    GROUP BY rb.total
  ),
  tous AS (
    SELECT * FROM par_instance
    UNION ALL
    SELECT * FROM global_agg
  )
  SELECT
    x.id,
    x.total AS "ticketsTotal",
    x.ouverts AS "incidentsOuverts",
    x.p1_ouv AS "incidentsP1Ouverts",
    x.p2_ouv AS "incidentsP2Ouverts",
    x.p3_ouv AS "incidentsP3Ouverts",
    x.resolus AS "incidentsResolus",
    x.clos AS "incidentsClos",
    x.drills AS "exercicesTotal",
    x.mttr_min AS "mttrMinutes",
    x.rb_tot AS "runbooksTotal",
    x.rb_epr AS "runbooksEprouves",
    CASE
      WHEN x.rb_tot > 0 THEN round((x.rb_epr::numeric / x.rb_tot::numeric) * 100)::integer
      ELSE 0
    END AS "couvertureRunbooksPct"
  FROM tous x
  ORDER BY x.id
$$;
CALL "M_PROC_declarer_procedure"('EP', 'INC_statistiques', 3, 'exp-moteur2.sql', 'epIncStatistiques');
