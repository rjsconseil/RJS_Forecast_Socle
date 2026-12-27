-- ===================================================================================================================
-- MOTEUR 2 ("Program" + "Operations") — Procédures SQL de calcul de l'application Pilotage Programme & Exploitation.
-- 100 % des indicateurs (maturité /10, avancement vagues, chemin critique projets, matrice risques 5x5, stats
-- tickets/MTTR, taux de capitalisation KB, conformité MCO et disponibilité sondes) sont calculés en PostgreSQL 17
-- avec invalidation O(1) multi-schémas.
-- ===================================================================================================================

-- 1. Note de maturité /10 et synthèse détaillée de chaque livrable (PRG_deliverables).
CREATE OR REPLACE FUNCTION "FUNC_PRG_livrables_scores"(profil text, jour date)
RETURNS TABLE (
  id text,
  "programId" text,
  "projectId" text,
  code text,
  title text,
  "deliverableType" text,
  "maturityStage" text,
  "validationStatus" text,
  "syncStatus" text,
  "sectionsTotal" integer,
  "sectionsDetaillees" integer,
  "evidencesPass" integer,
  "gapsOuverts" integer,
  "gapsBloquants" integer,
  "criteresTotal" integer,
  "criteresValides" integer,
  "pretPromotion" boolean,
  "scoreDixieme" integer
) LANGUAGE sql STABLE AS $$
  WITH base AS (
    SELECT
      d.id,
      d."programId",
      d."projectId",
      d.code,
      d.title,
      d."deliverableType",
      d."maturityStage",
      d."validationStatus",
      d."syncStatus",
      coalesce((SELECT count(*)::integer FROM "PRG_sections" s WHERE s.user_id = profil AND s."deliverableId" = d.id), 0) AS sec_tot,
      coalesce((SELECT count(*)::integer FROM "PRG_sections" s WHERE s.user_id = profil AND s."deliverableId" = d.id AND s."depthLevel" IN ('detaille', 'exhaustif', 'eprouve')), 0) AS sec_det,
      coalesce((SELECT count(*)::integer FROM "PRG_evidences" e WHERE e.user_id = profil AND e."deliverableId" = d.id AND e.result = 'pass'), 0) AS evd_pass,
      coalesce((SELECT count(*)::integer FROM "PRG_gaps" g WHERE g.user_id = profil AND g."deliverableId" = d.id AND g.status <> 'resolu'), 0) AS gap_ouv,
      coalesce((SELECT count(*)::integer FROM "PRG_gaps" g WHERE g.user_id = profil AND g."deliverableId" = d.id AND g.status <> 'resolu' AND g.severity = 'bloquant'), 0) AS gap_bloq,
      coalesce((SELECT count(*)::integer FROM "PRG_promotion_checks" c WHERE c.user_id = profil AND c."deliverableId" = d.id), 0) AS chk_tot,
      coalesce((SELECT count(*)::integer FROM "PRG_promotion_checks" c WHERE c.user_id = profil AND c."deliverableId" = d.id AND coalesce(c.passed, false)), 0) AS chk_ok
    FROM "PRG_deliverables" d
    WHERE d.user_id = profil
  )
  SELECT
    b.id,
    b."programId",
    b."projectId",
    b.code,
    b.title,
    b."deliverableType",
    b."maturityStage",
    b."validationStatus",
    b."syncStatus",
    b.sec_tot AS "sectionsTotal",
    b.sec_det AS "sectionsDetaillees",
    b.evd_pass AS "evidencesPass",
    b.gap_ouv AS "gapsOuverts",
    b.gap_bloq AS "gapsBloquants",
    b.chk_tot AS "criteresTotal",
    b.chk_ok AS "criteresValides",
    (b.chk_tot >= 8 AND b.chk_ok = b.chk_tot AND b.gap_bloq = 0) AS "pretPromotion",
    LEAST(100, GREATEST(0, (
      CASE b."maturityStage"
        WHEN 'promu_officiel' THEN 40
        WHEN 'pret_promotion' THEN 35
        WHEN 'eprouve_terrain' THEN 30
        WHEN 'en_approfondissement' THEN 22
        WHEN 'ebauche_pdf' THEN 15
        ELSE 8
      END
      + CASE WHEN b.chk_tot > 0 THEN round((b.chk_ok::numeric / b.chk_tot) * 32)::integer ELSE 0 END
      + LEAST(16, b.evd_pass * 8)
      + CASE WHEN b."syncStatus" IN ('synchronise', 'promu') THEN 6 ELSE 0 END
      + CASE WHEN b.sec_tot > 0 THEN round((b.sec_det::numeric / b.sec_tot) * 6)::integer ELSE 3 END
      - LEAST(25, b.gap_bloq * 10)
    )))::integer AS "scoreDixieme"
  FROM base b
  ORDER BY b.code, b.id
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'livrables_scores', 1, 'programme-moteur2.sql', 'prgLivrablesScores');

