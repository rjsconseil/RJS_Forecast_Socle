-- ===================================================================================================================
-- MOTEUR 2 ("Program" + "Operations") — Procédures SQL de calcul de l'application Pilotage Programme & Exploitation.
-- 100 % des indicateurs (maturité /10, avancement vagues, chemin critique projets, matrice risques 5x5, stats
-- tickets/MTTR, taux de capitalisation KB, conformité MCO et disponibilité sondes) sont calculés en PostgreSQL 17
-- avec invalidation O(1) multi-schémas.
-- ===================================================================================================================

-- 0. Projets et tâches : une seule table pour toute la jambe ("MP_core_projects", "MP_tasks"). Programme n'ajoute que ce
--    qui lui est propre (vague, code, responsable, poids, jalon) dans "PRG_projects" et "PRG_project_tasks".

-- État d'un projet, déduit de ses tâches : même règle que `deriveProjectStatus` du noyau (un essai compare les deux).
CREATE OR REPLACE FUNCTION "FUNC_PRG_etat_projet"(en_cours integer, a_prioriser integer, terminees integer, total integer)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE
    WHEN en_cours > 0 THEN CASE WHEN total > 1 AND terminees > 0 THEN 'toFinish' ELSE 'active' END
    WHEN total > 0 AND terminees = total THEN 'done'
    WHEN a_prioriser > 0 THEN CASE WHEN total > 1 AND terminees > 0 THEN 'toResume' ELSE 'paused' END
    ELSE CASE WHEN total > 1 AND terminees > 0 THEN 'onHold' ELSE 'planned' END
  END $$;

-- Tous les projets de l'espace, avec leur avancement. Un projet ouvert ailleurs que dans Programme y figure aussi : sans
-- vague ni code, rangé dans le programme actif. La racine du budget de vie n'est pas un projet : elle n'y est pas.
CREATE OR REPLACE FUNCTION "FUNC_PRG_projets_communs"(profil text)
RETURNS TABLE (
  id text, "programId" text, "streamId" text, code text, title text, status text, priority text, "ownerRole" text,
  "dependsOn" text[], "startDate" date, "dueDate" date, "envelopeId" text, "budgetCents" bigint, revision integer,
  "plannedHours" numeric, "spentHours" numeric, t_tot integer, t_ok integer, t_run integer, t_blq integer
) LANGUAGE sql STABLE AS $$
  WITH programme_actif AS (
    SELECT g.id FROM "PRG_programs" g WHERE g.user_id = profil ORDER BY (g.status = 'actif') DESC, g.code LIMIT 1
  ),
  avancement AS (
    SELECT
      t."projectId",
      sum(coalesce(t."plannedHours", 0))::numeric AS planned,
      sum(coalesce(t."spentHours", 0))::numeric AS spent,
      count(t.id)::integer AS tot,
      count(t.id) FILTER (WHERE "FUNC_MP_tache_terminee"(t.status))::integer AS ok,
      count(t.id) FILTER (WHERE t.status = 'doing')::integer AS run,
      count(t.id) FILTER (WHERE t.status = 'blocked')::integer AS blq
    FROM "MP_tasks" t
    WHERE t.user_id = profil AND t."projectId" IS NOT NULL
    GROUP BY t."projectId"
  )
  SELECT
    c.id, coalesce(x."programId", a.id), x."streamId", coalesce(x.code, ''), c.title,
    "FUNC_PRG_etat_projet"(coalesce(v.run, 0), coalesce(v.blq, 0), coalesce(v.ok, 0), coalesce(v.tot, 0)),
    coalesce(c.priority, 'medium'), coalesce(x."ownerRole", ''), coalesce(x."dependsOn", ARRAY[]::text[]),
    c."startDate", c."dueDate", c."envelopeId", c."envelopeAmountCents", coalesce(c.revision, 1)::integer,
    coalesce(v.planned, 0), coalesce(v.spent, 0), coalesce(v.tot, 0), coalesce(v.ok, 0), coalesce(v.run, 0), coalesce(v.blq, 0)
  FROM "MP_core_projects" c
  LEFT JOIN "PRG_projects" x ON x.user_id = profil AND x."coreProjectId" = c.id
  LEFT JOIN avancement v ON v."projectId" = c.id
  LEFT JOIN programme_actif a ON true
  WHERE c.user_id = profil
    AND NOT EXISTS (
      SELECT 1 FROM "MB_budgets" b
      WHERE b.user_id = profil AND b."coreProjectId" = c.id AND NOT "FUNC_MB_budget_de_projet"(b.role)
    )
