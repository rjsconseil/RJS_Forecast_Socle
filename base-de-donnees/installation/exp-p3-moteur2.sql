-- ===================================================================================================================
-- MOTEUR 2 ("Program" + "Operations") — Procédures SQL EXP-P3 : Catalogue & Distribution d'Applications N3 (Lot D).
--   1. FUNC_EP_DST_compatibilite(profil, p_instance_id, p_release_id) + PROC_EP_DST_compatibilite (lecture epDstCompatibilite) :
--      vérifie 100 % en SQL les collisions de sqlPrefix, chubPrefix et basePath contre toutes les applications
--      actuellement au statut `installe` sur p_instance_id, ainsi que les prérequis de versions socle/moteurs/N2 du manifeste.
--   2. FUNC_EP_DST_matrice_flotte(profil, jour) + PROC_EP_DST_matrice_flotte (lecture epDstMatriceFlotte) :
--      calcule la matrice complète Instances × Applications N3 avec détection automatique de mise à jour disponible.
-- ===================================================================================================================

-- 1a. Vérification unitaire 100 % SQL de compatibilité d'une release N3 sur une instance cible.
CREATE OR REPLACE FUNCTION "FUNC_EP_DST_compatibilite"(
  profil text,
  p_instance_id text,
  p_release_id text
)
RETURNS TABLE (
  compatible boolean,
  conflicts jsonb,
  "missingDeps" jsonb,
  resume text
) LANGUAGE sql STABLE AS $$
  WITH cible AS (
    SELECT
      inst.id AS inst_id,
      inst.code AS inst_code,
      coalesce(NULLIF(trim(inst."appVersion"), ''), '1.3.0') AS inst_app_version,
      rel.id AS rel_id,
      rel.version AS rel_version,
      coalesce(rel.manifest, '{}'::jsonb) AS manifest,
      pkg.id AS pkg_id,
      pkg."appId" AS app_id,
      pkg.label AS app_label,
      NULLIF(trim(coalesce(NULLIF(trim(pkg."sqlPrefix"), ''), rel.manifest -> 'database' ->> 'prefix', '')), '') AS eff_sql_prefix,
      NULLIF(trim(coalesce(NULLIF(trim(pkg."chubPrefix"), ''), rel.manifest ->> 'chubPrefix', '')), '') AS eff_chub_prefix,
      NULLIF(rtrim(lower(trim(coalesce(NULLIF(trim(pkg."basePath"), ''), rel.manifest ->> 'basePath', ''))), '/'), '') AS eff_base_path_norm,
      NULLIF(trim(coalesce(NULLIF(trim(pkg."basePath"), ''), rel.manifest ->> 'basePath', '')), '') AS eff_base_path,
      coalesce(pkg."servicesN2", '{}'::text[]) AS pkg_services_n2
    FROM (SELECT 1) AS one
    LEFT JOIN "Operations"."EP_EXP_instances" inst
      ON inst.user_id = profil AND inst.id = p_instance_id
    LEFT JOIN "Operations"."EP_DST_releases" rel
      ON rel.user_id = profil AND rel.id = p_release_id
    LEFT JOIN "Operations"."EP_DST_packages" pkg
      ON pkg.user_id = profil AND pkg.id = rel."packageId"
  ),
  -- État effectif le plus récent de chaque application sur l'instance cible (ne garde que les applications au statut 'installe').
  actives AS (
    SELECT
      dern."packageId" AS other_pkg_id,
      opkg."appId" AS other_app_id,
      opkg.label AS other_label,
      NULLIF(trim(coalesce(NULLIF(trim(opkg."sqlPrefix"), ''), orel.manifest -> 'database' ->> 'prefix', '')), '') AS other_sql_prefix,
      NULLIF(trim(coalesce(NULLIF(trim(opkg."chubPrefix"), ''), orel.manifest ->> 'chubPrefix', '')), '') AS other_chub_prefix,
      NULLIF(rtrim(lower(trim(coalesce(NULLIF(trim(opkg."basePath"), ''), orel.manifest ->> 'basePath', ''))), '/'), '') AS other_base_path_norm
    FROM (
      SELECT DISTINCT ON (ins."packageId")
        ins."packageId",
        ins."releaseId",
        ins.status
      FROM "Operations"."EP_DST_installations" ins
      WHERE ins.user_id = profil AND ins."instanceId" = p_instance_id
      ORDER BY ins."packageId", ins."installedAt" DESC NULLS LAST, ins.ord DESC
    ) dern
    JOIN "Operations"."EP_DST_packages" opkg
      ON opkg.user_id = profil AND opkg.id = dern."packageId"
    LEFT JOIN "Operations"."EP_DST_releases" orel
      ON orel.user_id = profil AND orel.id = dern."releaseId"
    WHERE dern.status = 'installe'
  ),
  -- Collisions de sqlPrefix, chubPrefix et basePath avec les autres applications installées.
  conflits_rows AS (
    SELECT jsonb_build_object(
      'type', 'sqlPrefix',
      'value', c.eff_sql_prefix,
      'conflictingAppId', a.other_app_id,
      'conflictingLabel', a.other_label,
      'detail', format('Collision de préfixe SQL « %s » avec l’application installée « %s » (%s).', c.eff_sql_prefix, a.other_label, a.other_app_id)
    ) AS item
    FROM cible c
    JOIN actives a ON a.other_pkg_id <> c.pkg_id AND a.other_app_id <> c.app_id
    WHERE c.inst_id IS NOT NULL AND c.rel_id IS NOT NULL AND c.pkg_id IS NOT NULL
      AND c.eff_sql_prefix IS NOT NULL AND a.other_sql_prefix IS NOT NULL
      AND upper(c.eff_sql_prefix) = upper(a.other_sql_prefix)

    UNION ALL

    SELECT jsonb_build_object(
      'type', 'chubPrefix',
      'value', c.eff_chub_prefix,
      'conflictingAppId', a.other_app_id,
      'conflictingLabel', a.other_label,
      'detail', format('Collision de préfixe CHUB « %s » avec l’application installée « %s » (%s).', c.eff_chub_prefix, a.other_label, a.other_app_id)
    ) AS item
    FROM cible c
    JOIN actives a ON a.other_pkg_id <> c.pkg_id AND a.other_app_id <> c.app_id
    WHERE c.inst_id IS NOT NULL AND c.rel_id IS NOT NULL AND c.pkg_id IS NOT NULL
      AND c.eff_chub_prefix IS NOT NULL AND a.other_chub_prefix IS NOT NULL
      AND upper(c.eff_chub_prefix) = upper(a.other_chub_prefix)

    UNION ALL

    SELECT jsonb_build_object(
      'type', 'basePath',
      'value', c.eff_base_path,
      'conflictingAppId', a.other_app_id,
      'conflictingLabel', a.other_label,
      'detail', format('Collision de route frontale « %s » avec l’application installée « %s » (%s).', c.eff_base_path, a.other_label, a.other_app_id)
    ) AS item
    FROM cible c
    JOIN actives a ON a.other_pkg_id <> c.pkg_id AND a.other_app_id <> c.app_id
    WHERE c.inst_id IS NOT NULL AND c.rel_id IS NOT NULL AND c.pkg_id IS NOT NULL
      AND c.eff_base_path_norm IS NOT NULL AND a.other_base_path_norm IS NOT NULL
      AND c.eff_base_path_norm = a.other_base_path_norm
  ),
  -- Prérequis de versions socle/moteurs/protocole CHUB et dépendances N2/N3 déclarés dans manifest.requires.
  versions_eval AS (
    SELECT
      c.inst_id,
      c.rel_id,
      c.pkg_id,
      c.inst_app_version,
      regexp_match(c.inst_app_version, '(\d+)\.(\d+)\.(\d+)') AS v_socle_m,
      NULLIF(trim(coalesce(c.manifest -> 'requires' ->> 'socle', '')), '') AS req_socle,
      NULLIF(trim(coalesce(c.manifest -> 'requires' ->> 'moteurSite', '')), '') AS req_moteur_site,
      NULLIF(trim(coalesce(c.manifest -> 'requires' ->> 'moteurFinancement', '')), '') AS req_moteur_fin,
      NULLIF(trim(coalesce(c.manifest -> 'requires' ->> 'chubProtocol', '')), '') AS req_chub
    FROM cible c
  ),
  prereq_rows AS (
    -- Objet introuvable
    SELECT jsonb_build_object(
      'type', 'not_found',
      'required', coalesce(p_instance_id, '') || ' / ' || coalesce(p_release_id, ''),
      'actual', null,
      'detail', 'Instance cible ou release introuvable dans le périmètre.'
    ) AS item
    FROM cible c
    WHERE c.inst_id IS NULL OR c.rel_id IS NULL OR c.pkg_id IS NULL

    UNION ALL

    -- Compatibilité version socle (requires.socle vs EP_EXP_instances.appVersion)
    SELECT jsonb_build_object(
      'type', 'socleVersion',
      'required', v.req_socle,
      'actual', v.inst_app_version,
      'detail', format('Version du socle incompatible : requis « %s », instance à « %s ».', v.req_socle, v.inst_app_version)
    ) AS item
    FROM versions_eval v
    CROSS JOIN LATERAL (
      SELECT
        CASE WHEN v.v_socle_m IS NOT NULL THEN ARRAY[v.v_socle_m[1]::int, v.v_socle_m[2]::int, v.v_socle_m[3]::int] ELSE ARRAY[1, 3, 0] END AS actual_arr,
        regexp_match(v.req_socle, '>=\s*(\d+)\.(\d+)\.(\d+)') AS min_m,
        regexp_match(v.req_socle, '<\s*(\d+)\.(\d+)\.(\d+)') AS max_m,
        regexp_match(v.req_socle, '^\s*(\d+)\.(\d+)\.(\d+)\s*$') AS eq_m
    ) b
    WHERE v.inst_id IS NOT NULL AND v.rel_id IS NOT NULL AND v.req_socle IS NOT NULL
      AND (
        (b.min_m IS NOT NULL AND b.actual_arr < ARRAY[b.min_m[1]::int, b.min_m[2]::int, b.min_m[3]::int])
        OR (b.max_m IS NOT NULL AND b.actual_arr >= ARRAY[b.max_m[1]::int, b.max_m[2]::int, b.max_m[3]::int])
        OR (b.eq_m IS NOT NULL AND b.actual_arr <> ARRAY[b.eq_m[1]::int, b.eq_m[2]::int, b.eq_m[3]::int])
      )

    UNION ALL

    -- Compatibilité Moteur Site (version courante du socle : 3.0.0)
    SELECT jsonb_build_object(
      'type', 'moteurSite',
      'required', v.req_moteur_site,
      'actual', '3.0.0',
      'detail', format('Version du moteur site incompatible : requis « %s », socle à « 3.0.0 ».', v.req_moteur_site)
    ) AS item
    FROM versions_eval v
    CROSS JOIN LATERAL (
      SELECT
        ARRAY[3, 0, 0]::int[] AS actual_arr,
        regexp_match(v.req_moteur_site, '>=\s*(\d+)\.(\d+)\.(\d+)') AS min_m,
        regexp_match(v.req_moteur_site, '<\s*(\d+)\.(\d+)\.(\d+)') AS max_m,
        regexp_match(v.req_moteur_site, '^\s*(\d+)\.(\d+)\.(\d+)\s*$') AS eq_m
    ) b
    WHERE v.inst_id IS NOT NULL AND v.rel_id IS NOT NULL AND v.req_moteur_site IS NOT NULL
      AND (
        (b.min_m IS NOT NULL AND b.actual_arr < ARRAY[b.min_m[1]::int, b.min_m[2]::int, b.min_m[3]::int])
        OR (b.max_m IS NOT NULL AND b.actual_arr >= ARRAY[b.max_m[1]::int, b.max_m[2]::int, b.max_m[3]::int])
        OR (b.eq_m IS NOT NULL AND b.actual_arr <> ARRAY[b.eq_m[1]::int, b.eq_m[2]::int, b.eq_m[3]::int])
      )

    UNION ALL

    -- Compatibilité Moteur de Financement (version courante du socle : 1.0.0)
    SELECT jsonb_build_object(
      'type', 'moteurFinancement',
      'required', v.req_moteur_fin,
      'actual', '1.0.0',
      'detail', format('Version du moteur de Financement incompatible : requis « %s », socle à « 1.0.0 ».', v.req_moteur_fin)
    ) AS item
    FROM versions_eval v
    CROSS JOIN LATERAL (
      SELECT
        ARRAY[1, 0, 0]::int[] AS actual_arr,
        regexp_match(v.req_moteur_fin, '>=\s*(\d+)\.(\d+)\.(\d+)') AS min_m,
        regexp_match(v.req_moteur_fin, '<\s*(\d+)\.(\d+)\.(\d+)') AS max_m,
        regexp_match(v.req_moteur_fin, '^\s*(\d+)\.(\d+)\.(\d+)\s*$') AS eq_m
    ) b
    WHERE v.inst_id IS NOT NULL AND v.rel_id IS NOT NULL AND v.req_moteur_fin IS NOT NULL
      AND (
        (b.min_m IS NOT NULL AND b.actual_arr < ARRAY[b.min_m[1]::int, b.min_m[2]::int, b.min_m[3]::int])
        OR (b.max_m IS NOT NULL AND b.actual_arr >= ARRAY[b.max_m[1]::int, b.max_m[2]::int, b.max_m[3]::int])
        OR (b.eq_m IS NOT NULL AND b.actual_arr <> ARRAY[b.eq_m[1]::int, b.eq_m[2]::int, b.eq_m[3]::int])
      )

    UNION ALL

    -- Compatibilité protocole CHUB (version courante : 1.0.0)
    SELECT jsonb_build_object(
      'type', 'chubProtocol',
      'required', v.req_chub,
      'actual', '1.0.0',
      'detail', format('Protocole CHUB incompatible : requis « %s », socle à « 1.0.0 ».', v.req_chub)
    ) AS item
    FROM versions_eval v
    WHERE v.inst_id IS NOT NULL AND v.rel_id IS NOT NULL AND v.req_chub IS NOT NULL
      AND split_part(v.req_chub, '.', 1) <> '1'

    UNION ALL

    -- Services N2 requis absents du socle
    SELECT jsonb_build_object(
      'type', 'serviceN2',
      'required', svc.nom,
      'actual', null,
      'detail', format('Service N2 requis introuvable sur le socle : « %s ».', svc.nom)
    ) AS item
    FROM cible c
    CROSS JOIN LATERAL (
      SELECT DISTINCT trim(x) AS nom
      FROM (
        SELECT unnest(c.pkg_services_n2) AS x
        UNION
        SELECT jsonb_array_elements_text(
          CASE
            WHEN jsonb_typeof(c.manifest -> 'requires' -> 'servicesN2') = 'array'
            THEN c.manifest -> 'requires' -> 'servicesN2'
            ELSE '[]'::jsonb
          END
        ) AS x
      ) u
      WHERE trim(x) <> ''
    ) svc
    WHERE c.inst_id IS NOT NULL AND c.rel_id IS NOT NULL AND c.pkg_id IS NOT NULL
      AND NOT (svc.nom = ANY(ARRAY[
        'budget', 'patrimoine', 'financement', 'cycle', 'core', 'calendar',
        'ops-savoir', 'ops-etats-outils', 'ops-2iam', 'ops-gouvernance', 'ops-tickets', 'ops-mco',
        'dev-introspection', 'dev-generateur', 'dev-val-coherence-ids',
        'dev-fab-applications', 'dev-fab-lignes-n2', 'dev-fab-2iam-ids', 'dev-fab-maj-code-ids', 'dev-fab-chub'
      ]))

    UNION ALL

    -- Dépendances applicatives N3 obligatoires non encore installées sur l'instance
    SELECT jsonb_build_object(
      'type', 'appN3',
      'required', dep.app_id,
      'actual', null,
      'detail', format('Application N3 requise non installée sur l’instance : « %s ».', dep.app_id)
    ) AS item
    FROM cible c
    CROSS JOIN LATERAL (
      SELECT DISTINCT trim(x) AS app_id
      FROM jsonb_array_elements_text(
        CASE
          WHEN jsonb_typeof(c.manifest -> 'requires' -> 'dependsOnApps') = 'array'
          THEN c.manifest -> 'requires' -> 'dependsOnApps'
          ELSE '[]'::jsonb
        END
      ) AS x
      WHERE trim(x) <> ''
    ) dep
    WHERE c.inst_id IS NOT NULL AND c.rel_id IS NOT NULL AND c.pkg_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM actives a WHERE a.other_app_id = dep.app_id)
  ),
  agg AS (
    SELECT
      c.inst_id IS NOT NULL AND c.rel_id IS NOT NULL AND c.pkg_id IS NOT NULL AS present,
      c.inst_code,
      c.app_id,
      c.rel_version,
      coalesce((SELECT jsonb_agg(item) FROM conflits_rows), '[]'::jsonb) AS conflicts_arr,
      coalesce((SELECT jsonb_agg(item) FROM prereq_rows), '[]'::jsonb) AS deps_arr
    FROM cible c
  )
  SELECT
    (a.present AND jsonb_array_length(a.conflicts_arr) = 0 AND jsonb_array_length(a.deps_arr) = 0) AS compatible,
    a.conflicts_arr AS conflicts,
    a.deps_arr AS "missingDeps",
    CASE
      WHEN NOT a.present THEN 'Instance cible ou version introuvable.'
      WHEN jsonb_array_length(a.conflicts_arr) = 0 AND jsonb_array_length(a.deps_arr) = 0
        THEN format('Compatible : 0 conflit et 0 prérequis manquant pour %s@%s sur %s.', a.app_id, a.rel_version, a.inst_code)
      ELSE format('Incompatible : %s conflit(s) et %s prérequis manquant(s) pour %s@%s sur %s.',
        jsonb_array_length(a.conflicts_arr), jsonb_array_length(a.deps_arr), a.app_id, a.rel_version, a.inst_code)
    END AS resume
  FROM agg a
