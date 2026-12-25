-- Lectures simples : une fonction de calcul par lecture, déclarée au mécanisme commun ("M_PROC_declarer_procedure").
-- `p_enregistrer => false` : ces lectures relisent des lignes déjà en base ; garder leur résultat dans une table
-- coûterait, à chaque écriture, plus que de les relire. Les calculs longs, eux, gardent leur résultat (11 à 18).
-- Les filtres et règles viennent de 00-filtres.sql et 00-regles.sql, les relations communes de 01-relations.sql.

-- Mouvements. Un mouvement prévu ou réglé, prêt à afficher : libellé, montant, écart, et les noms de son budget, de son
-- poste, de sa catégorie et de sa tâche. Ces liens sont facultatifs : le mouvement reste listé sans eux.
CREATE OR REPLACE FUNCTION "FUNC_MQ_mouvements"(profil text, jour date)
RETURNS TABLE (id text, "displayLabel" text, "displayAmountCents" bigint, "costCenterLabel" text, "categoryLabel" text,
               "effectiveAccountingDate" date, "differenceCents" bigint, "budgetName" text, role text, "taskTitle" text,
               "costCenterRef" text)
LANGUAGE sql STABLE AS $$
  SELECT o.id, btrim(o.label), "FUNC_MQ_montant_affiche"(o.status, o."realizedAmountCents", o."amountCents"),
         cc.label, cat.label, "FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate"),
         "FUNC_MQ_ecart"(o.status, o."realizedAmountCents", o."amountCents"), b.name, b.role, t.title,
         "FUNC_MB_ref_poste"(o."costCenterId", o."standardCostCenter")
  FROM "MQ_operations" o
  LEFT JOIN "MB_budgets" b ON (b.user_id, b.id) = (profil, o."budgetId")
  LEFT JOIN "MB_cost_centers" cc ON (cc.user_id, cc.id) = (profil, o."costCenterId")
  LEFT JOIN "MB_charge_categories" cat ON (cat.user_id, cat.id) = (profil, o."categoryId")
  LEFT JOIN "MP_tasks" t ON (t.user_id, t.id) = (profil, o."taskId")
  WHERE o.user_id = profil AND o.shared IS NOT TRUE AND "FUNC_MQ_mouvement_compte"(o.status) $$;

CALL "M_PROC_declarer_procedure"('MQ', 'mouvements', 10, '02-lectures.sql', p_lecture => 'operations',
  p_enregistrer => false);

-- Calendrier : les événements datés du profil, lus dans le moteur (`M_VIEW_calendrier`).
CREATE OR REPLACE FUNCTION "FUNC_MQ_calendrier"(profil text, jour date)
RETURNS TABLE (id text, kind text, date date, label text, status text, "budgetId" text, "taskId" text, "displayAmountCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT c.id, c.sorte, c.date_evt, c.libelle, c.statut, c.conteneur_id, c.element_id, c.montant
  FROM "M_VIEW_calendrier" c
  WHERE c.user_id = profil $$;

CALL "M_PROC_declarer_procedure"('MQ', 'calendrier', 20, '02-lectures.sql',
  p_enregistrer => false);

-- Récurrences actives au jour lu (ni annulées, ni terminées) : moyenne mensuelle de chacune, chaque cadence ramenée à un
-- mois, et totaux mensuels de son budget.
CREATE OR REPLACE FUNCTION "FUNC_MB_recurrences"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "monthlyAverageCents" bigint, "incomeCents" bigint, "chargeCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH r AS (
    SELECT r.id, r."budgetId", r.direction, "FUNC_MB_moyenne_mensuelle"(r."amountCents", r.cadence) AS moyenne
    FROM "MB_recurrences" r
    WHERE r.user_id = profil AND r.shared IS NOT TRUE AND "FUNC_MB_recurrence_active"(r."cancelledAt", r."endDate", jour)
  )
  SELECT r.id, r."budgetId", r.moyenne,
         coalesce(sum(r.moyenne) FILTER (WHERE r.direction = 'income') OVER w, 0)::bigint,
         coalesce(sum(r.moyenne) FILTER (WHERE r.direction = 'charge') OVER w, 0)::bigint
  FROM r
  WINDOW w AS (PARTITION BY r."budgetId") $$;