$$;

-- Toutes les tâches de projet, avec ce que Programme en dit quand il en dit quelque chose (poids 1, priorité moyenne sinon).
CREATE OR REPLACE FUNCTION "FUNC_PRG_taches_communes"(profil text)
RETURNS TABLE (
  id text, "projectId" text, code text, title text, description text, owner text, status text, priority text, weight integer,
  "isMilestone" boolean, "dependsOnTaskId" text, "startDate" date, "dueDate" date, revision integer
) LANGUAGE sql STABLE AS $$
  SELECT
    t.id, t."projectId", coalesce(x.code, ''), t.title, coalesce(t.description, ''), coalesce(x.owner, ''), t.status,
    coalesce(x.priority, 'medium'), greatest(coalesce(x.weight, 1), 1)::integer, coalesce(x."isMilestone", false),
    x."dependsOnTaskId", t."startDate", t."dueDate", coalesce(t.revision, 1)::integer
  FROM "MP_tasks" t
  LEFT JOIN "PRG_project_tasks" x ON x.user_id = profil AND x."taskId" = t.id
  WHERE t.user_id = profil AND t."projectId" IS NOT NULL
$$;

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
CALL "M_PROC_declare_procedure"('PRG', 'livrables_scores', 1, 'programme-moteur2.sql', 'prgLivrablesScores');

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
    count(DISTINCT p.id) FILTER (WHERE p.status = 'done')::integer AS "projetsTermines",
    count(DISTINCT p.id) FILTER (WHERE p.status IN ('active', 'toFinish'))::integer AS "projetsEnCours",
    count(DISTINCT p.id) FILTER (WHERE p.status IN ('paused', 'toResume'))::integer AS "projetsBloques",
    count(DISTINCT d.id)::integer AS "livrablesTotal",
    CASE
      WHEN count(DISTINCT p.id) = 0 THEN 0
      ELSE round((
        (count(DISTINCT p.id) FILTER (WHERE p.status = 'done')::numeric
         + 0.5 * count(DISTINCT p.id) FILTER (WHERE p.status IN ('active', 'toFinish'))::numeric)
        / count(DISTINCT p.id)::numeric
      ) * 100)::integer
    END AS "avancementPct"
  FROM "PRG_streams" s
  LEFT JOIN "FUNC_PRG_projets_communs"(profil) p ON p."streamId" = s.id
  LEFT JOIN "PRG_deliverables" d ON d.user_id = profil AND d."projectId" = p.id
  WHERE s.user_id = profil
  GROUP BY s.id, s."programId", s.code, s.title, s.nature, s."waveOrder", s.status
  ORDER BY coalesce(s."waveOrder", 0), s.code