-- 2. Feuille de route par vague / chantier (avancement % et dépendances bloquantes).
CREATE OR REPLACE FUNCTION "FUNC_PRG_feuille_route"(profil text, jour date)
RETURNS TABLE (
  id text,
  "programId" text,
  code text,
  title text,
  nature text,
  "waveOrder" integer,
  status text,
  "projetsTotal" integer,
  "projetsTermines" integer,
  "projetsEnCours" integer,
  "projetsBloques" integer,
  "livrablesTotal" integer,
  "avancementPct" integer
) LANGUAGE sql STABLE AS $$
  SELECT
    s.id,
    s."programId",
    s.code,
    s.title,
    s.nature,
    coalesce(s."waveOrder", 0)::integer AS "waveOrder",
    s.status,
    count(DISTINCT p.id)::integer AS "projetsTotal",
    count(DISTINCT p.id) FILTER (WHERE p.status = 'termine')::integer AS "projetsTermines",
    count(DISTINCT p.id) FILTER (WHERE p.status = 'en_cours')::integer AS "projetsEnCours",
    count(DISTINCT p.id) FILTER (WHERE p.status = 'bloque')::integer AS "projetsBloques",
    count(DISTINCT d.id)::integer AS "livrablesTotal",
    CASE
      WHEN count(DISTINCT p.id) = 0 THEN 0
      ELSE round((
        (count(DISTINCT p.id) FILTER (WHERE p.status = 'termine')::numeric
         + 0.5 * count(DISTINCT p.id) FILTER (WHERE p.status = 'en_cours')::numeric)
        / count(DISTINCT p.id)::numeric
      ) * 100)::integer
    END AS "avancementPct"
  FROM "PRG_streams" s
  LEFT JOIN "PRG_projects" p ON p.user_id = profil AND p."streamId" = s.id
  LEFT JOIN "PRG_deliverables" d ON d.user_id = profil AND d."projectId" = p.id
  WHERE s.user_id = profil
  GROUP BY s.id, s."programId", s.code, s.title, s.nature, s."waveOrder", s.status
  ORDER BY coalesce(s."waveOrder", 0), s.code
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'feuille_route', 2, 'programme-moteur2.sql', 'prgFeuilleRoute');

