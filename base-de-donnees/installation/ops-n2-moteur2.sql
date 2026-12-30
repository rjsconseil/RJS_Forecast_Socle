-- ===================================================================================================================
-- MOTEUR #2 ("Program" + "Operations") — Objets SQL complets des middlewares N2 transverses & métier
-- (`ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`).
--
-- Lectures nommées (M_lectures, invalidation O(1)) :
--   1. `FUNC_PRG_projets_gantt`     (`prgProjetsGantt`,   PRG #8)  : Gantt avec `startDate` explicite + détection cycles SQL ;
--   2. `FUNC_PRG_projets_charge`    (`prgProjetsCharge`,  PRG #9)  : Charge & budget temps/coût prévu vs consommé par projet ;
--   3. `FUNC_PRG_risques_analyse`   (`prgRisquesAnalyse`, PRG #10) : Double cotation Risque Brut vs Risque Résiduel + réduction ;
--   4. `FUNC_PRG_comite_synthese`   (`prgComiteSynthese`, PRG #11) : Synthèse Flash Comité de Pilotage 100 % SQL ;
--   5. `FUNC_EP_TCK_sla`       (`epTckSla`,     EXP #9)  : SLA P1–P4, conformité %, MTTA + MTTR, compteurs OPS-EVENT ;
--   6. `FUNC_EP_OUT_sante_live` (`epOutSanteLive`,EXP #10) : Météo live par outil (`PortalCardContract`) ;
--
-- Fonctions SQL lecture seule directes (`observabilite.appelerFonctionSql`) :
--   7. `FUNC_EP_SAV_kb_rechercher`            : Recherche plein texte français (`tsvector` GIN + `ts_rank_cd` + `ts_headline`) ;
--   8. `FUNC_EP_SAV_kb_suggerer`              : Suggestions automatiques d'articles KB sur titre/symptôme ;
--   9. `FUNC_EP_SAV_recherche_globale`        : Recherche fédérée `Cmd+K` sur 7 tables des 2 schémas ;
--  10. `FUNC_PRG_projet_audit`             : Journal d'audit chronologique par projet (`M_objet_meta` + `M_journal`) ;
--  11. `FUNC_EP_TCK_incidents_unifies`: Vue unifiée bidirectionnelle `EP_TCK_tickets` (`TCK-*`) ↔ `EP_INC_tickets` (`INC-*`).
-- ===================================================================================================================

-- 1. Index GIN plein texte français pour la Base de Connaissance vivante (`ops-savoir`).
CREATE INDEX IF NOT EXISTS "IDX_PRG_kb_articles_tsv_fr"
  ON "PRG_kb_articles"
  USING GIN (to_tsvector('french', coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(content, '')));

-- 2. Frise Gantt des tâches & jalons projet avec `startDate` explicite et détection SQL récursive des cycles (`ops-gouvernance`).
CREATE OR REPLACE FUNCTION "FUNC_PRG_projets_gantt"(profil text, jour date)
RETURNS TABLE (
  id text,
  "programId" text,
  "projectId" text,
  "projectCode" text,
  "projectTitle" text,
  "streamCode" text,
  code text,
  title text,
  owner text,
  status text,
  priority text,
  weight integer,
  "isMilestone" boolean,
  "dependsOnTaskId" text,
  "dependsOnCode" text,
  depth integer,
  "hasCycle" boolean,
  "startDate" date,
  "endDate" date,
  "durationDays" integer,
  "isOverdue" boolean,
  "isCritical" boolean
) LANGUAGE sql STABLE AS $$
  WITH RECURSIVE tasks_base AS (
    SELECT
      t.id,
      t."programId",
      t."projectId",
      p.code AS project_code,
      p.title AS project_title,
      coalesce(s.code, '')::text AS stream_code,
      t.code,
      t.title,
      coalesce(t.owner, '')::text AS owner,
      t.status,
      coalesce(t.priority, 'P2')::text AS priority,
      greatest(coalesce(t.weight, 1), 1)::integer AS weight,
      coalesce(t."isMilestone", false) AS is_milestone,
      t."dependsOnTaskId" AS dep_id,
      t."startDate" AS explicit_start,
      t."dueDate" AS due_date,
      p."startDate" AS project_start
    FROM "PRG_project_tasks" t
    JOIN "PRG_projects" p ON p.user_id = profil AND p.id = t."projectId"
    LEFT JOIN "PRG_streams" s ON s.user_id = profil AND s.id = p."streamId"
    WHERE t.user_id = profil
      AND t.status <> 'annule'
  ),
  walk AS (
    SELECT
      tb.id AS root_id,
      tb.dep_id AS cur_dep,
      ARRAY[tb.id]::text[] AS visited,
      0::integer AS depth,
      false AS has_cycle
    FROM tasks_base tb
    UNION ALL
    SELECT
      w.root_id,
      nxt.dep_id AS cur_dep,
      w.visited || nxt.id,
      w.depth + 1,
      (nxt.id = ANY(w.visited)) AS has_cycle
    FROM walk w
    JOIN tasks_base nxt ON nxt.id = w.cur_dep
    WHERE w.cur_dep IS NOT NULL
      AND NOT w.has_cycle
      AND w.depth < 32
  ),
  graph_agg AS (
    SELECT
      root_id AS id,
      max(depth)::integer AS max_depth,
      bool_or(has_cycle) AS has_cycle
    FROM walk
    GROUP BY root_id
  ),
  dates AS (
    SELECT
      tb.*,
      coalesce(dep.code, '')::text AS dep_code,
      coalesce(ga.max_depth, 0)::integer AS depth,
      coalesce(ga.has_cycle, false) AS has_cycle,
      CASE
        WHEN tb.explicit_start IS NOT NULL THEN tb.explicit_start
        WHEN tb.due_date IS NOT NULL THEN (tb.due_date - greatest(tb.weight * 2, 2))::date
        WHEN dep.due_date IS NOT NULL THEN dep.due_date
        WHEN tb.project_start IS NOT NULL THEN (tb.project_start + (coalesce(ga.max_depth, 0) * 3))::date
        ELSE (jour + (coalesce(ga.max_depth, 0) * 3))::date
      END AS start_d,
      CASE
        WHEN tb.due_date IS NOT NULL THEN tb.due_date
        WHEN tb.explicit_start IS NOT NULL THEN (tb.explicit_start + greatest(tb.weight * 2, 2))::date
        WHEN dep.due_date IS NOT NULL THEN (dep.due_date + greatest(tb.weight * 2, 2))::date
        WHEN tb.project_start IS NOT NULL THEN (tb.project_start + (coalesce(ga.max_depth, 0) * 3) + greatest(tb.weight * 2, 2))::date
        ELSE (jour + (coalesce(ga.max_depth, 0) * 3) + greatest(tb.weight * 2, 2))::date
      END AS end_d
    FROM tasks_base tb
    LEFT JOIN tasks_base dep ON dep.id = tb.dep_id
    LEFT JOIN graph_agg ga ON ga.id = tb.id
  )
  SELECT
    d.id,
    d."programId",
    d."projectId",
    d.project_code AS "projectCode",
    d.project_title AS "projectTitle",
    d.stream_code AS "streamCode",
    d.code,
    d.title,
    d.owner,
    d.status,
    d.priority,
    d.weight,
    d.is_milestone AS "isMilestone",
    d.dep_id AS "dependsOnTaskId",
    d.dep_code AS "dependsOnCode",
    d.depth,
    d.has_cycle AS "hasCycle",
    d.start_d AS "startDate",
    greatest(d.start_d, d.end_d) AS "endDate",
    greatest(1, (greatest(d.start_d, d.end_d) - d.start_d))::integer AS "durationDays",
    (d.status NOT IN ('termine', 'annule') AND d.due_date IS NOT NULL AND d.due_date < jour) AS "isOverdue",
    (
      d.status = 'bloque'
      OR d.has_cycle
      OR (d.status NOT IN ('termine', 'annule') AND d.due_date IS NOT NULL AND d.due_date < jour)
      OR (d.is_milestone AND d.status <> 'termine')
      OR d.priority = 'P1'
    ) AS "isCritical"
  FROM dates d
  ORDER BY d.start_d, d.project_code, d.code
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'projets_gantt', 8, 'ops-n2-moteur2.sql', 'prgProjetsGantt');

-- 3. Suivi Charge & Budget (heures prévues vs consommées + budget centimes) 100 % SQL (`ops-gouvernance`, FP-02.A02).
CREATE OR REPLACE FUNCTION "FUNC_PRG_projets_charge"(profil text, jour date)
RETURNS TABLE (
  id text,
  "programId" text,
  code text,
  title text,
  status text,
  "projectPlannedHours" double precision,
  "projectSpentHours" double precision,
  "tasksPlannedHours" double precision,
  "tasksSpentHours" double precision,
  "effectivePlannedHours" double precision,
  "effectiveSpentHours" double precision,
  "remainingHours" double precision,
  "burnRatioPct" integer,
  "varianceHours" double precision,
  "overloaded" boolean,
  "budgetCents" bigint,
  "hasEnvelope" boolean
) LANGUAGE sql STABLE AS $$
  WITH agg AS (
    SELECT
      p.id,
      p."programId",
      p.code,
      p.title,
      p.status,
      coalesce(p."plannedHours", 0)::numeric AS p_planned,
      coalesce(p."spentHours", 0)::numeric AS p_spent,
      coalesce((SELECT sum(coalesce(t."plannedHours", 0))::numeric FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND t.status <> 'annule'), 0) AS t_planned,
      coalesce((SELECT sum(coalesce(t."spentHours", 0))::numeric FROM "PRG_project_tasks" t WHERE t.user_id = profil AND t."projectId" = p.id AND t.status <> 'annule'), 0) AS t_spent,
      coalesce(p."budgetCents", 0)::bigint AS budget_cents,
      (coalesce(p."envelopeId", '') <> '') AS has_env
    FROM "PRG_projects" p
    WHERE p.user_id = profil
  ),
  eff AS (
    SELECT
      a.*,
      CASE WHEN a.t_planned > 0 THEN a.t_planned ELSE a.p_planned END AS eff_planned,
      CASE WHEN a.t_spent > 0 THEN a.t_spent ELSE a.p_spent END AS eff_spent
    FROM agg a
  )
  SELECT
    e.id,
    e."programId",
    e.code,
    e.title,
    e.status,
    round(e.p_planned, 2)::double precision AS "projectPlannedHours",
    round(e.p_spent, 2)::double precision AS "projectSpentHours",
    round(e.t_planned, 2)::double precision AS "tasksPlannedHours",
    round(e.t_spent, 2)::double precision AS "tasksSpentHours",
    round(e.eff_planned, 2)::double precision AS "effectivePlannedHours",
    round(e.eff_spent, 2)::double precision AS "effectiveSpentHours",
    round(greatest(0, e.eff_planned - e.eff_spent), 2)::double precision AS "remainingHours",
    CASE
      WHEN e.eff_planned <= 0 THEN 0
      ELSE round((e.eff_spent / e.eff_planned) * 100)::integer
    END AS "burnRatioPct",
    round(e.eff_spent - e.eff_planned, 2)::double precision AS "varianceHours",
    (e.eff_planned > 0 AND e.eff_spent > e.eff_planned) AS "overloaded",
    e.budget_cents AS "budgetCents",
    e.has_env AS "hasEnvelope"
  FROM eff e
  ORDER BY e.code, e.id
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'projets_charge', 9, 'ops-n2-moteur2.sql', 'prgProjetsCharge');

-- 4. Analyse Risque Brut vs Risque Résiduel par programme 100 % SQL (`ops-gouvernance`, FP-04.A01).
CREATE OR REPLACE FUNCTION "FUNC_PRG_risques_analyse"(profil text, jour date)
RETURNS TABLE (
  id text,
  "risquesOuverts" integer,
  "risquesAvecCotationResiduelle" integer,
  "scoreBrutMax" integer,
  "scoreBrutMoyen" double precision,
  "scoreResiduelMax" integer,
  "scoreResiduelMoyen" double precision,
  "reductionMoyennePts" double precision,
  "reductionExpositionPct" integer,
  "critiquesBruts" integer,
  "critiquesResiduels" integer
) LANGUAGE sql STABLE AS $$
  WITH base AS (
    SELECT
      p.id AS prog_id,
      r.id AS risk_id,
      r.status,
      (coalesce(r.probability, 1) * coalesce(r.impact, 1))::integer AS brut,
      (coalesce(r."residualProbability", r.probability, 1) * coalesce(r."residualImpact", r.impact, 1))::integer AS residuel,
      (r."residualProbability" IS NOT NULL AND r."residualImpact" IS NOT NULL) AS a_residuel
    FROM "PRG_programs" p
    LEFT JOIN "PRG_risks" r
      ON r.user_id = profil
     AND r."programId" = p.id
     AND r.status <> 'clos'
    WHERE p.user_id = profil
  )
  SELECT
    b.prog_id AS id,
    count(b.risk_id)::integer AS "risquesOuverts",
    count(b.risk_id) FILTER (WHERE b.a_residuel)::integer AS "risquesAvecCotationResiduelle",
    coalesce(max(b.brut)::integer, 0) AS "scoreBrutMax",
    coalesce(round(avg(b.brut)::numeric, 2), 0)::double precision AS "scoreBrutMoyen",
    coalesce(max(b.residuel)::integer, 0) AS "scoreResiduelMax",
    coalesce(round(avg(b.residuel)::numeric, 2), 0)::double precision AS "scoreResiduelMoyen",
    coalesce(round(avg((b.brut - b.residuel)::numeric), 2), 0)::double precision AS "reductionMoyennePts",
    CASE
      WHEN coalesce(sum(b.brut), 0) <= 0 THEN 0
      ELSE round(((sum(b.brut) - sum(b.residuel))::numeric / sum(b.brut)::numeric) * 100)::integer
    END AS "reductionExpositionPct",
    count(b.risk_id) FILTER (WHERE b.brut >= 15)::integer AS "critiquesBruts",
    count(b.risk_id) FILTER (WHERE b.residuel >= 15)::integer AS "critiquesResiduels"
  FROM base b
  GROUP BY b.prog_id
  ORDER BY b.prog_id
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'risques_analyse', 10, 'ops-n2-moteur2.sql', 'prgRisquesAnalyse');

-- 5. Synthèse Flash Comité de Pilotage 100 % SQL (`ops-gouvernance`, FP-01.A01).
CREATE OR REPLACE FUNCTION "FUNC_PRG_comite_synthese"(profil text, jour date)
RETURNS TABLE (
  id text,
  code text,
  title text,
  status text,
  "vaguesTotal" integer,
  "projetsTotal" integer,
  "projetsTermines" integer,
  "projetsEnCours" integer,
  "projetsBloques" integer,
  "avancementProjetsPct" integer,
  "heuresPrevuesTotal" double precision,
  "heuresConsommeesTotal" double precision,
  "livrablesTotal" integer,
  "livrablesPretsPromotion" integer,
  "risquesOuverts" integer,
  "risquesCritiquesBruts" integer,
  "risquesCritiquesResiduels" integer,
  "decisionsEnAttente" integer,
  "decisionsValidees" integer,
  "ticketsOuverts" integer,
  "ticketsP1P2Ouverts" integer,
  "lacunesBloquantes" integer,
  "meteoGlobale" text
) LANGUAGE sql STABLE AS $$
  WITH agg AS (
    SELECT
      p.id,
      p.code,
      p.title,
      p.status,
      coalesce((SELECT count(*)::integer FROM "PRG_streams" s WHERE s.user_id = profil AND s."programId" = p.id), 0) AS v_tot,
      coalesce((SELECT count(*)::integer FROM "PRG_projects" pr WHERE pr.user_id = profil AND pr."programId" = p.id), 0) AS p_tot,
      coalesce((SELECT count(*)::integer FROM "PRG_projects" pr WHERE pr.user_id = profil AND pr."programId" = p.id AND pr.status = 'termine'), 0) AS p_ok,
      coalesce((SELECT count(*)::integer FROM "PRG_projects" pr WHERE pr.user_id = profil AND pr."programId" = p.id AND pr.status = 'en_cours'), 0) AS p_run,
      coalesce((SELECT count(*)::integer FROM "PRG_projects" pr WHERE pr.user_id = profil AND pr."programId" = p.id AND pr.status = 'bloque'), 0) AS p_blq,
      coalesce((SELECT sum(coalesce(pr."plannedHours", 0))::numeric FROM "PRG_projects" pr WHERE pr.user_id = profil AND pr."programId" = p.id), 0) AS h_plan,
      coalesce((SELECT sum(coalesce(pr."spentHours", 0))::numeric FROM "PRG_projects" pr WHERE pr.user_id = profil AND pr."programId" = p.id), 0) AS h_spent,
      coalesce((SELECT count(*)::integer FROM "PRG_deliverables" d WHERE d.user_id = profil AND d."programId" = p.id), 0) AS d_tot,
      coalesce((SELECT count(*)::integer FROM "PRG_deliverables" d WHERE d.user_id = profil AND d."programId" = p.id AND d."maturityStage" IN ('pret_promotion', 'promu_officiel')), 0) AS d_pret,
      coalesce((SELECT count(*)::integer FROM "PRG_risks" r WHERE r.user_id = profil AND r."programId" = p.id AND r.status <> 'clos'), 0) AS r_ouv,
      coalesce((SELECT count(*)::integer FROM "PRG_risks" r WHERE r.user_id = profil AND r."programId" = p.id AND r.status <> 'clos' AND (coalesce(r.probability, 1) * coalesce(r.impact, 1)) >= 15), 0) AS r_crit_b,
      coalesce((SELECT count(*)::integer FROM "PRG_risks" r WHERE r.user_id = profil AND r."programId" = p.id AND r.status <> 'clos' AND (coalesce(r."residualProbability", r.probability, 1) * coalesce(r."residualImpact", r.impact, 1)) >= 15), 0) AS r_crit_r,
      coalesce((SELECT count(*)::integer FROM "PRG_decisions" dec WHERE dec.user_id = profil AND dec."programId" = p.id AND dec."decisionStatus" = 'en_attente'), 0) AS dec_att,
      coalesce((SELECT count(*)::integer FROM "PRG_decisions" dec WHERE dec.user_id = profil AND dec."programId" = p.id AND dec."decisionStatus" = 'valide'), 0) AS dec_val,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_TCK_tickets" tk WHERE tk.user_id = profil AND (tk."programId" = p.id OR tk."programId" IS NULL) AND tk.status IN ('nouveau', 'qualifie', 'en_cours')), 0) AS tk_ouv,
      coalesce((SELECT count(*)::integer FROM "Operations"."EP_TCK_tickets" tk WHERE tk.user_id = profil AND (tk."programId" = p.id OR tk."programId" IS NULL) AND tk.status IN ('nouveau', 'qualifie', 'en_cours') AND tk.severity IN ('P1', 'P2')), 0) AS tk_crit,
      coalesce((SELECT count(*)::integer FROM "PRG_gaps" g WHERE g.user_id = profil AND g."programId" = p.id AND g.status <> 'resolu' AND g.severity = 'bloquant'), 0) AS g_blq
    FROM "PRG_programs" p
    WHERE p.user_id = profil
  )
  SELECT
    a.id,
    a.code,
    a.title,
    a.status,
    a.v_tot AS "vaguesTotal",
    a.p_tot AS "projetsTotal",
    a.p_ok AS "projetsTermines",
    a.p_run AS "projetsEnCours",
    a.p_blq AS "projetsBloques",
    CASE WHEN a.p_tot = 0 THEN 0 ELSE round((a.p_ok::numeric / a.p_tot::numeric) * 100)::integer END AS "avancementProjetsPct",
    round(a.h_plan, 2)::double precision AS "heuresPrevuesTotal",
    round(a.h_spent, 2)::double precision AS "heuresConsommeesTotal",
    a.d_tot AS "livrablesTotal",
    a.d_pret AS "livrablesPretsPromotion",
    a.r_ouv AS "risquesOuverts",
    a.r_crit_b AS "risquesCritiquesBruts",
    a.r_crit_r AS "risquesCritiquesResiduels",
    a.dec_att AS "decisionsEnAttente",
    a.dec_val AS "decisionsValidees",
    a.tk_ouv AS "ticketsOuverts",
    a.tk_crit AS "ticketsP1P2Ouverts",
    a.g_blq AS "lacunesBloquantes",
    CASE
      WHEN a.p_blq > 0 OR a.r_crit_r > 0 OR a.tk_crit > 0 OR a.g_blq > 0 THEN 'rouge'
      WHEN a.dec_att > 0 OR a.r_crit_b > 0 THEN 'ambre'
      ELSE 'vert'
    END AS "meteoGlobale"
  FROM agg a
  ORDER BY a.code, a.id
$$;
CALL "M_PROC_declarer_procedure"('PRG', 'comite_synthese', 11, 'ops-n2-moteur2.sql', 'prgComiteSynthese');

-- 6. Indicateurs SLA P1–P4, MTTA (firstResponseAt), MTTR et télémétrie `RJSF-OPS-EVENT` 100 % SQL (`ops-tickets`).
CREATE OR REPLACE FUNCTION "FUNC_EP_TCK_sla"(profil text, jour date)
RETURNS TABLE (
  id text,
  severity text,
  "slaCibleHeures" integer,
  total integer,
  ouverts integer,
  resolus integer,
  "horsSlaOuverts" integer,
  "conformiteSlaPct" integer,
  "mttaMinutes" integer,
  "mttrMinutes" integer,
  "evenementsOpsTotal" integer,
  "evenementsIa" integer,
  "evenementsOutil" integer,
  "evenementsHumain" integer
) LANGUAGE sql STABLE AS $$
  WITH ref_ts AS (
    SELECT ((jour::timestamp + interval '23 hours 59 minutes') AT TIME ZONE 'UTC') AS borne_ts
  ),
  cibles(sev, cible_h, ordre) AS (
    VALUES ('P1', 4, 1), ('P2', 24, 2), ('P3', 72, 3), ('P4', 168, 4)
  ),
  tck AS (
    SELECT
      t.id,
      t.severity,
      t.status,
      t."openedAt",
      t."firstResponseAt",
      t."resolvedAt",
      coalesce(t.description, '') AS descr,
      c.cible_h,
      CASE
        WHEN t.status IN ('nouveau', 'qualifie', 'en_cours')
          AND t."openedAt" IS NOT NULL
          AND (EXTRACT(EPOCH FROM ((SELECT borne_ts FROM ref_ts) - t."openedAt")) / 3600.0) > c.cible_h
        THEN true
        ELSE false
      END AS hors_sla_ouvert,
      CASE
        WHEN t.status IN ('resolu', 'clos')
          AND t."openedAt" IS NOT NULL
          AND t."resolvedAt" IS NOT NULL
          AND (EXTRACT(EPOCH FROM (t."resolvedAt" - t."openedAt")) / 3600.0) > c.cible_h
        THEN true
        ELSE false
      END AS hors_sla_resolu
    FROM "Operations"."EP_TCK_tickets" t
    JOIN cibles c ON c.sev = t.severity
    WHERE t.user_id = profil
  ),
  ev_ops AS (
    SELECT
      count(*) FILTER (WHERE coalesce(e.message, '') LIKE '[ops:%')::integer AS total_ops,
      count(*) FILTER (WHERE coalesce(e.message, '') LIKE '%|acteur:agent_ia]%')::integer AS nb_ia,
      count(*) FILTER (WHERE coalesce(e.message, '') LIKE '%|acteur:outil]%')::integer AS nb_outil,
      count(*) FILTER (WHERE coalesce(e.message, '') LIKE '%|acteur:humain]%')::integer AS nb_humain
    FROM "Operations"."EP_TCK_events" e
    WHERE e.user_id = profil
  ),
  par_sev AS (
    SELECT
      c.sev AS id,
      c.sev AS severity,
      c.cible_h::integer AS "slaCibleHeures",
      count(t.id)::integer AS total,
      count(t.id) FILTER (WHERE t.status IN ('nouveau', 'qualifie', 'en_cours'))::integer AS ouverts,
      count(t.id) FILTER (WHERE t.status IN ('resolu', 'clos'))::integer AS resolus,
      count(t.id) FILTER (WHERE t.hors_sla_ouvert)::integer AS "horsSlaOuverts",
      CASE
        WHEN count(t.id) = 0 THEN 100
        ELSE round((
          count(t.id) FILTER (WHERE NOT t.hors_sla_ouvert AND NOT t.hors_sla_resolu)::numeric
          / count(t.id)::numeric
        ) * 100)::integer
      END AS "conformiteSlaPct",
      coalesce(round(avg(EXTRACT(EPOCH FROM (t."firstResponseAt" - t."openedAt")) / 60.0) FILTER (WHERE t."firstResponseAt" IS NOT NULL AND t."openedAt" IS NOT NULL))::integer, 0) AS "mttaMinutes",
      coalesce(round(avg(EXTRACT(EPOCH FROM (t."resolvedAt" - t."openedAt")) / 60.0) FILTER (WHERE t."resolvedAt" IS NOT NULL AND t."openedAt" IS NOT NULL))::integer, 0) AS "mttrMinutes",
      count(t.id) FILTER (WHERE t.descr LIKE '[ops:%')::integer AS "evenementsOpsTotal",
      count(t.id) FILTER (WHERE t.descr LIKE '%|acteur:agent_ia]%')::integer AS "evenementsIa",
      count(t.id) FILTER (WHERE t.descr LIKE '%|acteur:outil]%')::integer AS "evenementsOutil",
      count(t.id) FILTER (WHERE t.descr LIKE '%|acteur:humain]%')::integer AS "evenementsHumain",
      c.ordre
    FROM cibles c
    LEFT JOIN tck t ON t.severity = c.sev
    GROUP BY c.sev, c.cible_h, c.ordre
  ),
  glob AS (
    SELECT
      'global'::text AS id,
      'ALL'::text AS severity,
      24::integer AS "slaCibleHeures",
      count(t.id)::integer AS total,
      count(t.id) FILTER (WHERE t.status IN ('nouveau', 'qualifie', 'en_cours'))::integer AS ouverts,
      count(t.id) FILTER (WHERE t.status IN ('resolu', 'clos'))::integer AS resolus,
      count(t.id) FILTER (WHERE t.hors_sla_ouvert)::integer AS "horsSlaOuverts",
      CASE
        WHEN count(t.id) = 0 THEN 100
        ELSE round((
          count(t.id) FILTER (WHERE NOT t.hors_sla_ouvert AND NOT t.hors_sla_resolu)::numeric
          / count(t.id)::numeric
        ) * 100)::integer
      END AS "conformiteSlaPct",
      coalesce(round(avg(EXTRACT(EPOCH FROM (t."firstResponseAt" - t."openedAt")) / 60.0) FILTER (WHERE t."firstResponseAt" IS NOT NULL AND t."openedAt" IS NOT NULL))::integer, 0) AS "mttaMinutes",
      coalesce(round(avg(EXTRACT(EPOCH FROM (t."resolvedAt" - t."openedAt")) / 60.0) FILTER (WHERE t."resolvedAt" IS NOT NULL AND t."openedAt" IS NOT NULL))::integer, 0) AS "mttrMinutes",
      (SELECT total_ops FROM ev_ops) AS "evenementsOpsTotal",
      (SELECT nb_ia FROM ev_ops) AS "evenementsIa",
      (SELECT nb_outil FROM ev_ops) AS "evenementsOutil",
      (SELECT nb_humain FROM ev_ops) AS "evenementsHumain",
      0::integer AS ordre
    FROM tck t
  )
  SELECT
    u.id, u.severity, u."slaCibleHeures", u.total, u.ouverts, u.resolus,
    u."horsSlaOuverts", u."conformiteSlaPct", u."mttaMinutes", u."mttrMinutes",
    u."evenementsOpsTotal", u."evenementsIa", u."evenementsOutil", u."evenementsHumain"
  FROM (
    SELECT * FROM glob
    UNION ALL
    SELECT * FROM par_sev
  ) u
  ORDER BY u.ordre
$$;
CALL "M_PROC_declarer_procedure"('EP', 'TCK_sla', 9, 'ops-n2-moteur2.sql', 'epTckSla');

-- 7. Santé live par outil du Portail (`PortalCardContract`, `ops-savoir`, FP-09.A02).
CREATE OR REPLACE FUNCTION "FUNC_EP_OUT_sante_live"(profil text, jour date)
RETURNS TABLE (
  id text,
  code text,
  title text,
  "familyCode" text,
  "routePath" text,
  status text,
  "healthStatus" text,
  "healthSummary" text,
  "openTicketsCount" integer,
  "openCriticalTicketsCount" integer,
  "openAlertsCount" integer,
  "mcoOverdueCount" integer,
  "mcoFailedCount" integer,
  "lastHealthAt" timestamptz,
  "lastActivityAt" timestamptz
) LANGUAGE sql STABLE AS $$
  WITH agg AS (
    SELECT
      tl.id,
      tl.code,
      tl.title,
      coalesce(tl."familyCode", tl.categorie) AS family_code,
      tl."routePath",
      tl.status,
      coalesce(tl."healthStatus", 'unknown') AS stored_health,
      coalesce(tl."healthSummary", '') AS stored_summary,
      coalesce(tl."openAlertsCount", 0)::integer AS stored_alerts,
      tl."lastHealthAt",
      tl."lastActivityAt",
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_TCK_tickets" tk
        WHERE tk.user_id = profil
          AND tk.status IN ('nouveau', 'qualifie', 'en_cours')
          AND (lower(coalesce(tk.component, '')) = lower(tl.code) OR lower(coalesce(tk.description, '')) LIKE '%' || lower(tl.code) || '%')
      ), 0) AS tk_open,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_TCK_tickets" tk
        WHERE tk.user_id = profil
          AND tk.status IN ('nouveau', 'qualifie', 'en_cours')
          AND tk.severity IN ('P1', 'P2')
          AND (lower(coalesce(tk.component, '')) = lower(tl.code) OR lower(coalesce(tk.description, '')) LIKE '%' || lower(tl.code) || '%')
      ), 0) AS tk_crit,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_tasks" mt
        WHERE mt.user_id = profil
          AND mt.status = 'active'
          AND mt."nextDueAt" IS NOT NULL
          AND mt."nextDueAt" < jour
          AND coalesce(tl."familyCode", '') = 'mco'
      ), 0) AS mco_overdue,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_tasks" mt
        WHERE mt.user_id = profil
          AND mt.status = 'active'
          AND mt."lastOutcome" = 'fail'
          AND coalesce(tl."familyCode", '') = 'mco'
      ), 0) AS mco_failed
    FROM "Operations"."EP_OUT_tools" tl
    WHERE tl.user_id = profil
  )
  SELECT
    a.id,
    a.code,
    a.title,
    a.family_code AS "familyCode",
    a."routePath",
    a.status,
    CASE
      WHEN a.stored_health = 'crit' OR a.tk_crit > 0 OR a.mco_failed > 0 THEN 'crit'
      WHEN a.stored_health = 'warn' OR a.tk_open > 0 OR a.stored_alerts > 0 OR a.mco_overdue > 0 THEN 'warn'
      WHEN a.stored_health = 'ok' OR a.status = 'operationnel' THEN 'ok'
      ELSE 'unknown'
    END AS "healthStatus",
    CASE
      WHEN length(trim(a.stored_summary)) > 0 THEN a.stored_summary
      WHEN a.tk_crit > 0 THEN a.tk_crit::text || ' ticket(s) P1/P2 ouvert(s)'
      WHEN a.mco_failed > 0 THEN a.mco_failed::text || ' tâche(s) MCO en échec'
      WHEN a.tk_open > 0 THEN a.tk_open::text || ' ticket(s) ouvert(s)'
      WHEN a.mco_overdue > 0 THEN a.mco_overdue::text || ' tâche(s) MCO en retard'
      ELSE 'Nominal'
    END AS "healthSummary",
    a.tk_open AS "openTicketsCount",
    a.tk_crit AS "openCriticalTicketsCount",
    greatest(a.stored_alerts, a.tk_crit)::integer AS "openAlertsCount",
    a.mco_overdue AS "mcoOverdueCount",
    a.mco_failed AS "mcoFailedCount",
    a."lastHealthAt",
    a."lastActivityAt"
  FROM agg a
  ORDER BY a.code
