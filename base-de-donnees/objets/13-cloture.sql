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

-- Cadre de la clôture d'un profil, au jour donné (projection spécialisée du cadre unique FUNC_CL_liaisons_cadre) :
-- période à clore et suivante, fenêtre des cycles où un point peut se reporter (seuil.report.cycles), et retard.
CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_cadre"(profil text, jour date)
RETURNS TABLE (id text, vie text, ancrage integer, phase text, rang integer, "periodKey" text, "periodStart" date,
               "periodEnd" date, "nextKey" text, "nextStart" date, "nextEnd" date, "reportDebut" integer,
               "reportNombre" integer, "reportCles" text[], retard integer)
LANGUAGE sql STABLE AS $$
  SELECT p."cycleLinkId", p.vie, p.ancrage, p.phase, p."clotureRang",
         "FUNC_CL_periode_cle"(p."clotureRang"), "FUNC_CL_periode_debut"(p."clotureRang", p.ancrage),
         "FUNC_CL_periode_fin"(p."clotureRang", p.ancrage), "FUNC_CL_periode_cle"(p."clotureRang" + 1),
         "FUNC_CL_periode_debut"(p."clotureRang" + 1, p.ancrage), "FUNC_CL_periode_fin"(p."clotureRang" + 1, p.ancrage),
         greatest(p."clotureRang" + 1, p.courant), outils."FUNC_reglage_entier"('seuil.report.cycles'),
         ARRAY(SELECT "FUNC_CL_periode_cle"(g.rang)
               FROM generate_series(greatest(p."clotureRang" + 1, p.courant),
                                    greatest(p."clotureRang" + 1, p.courant) + outils."FUNC_reglage_entier"('seuil.report.cycles') - 1) AS g(rang)
               ORDER BY g.rang),
         p.retard
  FROM "FUNC_CL_liaisons_cadre"(profil, jour) p $$;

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
    SELECT c.id AS lien, d."targetPeriodKey" AS cle, d."pointId" AS id
    FROM c
    JOIN "CL_closing_decisions" d
      ON (d.user_id, d."cycleLinkId", d."periodKey") = (profil, c.id, c."periodKey")
     AND "FUNC_CL_decision_active"(d.state)
    WHERE c.phase = 'to_close'
      AND d."targetPeriodKey" IN (SELECT "FUNC_CL_periode_cle"(g.rang)
                                  FROM generate_series(c."reportDebut", c."reportDebut" + c."reportNombre" - 1) AS g(rang))
  ),
  l AS (
    SELECT c.id AS lien, c."periodEnd" AS fin, x.*
    FROM c CROSS JOIN LATERAL "FUNC_MB_lignes_prevues_cadre"(profil, c.vie, c.id, c."periodStart", c."periodEnd", jour, 'cloture') x
    WHERE x.point
  ),
  ecarte AS (
    SELECT c.id AS lien, o.*, b.projet
    FROM c
    CROSS JOIN LATERAL "FUNC_MB_budgets_cycle"(profil, c.vie, true, true) b
    JOIN "MQ_operations" o ON o.user_id = profil AND o."budgetId" = b.id
    WHERE "FUNC_MQ_mouvement_annule"(o.status) AND o."cancelledFrom" = 'planned' AND o."carriedToPeriodKey" IS NULL
      AND coalesce(o."cancelReason", '') NOT LIKE 'Reportée%'
      AND outils."FUNC_dans_periode"(o.date, c."periodStart", c."periodEnd")
      AND (NOT b.projet OR "FUNC_MP_source_financement"(o."fundingSource", o."plannedFundingSource", b."fundingSource") <> 'patrimoine')
  ),
  bp AS (
    SELECT c.id AS lien, c."periodStart" AS debut, c."periodEnd" AS fin, b.id AS "budgetId", b."envelopeId"
    FROM c
    CROSS JOIN LATERAL "FUNC_MB_budgets_cycle"(profil, c.vie, false, false) b
    WHERE b."envelopeId" IS NOT NULL
  ),
  d AS (
    SELECT bp.lien, bp.debut, bp.fin, 'overrun'::text AS sorte, x.id, bp."budgetId",
           CASE WHEN x."requesterType" = 'task' THEN x."requesterId" END AS "taskId",
           x."amountCents", x.status, x."requestedAt", x."decidedAt"
    FROM bp
    JOIN "FN_envelope_overruns" x ON x.user_id = profil AND x."envelopeId" = bp."envelopeId"
    UNION ALL
    SELECT bp.lien, bp.debut, bp.fin, 'request', x.id, bp."budgetId",
           x."requesterId", x."amountCents", x.status, x."requestedAt", x."decidedAt"
    FROM bp
    JOIN "FN_envelope_requests" x ON x.user_id = profil AND x."envelopeId" = bp."envelopeId"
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
         NULL, NULL, NULL, e."carriedFromLineId" IS NOT NULL, NULL, false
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
      FROM c CROSS JOIN LATERAL "FUNC_MB_lignes_prevues_cadre"($1, c.vie, c.id, c."nextStart", c."nextEnd", $2, 'cloture') l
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
                                  o."entryStatus", o."carriedFromLineId", o."carriedFromDate", o."carriedFromPeriodKey",
                                  o."carriedToPeriodKey", o."carriedToDate", o."closedAt", om."lastChange" ->> 'command',
                                  o."cancelledFrom", o."cancelReason")::text
    FROM "MQ_operations" o
    LEFT JOIN "PARAM_objet_meta" om ON om.table_name = 'MQ_operations' AND om.object_id = o.id
    WHERE o.user_id = profil
    UNION ALL
    SELECT 'recurrence', r.id, row(r."budgetId", r.direction, r.label, r."amountCents", r.cadence, r."firstDate", r."endDate",
                                   r."cancelledAt", r."plannedFundingSource", r."costCenterId", r."standardCostCenter",
                                   r."categoryId", r."taskId")::text
    FROM "MB_recurrences" r WHERE r.user_id = profil
    UNION ALL
    SELECT 'liaison', l.id, row(l."anchorDay", l."startDate", l.state, l."bpmCompositionId")::text
    FROM "CL_cycle_links" l WHERE l.user_id = profil
    UNION ALL
    SELECT 'decision_cloture', d.id, row(d."cycleLinkId", d."periodKey", d."pointId", d."targetPeriodKey", d.state)::text
    FROM "CL_closing_decisions" d WHERE d.user_id = profil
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
    FROM unnest(ARRAY['budget.centresStandards', 'bpm.chargesIndispensables', 'seuil.report.cycles']) AS g(cle)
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

