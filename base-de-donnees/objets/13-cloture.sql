-- Clôture du cycle (section Cycle, CL_) : la page « Clôture du cycle » lit ses points, ses comptes et ses impacts
-- dans la base. Trois procédures au mécanisme commun (08-procedures.sql), une par partie de la page :
--   PROC_CL_cloture_points   une ligne par point du cycle à clore : échéances prévues du budget de vie et des projets
--                            financés par le cycle, échéances écartées, décisions de financement ; son état (ouvert,
--                            reporté, clos), son écart au prévu, son report ;
--   PROC_CL_cloture          une ligne par cycle : phase, période à clore, comptes des points (par groupe), part
--                            traitée, écarts au prévu, règlements après le dernier jour, mouvements sans poste ;
--   PROC_CL_cloture_impacts  ce que la clôture laisse au cycle suivant : échéances récurrentes, ponctuelles, des
--                            projets, points reportés (en tout, vers le cycle suivant, par cycle), total et solde.
-- Le site lit ces lignes par les lectures `cloturePoints`, `cloture` et `clotureImpacts` ; il compose les libellés et
-- les textes (statuts, dates d'ouverture et de clôture, explications) sans rien compter ni additionner.

-- ===================================================================================================================
-- Fonctions d'appoint
-- ===================================================================================================================

-- Cadre de la clôture d'un profil, au jour donné : la période à clore est la première période non close du cycle si
-- elle est terminée (phase « to_close »), sinon la période courante (phase « running ») ; la suivante ; les cycles
-- où un point peut se reporter (à partir du plus tardif de la suivante et de la courante, autant que le réglage
-- seuil.report.cycles, leurs clés dans l'ordre) ; le nombre de cycles terminés en attente derrière la période à clore
-- (retard) ; les reports décidés pour cette période (plan de clôture du cycle, valable seulement en
-- phase de clôture et pour cette période ; l'ancienne forme « carry » vaut un report au cycle suivant).
CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_cadre"(profil text, jour date)
RETURNS TABLE (id text, vie text, ancrage integer, phase text, rang integer, "periodKey" text, "periodStart" date,
               "periodEnd" date, "nextKey" text, "nextStart" date, "nextEnd" date, "reportDebut" integer,
               "reportNombre" integer, "reportCles" text[], retard integer, reports jsonb)
LANGUAGE sql STABLE AS $$
  WITH c AS (
    SELECT l.id, m."budgetId" AS vie, l."anchorDay" AS ancrage, l."closingPlan" AS plan,
           "FUNC_CL_periode_rang"(l."startDate", l."anchorDay") AS premier,
           greatest("FUNC_CL_periode_rang"(l."startDate", l."anchorDay"), "FUNC_CL_periode_rang"(jour, l."anchorDay")) AS courant,
           (SELECT max(split_part(k."periodKey", '-', 1)::integer * 12 + split_part(k."periodKey", '-', 2)::integer - 1)
            FROM "CL_closures" k WHERE k.user_id = l.user_id AND k."cycleLinkId" = l.id) AS dernier_clos
    FROM "CL_cycle_links" l
    JOIN "CL_bpm_compositions" m ON (m.user_id, m.id) = (l.user_id, l."bpmCompositionId")
    WHERE l.user_id = profil AND "FUNC_CL_cycle_actif"(l.state)
  ),
  o AS (SELECT c.*, coalesce(c.dernier_clos + 1, c.premier) AS ouvert FROM c),
  p AS (
    SELECT o.*, CASE WHEN "FUNC_CL_periode_fin"(o.ouvert, o.ancrage) < jour THEN 'to_close' ELSE 'running' END AS phase,
           CASE WHEN "FUNC_CL_periode_fin"(o.ouvert, o.ancrage) < jour THEN o.ouvert ELSE o.courant END AS rang
    FROM o
  )
  SELECT p.id, p.vie, p.ancrage, p.phase, p.rang, "FUNC_CL_periode_cle"(p.rang), "FUNC_CL_periode_debut"(p.rang, p.ancrage),
         "FUNC_CL_periode_fin"(p.rang, p.ancrage), "FUNC_CL_periode_cle"(p.rang + 1),
         "FUNC_CL_periode_debut"(p.rang + 1, p.ancrage), "FUNC_CL_periode_fin"(p.rang + 1, p.ancrage),
         greatest(p.rang + 1, p.courant), outils."FUNC_reglage_entier"('seuil.report.cycles'),
         ARRAY(SELECT "FUNC_CL_periode_cle"(g.rang)
               FROM generate_series(greatest(p.rang + 1, p.courant),
                                    greatest(p.rang + 1, p.courant) + outils."FUNC_reglage_entier"('seuil.report.cycles') - 1) AS g(rang)
               ORDER BY g.rang),
         greatest(0, p.courant - p.ouvert),
         CASE WHEN p.phase = 'to_close' AND p.plan ->> 'periodKey' = "FUNC_CL_periode_cle"(p.rang)
              THEN (SELECT coalesce(jsonb_object_agg(x.id, "FUNC_CL_periode_cle"(p.rang + 1)), '{}'::jsonb)
                    FROM jsonb_array_elements_text(coalesce(p.plan -> 'carry', '[]'::jsonb)) AS x(id))
                   || coalesce(p.plan -> 'defer', '{}'::jsonb)
              ELSE '{}'::jsonb END
  FROM p $$;

-- Lignes prévues d'une fenêtre pour la clôture, par date prévue ("FUNC_MB_echeances") : celles du budget de vie et
-- celles des projets de la vie qu'il finance (projets en régime : enveloppe et date d'attribution), sauf les dépenses
-- de projet imputées au patrimoine (hors cycle). Chaque ligne dit si elle est un point du cycle : une occurrence de
-- récurrence, ou une saisie prévue (statut d'entrée « planned » ; repli sur son historique pour les données
-- anciennes), et son état au jour donné (réglée, non réalisée dans une période close, en retard, du jour, à venir).
CREATE OR REPLACE FUNCTION "FUNC_CL_lignes_cloture"(profil text, vie text, lien text, debut date, fin date, jour date)
RETURNS TABLE (id text, "pointId" text, kind text, "operationId" text, "recurrenceId" text, "occurrenceDate" date,
               "budgetId" text, projet boolean, direction text, label text, "plannedDate" date, "plannedCents" bigint,
               "realizedDate" date, "realizedCents" bigint, settled boolean, "costCenterId" text,
               "standardCostCenter" text, "categoryId" text, "taskId" text, point boolean, status text, herite boolean)
LANGUAGE sql STABLE AS $$
  WITH b AS (
    SELECT x.id, x.id <> vie AS projet, e."fundingSource"
    FROM "MB_budgets" x
    LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (x.user_id, x."coreProjectId")
    LEFT JOIN "FN_envelopes" e ON (e.user_id, e.id) = (p.user_id, p."envelopeId")
    WHERE x.user_id = profil
      AND (x.id = vie OR (x."parentBudgetId" = vie AND x.role = 'standard'
                          AND e."amountCents" IS NOT NULL AND e."allocationDate" IS NOT NULL))
  )
  SELECT e.id, coalesce(e."recurrenceId" || '@' || to_char(e."occurrenceDate", 'YYYY-MM-DD'), e.id), e.kind, e."operationId",
         e."recurrenceId", e."occurrenceDate", e."budgetId", b.projet, e.direction, e.label, e."plannedDate", e."plannedCents",
         e."realizedDate", e."realizedCents", e.settled, e."costCenterId", e."standardCostCenter", e."categoryId", e."taskId",
         e.kind = 'occurrence' OR e."recurrenceId" IS NOT NULL
           OR CASE WHEN o."entryStatus" IS NOT NULL THEN o."entryStatus" = 'planned'
                   ELSE o.status <> 'realized' OR o."carriedFrom" IS NOT NULL OR o."closedAt" IS NOT NULL
                        OR coalesce(o."lastChange" ->> 'command' = 'realizeOperation', false) END,
         CASE WHEN e.settled THEN 'settled'
              WHEN EXISTS (SELECT 1 FROM "CL_closures" k
                           WHERE k.user_id = profil AND k."cycleLinkId" = lien
                             AND outils."FUNC_dans_periode"(e."plannedDate", k."periodStart", k."periodEnd")) THEN 'unrealized'
              WHEN e."plannedDate" < jour THEN 'late'
              WHEN e."plannedDate" = jour THEN 'due'
              ELSE 'pending' END,
         o."carriedFrom" IS NOT NULL
  FROM "FUNC_MB_echeances"(profil, debut, fin, jour) e
  JOIN b ON b.id = e."budgetId"
  LEFT JOIN "MQ_operations" o ON (o.user_id, o.id) = (profil, e."operationId")
  LEFT JOIN "MB_recurrences" r ON (r.user_id, r.id) = (profil, e."recurrenceId")
  WHERE NOT b.projet
     OR "FUNC_MP_source_financement"(o."fundingSource",
                                     CASE WHEN o.id IS NOT NULL THEN o."plannedFundingSource" ELSE r."plannedFundingSource" END,
                                     b."fundingSource") <> 'patrimoine' $$;

-- Points du cycle à clore : (1) les échéances prévues de la période (budget de vie, projets financés par le cycle)
-- qui sont des points, closes si réglées, reportées si un report valable les vise, ouvertes sinon ; (2) les
-- échéances écartées ou prévisions annulées de la période (closes) ; (3) les décisions de financement des projets
-- du budget de vie demandées avant la fin de la période : en attente (ouvertes ou reportées), ou prises pendant la
-- période (closes). Pour une échéance réglée : son écart au prévu (en plus pour une entrée, en moins pour une
-- charge) et si elle l'a été après le dernier jour.
CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_points"(profil text, jour date)
RETURNS TABLE (id text, "cycleLinkId" text, "lineId" text, kind text, groupe text, "lineKind" text, "operationId" text,
               "recurrenceId" text, "occurrenceDate" date, "budgetId" text, direction text, label text,
               "plannedDate" date, "plannedCents" bigint, "realizedDate" date, "realizedCents" bigint,
               "costCenterId" text, "standardCostCenter" text, "categoryId" text, "taskId" text, status text,
               state text, outcome text, "deferTo" text, "decisionKind" text, "decisionId" text, herite boolean,
               "ecartCents" bigint, "apresFin" boolean)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT x.* FROM "FUNC_CL_cloture_cadre"(profil, jour) x),
  -- Cycles où un report vaut encore : un report vers un cycle terminé depuis tombe, le point redevient ouvert.
  cible AS (
    SELECT c.id AS lien, r.cle, r.id
    FROM c CROSS JOIN LATERAL jsonb_each_text(c.reports) AS r(id, cle)
    WHERE r.cle IN (SELECT "FUNC_CL_periode_cle"(g.rang)
                    FROM generate_series(c."reportDebut", c."reportDebut" + c."reportNombre" - 1) AS g(rang))
  ),
  l AS (
    SELECT c.id AS lien, c."periodEnd" AS fin, x.*
    FROM c CROSS JOIN LATERAL "FUNC_CL_lignes_cloture"(profil, c.vie, c.id, c."periodStart", c."periodEnd", jour) x
    WHERE x.point
  ),
  ecarte AS (
    SELECT c.id AS lien, o.*, b.id <> c.vie AS projet
    FROM c
    JOIN "MB_budgets" b ON b.user_id = profil
    LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
    LEFT JOIN "FN_envelopes" e ON (e.user_id, e.id) = (p.user_id, p."envelopeId")
    JOIN "MQ_operations" o ON o.user_id = profil AND o."budgetId" = b.id
    WHERE (b.id = c.vie OR (b."parentBudgetId" = c.vie AND b.role = 'standard'
                            AND e."amountCents" IS NOT NULL AND e."allocationDate" IS NOT NULL))
      AND o.status = 'cancelled' AND o."cancelledFrom" = 'planned' AND o."carriedTo" IS NULL
      AND coalesce(o."cancelReason", '') NOT LIKE 'Reportée%'
      AND outils."FUNC_dans_periode"(o.date, c."periodStart", c."periodEnd")
      AND (b.id = c.vie OR "FUNC_MP_source_financement"(o."fundingSource", o."plannedFundingSource", e."fundingSource") <> 'patrimoine')
  ),
  d AS (
    SELECT c.id AS lien, c."periodStart" AS debut, c."periodEnd" AS fin, 'overrun'::text AS sorte, x.id, b.id AS "budgetId",
           CASE WHEN x."requesterType" = 'task' THEN x."requesterId" END AS "taskId",
           x."amountCents", x.status, x."requestedAt", x."decidedAt"
    FROM c
    JOIN "MB_budgets" b ON b.user_id = profil AND b."parentBudgetId" = c.vie AND b.role = 'standard'
    JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
    JOIN "FN_envelope_overruns" x ON x.user_id = profil AND x."envelopeId" = p."envelopeId"
    UNION ALL
    SELECT c.id, c."periodStart", c."periodEnd", 'request', x.id, b.id,
           x."requesterId", x."amountCents", x.status, x."requestedAt", x."decidedAt"
    FROM c
    JOIN "MB_budgets" b ON b.user_id = profil AND b."parentBudgetId" = c.vie AND b.role = 'standard'
    JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
    JOIN "FN_envelope_requests" x ON x.user_id = profil AND x."envelopeId" = p."envelopeId"
     AND x."overrunId" IS NULL AND x."requesterType" = 'task'
  )
  SELECT l."pointId", l.lien, l.id, 'line', CASE WHEN l.projet THEN 'projects' WHEN l.direction = 'income' THEN 'income' ELSE 'charges' END,
         l.kind, l."operationId", l."recurrenceId", l."occurrenceDate", l."budgetId", l.direction, l.label, l."plannedDate",
         l."plannedCents", l."realizedDate", l."realizedCents", l."costCenterId", l."standardCostCenter", l."categoryId",
         l."taskId", l.status,
         CASE WHEN l.settled THEN 'closed' WHEN t.cle IS NOT NULL THEN 'deferred' ELSE 'open' END,
         CASE WHEN l.settled THEN 'settled' END, CASE WHEN NOT l.settled THEN t.cle END, NULL, NULL, l.herite,
         CASE WHEN l.settled AND l."realizedCents" IS NOT NULL AND l."realizedCents" <> l."plannedCents"
              THEN CASE WHEN l.direction = 'income' THEN l."realizedCents" - l."plannedCents" ELSE l."plannedCents" - l."realizedCents" END END,
         l.settled AND l."realizedDate" > l.fin
  FROM l LEFT JOIN cible t ON (t.lien, t.id) = (l.lien, l."pointId")
  UNION ALL
  SELECT coalesce(e."recurrenceId" || '@' || to_char(e."occurrenceDate", 'YYYY-MM-DD'), e.id), e.lien, e.id, 'line',
         CASE WHEN e.projet THEN 'projects' WHEN e.direction = 'income' THEN 'income' ELSE 'charges' END,
         'operation', e.id, e."recurrenceId", e."occurrenceDate", e."budgetId", e.direction, e.label, e.date, e."amountCents",
         NULL, NULL, e."costCenterId", e."standardCostCenter", e."categoryId", e."taskId", 'skipped', 'closed', 'skipped',
         NULL, NULL, NULL, e."carriedFrom" IS NOT NULL, NULL, false
  FROM ecarte e
  UNION ALL
  SELECT d.sorte || ':' || d.id, d.lien, NULL, 'decision', 'decisions', NULL, NULL, NULL, NULL, d."budgetId", 'charge', NULL,
         d."requestedAt", d."amountCents", NULL, NULL, NULL, NULL, NULL, d."taskId",
         CASE WHEN d.status = 'pending' THEN 'awaiting' ELSE d.status END,
         CASE WHEN d.status <> 'pending' THEN 'closed' WHEN t.cle IS NOT NULL THEN 'deferred' ELSE 'open' END,
         CASE WHEN d.status <> 'pending' THEN d.status END, CASE WHEN d.status = 'pending' THEN t.cle END,
         d.sorte, d.id, d."requestedAt" < d.debut, NULL, false
  FROM d LEFT JOIN cible t ON (t.lien, t.id) = (d.lien, d.sorte || ':' || d.id)
  WHERE d."requestedAt" IS NOT NULL AND d."requestedAt" <= d.fin
    AND (d.status = 'pending' OR outils."FUNC_dans_periode"(d."decidedAt", d.debut, d.fin)) $$;

-- Comptes de la clôture, une ligne par cycle : phase, période à clore et suivante ; points par état et par groupe
-- (traités = clos ou reportés ; part traitée arrondie à l'entier inférieur, 100 % sans point) ; points hérités d'un
-- cycle précédent ; règlements différents du prévu (nombre et écart cumulé) et réglés après le dernier jour ;
-- mouvements du budget de vie de la période (réglés à leur date réelle, prévus encore ouverts) et ceux sans poste
-- connu (aucun poste, fiche disparue, poste standard retiré du réglage) ; points traités par groupe ; cycles terminés
-- en attente ; jours de la période (en tout, écoulés au jour donné, restants) ; cycles où un point peut se reporter.
CREATE OR REPLACE FUNCTION "FUNC_CL_cloture"(profil text, jour date)
RETURNS TABLE (id text, phase text, "periodKey" text, "nextKey" text, total integer, ouverts integer, clos integer,
               reportes integer, herites integer, traites integer, pourcent integer,
               "incomeTotal" integer, "incomeOuverts" integer, "chargesTotal" integer, "chargesOuverts" integer,
               "projectsTotal" integer, "projectsOuverts" integer, "decisionsTotal" integer, "decisionsOuverts" integer,
               ecarts integer, "ecartsCents" bigint, tardifs integer, mouvements integer, "mouvementsSansPoste" integer,
               "mouvementsRattaches" integer, "incomeFaits" integer, "chargesFaits" integer, "projectsFaits" integer,
               "decisionsFaits" integer, retard integer, "joursTotal" integer, "joursEcoules" integer,
               "joursRestants" integer, "reportCles" text[])
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT x.*, x."periodEnd" - x."periodStart" + 1 AS jours,
                    least(greatest(jour - x."periodStart" + 1, 0), x."periodEnd" - x."periodStart" + 1) AS ecoules
             FROM "FUNC_CL_cloture_cadre"(profil, jour) x),
  p AS (SELECT x.* FROM "FUNC_CL_cloture_points"(profil, jour) x),
  n AS (
    SELECT p."cycleLinkId", count(*)::integer AS total,
           count(*) FILTER (WHERE p.state = 'open')::integer AS ouverts,
           count(*) FILTER (WHERE p.state = 'closed')::integer AS clos,
           count(*) FILTER (WHERE p.state = 'deferred')::integer AS reportes,
           count(*) FILTER (WHERE p.herite)::integer AS herites,
           count(*) FILTER (WHERE p.groupe = 'income')::integer AS i_t,
           count(*) FILTER (WHERE p.groupe = 'income' AND p.state = 'open')::integer AS i_o,
           count(*) FILTER (WHERE p.groupe = 'charges')::integer AS c_t,
           count(*) FILTER (WHERE p.groupe = 'charges' AND p.state = 'open')::integer AS c_o,
           count(*) FILTER (WHERE p.groupe = 'projects')::integer AS p_t,
           count(*) FILTER (WHERE p.groupe = 'projects' AND p.state = 'open')::integer AS p_o,
           count(*) FILTER (WHERE p.groupe = 'decisions')::integer AS d_t,
           count(*) FILTER (WHERE p.groupe = 'decisions' AND p.state = 'open')::integer AS d_o,
           count(p."ecartCents")::integer AS ecarts,
           coalesce(sum(p."ecartCents"), 0)::bigint AS ecarts_cents,
           count(*) FILTER (WHERE p."apresFin")::integer AS tardifs
    FROM p GROUP BY p."cycleLinkId"
  ),
  -- Mouvements du budget de vie de la période : réglés à leur date réelle, puis prévus non réglés.
  m AS (
    SELECT c.id, o."costCenterId", o."standardCostCenter"
    FROM c JOIN "MQ_operations" o ON o.user_id = profil AND o."budgetId" = c.vie
    WHERE "FUNC_MQ_mouvement_regle"(o.status) AND outils."FUNC_dans_periode"(o."realizedDate", c."periodStart", c."periodEnd")
    UNION ALL
    SELECT c.id, e."costCenterId", e."standardCostCenter"
    FROM c CROSS JOIN LATERAL "FUNC_MB_echeances"(profil, c."periodStart", c."periodEnd", jour) e
    WHERE e."budgetId" = c.vie AND NOT e.settled
  ),
  mp AS (
    SELECT m.id, count(*)::integer AS mouvements,
           count(*) FILTER (WHERE NOT m.connu)::integer AS sans_poste,
           count(*) FILTER (WHERE m.connu)::integer AS rattaches
    FROM (SELECT m.id, coalesce(CASE WHEN m."costCenterId" IS NOT NULL THEN k.label
                                     ELSE "FUNC_MB_poste_standard"(m."standardCostCenter") END NOT LIKE '%(retiré)', false) AS connu
          FROM m LEFT JOIN "MB_cost_centers" k ON (k.user_id, k.id) = (profil, m."costCenterId")) m
    GROUP BY m.id
  )
  SELECT c.id, c.phase, c."periodKey", c."nextKey", coalesce(n.total, 0), coalesce(n.ouverts, 0), coalesce(n.clos, 0),
         coalesce(n.reportes, 0), coalesce(n.herites, 0), coalesce(n.clos + n.reportes, 0),
         CASE WHEN coalesce(n.total, 0) = 0 THEN 100 ELSE floor((n.clos + n.reportes) * 100.0 / n.total)::integer END,
         coalesce(n.i_t, 0), coalesce(n.i_o, 0), coalesce(n.c_t, 0), coalesce(n.c_o, 0), coalesce(n.p_t, 0), coalesce(n.p_o, 0),
         coalesce(n.d_t, 0), coalesce(n.d_o, 0), coalesce(n.ecarts, 0), coalesce(n.ecarts_cents, 0), coalesce(n.tardifs, 0),
         coalesce(mp.mouvements, 0), coalesce(mp.sans_poste, 0), coalesce(mp.rattaches, 0),
         coalesce(n.i_t - n.i_o, 0), coalesce(n.c_t - n.c_o, 0), coalesce(n.p_t - n.p_o, 0), coalesce(n.d_t - n.d_o, 0),
         c.retard, c.jours, c.ecoules, c.jours - c.ecoules, c."reportCles"
  FROM c
  LEFT JOIN n ON n."cycleLinkId" = c.id
  LEFT JOIN mp ON mp.id = c.id $$;

-- Ce que la clôture laisse au cycle suivant : ses échéances encore ouvertes, récurrentes (occurrences et mouvements
-- issus d'une récurrence) et ponctuelles du budget de vie, celles des projets financés par le cycle ; les points
-- reportés (tous, ceux qui vont au cycle suivant, et par cycle visé). Pour chacun : nombre, entrées
-- (budget.entreesDesLignes) et charges (budget.chargesDesLignes). Le total additionne échéances récurrentes,
-- ponctuelles, des projets et points reportés au cycle suivant ; son solde suit la formule budget.solde.
CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_impacts"(profil text, jour date)
RETURNS TABLE (id text, "cycleLinkId" text, sorte text, cle text, nombre integer, "incomeCents" bigint,
               "chargeCents" bigint, "balanceCents" bigint)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  ligne constant text[] := ARRAY['montantPrevu', 'montantRegle', 'estEntree', 'estRegle', 'estOuvert', 'estNonRealise', 'estSpeciale'];
  ligne_sql constant text[] := ARRAY['x."plannedCents"', 'NULL', '(x.direction = ''income'')::integer', '0', '1', '0', '0'];
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH c AS (SELECT y.* FROM "FUNC_CL_cloture_cadre"($1, $2) y),
    -- Points reportés du cycle (lus une fois).
    r AS (
      SELECT p."cycleLinkId", p."deferTo", p.direction, p."plannedCents"
      FROM "FUNC_CL_cloture_points"($1, $2) p WHERE p.state = 'deferred' AND p.kind = 'line'
    ),
    s AS (
      SELECT c.id AS lien,
             CASE WHEN l.projet THEN 'projects' WHEN l.kind = 'occurrence' OR l."recurrenceId" IS NOT NULL THEN 'recurring'
                  ELSE 'planned' END AS sorte,
             ''::text AS cle, l.direction, l."plannedCents"
      FROM c CROSS JOIN LATERAL "FUNC_CL_lignes_cloture"($1, c.vie, c.id, c."nextStart", c."nextEnd", $2) l
      WHERE NOT l.settled
      UNION ALL
      SELECT p."cycleLinkId", 'deferred', '', p.direction, p."plannedCents" FROM r p
      UNION ALL
      SELECT p."cycleLinkId", 'intoNext', '', p.direction, p."plannedCents"
      FROM r p JOIN c ON c.id = p."cycleLinkId" WHERE p."deferTo" = c."nextKey"
      UNION ALL
      SELECT p."cycleLinkId", 'cycle', p."deferTo", p.direction, p."plannedCents" FROM r p
    ),
    -- Chaque partie existe, même vide (nombre 0) ; un cycle visé n'existe que s'il reçoit un point.
    v AS (
      SELECT c.id AS lien, x.sorte, ''::text AS cle FROM c CROSS JOIN unnest(ARRAY['recurring', 'planned', 'projects', 'deferred', 'intoNext']) AS x(sorte)
      UNION
      SELECT s.lien, s.sorte, s.cle FROM s WHERE s.sorte = 'cycle'
    ),
    f AS (
      SELECT v.lien, v.sorte, v.cle, count(x.direction)::integer AS nombre,
             outils."FUNC_arrondi"(coalesce(sum(%1$s) FILTER (WHERE x.direction IS NOT NULL), 0), %2$s)::bigint AS entrees,
             outils."FUNC_arrondi"(coalesce(sum(%3$s) FILTER (WHERE x.direction IS NOT NULL), 0), %4$s)::bigint AS charges
      FROM v LEFT JOIN s x ON (x.lien, x.sorte, x.cle) = (v.lien, v.sorte, v.cle)
      GROUP BY v.lien, v.sorte, v.cle
    ),
    t AS (
      SELECT f.lien, sum(f.entrees)::bigint AS entrees, sum(f.charges)::bigint AS charges
      FROM f WHERE f.sorte IN ('recurring', 'planned', 'projects', 'intoNext') GROUP BY f.lien
    )
    SELECT f.sorte || '|' || f.cle, f.lien, f.sorte, f.cle, f.nombre, f.entrees, f.charges, NULL::bigint FROM f
    UNION ALL
    SELECT 'total|', t.lien, 'total', '', NULL, t.entrees, t.charges, (%5$s)::bigint FROM t
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('budget.entreesDesLignes', ligne, ligne_sql),
    coalesce(outils."FUNC_formule_decimales"('budget.entreesDesLignes')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('budget.chargesDesLignes', ligne, ligne_sql),
    coalesce(outils."FUNC_formule_decimales"('budget.chargesDesLignes')::text, 'NULL'),
    outils."FUNC_formule_arrondie"('budget.solde', ARRAY['entrees', 'charges'], ARRAY['t.entrees', 't.charges']))
  USING profil, jour;
END $$;

-- ===================================================================================================================
-- Procédures (mécanisme commun, voir 08-procedures.sql)
-- ===================================================================================================================

-- Entrées communes de la clôture : tout ce qui change ses points et ses comptes, une ligne par objet lu (sorte,
-- identifiant, valeurs), dans un ordre fixe — budgets, mouvements (historique de saisie compris), récurrences,
-- liaisons de cycle (plan de clôture compris), compositions, clôtures, demandes de part, dépassements, postes —,
-- puis les réglages et les formules en vigueur.
CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_entrees_communes"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'budget' AS sorte, b.id, row(b.role, b."parentBudgetId", b."coreProjectId")::text AS valeurs
    FROM "MB_budgets" b WHERE b.user_id = profil
    UNION ALL
    SELECT 'projet', p.id, row(p."envelopeId")::text FROM "MP_core_projects" p WHERE p.user_id = profil
    UNION ALL
    SELECT 'enveloppe', e.id, row(e."amountCents", e."allocationDate", e."fundingSource")::text
    FROM "FN_envelopes" e WHERE e.user_id = profil
    UNION ALL
    SELECT 'mouvement', o.id, row(o."budgetId", o."taskId", o.status, o.direction, o.label, o."amountCents", o."realizedAmountCents",
                                  o.date, o."realizedDate", o."recurrenceId", o."occurrenceDate", o."fundingSource",
                                  o."plannedFundingSource", o."costCenterId", o."standardCostCenter", o."categoryId",
                                  o."entryStatus", o."carriedFrom", o."carriedTo", o."closedAt", o."lastChange" ->> 'command',
                                  o."cancelledFrom", o."cancelReason")::text
    FROM "MQ_operations" o WHERE o.user_id = profil
    UNION ALL
    SELECT 'recurrence', r.id, row(r."budgetId", r.direction, r.label, r."amountCents", r.cadence, r."firstDate", r."endDate",
                                   r."cancelledAt", r."plannedFundingSource", r."costCenterId", r."standardCostCenter",
                                   r."categoryId", r."taskId")::text
    FROM "MB_recurrences" r WHERE r.user_id = profil
    UNION ALL
    SELECT 'liaison', l.id, row(l."anchorDay", l."startDate", l.state, l."bpmCompositionId", l."closingPlan")::text
    FROM "CL_cycle_links" l WHERE l.user_id = profil
    UNION ALL
    SELECT 'composition', m.id, row(m."budgetId")::text FROM "CL_bpm_compositions" m WHERE m.user_id = profil
    UNION ALL
    SELECT 'cloture', k.id, row(k."cycleLinkId", k."periodKey", k."periodStart", k."periodEnd")::text
    FROM "CL_closures" k WHERE k.user_id = profil
    UNION ALL
    SELECT 'demande', d.id, row(d."envelopeId", d."requesterType", d."requesterId", d."overrunId", d."amountCents", d.status, d."requestedAt",
                                d."decidedAt")::text
    FROM "FN_envelope_requests" d WHERE d.user_id = profil
    UNION ALL
    SELECT 'depassement', x.id, row(x."envelopeId", x."requesterType", x."requesterId", x."amountCents", x.status, x."requestedAt", x."decidedAt")::text
    FROM "FN_envelope_overruns" x WHERE x.user_id = profil
    UNION ALL
    SELECT 'poste', c.id, row(c.label)::text FROM "MB_cost_centers" c WHERE c.user_id = profil
    UNION ALL
    SELECT 'reglage', g.cle, outils."FUNC_reglage"(g.cle)::text
    FROM unnest(ARRAY['budget.centresStandards', 'seuil.report.cycles']) AS g(cle)
    UNION ALL
    SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
    FROM unnest(ARRAY['budget.entreesDesLignes', 'budget.chargesDesLignes', 'budget.solde']) AS f(cle)
  ) x
  ORDER BY x.sorte, x.id $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_points_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_impacts_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_entrees_communes"(profil) e $$;

-- Tables des entrées enregistrées et des résultats enregistrés (mêmes colonnes que les fonctions de calcul).
CREATE TABLE IF NOT EXISTS "CL_ent_cloture_points" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_cloture_points" (
  user_id text NOT NULL, id text NOT NULL, "cycleLinkId" text, "lineId" text, kind text, groupe text, "lineKind" text, "operationId" text, "recurrenceId" text, "occurrenceDate" date, "budgetId" text, direction text, label text, "plannedDate" date, "plannedCents" bigint, "realizedDate" date, "realizedCents" bigint, "costCenterId" text, "standardCostCenter" text, "categoryId" text, "taskId" text, status text, state text, outcome text, "deferTo" text, "decisionKind" text, "decisionId" text, herite boolean, "ecartCents" bigint, "apresFin" boolean,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_cloture" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_cloture" (
  user_id text NOT NULL, id text NOT NULL, phase text, "periodKey" text, "nextKey" text, total integer, ouverts integer, clos integer, reportes integer, herites integer, traites integer, pourcent integer, "incomeTotal" integer, "incomeOuverts" integer, "chargesTotal" integer, "chargesOuverts" integer, "projectsTotal" integer, "projectsOuverts" integer, "decisionsTotal" integer, "decisionsOuverts" integer, ecarts integer, "ecartsCents" bigint, tardifs integer, mouvements integer, "mouvementsSansPoste" integer, "mouvementsRattaches" integer, "incomeFaits" integer, "chargesFaits" integer, "projectsFaits" integer, "decisionsFaits" integer, retard integer, "joursTotal" integer, "joursEcoules" integer, "joursRestants" integer, "reportCles" text[],
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_cloture_impacts" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_cloture_impacts" (
  user_id text NOT NULL, id text NOT NULL, "cycleLinkId" text, sorte text, cle text, nombre integer, "incomeCents" bigint, "chargeCents" bigint, "balanceCents" bigint,
  PRIMARY KEY (user_id, id));

-- Points du cycle à clore du profil, au jour donné (calcul : "FUNC_CL_cloture_points").
CREATE OR REPLACE PROCEDURE "PROC_CL_cloture_points"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_cloture_points';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `cloture` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('cloture', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_cloture_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_cloture_points" WHERE user_id = profil;
      INSERT INTO "CL_ent_cloture_points" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_points_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_points_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."cycleLinkId", r."lineId", r.kind, r.groupe, r."lineKind", r."operationId", r."recurrenceId",
        r."occurrenceDate", r."budgetId", r.direction, r.label, r."plannedDate", r."plannedCents",
        r."realizedDate", r."realizedCents", r."costCenterId", r."standardCostCenter", r."categoryId",
        r."taskId", r.status, r.state, r.outcome, r."deferTo", r."decisionKind", r."decisionId", r.herite,
        r."ecartCents", r."apresFin"
        FROM "CL_res_cloture_points" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."cycleLinkId", f."lineId", f.kind, f.groupe, f."lineKind", f."operationId", f."recurrenceId",
        f."occurrenceDate", f."budgetId", f.direction, f.label, f."plannedDate", f."plannedCents",
        f."realizedDate", f."realizedCents", f."costCenterId", f."standardCostCenter", f."categoryId",
        f."taskId", f.status, f.state, f.outcome, f."deferTo", f."decisionKind", f."decisionId", f.herite,
        f."ecartCents", f."apresFin"
        FROM "FUNC_CL_cloture_points"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_cloture_points" WHERE user_id = profil;
    INSERT INTO "CL_ent_cloture_points" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_points_entrees"(profil) e;
    DELETE FROM "CL_res_cloture_points" WHERE user_id = profil;
    INSERT INTO "CL_res_cloture_points" (user_id, id, "cycleLinkId", "lineId", kind, groupe, "lineKind", "operationId", "recurrenceId", "occurrenceDate",
      "budgetId", direction, label, "plannedDate", "plannedCents", "realizedDate", "realizedCents",
      "costCenterId", "standardCostCenter", "categoryId", "taskId", status, state, outcome, "deferTo",
      "decisionKind", "decisionId", herite, "ecartCents", "apresFin")
    SELECT profil, f.id, f."cycleLinkId", f."lineId", f.kind, f.groupe, f."lineKind", f."operationId", f."recurrenceId",
      f."occurrenceDate", f."budgetId", f.direction, f.label, f."plannedDate", f."plannedCents",
      f."realizedDate", f."realizedCents", f."costCenterId", f."standardCostCenter", f."categoryId",
      f."taskId", f.status, f.state, f.outcome, f."deferTo", f."decisionKind", f."decisionId", f.herite,
      f."ecartCents", f."apresFin"
    FROM "FUNC_CL_cloture_points"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."cycleLinkId", r."lineId", r.kind, r.groupe, r."lineKind", r."operationId", r."recurrenceId",
    r."occurrenceDate", r."budgetId", r.direction, r.label, r."plannedDate", r."plannedCents",
    r."realizedDate", r."realizedCents", r."costCenterId", r."standardCostCenter", r."categoryId", r."taskId",
    r.status, r.state, r.outcome, r."deferTo", r."decisionKind", r."decisionId", r.herite, r."ecartCents",
    r."apresFin"
    FROM "CL_res_cloture_points" r WHERE r.user_id = profil;
END $$;

-- Comptes de la clôture du profil, au jour donné (calcul : "FUNC_CL_cloture").
CREATE OR REPLACE PROCEDURE "PROC_CL_cloture"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_cloture';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `cloture` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('cloture', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_cloture_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_cloture" WHERE user_id = profil;
      INSERT INTO "CL_ent_cloture" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r.phase, r."periodKey", r."nextKey", r.total, r.ouverts, r.clos, r.reportes, r.herites,
        r.traites, r.pourcent, r."incomeTotal", r."incomeOuverts", r."chargesTotal", r."chargesOuverts",
        r."projectsTotal", r."projectsOuverts", r."decisionsTotal", r."decisionsOuverts", r.ecarts,
        r."ecartsCents", r.tardifs, r.mouvements, r."mouvementsSansPoste", r."mouvementsRattaches",
        r."incomeFaits", r."chargesFaits", r."projectsFaits", r."decisionsFaits", r.retard, r."joursTotal",
        r."joursEcoules", r."joursRestants", r."reportCles"
        FROM "CL_res_cloture" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f.phase, f."periodKey", f."nextKey", f.total, f.ouverts, f.clos, f.reportes, f.herites,
        f.traites, f.pourcent, f."incomeTotal", f."incomeOuverts", f."chargesTotal", f."chargesOuverts",
        f."projectsTotal", f."projectsOuverts", f."decisionsTotal", f."decisionsOuverts", f.ecarts,
        f."ecartsCents", f.tardifs, f.mouvements, f."mouvementsSansPoste", f."mouvementsRattaches",
        f."incomeFaits", f."chargesFaits", f."projectsFaits", f."decisionsFaits", f.retard, f."joursTotal",
        f."joursEcoules", f."joursRestants", f."reportCles"
        FROM "FUNC_CL_cloture"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_cloture" WHERE user_id = profil;
    INSERT INTO "CL_ent_cloture" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_entrees"(profil) e;
    DELETE FROM "CL_res_cloture" WHERE user_id = profil;
    INSERT INTO "CL_res_cloture" (user_id, id, phase, "periodKey", "nextKey", total, ouverts, clos, reportes, herites, traites, pourcent,
      "incomeTotal", "incomeOuverts", "chargesTotal", "chargesOuverts", "projectsTotal", "projectsOuverts",
      "decisionsTotal", "decisionsOuverts", ecarts, "ecartsCents", tardifs, mouvements, "mouvementsSansPoste",
      "mouvementsRattaches", "incomeFaits", "chargesFaits", "projectsFaits", "decisionsFaits", retard,
      "joursTotal", "joursEcoules", "joursRestants", "reportCles")
    SELECT profil, f.id, f.phase, f."periodKey", f."nextKey", f.total, f.ouverts, f.clos, f.reportes, f.herites, f.traites,
      f.pourcent, f."incomeTotal", f."incomeOuverts", f."chargesTotal", f."chargesOuverts", f."projectsTotal",
      f."projectsOuverts", f."decisionsTotal", f."decisionsOuverts", f.ecarts, f."ecartsCents", f.tardifs,
      f.mouvements, f."mouvementsSansPoste", f."mouvementsRattaches", f."incomeFaits", f."chargesFaits",
      f."projectsFaits", f."decisionsFaits", f.retard, f."joursTotal", f."joursEcoules", f."joursRestants",
      f."reportCles"
    FROM "FUNC_CL_cloture"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r.phase, r."periodKey", r."nextKey", r.total, r.ouverts, r.clos, r.reportes, r.herites, r.traites,
    r.pourcent, r."incomeTotal", r."incomeOuverts", r."chargesTotal", r."chargesOuverts", r."projectsTotal",
    r."projectsOuverts", r."decisionsTotal", r."decisionsOuverts", r.ecarts, r."ecartsCents", r.tardifs,
    r.mouvements, r."mouvementsSansPoste", r."mouvementsRattaches", r."incomeFaits", r."chargesFaits",
    r."projectsFaits", r."decisionsFaits", r.retard, r."joursTotal", r."joursEcoules", r."joursRestants",
    r."reportCles"
    FROM "CL_res_cloture" r WHERE r.user_id = profil;
END $$;

-- Ce que la clôture laisse au cycle suivant, pour le profil, au jour donné (calcul : "FUNC_CL_cloture_impacts").
CREATE OR REPLACE PROCEDURE "PROC_CL_cloture_impacts"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_cloture_impacts';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `cloture` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('cloture', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_cloture_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_cloture_impacts" WHERE user_id = profil;
      INSERT INTO "CL_ent_cloture_impacts" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_impacts_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_impacts_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."cycleLinkId", r.sorte, r.cle, r.nombre, r."incomeCents", r."chargeCents", r."balanceCents"
        FROM "CL_res_cloture_impacts" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."cycleLinkId", f.sorte, f.cle, f.nombre, f."incomeCents", f."chargeCents", f."balanceCents"
        FROM "FUNC_CL_cloture_impacts"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_cloture_impacts" WHERE user_id = profil;
    INSERT INTO "CL_ent_cloture_impacts" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_cloture_impacts_entrees"(profil) e;
    DELETE FROM "CL_res_cloture_impacts" WHERE user_id = profil;
    INSERT INTO "CL_res_cloture_impacts" (user_id, id, "cycleLinkId", sorte, cle, nombre, "incomeCents", "chargeCents", "balanceCents")
    SELECT profil, f.id, f."cycleLinkId", f.sorte, f.cle, f.nombre, f."incomeCents", f."chargeCents", f."balanceCents"
    FROM "FUNC_CL_cloture_impacts"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."cycleLinkId", r.sorte, r.cle, r.nombre, r."incomeCents", r."chargeCents", r."balanceCents"
    FROM "CL_res_cloture_impacts" r WHERE r.user_id = profil;
END $$;