$$;
CALL "M_PROC_declarer_procedure"('EP', 'OUT_sante_live', 10, 'ops-n2-moteur2.sql', 'epOutSanteLive');

-- 8. Recherche plein texte française sur la Base de Connaissance avec surlignage `ts_headline` (`ops-savoir`, FP-08.A01).
CREATE OR REPLACE FUNCTION "FUNC_EP_SAV_kb_rechercher"(
  profil text,
  requete text,
  categorie text DEFAULT NULL,
  statut text DEFAULT NULL
)
RETURNS TABLE (
  id text,
  revision integer,
  code text,
  title text,
  category text,
  status text,
  summary text,
  content text,
  tags text[],
  "sourceTicketId" text,
  "sourceTicketCode" text,
  "publishedAt" timestamptz,
  rank numeric,
  headline text
) LANGUAGE sql STABLE AS $$
  WITH params AS (
    SELECT
      trim(coalesce(requete, '')) AS q,
      plainto_tsquery('french', trim(coalesce(requete, ''))) AS tsq
  )
  SELECT
    a.id,
    coalesce(a.revision, 1)::integer AS revision,
    a.code,
    a.title,
    a.category,
    a.status,
    a.summary,
    a.content,
    coalesce(a.tags, ARRAY[]::text[]) AS tags,
    a."sourceTicketId",
    a."sourceTicketCode",
    a."publishedAt",
    CASE
      WHEN p.q = '' THEN 1.0::numeric
      ELSE round((
        coalesce(ts_rank_cd(
          to_tsvector('french', coalesce(a.title, '') || ' ' || coalesce(a.summary, '') || ' ' || coalesce(a.content, '')),
          p.tsq
        ), 0)::numeric
        + CASE WHEN a.code ILIKE '%' || p.q || '%' OR a.title ILIKE '%' || p.q || '%' THEN 0.5 ELSE 0 END
        + CASE WHEN a.summary ILIKE '%' || p.q || '%' OR array_to_string(coalesce(a.tags, ARRAY[]::text[]), ' ') ILIKE '%' || p.q || '%' THEN 0.25 ELSE 0 END
      ), 4)
    END AS rank,
    CASE
      WHEN p.q = '' THEN left(coalesce(a.summary, ''), 180)
      ELSE ts_headline(
        'french',
        coalesce(a.summary, '') || ' — ' || coalesce(a.content, ''),
        p.tsq,
        'StartSel=[[ , StopSel= ]], MaxWords=32, MinWords=8, ShortWord=2'
      )
    END AS headline
  FROM "PRG_kb_articles" a
  CROSS JOIN params p
  WHERE a.user_id = profil
    AND (categorie IS NULL OR categorie = '' OR a.category = categorie)
    AND (statut IS NULL OR statut = '' OR a.status = statut)
    AND (
      p.q = ''
      OR to_tsvector('french', coalesce(a.title, '') || ' ' || coalesce(a.summary, '') || ' ' || coalesce(a.content, '')) @@ p.tsq
      OR a.code ILIKE '%' || p.q || '%'
      OR a.title ILIKE '%' || p.q || '%'
      OR a.summary ILIKE '%' || p.q || '%'
      OR a.content ILIKE '%' || p.q || '%'
      OR array_to_string(coalesce(a.tags, ARRAY[]::text[]), ' ') ILIKE '%' || p.q || '%'
    )
  ORDER BY rank DESC, a.code ASC