-- 3. Statistiques Exploitation, Tickets/Incidents, MCO, Base de Connaissance et Supervision (inter-schémas Program + Operations).
CREATE OR REPLACE FUNCTION "FUNC_PRG_exploitation_stats"(profil text, jour date)
RETURNS TABLE (
  id text,
  "ticketsTotal" integer,
  "ticketsOuverts" integer,
  "ticketsP1Ouverts" integer,
  "ticketsP2Ouverts" integer,
  "ticketsResolus" integer,
  "ticketsClos" integer,
  "ticketsCapitalisesKb" integer,
  "tauxCapitalisationKbPct" integer,
  "mttrMinutes" integer,
  "kbTotal" integer,
  "kbPublies" integer,
  "mcoTachesActives" integer,
  "mcoTachesEnRetard" integer,
  "mcoRunsTotal" integer,
  "mcoRunsOk" integer,
  "mcoTauxReussitePct" integer,
  "outilsTotal" integer,
  "outilsOperationnels" integer,
  "sondesTotal" integer,
  "sondesOk" integer,
  "disponibilitePct" integer,
  "dernierStatutSupervision" text
) LANGUAGE sql STABLE AS $$
  WITH tck AS (
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE status IN ('nouveau', 'qualifie', 'en_cours'))::integer AS ouverts,
      count(*) FILTER (WHERE status IN ('nouveau', 'qualifie', 'en_cours') AND severity = 'P1')::integer AS p1_ouv,
      count(*) FILTER (WHERE status IN ('nouveau', 'qualifie', 'en_cours') AND severity = 'P2')::integer AS p2_ouv,
      count(*) FILTER (WHERE status = 'resolu')::integer AS resolus,
      count(*) FILTER (WHERE status = 'clos')::integer AS clos,
      count(*) FILTER (WHERE "kbArticleId" IS NOT NULL)::integer AS cap_kb,
      coalesce(round(avg(EXTRACT(EPOCH FROM ("resolvedAt" - "openedAt")) / 60.0) FILTER (WHERE "resolvedAt" IS NOT NULL AND "openedAt" IS NOT NULL))::integer, 0) AS mttr_min
    FROM "Operations"."EXP_tickets"
    WHERE user_id = profil
  ),
  kb AS (
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE status = 'publie')::integer AS publies
    FROM "PRG_kb_articles"
    WHERE user_id = profil
  ),
  mco_t AS (
    SELECT
      count(*) FILTER (WHERE status = 'active')::integer AS actives,
      count(*) FILTER (WHERE status = 'active' AND "nextDueAt" IS NOT NULL AND "nextDueAt" < jour)::integer AS retard
    FROM "Operations"."EXP_mco_tasks"
    WHERE user_id = profil
  ),
  mco_r AS (
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE outcome = 'ok')::integer AS ok
    FROM "Operations"."EXP_mco_runs"
    WHERE user_id = profil
  ),
  tol AS (
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE status = 'operationnel')::integer AS op
    FROM "Operations"."EXP_tools"
    WHERE user_id = profil
  ),
  sup AS (
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE status = 'ok')::integer AS ok,
      (SELECT s2.status FROM "Operations"."EXP_supervision_checks" s2 WHERE s2.user_id = profil ORDER BY s2."capturedAt" DESC NULLS LAST, s2.ord DESC LIMIT 1) AS dernier
    FROM "Operations"."EXP_supervision_checks"
    WHERE user_id = profil
  )
  SELECT
    'global'::text AS id,
    tck.total AS "ticketsTotal",
    tck.ouverts AS "ticketsOuverts",
    tck.p1_ouv AS "ticketsP1Ouverts",
    tck.p2_ouv AS "ticketsP2Ouverts",
    tck.resolus AS "ticketsResolus",
    tck.clos AS "ticketsClos",
    tck.cap_kb AS "ticketsCapitalisesKb",
    CASE WHEN (tck.resolus + tck.clos) > 0 THEN round((tck.cap_kb::numeric / (tck.resolus + tck.clos)::numeric) * 100)::integer ELSE 0 END AS "tauxCapitalisationKbPct",
    tck.mttr_min AS "mttrMinutes",
    kb.total AS "kbTotal",
    kb.publies AS "kbPublies",
    mco_t.actives AS "mcoTachesActives",
    mco_t.retard AS "mcoTachesEnRetard",
    mco_r.total AS "mcoRunsTotal",
    mco_r.ok AS "mcoRunsOk",
    CASE WHEN mco_r.total > 0 THEN round((mco_r.ok::numeric / mco_r.total::numeric) * 100)::integer ELSE 100 END AS "mcoTauxReussitePct",
    tol.total AS "outilsTotal",
    tol.op AS "outilsOperationnels",
    sup.total AS "sondesTotal",
    sup.ok AS "sondesOk",
    CASE WHEN sup.total > 0 THEN round((sup.ok::numeric / sup.total::numeric) * 100)::integer ELSE 100 END AS "disponibilitePct",
    coalesce(sup.dernier, 'ok')::text AS "dernierStatutSupervision"
  FROM tck, kb, mco_t, mco_r, tol, sup
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'exploitation_stats', 3, 'programme-moteur2.sql', 'prgExploitationStats');