CALL outils."PROC_declarer_famille"('cloture',
  $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_cloture_entrees_communes"($1) e$e$,
  '13-cloture.sql');

CALL outils."PROC_declarer_procedure"('PROC_CL_cloture_points', 'CL', 'cloture_points', 30, ARRAY['cloture'], '13-cloture.sql');
-- Points du cycle à clore du profil, au jour donné (calcul : "FUNC_CL_cloture_points").
CREATE OR REPLACE PROCEDURE "PROC_CL_cloture_points"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
BEGIN
  CALL outils."PROC_executer_traitement"('PROC_CL_cloture_points', profil, jour, mode, resultat, issue, empreinte);
END $$;

CALL outils."PROC_declarer_procedure"('PROC_CL_cloture', 'CL', 'cloture', 31, ARRAY['cloture'], '13-cloture.sql');
-- Comptes de la clôture du profil, au jour donné (calcul : "FUNC_CL_cloture").
CREATE OR REPLACE PROCEDURE "PROC_CL_cloture"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
BEGIN
  CALL outils."PROC_executer_traitement"('PROC_CL_cloture', profil, jour, mode, resultat, issue, empreinte);
END $$;

CALL outils."PROC_declarer_procedure"('PROC_CL_cloture_impacts', 'CL', 'cloture_impacts', 32, ARRAY['cloture'], '13-cloture.sql');
-- Ce que la clôture laisse au cycle suivant, pour le profil, au jour donné (calcul : "FUNC_CL_cloture_impacts").
CREATE OR REPLACE PROCEDURE "PROC_CL_cloture_impacts"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
BEGIN
  CALL outils."PROC_executer_traitement"('PROC_CL_cloture_impacts', profil, jour, mode, resultat, issue, empreinte);
END $$;