$$;

-- 9. Suggestions automatiques d'articles KB par pertinence `ts_rank_cd` (`ops-savoir`, `CHUB.OPS.KB.SUGGERER`).
CREATE OR REPLACE FUNCTION "FUNC_EP_SAV_kb_suggerer"(
  profil text,
  requete text,
  limite integer DEFAULT 5
)
RETURNS TABLE (
  id text,
  code text,
  title text,
  category text,
  summary text,
  tags text[],
  score numeric
) LANGUAGE sql STABLE AS $$
  WITH params AS (
    SELECT
      trim(coalesce(requete, '')) AS q,
      websearch_to_tsquery('french', trim(coalesce(requete, ''))) AS tsq,
      LEAST(GREATEST(coalesce(limite, 5), 1), 10)::integer AS lim
  ),
  mots AS (
    SELECT lower(m) AS mot
    FROM params p, regexp_split_to_table(p.q, '\s+') m
    WHERE length(trim(m)) >= 3
  ),
  scored AS (
    SELECT
      a.id,
      a.code,
      a.title,
      a.category,
      a.summary,
      coalesce(a.tags, ARRAY[]::text[]) AS tags,
      round((
        coalesce(ts_rank_cd(
          to_tsvector('french', coalesce(a.title, '') || ' ' || coalesce(a.summary, '') || ' ' || coalesce(a.content, '')),
          p.tsq
        ), 0)::numeric
        + coalesce((
          SELECT count(*)::numeric * 0.15
          FROM mots m
          WHERE lower(a.title || ' ' || a.summary || ' ' || a.content || ' ' || array_to_string(coalesce(a.tags, ARRAY[]::text[]), ' '))
                LIKE '%' || m.mot || '%'
        ), 0)
      ), 4) AS score,
      p.lim
    FROM "PRG_kb_articles" a
    CROSS JOIN params p
    WHERE a.user_id = profil
      AND a.status = 'publie'
      AND p.q <> ''
  )
  SELECT s.id, s.code, s.title, s.category, s.summary, s.tags, s.score
  FROM scored s
  WHERE s.score > 0
  ORDER BY s.score DESC, s.code ASC
  LIMIT (SELECT lim FROM params)