-- 4. Synthèse Cockpit par programme (maturité globale, projets, livrables, arbitrages, lacunes et auto-évolution).
CREATE OR REPLACE FUNCTION "FUNC_PRG_cockpit"(profil text, jour date)
RETURNS TABLE (
  id text,
  code text,
  title text,
  status text,
  "vaguesTotal" integer,
  "projetsTotal" integer,
  "projetsTermines" integer,
  "livrablesTotal" integer,
  "livrablesSynchronises" integer,
  "livrablesPretsPromotion" integer,
  "livrablesPromus" integer,
  "maturiteMoyenneDixieme" integer,
  "evidencesPassTotal" integer,
  "gapsOuvertsTotal" integer,
  "gapsAutoEvolutionOuverts" integer,
  "decisionsEnAttente" integer,
  "decisionsValidees" integer,
  "avancementProgrammePct" integer
) LANGUAGE sql STABLE AS $$
  WITH scores AS (
    SELECT * FROM "FUNC_PRG_livrables_scores"(profil, jour)
  )
  SELECT
    p.id,
    p.code,
    p.title,
    p.status,
    coalesce((SELECT count(*)::integer FROM "PRG_streams" s WHERE s.user_id = profil AND s."programId" = p.id), 0) AS "vaguesTotal",
    coalesce((SELECT count(*)::integer FROM "PRG_projects" pr WHERE pr.user_id = profil AND pr."programId" = p.id), 0) AS "projetsTotal",
    coalesce((SELECT count(*)::integer FROM "PRG_projects" pr WHERE pr.user_id = profil AND pr."programId" = p.id AND pr.status = 'termine'), 0) AS "projetsTermines",
    coalesce((SELECT count(*)::integer FROM scores sc WHERE sc."programId" = p.id), 0) AS "livrablesTotal",
    coalesce((SELECT count(*)::integer FROM scores sc WHERE sc."programId" = p.id AND sc."syncStatus" IN ('synchronise', 'promu')), 0) AS "livrablesSynchronises",
    coalesce((SELECT count(*)::integer FROM scores sc WHERE sc."programId" = p.id AND sc."pretPromotion"), 0) AS "livrablesPretsPromotion",
    coalesce((SELECT count(*)::integer FROM scores sc WHERE sc."programId" = p.id AND sc."maturityStage" = 'promu_officiel'), 0) AS "livrablesPromus",
    coalesce((SELECT round(avg(sc."scoreDixieme"))::integer FROM scores sc WHERE sc."programId" = p.id), 0) AS "maturiteMoyenneDixieme",
    coalesce((SELECT sum(sc."evidencesPass")::integer FROM scores sc WHERE sc."programId" = p.id), 0) AS "evidencesPassTotal",
    coalesce((SELECT count(*)::integer FROM "PRG_gaps" g WHERE g.user_id = profil AND g."programId" = p.id AND g.status <> 'resolu'), 0) AS "gapsOuvertsTotal",
    coalesce((SELECT count(*)::integer FROM "PRG_gaps" g WHERE g.user_id = profil AND g."programId" = p.id AND g.status <> 'resolu' AND g.category = 'evolution_outil_prg'), 0) AS "gapsAutoEvolutionOuverts",
    coalesce((SELECT count(*)::integer FROM "PRG_decisions" dec WHERE dec.user_id = profil AND dec."programId" = p.id AND dec."decisionStatus" = 'en_attente'), 0) AS "decisionsEnAttente",
    coalesce((SELECT count(*)::integer FROM "PRG_decisions" dec WHERE dec.user_id = profil AND dec."programId" = p.id AND dec."decisionStatus" = 'valide'), 0) AS "decisionsValidees",
    coalesce((
      SELECT CASE WHEN count(*) = 0 THEN 0
        ELSE round(((count(*) FILTER (WHERE pr.status = 'termine')::numeric + 0.5 * count(*) FILTER (WHERE pr.status = 'en_cours')::numeric) / count(*)::numeric) * 100)::integer
      END
      FROM "PRG_projects" pr WHERE pr.user_id = profil AND pr."programId" = p.id
    ), 0) AS "avancementProgrammePct"
  FROM "PRG_programs" p
  WHERE p.user_id = profil
  ORDER BY p.code, p.id
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'cockpit', 4, 'programme-moteur2.sql', 'prgCockpit');