$$;

-- 1b. Procédure de section PROC_EP_DST_compatibilite (lecture nommée `epDstCompatibilite`, invalidation O(1) multi-schémas).
CREATE OR REPLACE FUNCTION "FUNC_EP_DST_compatibilite"(profil text, jour date)
RETURNS TABLE (
  id text,
  "instanceId" text,
  "releaseId" text,
  compatible boolean,
  "conflictsJson" text,
  "missingDepsJson" text,
  resume text
) LANGUAGE sql STABLE AS $$
  SELECT
    inst.id || ':' || rel.id AS id,
    inst.id AS "instanceId",
    rel.id AS "releaseId",
    c.compatible,
    c.conflicts::text AS "conflictsJson",
    c."missingDeps"::text AS "missingDepsJson",
    c.resume
  FROM "Operations"."EP_EXP_instances" inst
  JOIN "Operations"."EP_DST_releases" rel ON rel.user_id = profil
  CROSS JOIN LATERAL "FUNC_EP_DST_compatibilite"(profil, inst.id, rel.id) c
  WHERE inst.user_id = profil
  ORDER BY inst.id, rel.id
$$;
CALL "M_PROC_declarer_procedure"('EP', 'DST_compatibilite', 20, 'exp-p3-moteur2.sql', 'epDstCompatibilite');