$$;

-- 10. Recherche globale fédérée `Cmd+K` sur "Program" + "Operations" (`ops-savoir`, `CHUB.OPS.RECHERCHE.LIRE`).
CREATE OR REPLACE FUNCTION "FUNC_EP_SAV_recherche_globale"(
  profil text,
  requete text,
  limite integer DEFAULT 20
)
RETURNS TABLE (
  "entityType" text,
  id text,
  code text,
  title text,
  subtitle text,
  route text,
  status text,
  rank numeric
) LANGUAGE sql STABLE AS $$
  WITH params AS (
    SELECT
      trim(coalesce(requete, '')) AS q,
      plainto_tsquery('french', trim(coalesce(requete, ''))) AS tsq,
      LEAST(GREATEST(coalesce(limite, 20), 1), 50)::integer AS lim
  ),
  candidats AS (
    SELECT
      'project'::text AS entity_type,
      p.id,
      p.code,
      p.title,
      coalesce(p.priority, 'P1') || ' · ' || coalesce(p."ownerRole", '') AS subtitle,
      '/programme/projets/' || p.id AS route,
      p.status,
      (CASE WHEN p.code ILIKE '%' || q.q || '%' THEN 2.0 ELSE 1.0 END)::numeric AS rank
    FROM "PRG_projects" p CROSS JOIN params q
    WHERE p.user_id = profil AND q.q <> ''
      AND (p.code ILIKE '%' || q.q || '%' OR p.title ILIKE '%' || q.q || '%' OR coalesce(p."ownerRole", '') ILIKE '%' || q.q || '%')

    UNION ALL

    SELECT
      'task'::text AS entity_type,
      t.id,
      t.code,
      t.title,
      coalesce(t.owner, '') || ' · ' || coalesce(t.priority, 'P2') AS subtitle,
      '/programme/projets/' || t."projectId" AS route,
      t.status,
      (CASE WHEN t.code ILIKE '%' || q.q || '%' THEN 1.9 ELSE 0.95 END)::numeric AS rank
    FROM "PRG_project_tasks" t CROSS JOIN params q
    WHERE t.user_id = profil AND q.q <> '' AND t.status <> 'annule'
      AND (t.code ILIKE '%' || q.q || '%' OR t.title ILIKE '%' || q.q || '%' OR coalesce(t.notes, '') ILIKE '%' || q.q || '%')

    UNION ALL

    SELECT
      'deliverable'::text AS entity_type,
      d.id,
      d.code,
      d.title,
      coalesce(d."deliverableType", '') || ' · ' || coalesce(d."maturityStage", '') AS subtitle,
      '/programme/gouvernance' AS route,
      d."maturityStage" AS status,
      (CASE WHEN d.code ILIKE '%' || q.q || '%' THEN 1.85 ELSE 0.9 END)::numeric AS rank
    FROM "PRG_deliverables" d CROSS JOIN params q
    WHERE d.user_id = profil AND q.q <> ''
      AND (d.code ILIKE '%' || q.q || '%' OR d.title ILIKE '%' || q.q || '%')

    UNION ALL

    SELECT
      'risk'::text AS entity_type,
      r.id,
      r.code,
      r.title,
      coalesce(r.category, '') || ' · P' || coalesce(r.probability, 1)::text || '×I' || coalesce(r.impact, 1)::text AS subtitle,
      '/programme/gouvernance' AS route,
      r.status,
      (CASE WHEN r.code ILIKE '%' || q.q || '%' THEN 1.8 ELSE 0.85 END)::numeric AS rank
    FROM "PRG_risks" r CROSS JOIN params q
    WHERE r.user_id = profil AND q.q <> ''
      AND (r.code ILIKE '%' || q.q || '%' OR r.title ILIKE '%' || q.q || '%' OR coalesce(r."mitigationPlan", '') ILIKE '%' || q.q || '%')

    UNION ALL

    SELECT
      'ticket'::text AS entity_type,
      tk.id,
      tk.code,
      tk.title,
      coalesce(tk.severity, 'P2') || ' · ' || coalesce(tk.component, '') AS subtitle,
      '/programme/tickets' AS route,
      tk.status,
      (CASE WHEN tk.code ILIKE '%' || q.q || '%' THEN 2.1 ELSE 1.1 END)::numeric AS rank
    FROM "Operations"."EP_TCK_tickets" tk CROSS JOIN params q
    WHERE tk.user_id = profil AND q.q <> ''
      AND (tk.code ILIKE '%' || q.q || '%' OR tk.title ILIKE '%' || q.q || '%' OR coalesce(tk.description, '') ILIKE '%' || q.q || '%' OR coalesce(tk.component, '') ILIKE '%' || q.q || '%')

    UNION ALL

    SELECT
      'kb'::text AS entity_type,
      a.id,
      a.code,
      a.title,
      coalesce(a.category, '') || ' · ' || left(coalesce(a.summary, ''), 80) AS subtitle,
      '/programme/kb' AS route,
      a.status,
      round((
        1.0
        + coalesce(ts_rank_cd(to_tsvector('french', coalesce(a.title, '') || ' ' || coalesce(a.summary, '') || ' ' || coalesce(a.content, '')), q.tsq), 0)::numeric
        + CASE WHEN a.code ILIKE '%' || q.q || '%' THEN 1.0 ELSE 0 END
      ), 4) AS rank
    FROM "PRG_kb_articles" a CROSS JOIN params q
    WHERE a.user_id = profil AND q.q <> ''
      AND (
        to_tsvector('french', coalesce(a.title, '') || ' ' || coalesce(a.summary, '') || ' ' || coalesce(a.content, '')) @@ q.tsq
        OR a.code ILIKE '%' || q.q || '%'
        OR a.title ILIKE '%' || q.q || '%'
        OR a.summary ILIKE '%' || q.q || '%'
        OR array_to_string(coalesce(a.tags, ARRAY[]::text[]), ' ') ILIKE '%' || q.q || '%'
      )

    UNION ALL

    SELECT
      'tool'::text AS entity_type,
      tl.id,
      tl.code,
      tl.title,
      coalesce(tl."familyCode", tl.categorie) || ' · ' || coalesce(tl."routePath", '') AS subtitle,
      coalesce(tl."routePath", '/programme/portail') AS route,
      tl.status,
      (CASE WHEN tl.code ILIKE '%' || q.q || '%' THEN 2.0 ELSE 1.0 END)::numeric AS rank
    FROM "Operations"."EP_OUT_tools" tl CROSS JOIN params q
    WHERE tl.user_id = profil AND q.q <> ''
      AND (tl.code ILIKE '%' || q.q || '%' OR tl.title ILIKE '%' || q.q || '%' OR coalesce(tl.description, '') ILIKE '%' || q.q || '%')
  )
  SELECT
    c.entity_type AS "entityType",
    c.id,
    c.code,
    c.title,
    c.subtitle,
    c.route,
    c.status,
    c.rank
  FROM candidats c
  ORDER BY c.rank DESC, c.code ASC
  LIMIT (SELECT lim FROM params)
$$;

-- 11. Journal d'audit chronologique par projet (`M_objet_meta` + `M_journal`, `ops-gouvernance`, FP-02.A06).
CREATE OR REPLACE FUNCTION "FUNC_PRG_projet_audit"(
  profil text,
  projet_id text,
  limite integer DEFAULT 50
)
RETURNS TABLE (
  "entityType" text,
  "objectId" text,
  "objectCode" text,
  "objectTitle" text,
  action text,
  command text,
  "occurredAt" text,
  revision integer
) LANGUAGE sql STABLE AS $$
  WITH objets AS (
    SELECT 'project'::text AS etype, 'PRG_projects'::text AS tname, p.id, p.code, p.title, coalesce(p.revision, 1)::integer AS rev
    FROM "PRG_projects" p
    WHERE p.user_id = profil AND p.id = projet_id

    UNION ALL

    SELECT 'task'::text, 'PRG_project_tasks'::text, t.id, t.code, t.title, coalesce(t.revision, 1)::integer
    FROM "PRG_project_tasks" t
    WHERE t.user_id = profil AND t."projectId" = projet_id

    UNION ALL

    SELECT 'deliverable'::text, 'PRG_deliverables'::text, d.id, d.code, d.title, coalesce(d.revision, 1)::integer
    FROM "PRG_deliverables" d
    WHERE d.user_id = profil AND d."projectId" = projet_id

    UNION ALL

    SELECT 'risk'::text, 'PRG_risks'::text, r.id, r.code, r.title, coalesce(r.revision, 1)::integer
    FROM "PRG_risks" r
    WHERE r.user_id = profil AND r."projectId" = projet_id

    UNION ALL

    SELECT 'evidence'::text, 'PRG_evidences'::text, e.id, coalesce(d.code, e.id), e.summary, coalesce(e.revision, 1)::integer
    FROM "PRG_evidences" e
    JOIN "PRG_deliverables" d ON d.user_id = profil AND d.id = e."deliverableId"
    WHERE e.user_id = profil AND d."projectId" = projet_id

    UNION ALL

    SELECT 'gap'::text, 'PRG_gaps'::text, g.id, coalesce(d.code, g.id), g.title, coalesce(g.revision, 1)::integer
    FROM "PRG_gaps" g
    JOIN "PRG_deliverables" d ON d.user_id = profil AND d.id = g."deliverableId"
    WHERE g.user_id = profil AND d."projectId" = projet_id
  ),
  traces AS (
    SELECT
      o.etype,
      o.id AS oid,
      o.code,
      o.title,
      'creation'::text AS act,
      coalesce(m.provenance ->> 'command', 'creation')::text AS cmd,
      coalesce(m.provenance ->> 'at', '')::text AS at_txt,
      1::integer AS rev
    FROM objets o
    JOIN "M_objet_meta" m
      ON m.table_name = o.tname
     AND m.object_id = o.id
     AND m.user_id = profil
    WHERE m.provenance IS NOT NULL

    UNION ALL

    SELECT
      o.etype,
      o.id AS oid,
      o.code,
      o.title,
      'modification'::text AS act,
      coalesce(m."lastChange" ->> 'command', 'modification')::text AS cmd,
      coalesce(m."lastChange" ->> 'at', '')::text AS at_txt,
      o.rev
    FROM objets o
    JOIN "M_objet_meta" m
      ON m.table_name = o.tname
     AND m.object_id = o.id
     AND m.user_id = profil
    WHERE m."lastChange" IS NOT NULL
      AND coalesce(m."lastChange" ->> 'at', '') <> coalesce(m.provenance ->> 'at', '')
  )
  SELECT
    t.etype AS "entityType",
    t.oid AS "objectId",
    t.code AS "objectCode",
    t.title AS "objectTitle",
    t.act AS action,
    t.cmd AS command,
    t.at_txt AS "occurredAt",
    t.rev AS revision
  FROM traces t
  ORDER BY t.at_txt DESC, t.oid ASC
  LIMIT LEAST(GREATEST(coalesce(limite, 50), 1), 200)
$$;