-- 5. Carnet dédié d'auto-évolution de l'outil Pilotage Programme (`category = 'evolution_outil_prg'`).
CREATE OR REPLACE FUNCTION "FUNC_PRG_auto_evolution"(profil text, jour date)
RETURNS TABLE (
  id text,
  total integer,
  ouverts integer,
  "enCours" integer,
  resolus integer,
  bloquants integer,
  majeurs integer,
  mineurs integer,
  "tauxResolutionPct" integer
) LANGUAGE sql STABLE AS $$
  SELECT
    p.id,
    count(g.id)::integer AS total,
    count(g.id) FILTER (WHERE g.status = 'ouvert')::integer AS ouverts,
    count(g.id) FILTER (WHERE g.status = 'en_cours')::integer AS "enCours",
    count(g.id) FILTER (WHERE g.status = 'resolu')::integer AS resolus,
    count(g.id) FILTER (WHERE g.status <> 'resolu' AND g.severity = 'bloquant')::integer AS bloquants,
    count(g.id) FILTER (WHERE g.status <> 'resolu' AND g.severity = 'majeur')::integer AS majeurs,
    count(g.id) FILTER (WHERE g.status <> 'resolu' AND g.severity = 'mineur')::integer AS mineurs,
    CASE
      WHEN count(g.id) = 0 THEN 100
      ELSE round((count(g.id) FILTER (WHERE g.status = 'resolu')::numeric / count(g.id)::numeric) * 100)::integer
    END AS "tauxResolutionPct"
  FROM "PRG_programs" p
  LEFT JOIN "PRG_gaps" g
    ON g.user_id = profil
   AND g."programId" = p.id
   AND g.category = 'evolution_outil_prg'
  WHERE p.user_id = profil
  GROUP BY p.id
  ORDER BY p.id
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'auto_evolution', 5, 'programme-moteur2.sql', 'prgAutoEvolution');

-- 6. Chemin critique & santé projet (avancement pondéré par tâches/jalons, blocages amont et exposition risques).
CREATE OR REPLACE FUNCTION "FUNC_PRG_chemin_critique"(profil text, jour date)
RETURNS TABLE (
  id text,
  "programId" text,
  "streamId" text,
  code text,
  title text,
  status text,
  priority text,
  "tachesTotal" integer,
  "tachesTerminees" integer,
  "tachesEnCours" integer,
  "tachesBloquees" integer,
  "jalonsTotal" integer,
  "jalonsEnRetard" integer,
  "avancementPonderePct" integer,
  "risquesOuverts" integer,
  "risqueScoreMax" integer,
  "dependancesBloquantes" integer,
  "livrablesTotal" integer,
  "santeProjet" text
) LANGUAGE sql STABLE AS $$
  WITH base AS (
    SELECT
      p.id,
      p."programId",
      p."streamId",
      p.code,
      p.title,
      p.status,
      p.priority,
      coalesce((SELECT count(*)::integer FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND t.status <> 'annule'), 0) AS t_tot,
      coalesce((SELECT count(*)::integer FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND t.status = 'termine'), 0) AS t_ok,
      coalesce((SELECT count(*)::integer FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND t.status = 'en_cours'), 0) AS t_run,
      coalesce((SELECT count(*)::integer FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND t.status = 'bloque'), 0) AS t_blq,
      coalesce((SELECT count(*)::integer FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND coalesce(t."isMilestone", false) AND t.status <> 'annule'), 0) AS m_tot,
      coalesce((SELECT count(*)::integer FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND coalesce(t."isMilestone", false) AND t.status NOT IN ('termine', 'annule') AND t."dueDate" IS NOT NULL AND t."dueDate" < jour), 0) AS m_ret,
      coalesce((SELECT sum(coalesce(t.weight, 1))::numeric FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND t.status <> 'annule'), 0) AS w_tot,
      coalesce((SELECT sum(CASE WHEN t.status = 'termine' THEN coalesce(t.weight, 1)::numeric WHEN t.status = 'en_cours' THEN coalesce(t.weight, 1)::numeric * 0.5 ELSE 0 END) FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND t.status <> 'annule'), 0) AS w_done,
      coalesce((SELECT count(*)::integer FROM "PRG_risks" r WHERE r.user_id = profil AND r."projectId" = p.id AND r.status <> 'clos'), 0) AS r_ouv,
      coalesce((SELECT max(coalesce(r.probability, 1) * coalesce(r.impact, 1))::integer FROM "PRG_risks" r WHERE r.user_id = profil AND r."projectId" = p.id AND r.status <> 'clos'), 0) AS r_max,
      coalesce((
        SELECT count(*)::integer
        FROM unnest(coalesce(p."dependsOn", ARRAY[]::text[])) dep_code
        JOIN "PRG_projects" up
          ON up.user_id = profil
         AND up."programId" = p."programId"
         AND up.code = dep_code
        WHERE up.status <> 'termine'
      ), 0) AS dep_blq,
      coalesce((SELECT count(*)::integer FROM "PRG_deliverables" d WHERE d.user_id = profil AND d."projectId" = p.id), 0) AS dlv_tot
    FROM "PRG_projects" p
    WHERE p.user_id = profil
  )
  SELECT
    b.id,
    b."programId",
    b."streamId",
    b.code,
    b.title,
    b.status,
    b.priority,
    b.t_tot AS "tachesTotal",
    b.t_ok AS "tachesTerminees",
    b.t_run AS "tachesEnCours",
    b.t_blq AS "tachesBloquees",
    b.m_tot AS "jalonsTotal",
    b.m_ret AS "jalonsEnRetard",
    CASE
      WHEN b.w_tot > 0 THEN round((b.w_done / b.w_tot) * 100)::integer
      WHEN b.status = 'termine' THEN 100
      WHEN b.status = 'en_cours' THEN 50
      ELSE 0
    END AS "avancementPonderePct",
    b.r_ouv AS "risquesOuverts",
    b.r_max AS "risqueScoreMax",
    b.dep_blq AS "dependancesBloquantes",
    b.dlv_tot AS "livrablesTotal",
    CASE
      WHEN b.status = 'bloque' OR b.t_blq > 0 OR b.m_ret > 0 OR b.r_max >= 15 THEN 'critique'
      WHEN b.dep_blq > 0 OR b.r_max >= 8 THEN 'vigilance'
      ELSE 'sain'
    END AS "santeProjet"
  FROM base b
  ORDER BY b.code, b.id
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'chemin_critique', 6, 'programme-moteur2.sql', 'prgCheminCritique');