-- 2. Matrice Flotte complète Instances × Applications N3 (PROC_EP_DST_matrice_flotte, lecture `epDstMatriceFlotte`).
CREATE OR REPLACE FUNCTION "FUNC_EP_DST_matrice_flotte"(profil text, jour date)
RETURNS TABLE (
  id text,
  "instanceId" text,
  "instanceCode" text,
  "packageId" text,
  "appId" text,
  label text,
  categorie text,
  "installedVersion" text,
  "latestVersion" text,
  status text,
  "aMettreAJour" boolean
) LANGUAGE sql STABLE AS $$
  WITH latest_rel AS (
    SELECT DISTINCT ON (r."packageId")
      r."packageId",
      r.version
    FROM "Operations"."EP_DST_releases" r
    WHERE r.user_id = profil
    ORDER BY r."packageId", r."publishedAt" DESC NULLS LAST, r.ord DESC
  ),
  dern_inst AS (
    SELECT DISTINCT ON (ins."instanceId", ins."packageId")
      ins."instanceId",
      ins."packageId",
      ins.status,
      r.version AS installed_version
    FROM "Operations"."EP_DST_installations" ins
    LEFT JOIN "Operations"."EP_DST_releases" r
      ON r.user_id = profil AND r.id = ins."releaseId"
    WHERE ins.user_id = profil
    ORDER BY ins."instanceId", ins."packageId", ins."installedAt" DESC NULLS LAST, ins.ord DESC
  )
  SELECT
    inst.id || ':' || pkg.id AS id,
    inst.id AS "instanceId",
    inst.code AS "instanceCode",
    pkg.id AS "packageId",
    pkg."appId" AS "appId",
    pkg.label AS label,
    pkg.categorie AS categorie,
    CASE
      WHEN di.status IN ('installe', 'maj_dispo') THEN di.installed_version
      ELSE NULL::text
    END AS "installedVersion",
    coalesce(NULLIF(trim(pkg."latestVersion"), ''), lr.version, '') AS "latestVersion",
    CASE
      WHEN di.status IS NULL THEN 'non_installe'::text
      WHEN di.status = 'installe'
        AND coalesce(NULLIF(trim(pkg."latestVersion"), ''), lr.version, '') <> ''
        AND di.installed_version IS DISTINCT FROM coalesce(NULLIF(trim(pkg."latestVersion"), ''), lr.version, '')
        THEN 'maj_dispo'::text
      ELSE di.status
    END AS status,
    (
      di.status IN ('installe', 'maj_dispo')
      AND coalesce(NULLIF(trim(pkg."latestVersion"), ''), lr.version, '') <> ''
      AND di.installed_version IS DISTINCT FROM coalesce(NULLIF(trim(pkg."latestVersion"), ''), lr.version, '')
    ) AS "aMettreAJour"
  FROM "Operations"."EP_EXP_instances" inst
  CROSS JOIN "Operations"."EP_DST_packages" pkg
  LEFT JOIN latest_rel lr ON lr."packageId" = pkg.id
  LEFT JOIN dern_inst di ON di."instanceId" = inst.id AND di."packageId" = pkg.id
  WHERE inst.user_id = profil AND pkg.user_id = profil
  ORDER BY coalesce(inst."isLocal", false) DESC, inst.code, pkg."appId", inst.id, pkg.id
$$;
CALL "M_PROC_declarer_procedure"('EP', 'DST_matrice_flotte', 21, 'exp-p3-moteur2.sql', 'epDstMatriceFlotte');