-- 12. Vue unifiée bidirectionnelle `EP_TCK_tickets` (TCK-*) ↔ `EP_INC_tickets` (INC-*) (`ops-tickets`, FP-07.A02).
CREATE OR REPLACE FUNCTION "FUNC_EP_TCK_incidents_unifies"(profil text)
RETURNS TABLE (
  "sourceTable" text,
  id text,
  code text,
  severity text,
  status text,
  title text,
  component text,
  "runbookCode" text,
  assignee text,
  "linkedTicketId" text,
  "linkedIncidentId" text,
  "linkedIncidentCode" text,
  "isSynced" boolean,
  "openedAt" timestamptz,
  "resolvedAt" timestamptz
) LANGUAGE sql STABLE AS $$
  SELECT
    'EP_TCK_tickets'::text AS "sourceTable",
    t.id,
    t.code,
    t.severity,
    t.status,
    t.title,
    t.component,
    coalesce(t."runbookCode", '')::text AS "runbookCode",
    coalesce(t.assignee, '')::text AS assignee,
    t.id AS "linkedTicketId",
    t."externalIncidentId" AS "linkedIncidentId",
    coalesce(t."externalIncidentCode", '')::text AS "linkedIncidentCode",
    (t."externalIncidentId" IS NOT NULL AND t."externalIncidentId" <> '') AS "isSynced",
    t."openedAt",
    t."resolvedAt"
  FROM "Operations"."EP_TCK_tickets" t
  WHERE t.user_id = profil

  UNION ALL

  SELECT
    'EP_INC_tickets'::text AS "sourceTable",
    i.id,
    i.code,
    i.severity,
    i.status,
    i.title,
    coalesce(i."runbookCode", 'incidents')::text AS component,
    coalesce(i."runbookCode", '')::text AS "runbookCode",
    ''::text AS assignee,
    t.id AS "linkedTicketId",
    i.id AS "linkedIncidentId",
    i.code AS "linkedIncidentCode",
    (t.id IS NOT NULL) AS "isSynced",
    i."openedAt",
    i."resolvedAt"
  FROM "Operations"."EP_INC_tickets" i
  LEFT JOIN "Operations"."EP_TCK_tickets" t
    ON t.user_id = profil
   AND t."externalIncidentId" = i.id
  WHERE i.user_id = profil

  ORDER BY "openedAt" DESC NULLS LAST, code ASC
$$;

-- 13. Clé de verrou consultatif PostgreSQL qualifiée par le schéma actif du Moteur #2 (`ops-mco`, FP-06.A01).
CREATE OR REPLACE FUNCTION "FUNC_EP_MCO_cle_verrou"(task_id text)
RETURNS TABLE (
  "lockKey" text,
  "schemaName" text
) LANGUAGE sql STABLE AS $$
  SELECT
    ('ops-mco:' || current_schema() || ':' || coalesce(task_id, ''))::text AS "lockKey",
    current_schema()::text AS "schemaName"
$$;