CALL "M_PROC_declarer_procedure"('MB', 'recurrences', 70, '02-lectures.sql', p_lecture => 'monthly',
  p_enregistrer => false);

-- Parts des tâches : la part d'enveloppe accordée à chaque tâche, avec le budget de son projet. Une part n'a de sens
-- qu'avec les deux, d'où la jointure interne.
CREATE OR REPLACE FUNCTION "FUNC_MB_parts"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "coreProjectId" text, title text, "shareCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT t.id, b.id, t."projectId", t.title, t."allocatedShareCents"
  FROM "MP_tasks" t
  JOIN "MB_budgets" b ON (b.user_id, b."coreProjectId") = (profil, t."projectId") AND "FUNC_MB_budget_de_projet"(b.role)
  WHERE t.user_id = profil AND t."allocatedShareCents" IS NOT NULL $$;

CALL "M_PROC_declarer_procedure"('MB', 'parts', 80, '02-lectures.sql',
  p_enregistrer => false);

-- Projets : nombre de tâches, tâches estimées et heures prévues (en centièmes d'heure). Un projet sans tâche reste listé
-- avec des totaux à zéro.
CREATE OR REPLACE FUNCTION "FUNC_MP_projets"(profil text, jour date)
RETURNS TABLE (id text, "taskCount" integer, "estimatedTaskCount" integer, "plannedHundredths" bigint)
LANGUAGE sql STABLE AS $$
  SELECT p.id, count(t.id)::integer, count(t."plannedHours")::integer,
         coalesce(sum(round(t."plannedHours" * 100)), 0)::bigint
  FROM "MP_core_projects" p
  LEFT JOIN "MP_tasks" t ON (t.user_id, t."projectId") = (profil, p.id)
  WHERE p.user_id = profil
  GROUP BY p.id $$;

CALL "M_PROC_declarer_procedure"('MP', 'projets', 40, '02-lectures.sql', p_lecture => 'projects',
  p_enregistrer => false);

-- Tâches : son projet et le titre de ce projet. Toute tâche reste listée, même sans projet lisible (le contrôle
-- "M_VIEW_orphelins" le signale).
CREATE OR REPLACE FUNCTION "FUNC_MP_taches"(profil text, jour date)
RETURNS TABLE (id text, "projectId" text, "projectTitle" text)
LANGUAGE sql STABLE AS $$
  SELECT t.id, t."projectId", p.title
  FROM "MP_tasks" t
  LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (profil, t."projectId")
  WHERE t.user_id = profil $$;

CALL "M_PROC_declarer_procedure"('MP', 'taches', 50, '02-lectures.sql', p_lecture => 'tasks',
  p_enregistrer => false);

-- Règlements validés des projets de la vie : date d'imputation, source de financement et coût signé.
CREATE OR REPLACE FUNCTION "FUNC_MP_reglements_projets"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "effectiveAccountingDate" date, "effectiveFundingSource" text, "projectMoveCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT i.id, i."budgetId", i."effectiveAccountingDate", i."effectiveFundingSource", i."projectMoveCents"
  FROM "FUNC_MP_imputations"(profil) i $$;

CALL "M_PROC_declarer_procedure"('MP', 'reglements_projets', 60, '02-lectures.sql', p_lecture => 'postings',
  p_enregistrer => false);

-- Dépassements demandés sur l'enveloppe d'un budget, selon leur avancement : en attente de décision, accordés pas encore
-- facturés, facturés. Un budget sans dépassement reste listé avec des zéros.
CREATE OR REPLACE FUNCTION "FUNC_MP_depassements"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "pendingOverrunCents" bigint, "approvedUnbilledCents" bigint,
               "billedOverrunCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT b.id, b.id,
         coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_FN_depassement_en_attente"(o.status)), 0)::bigint,
         coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_FN_depassement_accorde"(o.status)), 0)::bigint,
         coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_FN_depassement_facture"(o.status)), 0)::bigint
  FROM "FUNC_MB_budgets"(profil) b
  LEFT JOIN "M_envelope_overruns" o ON (o.user_id, o."envelopeId") = (profil, b."envelopeId")
  GROUP BY b.id $$;

CALL "M_PROC_declarer_procedure"('MP', 'depassements', 70, '02-lectures.sql', p_lecture => 'overruns',
  p_enregistrer => false);

-- Demandes de budget sur une enveloppe : le budget du projet, la tâche demandeuse et, si la demande dépasse l'enveloppe,
-- le dépassement ouvert. Toute demande reste listée, avec ou sans dépassement.
CREATE OR REPLACE FUNCTION "FUNC_MP_demandes"(profil text, jour date)
RETURNS TABLE (id text, "envelopeId" text, "budgetId" text, "projectTitle" text, "taskId" text, "taskTitle" text, status text,
               "amountCents" bigint, "requestedAt" date, "decidedAt" date, "overrunId" text, "overrunStatus" text,
               "overrunCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT d.id, d."envelopeId", b.id, b."projectTitle", CASE WHEN d."requesterType" = 'task' THEN d."requesterId" END,
         t.title, d.status, d."amountCents", d."requestedAt", d."decidedAt", o.id, o.status, o."amountCents"
  FROM "M_envelope_requests" d
  LEFT JOIN "FUNC_MB_budgets"(profil) b ON b."envelopeId" = d."envelopeId" AND "FUNC_MB_budget_de_projet"(b.role)
  LEFT JOIN "MP_tasks" t ON (t.user_id, t.id) = (profil, d."requesterId") AND d."requesterType" = 'task'
  LEFT JOIN "M_envelope_overruns" o ON (o.user_id, o.id) = (profil, d."overrunId") AND o."envelopeId" = d."envelopeId"
  WHERE d.user_id = profil AND d.shared IS NOT TRUE $$;

CALL "M_PROC_declarer_procedure"('MP', 'demandes', 80, '02-lectures.sql',
  p_enregistrer => false);

-- Patrimoine : stock de départ, total versé et stock courant. Un patrimoine sans versement reste listé (total versé à
-- zéro).
CREATE OR REPLACE FUNCTION "FUNC_PT_patrimoine"(profil text, jour date)
RETURNS TABLE (id text, "openingStockCents" bigint, "capitalizedCents" bigint, "stockCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT p.id, p."openingStockCents", coalesce(sum(k."amountCents"), 0)::bigint,
         (p."openingStockCents" + coalesce(sum(k."amountCents"), 0))::bigint
  FROM "PT_patrimoines" p
  LEFT JOIN "PT_capitalizations" k ON (k.user_id, k."patrimoineId") = (profil, p.id)
  WHERE p.user_id = profil AND p.shared IS NOT TRUE
  GROUP BY p.id, p."openingStockCents" $$;

CALL "M_PROC_declarer_procedure"('PT', 'patrimoine', 10, '02-lectures.sql', p_lecture => 'wealth',
  p_enregistrer => false);

-- Capitalisations : le cumul des versements d'un patrimoine jusqu'à chacun d'eux (par date, puis ordre d'écriture, puis
-- identifiant).
CREATE OR REPLACE FUNCTION "FUNC_PT_capitalisations"(profil text, jour date)
RETURNS TABLE (id text, "cumulativeCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT k.id, (sum(k."amountCents") OVER (PARTITION BY k."patrimoineId" ORDER BY k.date, k.ord, k.id))::bigint
  FROM "PT_capitalizations" k
  WHERE k.user_id = profil AND k.shared IS NOT TRUE $$;

CALL "M_PROC_declarer_procedure"('PT', 'capitalisations', 20, '02-lectures.sql', p_lecture => 'running',
  p_enregistrer => false);

-- Objectifs datés : chacun se mesure au stock courant du patrimoine qu'il vise, en valeur d'aujourd'hui et au coût futur
-- ajusté de l'inflation. Il peut être rattaché à un projet de la vie. Les colonnes d'avant (`title`, `targetDate`,
-- `targetCents`, `status`) servent de repli quand la colonne actuelle est vide.
CREATE OR REPLACE FUNCTION "FUNC_PT_objectifs"(profil text, jour date)
RETURNS TABLE (id text, "patrimoineId" text, label text, date date, type text, removed boolean, "projectTitle" text,
               "stockCents" bigint, "targetTodayCents" bigint, "futureCostCents" bigint, "differenceCents" bigint,
               "differenceTodayCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH g AS (
    SELECT g.id, g."patrimoineId", g."coreProjectId", coalesce(g.label, g.title) AS label,
           coalesce(g.date, g."targetDate") AS date, coalesce(g."targetTodayCents", g."targetCents") AS cible,
           coalesce(g.type, g.status) AS type, g.removed,
           coalesce(p."inflationPct", "M_FUNC_reglage_nombre"('defaut.projection.inflation'), 2.0)::double precision AS inflation
    FROM "PT_life_goals" g
    LEFT JOIN "PT_patrimoines" p ON (p.user_id, p.id) = (profil, g."patrimoineId")
    WHERE g.user_id = profil AND g.shared IS NOT TRUE
  ),
  c AS (
    SELECT g.id, g."patrimoineId", g."coreProjectId", g.label, g.date, g.type, g.removed, g.cible,
           CASE WHEN g.date IS NULL THEN g.cible
                ELSE round(g.cible::double precision * power(1.0 + g.inflation / 100.0,
                       greatest(0, extract(year FROM g.date)::integer - extract(year FROM jour)::integer)))::bigint END AS futur
    FROM g
  )
  SELECT c.id, c."patrimoineId", c.label, c.date, c.type, c.removed, pr.title, s."stockCents", c.cible, c.futur,
         c.futur - s."stockCents", c.cible - s."stockCents"
  FROM c
  LEFT JOIN "FUNC_PT_patrimoine"(profil, jour) s ON s.id = c."patrimoineId"
  LEFT JOIN "MP_core_projects" pr ON (pr.user_id, pr.id) = (profil, c."coreProjectId") $$;

CALL "M_PROC_declarer_procedure"('PT', 'objectifs', 30, '02-lectures.sql',
  p_enregistrer => false);

-- Actifs patrimoniaux (Évolution A) : valorisation déterministe à la date lue à partir de la dernière réévaluation
-- manuelle (<= jour) ou de la valeur d'acquisition, avec le taux annuel signé propre à l'actif ou le taux standard
-- réglé par type (`patrimoine.tauxActif.<type>`), en méthode composée ou linéaire et plancher résiduel.
CREATE OR REPLACE FUNCTION "FUNC_PT_actifs"(profil text, jour date)
RETURNS TABLE (id text, "patrimoineId" text, label text, "assetType" text, status text, "acquisitionDate" date,
               "acquisitionValueCents" bigint, "patrimoineContributionCents" bigint, "budgetContributionCents" bigint,
               "effectiveAnnualRateBps" integer, "effectiveValuationMethod" text, "residualValueCents" bigint,
               "lastValuationDate" date, "lastValuationCents" bigint, "valuationCount" integer,
               "currentValueCents" bigint, "valueDeltaCents" bigint, "disposalDate" date, "disposalValueCents" bigint,
               "coreProjectId" text)
LANGUAGE sql STABLE AS $$
  WITH val_stat AS (
    SELECT v."assetId", count(*)::integer AS nb
    FROM "PT_asset_valuations" v
    WHERE v.user_id = profil
    GROUP BY v."assetId"
  ),
  last_val AS (
    SELECT DISTINCT ON (v."assetId") v."assetId", v."valuationDate", v."valueCents"
    FROM "PT_asset_valuations" v
    WHERE v.user_id = profil AND v."valuationDate" <= jour
    ORDER BY v."assetId", v."valuationDate" DESC, v.ord DESC, v.id DESC
  ),
  base AS (
    SELECT a.id, a."patrimoineId", a.label, a."assetType", a.status, a."acquisitionDate",
           a."acquisitionValueCents", coalesce(a."patrimoineContributionCents", 0)::bigint AS part_pat,
           coalesce(a."budgetContributionCents", 0)::bigint AS part_bud,
           coalesce(
             a."annualRateBps",
             round("M_FUNC_reglage_nombre"('patrimoine.tauxActif.' || a."assetType") * 100)::integer,
             0
           ) AS taux_bps,
           coalesce(
             a."valuationMethod",
             "M_FUNC_reglage"('patrimoine.methodeValorisationActifs') #>> '{}',
             'compound'
           ) AS methode,
           coalesce(a."residualValueCents", 0)::bigint AS plancher,
           lv."valuationDate" AS derniere_date,
           lv."valueCents" AS derniere_valeur,
           coalesce(vs.nb, 0)::integer AS nb_evals,
           coalesce(lv."valueCents", a."acquisitionValueCents") AS val_base,
           coalesce(lv."valuationDate", a."acquisitionDate") AS date_base,
           a."disposalDate", a."disposalValueCents", a."coreProjectId"
    FROM "PT_assets" a
    LEFT JOIN last_val lv ON lv."assetId" = a.id
    LEFT JOIN val_stat vs ON vs."assetId" = a.id
    WHERE a.user_id = profil
  ),
  evalue AS (
    SELECT b.*,
           CASE WHEN b.status = 'disposed' THEN 0::bigint
                ELSE "M_FUNC_valeur_actif"(b.val_base, b.date_base, jour, b.taux_bps, b.methode, b.plancher) END AS valeur_courante
    FROM base b
  )
  SELECT e.id, e."patrimoineId", e.label, e."assetType", e.status, e."acquisitionDate",
         e."acquisitionValueCents", e.part_pat, e.part_bud,
         e.taux_bps, e.methode, e.plancher,
         e.derniere_date, e.derniere_valeur, e.nb_evals,
         e.valeur_courante,
         CASE WHEN e.status = 'disposed' THEN coalesce(e."disposalValueCents", 0) - e."acquisitionValueCents"
              ELSE e.valeur_courante - e."acquisitionValueCents" END,
         e."disposalDate", e."disposalValueCents", e."coreProjectId"
  FROM evalue e
  ORDER BY e."acquisitionDate", e.id $$;

CALL "M_PROC_declarer_procedure"('PT', 'actifs', 40, '02-lectures.sql', p_lecture => 'assets',
  p_enregistrer => false);

-- Détail du patrimoine (Évolution A) : sépare explicitement les liquidités (stock de départ + capitalisations)
-- et la valeur des actifs (acquisition, valeur actuelle après appréciation/dépréciation, écart signé), pour donner
-- le patrimoine total. Sans actif, actifsValeurActuelleCents = 0 et patrimoineTotalCents = liquiditesCents.
CREATE OR REPLACE FUNCTION "FUNC_PT_detail"(profil text, jour date)
RETURNS TABLE (id text, "liquiditesCents" bigint, "activeAssetCount" integer, "disposedAssetCount" integer,
               "actifsAcquisitionCents" bigint, "actifsValeurActuelleCents" bigint, "actifsEcartValeurCents" bigint,
               "actifsPartPatrimoineCents" bigint, "actifsPartBudgetCents" bigint, "patrimoineTotalCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH a AS (
    SELECT x."patrimoineId",
           count(*) FILTER (WHERE x.status = 'active')::integer AS nb_actifs,
           count(*) FILTER (WHERE x.status = 'disposed')::integer AS nb_cedes,
           coalesce(sum(x."acquisitionValueCents") FILTER (WHERE x.status = 'active'), 0)::bigint AS acq,
           coalesce(sum(x."currentValueCents") FILTER (WHERE x.status = 'active'), 0)::bigint AS val_act,
           coalesce(sum(x."patrimoineContributionCents") FILTER (WHERE x.status = 'active'), 0)::bigint AS part_pat,
           coalesce(sum(x."budgetContributionCents") FILTER (WHERE x.status = 'active'), 0)::bigint AS part_bud
    FROM "FUNC_PT_actifs"(profil, jour) x
    GROUP BY x."patrimoineId"
  )
  SELECT w.id, w."stockCents",
         coalesce(a.nb_actifs, 0)::integer,
         coalesce(a.nb_cedes, 0)::integer,
         coalesce(a.acq, 0)::bigint,
         coalesce(a.val_act, 0)::bigint,
         (coalesce(a.val_act, 0) - coalesce(a.acq, 0))::bigint,
         coalesce(a.part_pat, 0)::bigint,
         coalesce(a.part_bud, 0)::bigint,
         CASE WHEN w."stockCents" IS NULL THEN NULL ELSE (w."stockCents" + coalesce(a.val_act, 0))::bigint END
  FROM "FUNC_PT_patrimoine"(profil, jour) w
  LEFT JOIN a ON a."patrimoineId" = w.id $$;

CALL "M_PROC_declarer_procedure"('PT', 'detail', 50, '02-lectures.sql', p_lecture => 'wealthDetail',
  p_enregistrer => false);

-- Cycles : chaque période enregistrée, avec le budget de vie et le patrimoine que suit sa liaison. Une période reste
-- listée même si la chaîne est incomplète (cycle ouvert avant la composition, par exemple).
CREATE OR REPLACE FUNCTION "FUNC_CL_cycles"(profil text, jour date)
RETURNS TABLE (id text, "cycleLinkId" text, "idCycle" text, "periodKey" text, "periodStart" date, "periodEnd" date,
               "openedAt" timestamptz, "closedAt" timestamptz, "budgetId" text, "budgetName" text, "patrimoineId" text,
               "patrimoineLabel" text)
LANGUAGE sql STABLE AS $$
  SELECT c.id, c."cycleLinkId", c."idCycle", c."periodKey", c."periodStart", c."periodEnd", c."openedAt", c."closedAt",
         l."budgetId", b.name, m."patrimoineId", p.label
  FROM "M_cycles" c
  LEFT JOIN "M_cycle_links" l ON (l.user_id, l.id) = (profil, c."cycleLinkId")
  LEFT JOIN "CL_bpm_compositions" m ON (m.user_id, m."budgetId") = (profil, l."budgetId")
  LEFT JOIN "MB_budgets" b ON (b.user_id, b.id) = (profil, l."budgetId")
  LEFT JOIN "PT_patrimoines" p ON (p.user_id, p.id) = (profil, m."patrimoineId")
  WHERE c.user_id = profil $$;

CALL "M_PROC_declarer_procedure"('CL', 'cycles', 50, '02-lectures.sql',
  p_enregistrer => false);

-- Résultats des clôtures d'une liaison de cycle (id = la liaison) : cumul, nombre de résultats positifs, négatifs et
-- nuls, pire et meilleur résultat, moyenne arrondie au centime (demi vers le haut).
CREATE OR REPLACE FUNCTION "FUNC_CL_resultats"(profil text, jour date)
RETURNS TABLE (id text, "cumulativeCents" bigint, "negativeCount" integer, "positiveCount" integer, "zeroCount" integer,
               "worstCents" bigint, "bestCents" bigint, "averageCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT c."cycleLinkId", sum(c."resultCents")::bigint, (count(*) FILTER (WHERE c."resultCents" < 0))::integer,
         (count(*) FILTER (WHERE c."resultCents" > 0))::integer, (count(*) FILTER (WHERE c."resultCents" = 0))::integer,
         min(c."resultCents"), max(c."resultCents"), floor(avg(c."resultCents") + 0.5)::bigint
  FROM "M_closures" c
  WHERE c.user_id = profil AND c.shared IS NOT TRUE
  GROUP BY c."cycleLinkId" $$;

CALL "M_PROC_declarer_procedure"('CL', 'resultats', 60, '02-lectures.sql', p_lecture => 'cycles',
  p_enregistrer => false);

-- Clôtures. Une clôture verse le résultat du cycle au patrimoine par une capitalisation : l'écart entre les deux doit
-- être nul. Une clôture sans versement (résultat nul, ancienne clôture) reste listée. Les projets dotés pendant la
-- période sont lus dans l'instantané figé à la clôture (`M_snapshot_items`).
CREATE OR REPLACE FUNCTION "FUNC_CL_clotures"(profil text, jour date)
RETURNS TABLE (id text, "patrimoineId" text, "resultCents" bigint, "capitalizationId" text, "transferredCents" bigint,
               "transferGapCents" bigint, "allocatedNames" text, "allocatedCount" integer, "allocatedCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT c.id, coalesce(k."patrimoineId", m."patrimoineId"), c."resultCents", k.id, k."amountCents",
         c."resultCents" - k."amountCents", d.noms, d.nombre, d.montant
  FROM "M_closures" c
  LEFT JOIN "CL_bpm_compositions" m ON (m.user_id, m."budgetId") = (profil, c."budgetId")
  LEFT JOIN "PT_capitalizations" k ON (k.user_id, k."sourceId") = (profil, c.id) AND k."sourceKind" = 'closure'
  CROSS JOIN LATERAL (
    SELECT count(*)::integer AS nombre, string_agg(btrim(x.nom), ', ' ORDER BY x.pos) FILTER (WHERE x.pos <= 3) AS noms,
           coalesce(sum(x.montant), 0)::bigint AS montant
    FROM (SELECT si.payload ->> 'name' AS nom, (si.payload ->> 'allocationCents')::bigint AS montant,
                 row_number() OVER (ORDER BY si.rang) AS pos
          FROM "M_snapshot_items" si
          WHERE (si.user_id, si.snapshot_id, si.kind) = (profil, c.id, 'project')
            AND coalesce((si.payload ->> 'allocatedInPeriod')::boolean, false)) AS x
  ) AS d
  WHERE c.user_id = profil AND c.shared IS NOT TRUE $$;

CALL "M_PROC_declarer_procedure"('CL', 'clotures', 70, '02-lectures.sql', p_lecture => 'allocations',
  p_enregistrer => false);

-- Flux du cycle. Chaque période de cycle croisée avec chaque budget du profil, puis les paiements de ce budget tombés dans
-- la période : reçu, dépensé, solde. Une période sans paiement reste listée avec des zéros. L'imputation d'un projet
-- peut tomber dans un autre cycle : elle est lue par "FUNC_MP_imputations".
CREATE OR REPLACE FUNCTION "FUNC_CL_flux_cycle"(profil text, jour date)
RETURNS TABLE (id text, "cycleLinkId" text, "budgetId" text, "periodStart" date, "periodEnd" date, "receivedCents" bigint,
               "spentCents" bigint, "netCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT concat_ws('|', c."cycleLinkId", b.id, c."periodStart", c."periodEnd"), c."cycleLinkId", b.id, c."periodStart",
         c."periodEnd", coalesce(sum(d."incomeCents"), 0)::bigint, coalesce(sum(d."expenseCents"), 0)::bigint,
         coalesce(sum(d."netCents"), 0)::bigint
  FROM "M_cycles" c
  JOIN "MB_budgets" b ON b.user_id = profil AND b.shared IS NOT TRUE
  LEFT JOIN "FUNC_MQ_flux_jour"(profil) d ON d."budgetId" = b.id
   AND "M_FUNC_dans_periode"(d."realizedDate", c."periodStart", c."periodEnd")
  WHERE c.user_id = profil
  GROUP BY c.id, c."cycleLinkId", c."periodStart", c."periodEnd", b.id $$;

CALL "M_PROC_declarer_procedure"('CL', 'flux_cycle', 80, '02-lectures.sql', p_lecture => 'payments',
  p_enregistrer => false);