-- 7. Matrice des risques 5x5 et synthèse d'exposition par programme (PRG_risks).
CREATE OR REPLACE FUNCTION "FUNC_PRG_risques_matrice"(profil text, jour date)
RETURNS TABLE (
  id text,
  "risquesTotal" integer,
  "risquesOuverts" integer,
  "risquesCritiques" integer,
  "risquesMajeurs" integer,
  "risquesModeres" integer,
  "risquesMaterialises" integer,
  "risquesClos" integer,
  "risquesMitiges" integer,
  "tauxMitigationPct" integer,
  "scoreExpositionMax" integer,
  "scoreExpositionMoyen" integer
) LANGUAGE sql STABLE AS $$
  SELECT
    p.id,
    count(r.id)::integer AS "risquesTotal",
    count(r.id) FILTER (WHERE r.status <> 'clos')::integer AS "risquesOuverts",
    count(r.id) FILTER (WHERE r.status <> 'clos' AND (coalesce(r.probability, 1) * coalesce(r.impact, 1)) >= 15)::integer AS "risquesCritiques",
    count(r.id) FILTER (WHERE r.status <> 'clos' AND (coalesce(r.probability, 1) * coalesce(r.impact, 1)) BETWEEN 8 AND 14)::integer AS "risquesMajeurs",
    count(r.id) FILTER (WHERE r.status <> 'clos' AND (coalesce(r.probability, 1) * coalesce(r.impact, 1)) < 8)::integer AS "risquesModeres",
    count(r.id) FILTER (WHERE r.status = 'materialise')::integer AS "risquesMaterialises",
    count(r.id) FILTER (WHERE r.status = 'clos')::integer AS "risquesClos",
    count(r.id) FILTER (WHERE r.status <> 'clos' AND length(trim(coalesce(r."mitigationPlan", ''))) > 0)::integer AS "risquesMitiges",
    CASE
      WHEN count(r.id) FILTER (WHERE r.status <> 'clos') = 0 THEN 100
      ELSE round((
        count(r.id) FILTER (WHERE r.status <> 'clos' AND length(trim(coalesce(r."mitigationPlan", ''))) > 0)::numeric
        / count(r.id) FILTER (WHERE r.status <> 'clos')::numeric
      ) * 100)::integer
    END AS "tauxMitigationPct",
    coalesce(max(coalesce(r.probability, 1) * coalesce(r.impact, 1)) FILTER (WHERE r.status <> 'clos')::integer, 0) AS "scoreExpositionMax",
    coalesce(round(avg(coalesce(r.probability, 1) * coalesce(r.impact, 1)) FILTER (WHERE r.status <> 'clos'))::integer, 0) AS "scoreExpositionMoyen"
  FROM "PRG_programs" p
  LEFT JOIN "PRG_risks" r
    ON r.user_id = profil
   AND r."programId" = p.id
  WHERE p.user_id = profil
  GROUP BY p.id
  ORDER BY p.id
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'risques_matrice', 7, 'programme-moteur2.sql', 'prgRisquesMatrice');