-- ===================================================================================================================
-- PIVOT 360° — Zone d'échange centrale des états, capacités et avancement des outils par famille (`ops-etats-outils`)
--   14. `FUNC_EP_OUT_pivot_360`          (`epOutPivot`,              EXP #11) : Consolidation 360° par outil ;
--   15. `FUNC_EP_OUT_avancement_familles` (`epOutAvancementFamilles`, EXP #12) : Avancement, conformité & origine par famille ;
--   16. `FUNC_EP_OUT_matrice_croisee_n2`  (lecture directe SQL)                  : Liens détaillés multi-N2 par outil.
-- ===================================================================================================================

-- 14. Vue consolidée 360° par outil : relie la zone d'échange `EP_OUT_tool_states` + `EP_OUT_tool_capabilities` aux 4 autres N2
--     (`ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-savoir`) et calcule 100 % en SQL la santé consolidée, les écarts
--     Programme↔Outil, le respect SLO, la conformité architecture et le score de maturité opérationnelle.
CREATE OR REPLACE FUNCTION "FUNC_EP_OUT_pivot_360"(profil text, jour date)
RETURNS TABLE (
  id text,
  "toolCode" text,
  "toolTitle" text,
  "familyCode" text,
  "subFamily" text,
  "toolRole" text,
  "routePath" text,
  "chubPrefix" text,
  "schemaName" text,
  "contractVersion" text,
  "dataOrigin" text,
  "simulatedScenario" text,
  "n2ProviderModuleId" text,
  "n2ProviderConnected" boolean,
  "contractCompletenessPct" integer,
  "toolVersion" text,
  "reportedVersion" text,
  "targetVersion" text,
  "programId" text,
  "projectId" text,
  "projectCode" text,
  "projectStatus" text,
  "deliverableId" text,
  "deliverableCode" text,
  "deliverableMaturity" text,
  "streamCode" text,
  "ownerRole" text,
  "targetMaturity" text,
  "currentMaturity" text,
  "lifecyclePhase" text,
  "progressPct" integer,
  "reportedProgressPct" integer,
  "effectiveProgressPct" integer,
  "plannedFeaturesCount" integer,
  "completedFeaturesCount" integer,
  "capabilitiesTotal" integer,
  "capabilitiesOperational" integer,
  "capabilitiesInProgress" integer,
  "capabilitiesBlocked" integer,
  "capabilitiesVerified" integer,
  "capabilitiesRealCount" integer,
  "capabilitiesSimulatedCount" integer,
  "nextMilestone" text,
  "nextMilestoneDate" date,
  "chubCompliancePct" integer,
  "sqlCompliancePct" integer,
  "testCoveragePct" integer,
  "qualityComplianceAvgPct" integer,
  "docSyncStatus" text,
  "securityAuditStatus" text,
  "isolationStatus" text,
  "ciPipelineStatus" text,
  "operationalStatus" text,
  "declaredHealthStatus" text,
  "consolidatedHealth" text,
  "healthSummary" text,
  "availabilityPct" double precision,
  "sloTargetPct" double precision,
  "errorBudgetRemainingPct" double precision,
  "sloBreached" boolean,
  "latencyP95Ms" integer,
  "errorRatePct" double precision,
  "activeInstancesCount" integer,
  "blockersCount" integer,
  "alertsCount" integer,
  "openTicketsCount" integer,
  "openCriticalTicketsCount" integer,
  "openIncidentsCount" integer,
  "mcoTasksActiveCount" integer,
  "mcoOverdueCount" integer,
  "mcoFailedCount" integer,
  "mcoRunsOkCount" integer,
  "mcoRunsTotalCount" integer,
  "kbArticlesCount" integer,
  "kbPublishedCount" integer,
  "attachmentsCount" integer,
  "projectTasksTotal" integer,
  "projectTasksDone" integer,
  "projectTasksBlocked" integer,
  "openRisksCount" integer,
  "criticalRisksCount" integer,
  "openGapsCount" integer,
  "blockingGapsCount" integer,
  "evidencesPassedCount" integer,
  "promotionChecksPassed" integer,
  "hasEnvelope" boolean,
  "portalSynced" boolean,
  "portalSpecShaStatus" text,
  "exchangeCount" integer,
  "syncDirection" text,
  "hasDiscrepancy" boolean,
  "discrepancyReason" text,
  "isStale" boolean,
  "readinessScorePct" integer,
  "lastEventNature" text,
  "lastEventAt" timestamptz,
  "lastHeartbeatAt" timestamptz,
  "programUpdatedAt" timestamptz
) LANGUAGE sql STABLE AS $$
  WITH base AS (
    SELECT
      ts.*,
      p.id AS resolved_project_id,
      coalesce(p.code, ts."projectCode", '')::text AS resolved_project_code,
      coalesce(p.status, '')::text AS resolved_project_status,
      (coalesce(p."envelopeId", '') <> '') AS has_env,
      d.id AS resolved_deliverable_id,
      coalesce(d.code, ts."deliverableCode", '')::text AS resolved_deliverable_code,
      coalesce(d."maturityStage", '')::text AS resolved_deliverable_maturity,
      (tl.id IS NOT NULL) AS portal_synced,
      coalesce(tl."specShaStatus", 'inconnu')::text AS portal_sha_status,
      coalesce(array_length(ts.blockers, 1), 0)::integer AS blockers_cnt,
      -- Capacités détaillées (`EP_OUT_tool_capabilities`)
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_OUT_tool_capabilities" cap
        WHERE cap.user_id = profil AND cap."toolStateId" = ts.id AND cap.status <> 'deprecie'
      ), 0) AS cap_total,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_OUT_tool_capabilities" cap
        WHERE cap.user_id = profil AND cap."toolStateId" = ts.id AND cap.status = 'operationnel'
      ), 0) AS cap_op,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_OUT_tool_capabilities" cap
        WHERE cap.user_id = profil AND cap."toolStateId" = ts.id AND cap.status IN ('en_cours', 'pret_test')
      ), 0) AS cap_wip,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_OUT_tool_capabilities" cap
        WHERE cap.user_id = profil AND cap."toolStateId" = ts.id AND cap.status IN ('bloque', 'degrade')
      ), 0) AS cap_blk,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_OUT_tool_capabilities" cap
        WHERE cap.user_id = profil AND cap."toolStateId" = ts.id AND cap."verifiedByEvidence" IS TRUE
      ), 0) AS cap_verif,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_OUT_tool_capabilities" cap
        WHERE cap.user_id = profil AND cap."toolStateId" = ts.id AND cap."dataOrigin" = 'reel'
      ), 0) AS cap_real,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_OUT_tool_capabilities" cap
        WHERE cap.user_id = profil AND cap."toolStateId" = ts.id AND cap."dataOrigin" = 'simule'
      ), 0) AS cap_sim,
      (
        SELECT round(avg(coalesce(cap."progressPct", 0)))::integer
        FROM "Operations"."EP_OUT_tool_capabilities" cap
        WHERE cap.user_id = profil AND cap."toolStateId" = ts.id AND cap.status <> 'deprecie'
      ) AS cap_avg_pct,
      -- Tickets ouverts & critiques (ops-tickets)
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_TCK_tickets" tk
        WHERE tk.user_id = profil
          AND tk.status IN ('nouveau', 'qualifie', 'en_cours')
          AND (
            lower(coalesce(tk."sourceToolCode", '')) = lower(ts."toolCode")
            OR lower(coalesce(tk.component, '')) = lower(ts."toolCode")
          )
      ), 0) AS tk_open,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_TCK_tickets" tk
        WHERE tk.user_id = profil
          AND tk.status IN ('nouveau', 'qualifie', 'en_cours')
          AND tk.severity IN ('P1', 'P2')
          AND (
            lower(coalesce(tk."sourceToolCode", '')) = lower(ts."toolCode")
            OR lower(coalesce(tk.component, '')) = lower(ts."toolCode")
          )
      ), 0) AS tk_crit,
      -- Incidents ouverts (EP_INC_tickets)
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_INC_tickets" inc
        WHERE inc.user_id = profil
          AND inc.status NOT IN ('resolu', 'clos')
          AND (
            lower(coalesce(inc.title, '')) LIKE '%' || lower(ts."toolCode") || '%'
            OR lower(coalesce(inc."runbookCode", '')) = lower(ts."toolCode")
          )
      ), 0) AS inc_open,
      -- Tâches & exécutions MCO (ops-mco)
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_tasks" mt
        WHERE mt.user_id = profil
          AND mt.status = 'active'
          AND lower(coalesce(mt."sourceToolCode", '')) = lower(ts."toolCode")
      ), 0) AS mco_active,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_tasks" mt
        WHERE mt.user_id = profil
          AND mt.status = 'active'
          AND mt."nextDueAt" IS NOT NULL
          AND mt."nextDueAt" < jour
          AND lower(coalesce(mt."sourceToolCode", '')) = lower(ts."toolCode")
      ), 0) AS mco_overdue,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_tasks" mt
        WHERE mt.user_id = profil
          AND mt.status = 'active'
          AND mt."lastOutcome" = 'fail'
          AND lower(coalesce(mt."sourceToolCode", '')) = lower(ts."toolCode")
      ), 0) AS mco_failed,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_runs" mr
        JOIN "Operations"."EP_MCO_tasks" mt ON mt.user_id = profil AND mt.id = mr."taskId"
        WHERE mr.user_id = profil
          AND lower(coalesce(mt."sourceToolCode", '')) = lower(ts."toolCode")
      ), 0) AS mco_runs_total,
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_MCO_runs" mr
        JOIN "Operations"."EP_MCO_tasks" mt ON mt.user_id = profil AND mt.id = mr."taskId"
        WHERE mr.user_id = profil
          AND mr.outcome = 'ok'
          AND lower(coalesce(mt."sourceToolCode", '')) = lower(ts."toolCode")
      ), 0) AS mco_runs_ok,
      -- Savoir : KB & pièces jointes (ops-savoir)
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_kb_articles" kb
        WHERE kb.user_id = profil
          AND lower(coalesce(kb."sourceToolCode", '')) = lower(ts."toolCode")
      ), 0) AS kb_total,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_kb_articles" kb
        WHERE kb.user_id = profil
          AND kb.status = 'publie'
          AND lower(coalesce(kb."sourceToolCode", '')) = lower(ts."toolCode")
      ), 0) AS kb_pub,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_attachments" att
        WHERE att.user_id = profil
          AND att.status <> 'supprime'
          AND att."entityType" = 'tool'
          AND (att."entityId" = ts.id OR lower(att."entityId") = lower(ts."toolCode"))
      ), 0) AS att_cnt,
      -- Gouvernance : tâches, risques, lacunes, preuves, porte 8/8 (ops-gouvernance)
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_project_tasks" pt
        WHERE pt.user_id = profil
          AND p.id IS NOT NULL
          AND pt."projectId" = p.id
          AND pt.status <> 'annule'
      ), 0) AS ptasks_total,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_project_tasks" pt
        WHERE pt.user_id = profil
          AND p.id IS NOT NULL
          AND pt."projectId" = p.id
          AND pt.status = 'termine'
      ), 0) AS ptasks_done,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_project_tasks" pt
        WHERE pt.user_id = profil
          AND p.id IS NOT NULL
          AND pt."projectId" = p.id
          AND pt.status = 'bloque'
      ), 0) AS ptasks_blocked,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_risks" rk
        WHERE rk.user_id = profil
          AND p.id IS NOT NULL
          AND rk."projectId" = p.id
          AND rk.status <> 'clos'
      ), 0) AS risks_open,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_risks" rk
        WHERE rk.user_id = profil
          AND p.id IS NOT NULL
          AND rk."projectId" = p.id
          AND rk.status <> 'clos'
          AND (coalesce(rk."residualProbability", rk.probability) * coalesce(rk."residualImpact", rk.impact)) >= 15
      ), 0) AS risks_crit,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_gaps" gp
        WHERE gp.user_id = profil
          AND gp.status <> 'resolu'
          AND (
            (d.id IS NOT NULL AND gp."deliverableId" = d.id)
            OR lower(coalesce(gp.title, '')) LIKE '%' || lower(ts."toolCode") || '%'
          )
      ), 0) AS gaps_open,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_gaps" gp
        WHERE gp.user_id = profil
          AND gp.status <> 'resolu'
          AND gp.severity = 'bloquant'
          AND (
            (d.id IS NOT NULL AND gp."deliverableId" = d.id)
            OR lower(coalesce(gp.title, '')) LIKE '%' || lower(ts."toolCode") || '%'
          )
      ), 0) AS gaps_blocking,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_evidences" ev
        WHERE ev.user_id = profil
          AND d.id IS NOT NULL
          AND ev."deliverableId" = d.id
          AND ev.result = 'pass'
      ), 0) AS ev_passed,
      coalesce((
        SELECT count(*)::integer
        FROM "PRG_promotion_checks" pc
        WHERE pc.user_id = profil
          AND d.id IS NOT NULL
          AND pc."deliverableId" = d.id
          AND pc.passed IS TRUE
      ), 0) AS promo_passed,
      -- Historique d'échange
      coalesce((
        SELECT count(*)::integer
        FROM "Operations"."EP_OUT_tool_state_history" hist
        WHERE hist.user_id = profil
          AND hist."toolStateId" = ts.id
      ), 0) AS exch_cnt
    FROM "Operations"."EP_OUT_tool_states" ts
    LEFT JOIN "PRG_projects" p
      ON p.user_id = profil
     AND (
       (coalesce(ts."projectId", '') <> '' AND p.id = ts."projectId")
       OR (coalesce(ts."projectId", '') = '' AND coalesce(ts."projectCode", '') <> '' AND lower(p.code) = lower(ts."projectCode"))
     )
    LEFT JOIN "PRG_deliverables" d
      ON d.user_id = profil
     AND (
       (coalesce(ts."deliverableId", '') <> '' AND d.id = ts."deliverableId")
       OR (coalesce(ts."deliverableId", '') = '' AND coalesce(ts."deliverableCode", '') <> '' AND lower(d.code) = lower(ts."deliverableCode"))
     )
    LEFT JOIN "Operations"."EP_OUT_tools" tl
      ON tl.user_id = profil
     AND lower(tl.code) = lower(ts."toolCode")
    WHERE ts.user_id = profil
  ),
  calc AS (
    SELECT
      b.*,
      greatest(coalesce(b."plannedFeaturesCount", 0), b.cap_total)::integer AS eff_planned,
      greatest(coalesce(b."completedFeaturesCount", 0), b.cap_op)::integer AS eff_completed,
      CASE
        WHEN b.cap_total > 0 AND b.cap_avg_pct IS NOT NULL
          THEN LEAST(100, GREATEST(0, b.cap_avg_pct))
        WHEN coalesce(b."plannedFeaturesCount", 0) > 0
          THEN LEAST(100, GREATEST(0, round((coalesce(b."completedFeaturesCount", 0)::numeric / b."plannedFeaturesCount"::numeric) * 100)::integer))
        WHEN b."reportedProgressPct" IS NOT NULL AND b."progressPct" IS NOT NULL
          THEN round(((b."progressPct" + b."reportedProgressPct")::numeric) / 2.0)::integer
        ELSE coalesce(b."progressPct", b."reportedProgressPct", 0)::integer
      END AS eff_progress,
      round((
        coalesce(b."chubCompliancePct", 0)::numeric
        + coalesce(b."sqlCompliancePct", 0)::numeric
        + coalesce(b."testCoveragePct", 0)::numeric
      ) / 3.0)::integer AS qual_avg,
      (
        (b."availabilityPct" IS NOT NULL AND b."sloTargetPct" IS NOT NULL AND b."availabilityPct" < b."sloTargetPct")
        OR (b."errorBudgetRemainingPct" IS NOT NULL AND b."errorBudgetRemainingPct" <= 0)
      ) AS slo_breach_flag,
      (
        coalesce(b."hasDiscrepancy", false)
        OR (coalesce(b."reportedVersion", '') <> '' AND coalesce(b."toolVersion", '') <> '' AND b."reportedVersion" <> b."toolVersion")
        OR (b."reportedProgressPct" IS NOT NULL AND b."progressPct" IS NOT NULL AND abs(b."progressPct" - b."reportedProgressPct") >= 15)
        OR (b."lifecyclePhase" = 'operationnel' AND b."operationalStatus" IN ('bloque', 'hors_ligne'))
        OR (coalesce(b."healthStatus", 'unknown') = 'ok' AND (b.tk_crit > 0 OR b.mco_failed > 0))
      ) AS drift_flag,
      CASE
        WHEN coalesce(b."reportedVersion", '') <> '' AND coalesce(b."toolVersion", '') <> '' AND b."reportedVersion" <> b."toolVersion"
          THEN 'Version remontée (' || b."reportedVersion" || ') ≠ version attendue (' || b."toolVersion" || ')'
        WHEN b."reportedProgressPct" IS NOT NULL AND b."progressPct" IS NOT NULL AND abs(b."progressPct" - b."reportedProgressPct") >= 15
          THEN 'Écart avancement Programme (' || b."progressPct"::text || '%) vs Outil (' || b."reportedProgressPct"::text || '%)'
        WHEN b."lifecyclePhase" = 'operationnel' AND b."operationalStatus" IN ('bloque', 'hors_ligne')
          THEN 'Outil déclaré opérationnel mais statut outil = ' || b."operationalStatus"
        WHEN coalesce(b."healthStatus", 'unknown') = 'ok' AND (b.tk_crit > 0 OR b.mco_failed > 0)
          THEN 'Santé outil ok contredite par ' || (b.tk_crit + b.mco_failed)::text || ' anomalie(s) critique(s) N2'
        ELSE coalesce(b."discrepancyNote", '')
      END AS drift_reason,
      (
        b."lifecyclePhase" IN ('operationnel', 'maintenance')
        AND (b."lastHeartbeatAt" IS NULL OR b."lastHeartbeatAt"::date < (jour - 7))
      ) AS stale_flag
    FROM base b
  )
  SELECT
    c.id,
    c."toolCode",
    c."toolTitle",
    c."familyCode",
    coalesce(c."subFamily", '')::text AS "subFamily",
    coalesce(c."toolRole", 'maintenance_deploiement')::text AS "toolRole",
    coalesce(c."routePath", '')::text AS "routePath",
    coalesce(c."chubPrefix", '')::text AS "chubPrefix",
    coalesce(c."schemaName", '')::text AS "schemaName",
    coalesce(c."contractVersion", 'RJSF-TOOL-EXCHANGE-1.0')::text AS "contractVersion",
    coalesce(c."dataOrigin", 'simule')::text AS "dataOrigin",
    coalesce(c."simulatedScenario", '')::text AS "simulatedScenario",
    coalesce(c."n2ProviderModuleId", '')::text AS "n2ProviderModuleId",
    coalesce(c."n2ProviderConnected", false) AS "n2ProviderConnected",
    coalesce(c."contractCompletenessPct", 0)::integer AS "contractCompletenessPct",
    coalesce(c."toolVersion", '')::text AS "toolVersion",
    coalesce(c."reportedVersion", '')::text AS "reportedVersion",
    coalesce(c."targetVersion", '')::text AS "targetVersion",
    coalesce(c."programId", '')::text AS "programId",
    coalesce(c.resolved_project_id, '')::text AS "projectId",
    c.resolved_project_code AS "projectCode",
    c.resolved_project_status AS "projectStatus",
    coalesce(c.resolved_deliverable_id, '')::text AS "deliverableId",
    c.resolved_deliverable_code AS "deliverableCode",
    c.resolved_deliverable_maturity AS "deliverableMaturity",
    coalesce(c."streamCode", '')::text AS "streamCode",
    coalesce(c."ownerRole", '')::text AS "ownerRole",
    coalesce(c."targetMaturity", 'L3_operationnel')::text AS "targetMaturity",
    coalesce(c."currentMaturity", 'L0_concept')::text AS "currentMaturity",
    c."lifecyclePhase",
    coalesce(c."progressPct", 0)::integer AS "progressPct",
    coalesce(c."reportedProgressPct", coalesce(c."progressPct", 0))::integer AS "reportedProgressPct",
    c.eff_progress AS "effectiveProgressPct",
    c.eff_planned AS "plannedFeaturesCount",
    c.eff_completed AS "completedFeaturesCount",
    c.cap_total AS "capabilitiesTotal",
    c.cap_op AS "capabilitiesOperational",
    c.cap_wip AS "capabilitiesInProgress",
    c.cap_blk AS "capabilitiesBlocked",
    c.cap_verif AS "capabilitiesVerified",
    c.cap_real AS "capabilitiesRealCount",
    c.cap_sim AS "capabilitiesSimulatedCount",
    coalesce(c."nextMilestone", '')::text AS "nextMilestone",
    c."nextMilestoneDate",
    coalesce(c."chubCompliancePct", 0)::integer AS "chubCompliancePct",
    coalesce(c."sqlCompliancePct", 0)::integer AS "sqlCompliancePct",
    coalesce(c."testCoveragePct", 0)::integer AS "testCoveragePct",
    c.qual_avg AS "qualityComplianceAvgPct",
    coalesce(c."docSyncStatus", 'inconnu')::text AS "docSyncStatus",
    coalesce(c."securityAuditStatus", 'inconnu')::text AS "securityAuditStatus",
    coalesce(c."isolationStatus", 'inconnu')::text AS "isolationStatus",
    coalesce(c."ciPipelineStatus", 'inconnu')::text AS "ciPipelineStatus",
    coalesce(c."operationalStatus", 'inconnu')::text AS "operationalStatus",
    coalesce(c."healthStatus", 'unknown')::text AS "declaredHealthStatus",
    CASE
      WHEN coalesce(c."healthStatus", 'unknown') = 'crit'
        OR c."operationalStatus" IN ('bloque', 'hors_ligne')
        OR c.tk_crit > 0
        OR c.mco_failed > 0
        OR c.gaps_blocking > 0
        OR c.blockers_cnt > 0
        OR c.cap_blk > 0
        OR coalesce(c."securityAuditStatus", 'inconnu') = 'non_conforme'
        OR coalesce(c."ciPipelineStatus", 'inconnu') = 'rouge' THEN 'crit'
      WHEN coalesce(c."healthStatus", 'unknown') = 'warn'
        OR c."operationalStatus" = 'degrade'
        OR c.slo_breach_flag
        OR c.tk_open > 0
        OR c.inc_open > 0
        OR c.mco_overdue > 0
        OR c.risks_crit > 0
        OR c.ptasks_blocked > 0
        OR c.drift_flag THEN 'warn'
      WHEN coalesce(c."healthStatus", 'unknown') = 'ok'
        OR c."operationalStatus" = 'nominal'
        OR c."lifecyclePhase" = 'operationnel' THEN 'ok'
      ELSE 'unknown'
    END AS "consolidatedHealth",
    CASE
      WHEN length(trim(coalesce(c."healthSummary", ''))) > 0 THEN c."healthSummary"
      WHEN c.blockers_cnt > 0 THEN c.blockers_cnt::text || ' blocage(s) déclaré(s) par l’outil'
      WHEN c.tk_crit > 0 THEN c.tk_crit::text || ' ticket(s) P1/P2 ouvert(s)'
      WHEN c.mco_failed > 0 THEN c.mco_failed::text || ' tâche(s) MCO en échec'
      WHEN c.gaps_blocking > 0 THEN c.gaps_blocking::text || ' lacune(s) bloquante(s)'
      WHEN c.slo_breach_flag THEN 'Dépassement SLO / budget d’erreur épuisé'
      WHEN c.drift_flag THEN c.drift_reason
      ELSE 'Nominal'
    END AS "healthSummary",
    coalesce(c."availabilityPct", 0)::double precision AS "availabilityPct",
    coalesce(c."sloTargetPct", 99.9)::double precision AS "sloTargetPct",
    coalesce(c."errorBudgetRemainingPct", 100)::double precision AS "errorBudgetRemainingPct",
    c.slo_breach_flag AS "sloBreached",
    coalesce(c."latencyP95Ms", 0)::integer AS "latencyP95Ms",
    coalesce(c."errorRatePct", 0)::double precision AS "errorRatePct",
    coalesce(c."activeInstancesCount", 0)::integer AS "activeInstancesCount",
    c.blockers_cnt AS "blockersCount",
    greatest(coalesce(c."alertsCount", 0), c.tk_crit)::integer AS "alertsCount",
    c.tk_open AS "openTicketsCount",
    c.tk_crit AS "openCriticalTicketsCount",
    c.inc_open AS "openIncidentsCount",
    c.mco_active AS "mcoTasksActiveCount",
    c.mco_overdue AS "mcoOverdueCount",
    c.mco_failed AS "mcoFailedCount",
    c.mco_runs_ok AS "mcoRunsOkCount",
    c.mco_runs_total AS "mcoRunsTotalCount",
    c.kb_total AS "kbArticlesCount",
    c.kb_pub AS "kbPublishedCount",
    c.att_cnt AS "attachmentsCount",
    c.ptasks_total AS "projectTasksTotal",
    c.ptasks_done AS "projectTasksDone",
    c.ptasks_blocked AS "projectTasksBlocked",
    c.risks_open AS "openRisksCount",
    c.risks_crit AS "criticalRisksCount",
    c.gaps_open AS "openGapsCount",
    c.gaps_blocking AS "blockingGapsCount",
    c.ev_passed AS "evidencesPassedCount",
    c.promo_passed AS "promotionChecksPassed",
    c.has_env AS "hasEnvelope",
    c.portal_synced AS "portalSynced",
    c.portal_sha_status AS "portalSpecShaStatus",
    c.exch_cnt AS "exchangeCount",
    coalesce(c."syncDirection", 'programme')::text AS "syncDirection",
    c.drift_flag AS "hasDiscrepancy",
    c.drift_reason AS "discrepancyReason",
    c.stale_flag AS "isStale",
    LEAST(100, GREATEST(0, (
      round(c.eff_progress * 0.40)::integer
      + round(c.qual_avg * 0.15)::integer
      + round(coalesce(c."contractCompletenessPct", 0) * 0.10)::integer
      + CASE c."currentMaturity"
          WHEN 'L4_eprouve_officiel' THEN 20
          WHEN 'L3_operationnel' THEN 15
          WHEN 'L2_prototype' THEN 10
          WHEN 'L1_specifie' THEN 5
          ELSE 0
        END
      + CASE WHEN c.ev_passed > 0 OR c.cap_verif > 0 THEN 10 ELSE 0 END
      + CASE WHEN c.portal_synced THEN 5 ELSE 0 END
      - CASE WHEN c.gaps_blocking > 0 THEN 15 ELSE 0 END
      - CASE WHEN c.tk_crit > 0 THEN 15 ELSE 0 END
      - CASE WHEN c.blockers_cnt > 0 THEN 15 ELSE 0 END
      - CASE WHEN c.slo_breach_flag THEN 10 ELSE 0 END
    )))::integer AS "readinessScorePct",
    coalesce(c."lastEventNature", '')::text AS "lastEventNature",
    c."lastEventAt",
    c."lastHeartbeatAt",
    c."programUpdatedAt"
  FROM calc c
  ORDER BY
    CASE c."familyCode"
      WHEN 'pilotage_programme' THEN 0
      WHEN 'maintenance' THEN 1
      WHEN 'mco' THEN 2
      WHEN 'supervision' THEN 3
      WHEN 'metier' THEN 4
      ELSE 9
    END,
    c."toolCode"