$$;
CALL "M_PROC_declare_procedure"('PRG', 'feuille_route', 2, 'programme-moteur2.sql', 'prgFeuilleRoute');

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
    FROM "Ticketing"."TCK_tickets"
    WHERE user_id = profil
  ),
  kb AS (
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE status = 'publie')::integer AS publies
    FROM "Knowledge"."KB_articles"
    WHERE user_id = profil
  ),
  mco_t AS (
    SELECT
      count(*) FILTER (WHERE status = 'active')::integer AS actives,
      count(*) FILTER (WHERE status = 'active' AND "nextDueAt" IS NOT NULL AND "nextDueAt" < jour)::integer AS retard
    FROM "Operations"."EP_MCO_tasks"
    WHERE user_id = profil
  ),
  mco_r AS (
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE outcome = 'ok')::integer AS ok
    FROM "Operations"."EP_MCO_runs"
    WHERE user_id = profil
  ),
  tol AS (
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE status = 'operationnel')::integer AS op
    FROM "Operations"."EP_OUT_tools"
    WHERE user_id = profil
  ),
  sup AS (
    SELECT
      count(*)::integer AS total,
      count(*) FILTER (WHERE status = 'ok')::integer AS ok,
      (SELECT s2.status FROM "Operations"."EP_SUP_checks" s2 WHERE s2.user_id = profil ORDER BY s2."capturedAt" DESC NULLS LAST, s2.ord DESC LIMIT 1) AS dernier
    FROM "Operations"."EP_SUP_checks"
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
CALL "M_PROC_declare_procedure"('PRG', 'exploitation_stats', 3, 'programme-moteur2.sql', 'prgExploitationStats');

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
  WITH projets AS MATERIALIZED (
    SELECT p.id, p."programId", p.status, p."plannedHours", p."spentHours" FROM "FUNC_PRG_projets_communs"(profil) p
  ),
  scores AS (
    SELECT * FROM "FUNC_PRG_livrables_scores"(profil, jour)
  )
  SELECT
    p.id,
    p.code,
    p.title,
    p.status,
    coalesce((SELECT count(*)::integer FROM "PRG_streams" s WHERE s.user_id = profil AND s."programId" = p.id), 0) AS "vaguesTotal",
    coalesce((SELECT count(*)::integer FROM projets pr WHERE pr."programId" = p.id), 0) AS "projetsTotal",
    coalesce((SELECT count(*)::integer FROM projets pr WHERE pr."programId" = p.id AND pr.status = 'done'), 0) AS "projetsTermines",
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
        ELSE round(((count(*) FILTER (WHERE pr.status = 'done')::numeric + 0.5 * count(*) FILTER (WHERE pr.status IN ('active', 'toFinish'))::numeric) / count(*)::numeric) * 100)::integer
      END
      FROM projets pr WHERE pr."programId" = p.id
    ), 0) AS "avancementProgrammePct"
  FROM "PRG_programs" p
  WHERE p.user_id = profil
  ORDER BY p.code, p.id
