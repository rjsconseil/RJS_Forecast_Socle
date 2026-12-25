-- Clôture du cycle (section Cycle, CL_).

CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_cadre"(profil text, jour date)
RETURNS TABLE (id text, vie text, ancrage integer, phase text, rang integer, "periodKey" text, "periodStart" date,
               "periodEnd" date, "nextKey" text, "nextStart" date, "nextEnd" date, "reportDebut" integer,
               "reportNombre" integer, "reportCles" text[], retard integer)
LANGUAGE sql STABLE AS $$
  SELECT p."cycleLinkId", p.vie, p.ancrage, p.phase, p."clotureRang",
         "FUNC_CL_periode_cle"(p."clotureRang", p.ancrage, p.frequence),
         "FUNC_CL_periode_debut"(p."clotureRang", p.ancrage, p.frequence),
         "FUNC_CL_periode_fin"(p."clotureRang", p.ancrage, p.frequence),
         "FUNC_CL_periode_cle"(p."clotureRang" + 1, p.ancrage, p.frequence),
         "FUNC_CL_periode_debut"(p."clotureRang" + 1, p.ancrage, p.frequence),
         "FUNC_CL_periode_fin"(p."clotureRang" + 1, p.ancrage, p.frequence),
         greatest(p."clotureRang" + 1, p.courant), "M_FUNC_reglage_entier"('seuil.report.cycles'),
         ARRAY(SELECT "FUNC_CL_periode_cle"(g.rang, p.ancrage, p.frequence)
               FROM generate_series(greatest(p."clotureRang" + 1, p.courant),
                                    greatest(p."clotureRang" + 1, p.courant) + "M_FUNC_reglage_entier"('seuil.report.cycles') - 1) AS g(rang)
               ORDER BY g.rang),
         p.retard
  FROM "FUNC_CL_liaisons_cadre"(profil, jour) p $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_cloture_points"(profil text, jour date)
RETURNS TABLE (id text, "cycleLinkId" text, "lineId" text, kind text, groupe text, "lineKind" text, "operationId" text,
               "recurrenceId" text, "occurrenceDate" date, "budgetId" text, direction text, label text,
               "plannedDate" date, "plannedCents" bigint, "realizedDate" date, "realizedCents" bigint,
               "costCenterId" text, "standardCostCenter" text, "categoryId" text, "taskId" text, status text,
               state text, outcome text, "deferTo" text, "decisionKind" text, "decisionId" text, herite boolean,
               "ecartCents" bigint, "apresFin" boolean)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT x.* FROM "FUNC_CL_cloture_cadre"(profil, jour) x),
  cible AS (
    SELECT t."cycleLinkId" AS lien, t."deferTo" AS cle, t."pointId" AS id
    FROM "M_FUNC_cloture_reports"(profil, jour) t
  ),
  l AS (
    SELECT c.id AS lien, c."periodEnd" AS fin, x.*
    FROM c CROSS JOIN LATERAL "FUNC_MB_lignes_prevues_cadre"(profil, c.vie, c.id, c."periodStart", c."periodEnd", jour, 'cloture') x
    WHERE x.point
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
  SELECT pt."pointId", pt."cycleLinkId", pt.payload ->> 'lineId', pt.sorte, pt.groupe,
         pt.payload ->> 'lineKind', pt.payload ->> 'operationId', pt.payload ->> 'recurrenceId',
         (pt.payload ->> 'occurrenceDate')::date, pt.payload ->> 'budgetId',
         coalesce(pt.payload ->> 'direction', 'charge'), pt.payload ->> 'label',
         pt."datePrevue", pt.montant, NULL::date, NULL::bigint,
         pt.payload ->> 'costCenterId', pt.payload ->> 'standardCostCenter',
         pt.payload ->> 'categoryId', pt.payload ->> 'taskId', pt.statut, pt.etat,
         CASE WHEN pt.etat = 'closed' THEN pt.statut END, pt."deferTo",
         pt.payload ->> 'decisionKind', pt."decisionId", pt.herite, NULL::bigint, false
  FROM "M_EXT_2_points"(profil, jour) pt $$;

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
  m AS (
    SELECT c.id, o."costCenterId", o."standardCostCenter"
    FROM c JOIN "MQ_operations" o ON o.user_id = profil AND o."budgetId" = c.vie
    WHERE "FUNC_MQ_mouvement_regle"(o.status) AND "M_FUNC_dans_periode"(o."realizedDate", c."periodStart", c."periodEnd")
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
                                     ELSE "FUNC_MB_poste_standard"(m."standardCostCenter", (SELECT "FUNC_MB_libelles_standards"())) END NOT LIKE '%(retiré)', false) AS connu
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

CALL "M_PROC_declarer_traitement"(
  'FUNC_CL_cloture_impacts',
  'profil text, jour date',
  $$TABLE (id text, "cycleLinkId" text, sorte text, cle text, nombre integer, "incomeCents" bigint,
           "chargeCents" bigint, "balanceCents" bigint)$$,
  $q$
    WITH c AS (SELECT y.* FROM "FUNC_CL_cloture_cadre"($1, $2) y),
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
    v AS (
      SELECT c.id AS lien, x.sorte, ''::text AS cle FROM c CROSS JOIN unnest(ARRAY['recurring', 'planned', 'projects', 'deferred', 'intoNext']) AS x(sorte)
      UNION
      SELECT s.lien, s.sorte, s.cle FROM s WHERE s.sorte = 'cycle'
    ),
    f AS (
      SELECT v.lien, v.sorte, v.cle, count(x.direction)::integer AS nombre,
             (@somme_filtre(budget.entreesDesLignes ; x.direction IS NOT NULL | montantPrevu => x."plannedCents", montantRegle => NULL, estEntree => (x.direction = 'income')::integer, estRegle => 0, estOuvert => 1, estNonRealise => 0, estSpeciale => 0))::bigint AS entrees,
             (@somme_filtre(budget.chargesDesLignes ; x.direction IS NOT NULL | montantPrevu => x."plannedCents", montantRegle => NULL, estEntree => (x.direction = 'income')::integer, estRegle => 0, estOuvert => 1, estNonRealise => 0, estSpeciale => 0))::bigint AS charges
      FROM v LEFT JOIN s x ON (x.lien, x.sorte, x.cle) = (v.lien, v.sorte, v.cle)
      GROUP BY v.lien, v.sorte, v.cle
    ),
    t AS (
      SELECT f.lien, sum(f.entrees)::bigint AS entrees, sum(f.charges)::bigint AS charges
      FROM f WHERE f.sorte IN ('recurring', 'planned', 'projects', 'intoNext') GROUP BY f.lien
    )
    SELECT f.sorte || '|' || f.cle, f.lien, f.sorte, f.cle, f.nombre, f.entrees, f.charges, NULL::bigint FROM f
    UNION ALL
    SELECT 'total|', t.lien, 'total', '', NULL, t.entrees, t.charges,
           (@formule(budget.solde | entrees => t.entrees, charges => t.charges))::bigint
    FROM t
    ORDER BY 1
  $q$,
  '13-cloture.sql'
);

CALL "M_PROC_declarer_procedure"('CL', 'cloture_points', 30, '13-cloture.sql', p_lecture => 'cloturePoints');
CALL "M_PROC_declarer_procedure"('CL', 'cloture', 31, '13-cloture.sql', p_lecture => 'cloture');
CALL "M_PROC_declarer_procedure"('CL', 'cloture_impacts', 32, '13-cloture.sql', p_lecture => 'clotureImpacts');