$$;
CALL "M_PROC_declarer_procedure"('EP', 'OUT_pivot_360', 11, 'ops-n2-moteur2.sql', 'epOutPivot');

-- 15. Consolidation d'avancement, conformité, SLO & provenance (`simule` vs `reel`) par famille d'outils (+ ligne globale `id = 'global'`).
CREATE OR REPLACE FUNCTION "FUNC_EP_OUT_avancement_familles"(profil text, jour date)
RETURNS TABLE (
  id text,
  "familyCode" text,
  "familyOrder" integer,
  "toolsTotal" integer,
  "toolsOperational" integer,
  "toolsInProgress" integer,
  "toolsNotStarted" integer,
  "toolsBlocked" integer,
  "toolsWithDiscrepancy" integer,
  "toolsStale" integer,
  "toolsReal" integer,
  "toolsSimulated" integer,
  "toolsMixed" integer,
  "toolsProviderConnected" integer,
  "sloBreachedToolsCount" integer,
  "avgProgressPct" integer,
  "weightedFeaturesPct" integer,
  "avgReadinessPct" integer,
  "avgCompliancePct" integer,
  "avgContractCompletenessPct" integer,
  "avgAvailabilityPct" double precision,
  "featuresPlannedTotal" integer,
  "featuresCompletedTotal" integer,
  "capabilitiesTotal" integer,
  "capabilitiesOperational" integer,
  "healthOkCount" integer,
  "healthWarnCount" integer,
  "healthCritCount" integer,
  "healthUnknownCount" integer,
  "openTicketsTotal" integer,
  "openCriticalTicketsTotal" integer,
  "openRisksTotal" integer,
  "criticalRisksTotal" integer,
  "openGapsTotal" integer,
  "blockingGapsTotal" integer,
  "mcoTasksActiveTotal" integer,
  "mcoFailedTotal" integer,
  "kbArticlesTotal" integer,
  "evidencesPassedTotal" integer,
  "familyHealth" text,
  "lastExchangeAt" timestamptz
) LANGUAGE sql STABLE AS $$
  WITH familles(code, ordre) AS (
    VALUES
      ('pilotage_programme'::text, 0::integer),
      ('maintenance'::text, 1::integer),
      ('mco'::text, 2::integer),
      ('supervision'::text, 3::integer),
      ('metier'::text, 4::integer)
  ),
  piv AS (
    SELECT * FROM "FUNC_EP_OUT_pivot_360"(profil, jour)
  ),
  par_famille AS (
    SELECT
      f.code AS id,
      f.code AS "familyCode",
      f.ordre AS "familyOrder",
      count(p.id)::integer AS "toolsTotal",
      count(p.id) FILTER (WHERE p."lifecyclePhase" IN ('operationnel', 'maintenance'))::integer AS "toolsOperational",
      count(p.id) FILTER (WHERE p."lifecyclePhase" IN ('conception', 'developpement', 'integration', 'qualification'))::integer AS "toolsInProgress",
      count(p.id) FILTER (WHERE p."lifecyclePhase" = 'non_demarre')::integer AS "toolsNotStarted",
      count(p.id) FILTER (WHERE p."operationalStatus" = 'bloque' OR p."blockersCount" > 0)::integer AS "toolsBlocked",
      count(p.id) FILTER (WHERE p."hasDiscrepancy")::integer AS "toolsWithDiscrepancy",
      count(p.id) FILTER (WHERE p."isStale")::integer AS "toolsStale",
      count(p.id) FILTER (WHERE p."dataOrigin" = 'reel')::integer AS "toolsReal",
      count(p.id) FILTER (WHERE p."dataOrigin" = 'simule')::integer AS "toolsSimulated",
      count(p.id) FILTER (WHERE p."dataOrigin" = 'mixte')::integer AS "toolsMixed",
      count(p.id) FILTER (WHERE p."n2ProviderConnected")::integer AS "toolsProviderConnected",
      count(p.id) FILTER (WHERE p."sloBreached")::integer AS "sloBreachedToolsCount",
      coalesce(round(avg(p."effectiveProgressPct"))::integer, 0) AS "avgProgressPct",
      CASE
        WHEN coalesce(sum(p."plannedFeaturesCount"), 0) = 0 THEN coalesce(round(avg(p."effectiveProgressPct"))::integer, 0)
        ELSE LEAST(100, round((sum(p."completedFeaturesCount")::numeric / sum(p."plannedFeaturesCount")::numeric) * 100)::integer)
      END AS "weightedFeaturesPct",
      coalesce(round(avg(p."readinessScorePct"))::integer, 0) AS "avgReadinessPct",
      coalesce(round(avg(p."qualityComplianceAvgPct"))::integer, 0) AS "avgCompliancePct",
      coalesce(round(avg(p."contractCompletenessPct"))::integer, 0) AS "avgContractCompletenessPct",
      coalesce(round((avg(p."availabilityPct") FILTER (WHERE p."availabilityPct" > 0))::numeric, 2)::double precision, 0::double precision) AS "avgAvailabilityPct",
      coalesce(sum(p."plannedFeaturesCount")::integer, 0) AS "featuresPlannedTotal",
      coalesce(sum(p."completedFeaturesCount")::integer, 0) AS "featuresCompletedTotal",
      coalesce(sum(p."capabilitiesTotal")::integer, 0) AS "capabilitiesTotal",
      coalesce(sum(p."capabilitiesOperational")::integer, 0) AS "capabilitiesOperational",
      count(p.id) FILTER (WHERE p."consolidatedHealth" = 'ok')::integer AS "healthOkCount",
      count(p.id) FILTER (WHERE p."consolidatedHealth" = 'warn')::integer AS "healthWarnCount",
      count(p.id) FILTER (WHERE p."consolidatedHealth" = 'crit')::integer AS "healthCritCount",
      count(p.id) FILTER (WHERE p."consolidatedHealth" = 'unknown')::integer AS "healthUnknownCount",
      coalesce(sum(p."openTicketsCount")::integer, 0) AS "openTicketsTotal",
      coalesce(sum(p."openCriticalTicketsCount")::integer, 0) AS "openCriticalTicketsTotal",
      coalesce(sum(p."openRisksCount")::integer, 0) AS "openRisksTotal",
      coalesce(sum(p."criticalRisksCount")::integer, 0) AS "criticalRisksTotal",
      coalesce(sum(p."openGapsCount")::integer, 0) AS "openGapsTotal",
      coalesce(sum(p."blockingGapsCount")::integer, 0) AS "blockingGapsTotal",
      coalesce(sum(p."mcoTasksActiveCount")::integer, 0) AS "mcoTasksActiveTotal",
      coalesce(sum(p."mcoFailedCount")::integer, 0) AS "mcoFailedTotal",
      coalesce(sum(p."kbArticlesCount")::integer, 0) AS "kbArticlesTotal",
      coalesce(sum(p."evidencesPassedCount")::integer, 0) AS "evidencesPassedTotal",
      CASE
        WHEN count(p.id) = 0 THEN 'unknown'
        WHEN count(p.id) FILTER (WHERE p."consolidatedHealth" = 'crit') > 0 THEN 'crit'
        WHEN count(p.id) FILTER (WHERE p."consolidatedHealth" = 'warn') > 0 THEN 'warn'
        WHEN count(p.id) FILTER (WHERE p."consolidatedHealth" = 'ok') > 0 THEN 'ok'
        ELSE 'unknown'
      END AS "familyHealth",
      max(GREATEST(
        coalesce(p."lastHeartbeatAt", '-infinity'::timestamptz),
        coalesce(p."lastEventAt", '-infinity'::timestamptz),
        coalesce(p."programUpdatedAt", '-infinity'::timestamptz)
      )) FILTER (
        WHERE p."lastHeartbeatAt" IS NOT NULL OR p."lastEventAt" IS NOT NULL OR p."programUpdatedAt" IS NOT NULL
      ) AS "lastExchangeAt"
    FROM familles f
    LEFT JOIN piv p ON p."familyCode" = f.code
    GROUP BY f.code, f.ordre
  ),
  glob AS (
    SELECT
      'global'::text AS id,
      'global'::text AS "familyCode",
      -1::integer AS "familyOrder",
      count(p.id)::integer AS "toolsTotal",
      count(p.id) FILTER (WHERE p."lifecyclePhase" IN ('operationnel', 'maintenance'))::integer AS "toolsOperational",
      count(p.id) FILTER (WHERE p."lifecyclePhase" IN ('conception', 'developpement', 'integration', 'qualification'))::integer AS "toolsInProgress",
      count(p.id) FILTER (WHERE p."lifecyclePhase" = 'non_demarre')::integer AS "toolsNotStarted",
      count(p.id) FILTER (WHERE p."operationalStatus" = 'bloque' OR p."blockersCount" > 0)::integer AS "toolsBlocked",
      count(p.id) FILTER (WHERE p."hasDiscrepancy")::integer AS "toolsWithDiscrepancy",
      count(p.id) FILTER (WHERE p."isStale")::integer AS "toolsStale",
      count(p.id) FILTER (WHERE p."dataOrigin" = 'reel')::integer AS "toolsReal",
      count(p.id) FILTER (WHERE p."dataOrigin" = 'simule')::integer AS "toolsSimulated",
      count(p.id) FILTER (WHERE p."dataOrigin" = 'mixte')::integer AS "toolsMixed",
      count(p.id) FILTER (WHERE p."n2ProviderConnected")::integer AS "toolsProviderConnected",
      count(p.id) FILTER (WHERE p."sloBreached")::integer AS "sloBreachedToolsCount",
      coalesce(round(avg(p."effectiveProgressPct"))::integer, 0) AS "avgProgressPct",
      CASE
        WHEN coalesce(sum(p."plannedFeaturesCount"), 0) = 0 THEN coalesce(round(avg(p."effectiveProgressPct"))::integer, 0)
        ELSE LEAST(100, round((sum(p."completedFeaturesCount")::numeric / sum(p."plannedFeaturesCount")::numeric) * 100)::integer)
      END AS "weightedFeaturesPct",
      coalesce(round(avg(p."readinessScorePct"))::integer, 0) AS "avgReadinessPct",
      coalesce(round(avg(p."qualityComplianceAvgPct"))::integer, 0) AS "avgCompliancePct",
      coalesce(round(avg(p."contractCompletenessPct"))::integer, 0) AS "avgContractCompletenessPct",
      coalesce(round((avg(p."availabilityPct") FILTER (WHERE p."availabilityPct" > 0))::numeric, 2)::double precision, 0::double precision) AS "avgAvailabilityPct",
      coalesce(sum(p."plannedFeaturesCount")::integer, 0) AS "featuresPlannedTotal",
      coalesce(sum(p."completedFeaturesCount")::integer, 0) AS "featuresCompletedTotal",
      coalesce(sum(p."capabilitiesTotal")::integer, 0) AS "capabilitiesTotal",
      coalesce(sum(p."capabilitiesOperational")::integer, 0) AS "capabilitiesOperational",
      count(p.id) FILTER (WHERE p."consolidatedHealth" = 'ok')::integer AS "healthOkCount",
      count(p.id) FILTER (WHERE p."consolidatedHealth" = 'warn')::integer AS "healthWarnCount",
      count(p.id) FILTER (WHERE p."consolidatedHealth" = 'crit')::integer AS "healthCritCount",
      count(p.id) FILTER (WHERE p."consolidatedHealth" = 'unknown')::integer AS "healthUnknownCount",
      coalesce(sum(p."openTicketsCount")::integer, 0) AS "openTicketsTotal",
      coalesce(sum(p."openCriticalTicketsCount")::integer, 0) AS "openCriticalTicketsTotal",
      coalesce(sum(p."openRisksCount")::integer, 0) AS "openRisksTotal",
      coalesce(sum(p."criticalRisksCount")::integer, 0) AS "criticalRisksTotal",
      coalesce(sum(p."openGapsCount")::integer, 0) AS "openGapsTotal",
      coalesce(sum(p."blockingGapsCount")::integer, 0) AS "blockingGapsTotal",
      coalesce(sum(p."mcoTasksActiveCount")::integer, 0) AS "mcoTasksActiveTotal",
      coalesce(sum(p."mcoFailedCount")::integer, 0) AS "mcoFailedTotal",
      coalesce(sum(p."kbArticlesCount")::integer, 0) AS "kbArticlesTotal",
      coalesce(sum(p."evidencesPassedCount")::integer, 0) AS "evidencesPassedTotal",
      CASE
        WHEN count(p.id) = 0 THEN 'unknown'
        WHEN count(p.id) FILTER (WHERE p."consolidatedHealth" = 'crit') > 0 THEN 'crit'
        WHEN count(p.id) FILTER (WHERE p."consolidatedHealth" = 'warn') > 0 THEN 'warn'
        WHEN count(p.id) FILTER (WHERE p."consolidatedHealth" = 'ok') > 0 THEN 'ok'
        ELSE 'unknown'
      END AS "familyHealth",
      max(GREATEST(
        coalesce(p."lastHeartbeatAt", '-infinity'::timestamptz),
        coalesce(p."lastEventAt", '-infinity'::timestamptz),
        coalesce(p."programUpdatedAt", '-infinity'::timestamptz)
      )) FILTER (
        WHERE p."lastHeartbeatAt" IS NOT NULL OR p."lastEventAt" IS NOT NULL OR p."programUpdatedAt" IS NOT NULL
      ) AS "lastExchangeAt"
    FROM piv p
  )
  SELECT * FROM (
    SELECT * FROM glob
    UNION ALL
    SELECT * FROM par_famille
  ) u
  ORDER BY u."familyOrder"