$$;
CALL "M_PROC_declare_procedure"('PRG', 'cockpit', 4, 'programme-moteur2.sql', 'prgCockpit');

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
CALL "M_PROC_declare_procedure"('PRG', 'auto_evolution', 5, 'programme-moteur2.sql', 'prgAutoEvolution');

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
  WITH projets AS MATERIALIZED (
    SELECT p.id, p."programId", p."streamId", p.code, p.title, p.status, p.priority, p."dependsOn", p.t_tot, p.t_ok, p.t_run, p.t_blq
    FROM "FUNC_PRG_projets_communs"(profil) p
  ),
  poids AS (
    SELECT
      t."projectId",
      count(*) FILTER (WHERE t."isMilestone")::integer AS m_tot,
      count(*) FILTER (WHERE t."isMilestone" AND t.status <> 'done' AND "FUNC_MB_echeance_depassee"(t."dueDate", jour))::integer AS m_ret,
      sum(t.weight)::numeric AS w_tot,
      sum(CASE WHEN t.status = 'done' THEN t.weight::numeric WHEN t.status = 'doing' THEN t.weight::numeric * 0.5 ELSE 0 END) AS w_done
    FROM "FUNC_PRG_taches_communes"(profil) t
    GROUP BY t."projectId"
  ),
  base AS (
    SELECT
      p.id,
      p."programId",
      p."streamId",
      p.code,
      p.title,
      p.status,
      p.priority,
      p.t_tot, p.t_ok, p.t_run, p.t_blq,
      coalesce(k.m_tot, 0) AS m_tot,
      coalesce(k.m_ret, 0) AS m_ret,
      coalesce(k.w_tot, 0) AS w_tot,
      coalesce(k.w_done, 0) AS w_done,
      coalesce((SELECT count(*)::integer FROM "PRG_risks" r WHERE r.user_id = profil AND r."projectId" = p.id AND r.status <> 'clos'), 0) AS r_ouv,
      coalesce((SELECT max(coalesce(r.probability, 1) * coalesce(r.impact, 1))::integer FROM "PRG_risks" r WHERE r.user_id = profil AND r."projectId" = p.id AND r.status <> 'clos'), 0) AS r_max,
      coalesce((
        SELECT count(*)::integer
        FROM unnest(coalesce(p."dependsOn", ARRAY[]::text[])) dep_code
        JOIN projets up
          ON up."programId" = p."programId"
         AND up.code = dep_code
        WHERE up.status <> 'done'
      ), 0) AS dep_blq,
      coalesce((SELECT count(*)::integer FROM "PRG_deliverables" d WHERE d.user_id = profil AND d."projectId" = p.id), 0) AS dlv_tot
    FROM projets p
    LEFT JOIN poids k ON k."projectId" = p.id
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
      WHEN b.status = 'done' THEN 100
      WHEN b.status IN ('active', 'toFinish') THEN 50
      ELSE 0
    END AS "avancementPonderePct",
    b.r_ouv AS "risquesOuverts",
    b.r_max AS "risqueScoreMax",
    b.dep_blq AS "dependancesBloquantes",
    b.dlv_tot AS "livrablesTotal",
    CASE
      WHEN b.status IN ('paused', 'toResume') OR b.t_blq > 0 OR b.m_ret > 0 OR b.r_max >= 15 THEN 'critique'
      WHEN b.dep_blq > 0 OR b.r_max >= 8 THEN 'vigilance'
      ELSE 'sain'
    END AS "santeProjet"
  FROM base b
  ORDER BY b.code, b.id
$$;
CALL "M_PROC_declare_procedure"('PRG', 'chemin_critique', 6, 'programme-moteur2.sql', 'prgCheminCritique');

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
CALL "M_PROC_declare_procedure"('PRG', 'risques_matrice', 7, 'programme-moteur2.sql', 'prgRisquesMatrice');

-- 12. Argent des projets : une ligne par projet (son enveloppe, lue dans le moteur de Financement), et une ligne
--     « total|<programme> » qui en fait la somme. Un projet sans budget a des montants vides, jamais zéro.
CREATE OR REPLACE FUNCTION "FUNC_PRG_budgets"(profil text, jour date)
RETURNS TABLE (
  id text,
  "programId" text,
  "projectId" text,
  "projetsDotes" integer,
  "projetsEnDepassement" integer,
  "ceilingCents" bigint,
  "paidCents" bigint,
  "engagedCents" bigint,
  "remainingCents" bigint,
  "uncommittedCents" bigint,
  "pendingCents" bigint,
  "consommePct" integer,
  state text,
  "startDate" date,
  "dueDate" date
) LANGUAGE sql STABLE AS $$
  WITH projets AS MATERIALIZED (
    SELECT p.id, p."programId", p."envelopeId", p."budgetCents", p."startDate", p."dueDate"
    FROM "FUNC_PRG_projets_communs"(profil) p
  ),
  enveloppes AS MATERIALIZED (
    SELECT
      e.id, e."ceilingCents", e."paidCents", e."engagedCents", e."remainingCents", e."uncommittedCents",
      coalesce(e."pendingRequestsCents", 0) + coalesce(e."pendingOverrunCents", 0) AS attente, e.state
    FROM "FUNC_FN_enveloppes"(profil, jour) e
  ),
  lignes AS (
    SELECT
      p.id, p."programId", p."startDate", p."dueDate", (e.id IS NOT NULL) AS dote,
      e."ceilingCents", e."paidCents", e."engagedCents", e."remainingCents", e."uncommittedCents", e.attente, e.state
    FROM projets p
    -- Un projet sans montant reste dans la liste, sans chiffres.
    LEFT JOIN enveloppes e ON e.id = p."envelopeId" AND p."budgetCents" IS NOT NULL
  )
  SELECT
    l.id, l."programId", l.id, l.dote::integer, (coalesce(l.state, '') = 'deficit')::integer,
    l."ceilingCents", l."paidCents", l."engagedCents", l."remainingCents", l."uncommittedCents", l.attente,
    CASE WHEN l."ceilingCents" > 0 THEN round(l."paidCents"::numeric * 100 / l."ceilingCents")::integer END,
    coalesce(l.state, 'unallocated'), l."startDate", l."dueDate"
  FROM lignes l
  UNION ALL
  SELECT
    'total|' || l."programId", l."programId", NULL, count(*) FILTER (WHERE l.dote)::integer,
    count(*) FILTER (WHERE l.state = 'deficit')::integer,
    sum(l."ceilingCents")::bigint, sum(l."paidCents")::bigint, sum(l."engagedCents")::bigint,
    sum(l."remainingCents")::bigint, sum(l."uncommittedCents")::bigint, sum(l.attente)::bigint,
    CASE WHEN sum(l."ceilingCents") > 0 THEN round(sum(l."paidCents") * 100 / sum(l."ceilingCents"))::integer END,
    CASE
      WHEN count(*) FILTER (WHERE l.dote) = 0 THEN 'unallocated'
      WHEN count(*) FILTER (WHERE l.state = 'deficit') > 0 THEN 'deficit'
      WHEN count(*) FILTER (WHERE l.state = 'at-risk') > 0 THEN 'at-risk'
      ELSE 'ok'
    END,
    min(l."startDate"), max(l."dueDate")
  FROM lignes l
  WHERE l."programId" IS NOT NULL
  GROUP BY l."programId"
$$;
CALL "M_PROC_declare_procedure"('PRG', 'budgets', 12, 'programme-moteur2.sql', 'prgBudgets');

-- 13. Ce qui attend le responsable du programme, du plus pressant au moins pressant : budgets dépassés, accords demandés,
--     jalons et tâches en retard, risques critiques, décisions et livrables à valider. Vingt lignes au plus par programme ;
--     « total » dit combien il y en a en tout. La ligne « etape » est le prochain jalon (ou la prochaine échéance).
CREATE OR REPLACE FUNCTION "FUNC_PRG_attention"(profil text, jour date)
RETURNS TABLE (
  id text,
  "programId" text,
  rang integer,
  total integer,
  nature text,
  "sourceId" text,
  "projectId" text,
  code text,
  title text,
  "projectTitle" text,
  "dueDate" date,
  "joursRetard" integer,
  "amountCents" bigint,
  score integer
) LANGUAGE sql STABLE AS $$
  WITH projets AS MATERIALIZED (
    SELECT p.id, p."programId", p.code, p.title FROM "FUNC_PRG_projets_communs"(profil) p
  ),
  budgets AS (
    SELECT b."projectId", b."remainingCents", b."pendingCents", b.state
    FROM "FUNC_PRG_budgets"(profil, jour) b
    WHERE b."projectId" IS NOT NULL
  ),
  taches AS MATERIALIZED (
    SELECT t.id, t."projectId", t.code, t.title, t."isMilestone", t."dueDate"
    FROM "FUNC_PRG_taches_communes"(profil) t
    WHERE t."dueDate" IS NOT NULL AND NOT "FUNC_MP_tache_terminee"(t.status)
  ),
  points AS (
    SELECT p."programId", 1 AS poids, 'budget'::text AS nature, p.id AS source, p.id AS projet, p.code, p.title, p.title AS titre_projet,
           NULL::date AS echeance, NULL::integer AS retard, -b."remainingCents" AS montant, NULL::integer AS score
    FROM budgets b JOIN projets p ON p.id = b."projectId"
    WHERE b.state = 'deficit'
    UNION ALL
    SELECT p."programId", 2, 'accord', p.id, p.id, p.code, p.title, p.title, NULL, NULL, b."pendingCents", NULL
    FROM budgets b JOIN projets p ON p.id = b."projectId"
    WHERE b."pendingCents" > 0
    UNION ALL
    SELECT p."programId", CASE WHEN t."isMilestone" THEN 3 ELSE 5 END, CASE WHEN t."isMilestone" THEN 'jalon' ELSE 'tache' END,
           t.id, p.id, t.code, t.title, p.title, t."dueDate", (jour - t."dueDate")::integer, NULL, NULL
    FROM taches t JOIN projets p ON p.id = t."projectId"
    WHERE "FUNC_MB_echeance_depassee"(t."dueDate", jour)
    UNION ALL
    SELECT r."programId", 4, 'risque', r.id, r."projectId", r.code, r.title, p.title, NULL, NULL, NULL,
           (coalesce(r.probability, 1) * coalesce(r.impact, 1))::integer
    FROM "PRG_risks" r
    -- Un risque peut peser sur tout le programme, sans projet.
    LEFT JOIN projets p ON p.id = r."projectId"
    WHERE r.user_id = profil AND r.status <> 'clos'
      AND (r.status = 'materialise' OR coalesce(r.probability, 1) * coalesce(r.impact, 1) >= 15)
    UNION ALL
    SELECT d."programId", 6, 'decision', d.id, NULL, d.code, d.title, NULL, NULL, NULL, NULL, NULL
    FROM "PRG_decisions" d
    WHERE d.user_id = profil AND d."decisionStatus" = 'en_attente'
    UNION ALL
    SELECT d."programId", 7, 'livrable', d.id, d."projectId", d.code, d.title, p.title, NULL, NULL, NULL, NULL
    FROM "PRG_deliverables" d
    -- Le projet d'un livrable peut avoir été retiré : le livrable attend quand même sa validation.
    LEFT JOIN projets p ON p.id = d."projectId"
    WHERE d.user_id = profil AND d."validationStatus" = 'soumis_validation'
  ),
  classes AS (
    SELECT
      x."programId", x.nature, x.source, x.projet, x.code, x.title, x.titre_projet, x.echeance, x.retard, x.montant, x.score,
      row_number() OVER (PARTITION BY x."programId" ORDER BY x.poids, x.retard DESC NULLS LAST, x.score DESC NULLS LAST, x.montant DESC NULLS LAST, x.code, x.source)::integer AS rang,
      count(*) OVER (PARTITION BY x."programId")::integer AS total
    FROM points x
    WHERE x."programId" IS NOT NULL
  ),
  etapes AS (
    SELECT DISTINCT ON (p."programId")
      p."programId", t.id AS source, p.id AS projet, t.code, t.title, p.title AS titre_projet, t."dueDate" AS echeance
    FROM taches t JOIN projets p ON p.id = t."projectId"
    WHERE t."dueDate" >= jour AND p."programId" IS NOT NULL
    ORDER BY p."programId", t."isMilestone" DESC, t."dueDate", t.code, t.id
  )
  SELECT c.nature || '|' || c.source, c."programId", c.rang, c.total, c.nature, c.source, c.projet, c.code, c.title, c.titre_projet,
         c.echeance, c.retard, c.montant, c.score
  FROM classes c
  WHERE c.rang <= 20
  UNION ALL
  SELECT 'etape|' || e."programId", e."programId", 0, 0, 'etape', e.source, e.projet, e.code, e.title, e.titre_projet,
         e.echeance, NULL, NULL, NULL
  FROM etapes e
  ORDER BY 2, 3
$$;
CALL "M_PROC_declare_procedure"('PRG', 'attention', 13, 'programme-moteur2.sql', 'prgAttention');