$$;
CALL "M_PROC_declarer_procedure"('EP', 'OUT_avancement_familles', 12, 'ops-n2-moteur2.sql', 'epOutAvancementFamilles');

-- 16. Matrice croisée détaillée multi-N2 pour un outil donné (`ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-savoir`).
CREATE OR REPLACE FUNCTION "FUNC_EP_OUT_matrice_croisee_n2"(
  profil text,
  code_outil text,
  limite integer DEFAULT 60
)
RETURNS TABLE (
  "n2Domain" text,
  "entityType" text,
  id text,
  code text,
  title text,
  status text,
  severity text,
  "updatedAt" text
) LANGUAGE sql STABLE AS $$
  WITH cible AS (
    SELECT
      ts.id,
      ts."toolCode",
      coalesce(p.id, ts."projectId") AS proj_id,
      coalesce(d.id, ts."deliverableId") AS deliv_id
    FROM "Operations"."EP_OUT_tool_states" ts
    LEFT JOIN "PRG_projects" p
      ON p.user_id = profil
     AND ((coalesce(ts."projectId", '') <> '' AND p.id = ts."projectId")
       OR (coalesce(ts."projectCode", '') <> '' AND lower(p.code) = lower(ts."projectCode")))
    LEFT JOIN "PRG_deliverables" d
      ON d.user_id = profil
     AND ((coalesce(ts."deliverableId", '') <> '' AND d.id = ts."deliverableId")
       OR (coalesce(ts."deliverableCode", '') <> '' AND lower(d.code) = lower(ts."deliverableCode")))
    WHERE ts.user_id = profil
      AND (lower(ts."toolCode") = lower(code_outil) OR ts.id = code_outil)
    LIMIT 1
  ),
  liens AS (
    -- Gouvernance : projet, livrable, risques, lacunes
    SELECT 'ops-gouvernance'::text AS dom, 'project'::text AS etype, p.id, p.code, p.title, p.status, coalesce(p.priority, 'P2')::text AS sev, coalesce(p."dueDate"::text, '') AS upd
    FROM cible c JOIN "PRG_projects" p ON p.user_id = profil AND p.id = c.proj_id

    UNION ALL

    SELECT 'ops-gouvernance', 'deliverable', d.id, d.code, d.title, d."maturityStage", d."validationStatus", coalesce(d."lastSyncedAt"::text, '')
    FROM cible c JOIN "PRG_deliverables" d ON d.user_id = profil AND d.id = c.deliv_id

    UNION ALL

    SELECT 'ops-gouvernance', 'risk', r.id, r.code, r.title, r.status, ('P' || r.probability::text || 'xI' || r.impact::text), coalesce(r."closedAt"::text, '')
    FROM cible c JOIN "PRG_risks" r ON r.user_id = profil AND r."projectId" = c.proj_id

    UNION ALL

    SELECT 'ops-gouvernance', 'gap', g.id, coalesce(g.category, 'gap'), g.title, g.status, g.severity, coalesce(g."resolvedAt"::text, '')
    FROM cible c JOIN "PRG_gaps" g ON g.user_id = profil
    WHERE (c.deliv_id IS NOT NULL AND g."deliverableId" = c.deliv_id)
       OR lower(coalesce(g.title, '')) LIKE '%' || lower(c."toolCode") || '%'

    UNION ALL

    -- Tickets : tickets liés par sourceToolCode ou component
    SELECT 'ops-tickets', 'ticket', tk.id, tk.code, tk.title, tk.status, tk.severity, coalesce(tk."openedAt"::text, '')
    FROM cible c JOIN "Operations"."EP_TCK_tickets" tk ON tk.user_id = profil
    WHERE lower(coalesce(tk."sourceToolCode", '')) = lower(c."toolCode")
       OR lower(coalesce(tk.component, '')) = lower(c."toolCode")

    UNION ALL

    -- MCO : tâches MCO ciblant l'outil
    SELECT 'ops-mco', 'mco_task', mt.id, mt.code, mt.title, mt."lastOutcome", mt.cadence, coalesce(mt."lastRunAt"::text, '')
    FROM cible c JOIN "Operations"."EP_MCO_tasks" mt ON mt.user_id = profil
    WHERE lower(coalesce(mt."sourceToolCode", '')) = lower(c."toolCode")

    UNION ALL

    -- Savoir : articles KB & fiche portail EP_OUT_tools
    SELECT 'ops-savoir', 'kb_article', kb.id, kb.code, kb.title, kb.status, kb.category, coalesce(kb."publishedAt"::text, '')
    FROM cible c JOIN "PRG_kb_articles" kb ON kb.user_id = profil
    WHERE lower(coalesce(kb."sourceToolCode", '')) = lower(c."toolCode")

    UNION ALL

    SELECT 'ops-savoir', 'portal_tool', tl.id, tl.code, tl.title, coalesce(tl."healthStatus", tl.status), tl.version, coalesce(tl."lastHealthAt"::text, '')
    FROM cible c JOIN "Operations"."EP_OUT_tools" tl ON tl.user_id = profil
    WHERE lower(tl.code) = lower(c."toolCode")
  )
  SELECT
    l.dom AS "n2Domain",
    l.etype AS "entityType",
    l.id,
    l.code,
    l.title,
    l.status,
    l.sev AS severity,
    l.upd AS "updatedAt"
  FROM liens l
  ORDER BY l.dom, l.etype, l.code
  LIMIT LEAST(GREATEST(coalesce(limite, 60), 1), 200)
$$;
