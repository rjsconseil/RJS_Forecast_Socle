-- Bilans des cycles (section Cycle, CL_) : ce que le site additionnait en JavaScript pour chaque bilan est calculé par
-- la base. Cinq procédures, une par partie de la page Bilans, au mécanisme commun (08-procedures.sql) :
--   PROC_CL_bilans           une ligne par période du cycle : flux, natures, échéances, décisions, plus grosse
--                            dépense, plafonds dépassés, projets dotés, résultats des autres cycles clos ;
--   PROC_CL_bilans_projets   une ligne par période, projet de la vie et source de financement : ce que chaque projet a
--                            coûté au cycle (ou prélevé sur le patrimoine), son enveloppe, son cumul ;
--   PROC_CL_bilans_postes    une ligne par période et poste : les postes qui ont le plus dépensé, ceux des projets,
--                            ceux qui dépassent leur plafond ;
--   PROC_CL_bilans_totaux    une ligne par cycle : totaux des bilans (versé, retenu, prélevé), moyennes des derniers
--                            résultats des cycles clos (tendance de la météo) ;
--   PROC_CL_bilans_registre  une ligne par projet de la vie : ce qu'il a réglé sur les cycles clos et ouverts.
-- Un bilan enregistré à la clôture ne change plus : ses chiffres sont relus tels quels dans la clôture (colonne bilan).
-- Le site lit ces lignes par les lectures `bilans`, `bilansProjets`, `bilansPostes`, `bilansTotaux`, `bilansRegistre` et
-- n'additionne plus rien : il compose les textes (faits marquants) à partir de ces chiffres et des métriques du cycle.
-- Les lignes du registre (budget de vie et projets imputés au cycle, avec leur poste et leur nature) sont lues par
-- deux fonctions communes de la section Budget, FUNC_MB_lignes_reglees et FUNC_MB_lignes_prevues.

-- ===================================================================================================================
-- Lignes du registre (section Budget, fonctions communes)
-- ===================================================================================================================

-- Libellé d'un poste standard (réglage budget.centresStandards), ou « <clé> (retiré) » quand il n'existe plus.
CREATE OR REPLACE FUNCTION "FUNC_MB_poste_standard"(cle text) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT coalesce(
    (SELECT s.valeur ->> 'label'
     FROM jsonb_array_elements(coalesce(outils."FUNC_reglage"('budget.centresStandards'), '[]'::jsonb)) WITH ORDINALITY AS s(valeur, n)
     WHERE s.valeur ->> 'key' = cle
     ORDER BY s.n
     LIMIT 1),
    coalesce(cle, 'null') || ' (retiré)') $$;

-- Lignes réglées du registre d'un budget de vie sur une fenêtre : ses mouvements réglés à leur date réelle, et les
-- mouvements validés des projets qu'il finance par le cycle, à leur date d'imputation (comptés dans le cycle de leur
-- validation). Chaque mouvement est relié à son budget (nom, rôle) et à son poste (fiche personnelle ou poste
-- standard du réglage) ; un poste disparu garde la ligne, sans libellé. La nature d'une charge suit le réglage
-- bpm.chargesIndispensables : indispensable, courante, ou projet pour les charges des projets de la vie.
CREATE OR REPLACE FUNCTION "FUNC_MB_lignes_reglees"(profil text, vie text, debut date, fin date)
RETURNS TABLE (id text, "budgetId" text, direction text, "realizedCents" bigint, "realizedDate" date,
               "selectedDate" date, label text, "costCenterRef" text, "costCenterLabel" text,
               "projectCharge" boolean, "budgetName" text, nature text)
LANGUAGE sql STABLE AS $$
  WITH l AS (
    SELECT o.id, o."budgetId", o.direction, o."realizedAmountCents" AS cents, o."realizedDate" AS reelle,
           "FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate") AS choisie, o.label, o."costCenterId",
           o."standardCostCenter", false AS projet
    FROM "MQ_operations" o
    WHERE o.user_id = profil AND o."budgetId" = vie AND "FUNC_MQ_mouvement_regle"(o.status)
      AND outils."FUNC_dans_periode"(o."realizedDate", debut, fin)
    UNION ALL
    SELECT o.id, o."budgetId", o.direction, o."realizedAmountCents", o."realizedDate", i."effectiveAccountingDate",
           o.label, o."costCenterId", o."standardCostCenter", true
    FROM "VIEW_MP_imputations" i
    JOIN "MQ_operations" o ON (o.user_id, o.id) = (i.user_id, i.id)
    WHERE i.user_id = profil AND i."parentBudgetId" = vie AND i."effectiveFundingSource" = 'cycle'
      AND outils."FUNC_dans_periode"(i."effectiveAccountingDate", debut, fin)
  )
  SELECT l.id, l."budgetId", l.direction, l.cents, l.reelle, l.choisie, btrim(l.label),
         "FUNC_MB_ref_poste"(l."costCenterId", l."standardCostCenter"),
         CASE WHEN l."costCenterId" IS NOT NULL THEN c.label ELSE "FUNC_MB_poste_standard"(l."standardCostCenter") END,
         l.projet, b.name,
         CASE WHEN l.direction <> 'charge' THEN NULL
              WHEN l.projet OR b.role = 'standard' THEN 'projet'
              WHEN coalesce(outils."FUNC_reglage"('bpm.chargesIndispensables'), '[]'::jsonb)
                   ? "FUNC_MB_ref_poste"(l."costCenterId", l."standardCostCenter") THEN 'indispensable'
              ELSE 'courante' END
  FROM l
  JOIN "MB_budgets" b ON (b.user_id, b.id) = (profil, l."budgetId")
  LEFT JOIN "MB_cost_centers" c ON (c.user_id, c.id) = (profil, l."costCenterId") $$;

-- Lignes prévues d'un budget sur une fenêtre, par date prévue (mouvements et occurrences attendues de ses
-- récurrences, "FUNC_MB_echeances"), avec leur état au jour donné : réglée, non réalisée (sa date tombe dans une
-- période close du cycle), en retard, du jour ou à venir.
CREATE OR REPLACE FUNCTION "FUNC_MB_lignes_prevues"(profil text, budget text, lien text, debut date, fin date, jour date)
RETURNS TABLE (id text, direction text, "plannedDate" date, "plannedCents" bigint, settled boolean, status text)
LANGUAGE sql STABLE AS $$
  SELECT e.id, e.direction, e."plannedDate", e."plannedCents", e.settled,
         CASE WHEN e.settled THEN 'settled'
              WHEN EXISTS (SELECT 1 FROM "CL_closures" k
                           WHERE k.user_id = profil AND k."cycleLinkId" = lien
                             AND outils."FUNC_dans_periode"(e."plannedDate", k."periodStart", k."periodEnd")) THEN 'unrealized'
              WHEN e."plannedDate" < jour THEN 'late'
              WHEN e."plannedDate" = jour THEN 'due'
              ELSE 'pending' END
  FROM "FUNC_MB_echeances"(profil, debut, fin, jour) e
  WHERE e."budgetId" = budget $$;

-- ===================================================================================================================
-- Bilans (fonctions d'appoint des procédures)
-- ===================================================================================================================

-- Périodes lues par les bilans : les 36 dernières périodes du cycle de la composition du profil, jusqu'à la courante
-- ("FUNC_CL_periodes"). Chacune est reliée à sa clôture (résultat versé, plafonds et épargne visée figés, bilan
-- enregistré) quand elle en a une, d'où la jointure ouverte, et au budget de vie et au patrimoine de la composition.
CREATE OR REPLACE FUNCTION "FUNC_CL_periodes_bilans"(profil text, jour date)
RETURNS TABLE ("cycleLinkId" text, "periodKey" text, "periodStart" date, "periodEnd" date, rank integer,
               status text, "closureId" text, "closureResultCents" bigint, "capsFrozen" boolean,
               "bilanRecorded" boolean, "capitalizedCents" bigint, "projectsCents" bigint,
               "withdrawnCents" bigint, "receivedCents" bigint, "spentCents" bigint,
               vie text, "patrimoineId" text)
LANGUAGE sql STABLE AS $$
  SELECT p."cycleLinkId", p."periodKey", p."periodStart", p."periodEnd", p.rank,
         CASE WHEN k.id IS NOT NULL THEN 'closed' WHEN p."periodEnd" < jour THEN 'ended' ELSE 'current' END,
         k.id, k."resultCents", coalesce(k."capsFrozen", false),
         coalesce(k."bilanRecorded", false), k."capitalizedCents", k."projectsCents",
         k."withdrawnCents", k."receivedCents", k."spentCents", m."budgetId", m."patrimoineId"
  FROM "FUNC_CL_periodes"(profil, jour) p
  JOIN "CL_cycle_links" l ON (l.user_id, l.id) = (profil, p."cycleLinkId")
  JOIN "CL_bpm_compositions" m ON (m.user_id, m.id) = (profil, l."bpmCompositionId")
  LEFT JOIN "CL_closures" k ON (k.user_id, k."cycleLinkId", k."periodKey") = (profil, p."cycleLinkId", p."periodKey")
  WHERE p.rank > (SELECT max(x.rank) FROM "FUNC_CL_periodes"(profil, jour) x WHERE x."cycleLinkId" = p."cycleLinkId") - 36 $$;

-- Projets de la vie dans chaque bilan : pour chaque période, chaque budget de projet du profil et chaque source de
-- financement, ce que le projet a réglé dans la période (agrégat financement.depenseNette des mouvements validés imputés
-- au cycle, ou prélevés sur le patrimoine), depuis toujours jusqu'à la fin de la période, son enveloppe et si elle
-- a été attribuée pendant la période. Un projet est relié à son projet du noyau (titre) quand il existe. Seuls les
-- projets qui ont réglé quelque chose ou reçu leur enveloppe dans la période restent, du plus coûteux au moins
-- coûteux. Un bilan enregistré à la clôture rend ses projets tels qu'enregistrés.
CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_projets"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, rang integer, "fundingSource" text, "budgetId" text, "coreProjectId" text,
               name text, "paidCents" bigint, "paymentCount" integer, "allocationCents" bigint, "allocationDate" date,
               "allocatedInPeriod" boolean, "paidToDateCents" bigint, recorded boolean)
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH p AS (SELECT x."periodKey", x."periodStart", x."periodEnd", x."closureId", x."bilanRecorded", x.vie FROM "FUNC_CL_periodes_bilans"($1, $2) x),
    s AS (
      SELECT b.id, b.ord, b."coreProjectId", coalesce(t.title, b.name) AS nom, e."amountCents" AS "allocationCents",
             e."allocationDate", coalesce(e."fundingSource", 'cycle') AS source_budget
      FROM "MB_budgets" b
      LEFT JOIN "MP_core_projects" t ON (t.user_id, t.id) = (b.user_id, b."coreProjectId")
      LEFT JOIN "FN_envelopes" e ON (e.user_id, e.id) = (t.user_id, t."envelopeId")
      WHERE b.user_id = $1 AND b.role = 'standard'
    ),
    f AS (SELECT 'cycle'::text AS source, 1 AS ordre UNION ALL SELECT 'patrimoine', 2),
    -- Mouvements validés des projets financés par le budget de vie, avec leur date d'imputation et leur source.
    i AS (
      SELECT i."budgetId", i."parentBudgetId", i."effectiveFundingSource" AS source, i."effectiveAccountingDate" AS imputation,
             o.direction, o."realizedAmountCents" AS cents
      FROM "VIEW_MP_imputations" i
      JOIN "MQ_operations" o ON (o.user_id, o.id) = (i.user_id, i.id)
      WHERE i.user_id = $1
    ),
    c AS (
      SELECT p."periodKey", s.id, f.source, f.ordre, s.ord, s."coreProjectId", s.nom, s."allocationCents", s."allocationDate",
             f.source = s.source_budget AND outils."FUNC_dans_periode"(s."allocationDate", p."periodStart", p."periodEnd") AS dote,
             outils."FUNC_arrondi"(coalesce(sum(%1$s) FILTER (WHERE outils."FUNC_dans_periode"(i.imputation, p."periodStart", p."periodEnd")), 0), %2$s)::bigint AS regle,
             (count(i.cents) FILTER (WHERE outils."FUNC_dans_periode"(i.imputation, p."periodStart", p."periodEnd")))::integer AS reglements,
             outils."FUNC_arrondi"(coalesce(sum(%1$s) FILTER (WHERE i.imputation <= p."periodEnd"), 0), %2$s)::bigint AS cumul
      FROM p
      CROSS JOIN s
      CROSS JOIN f
      LEFT JOIN i ON i."budgetId" = s.id AND i."parentBudgetId" = p.vie AND i.source = f.source
      WHERE NOT p."bilanRecorded"
      GROUP BY p."periodKey", p."periodStart", p."periodEnd", s.id, f.source, f.ordre, s.ord, s."coreProjectId", s.nom,
               s."allocationCents", s."allocationDate", s.source_budget
    ),
    calcules AS (
      SELECT c."periodKey", (row_number() OVER (PARTITION BY c."periodKey" ORDER BY c.regle DESC, c.ord, c.id, c.ordre))::integer AS rang,
             c.source, c.id, c."coreProjectId", c.nom, c.regle, c.reglements, c."allocationCents", c."allocationDate", c.dote, c.cumul
      FROM c
      WHERE c.regle <> 0 OR c.dote
    ),
    enregistres AS (
      SELECT p."periodKey", cp.rang, coalesce(cp."fundingSource", 'cycle') AS source, cp."budgetId" AS id,
             cp."coreProjectId", cp.name AS nom, cp."paidCents" AS regle,
             cp."paymentCount" AS reglements, cp."allocationCents",
             cp."allocationDate", coalesce(cp."allocatedInPeriod", false) AS dote,
             cp."paidToDateCents" AS cumul
      FROM p
      JOIN "CL_closure_projects" cp ON (cp.user_id, cp."closureId") = ($1, p."closureId")
      WHERE p."bilanRecorded"
    )
    SELECT y."periodKey" || '|' || y.rang, y."periodKey", y.rang, y.source, y.id, y."coreProjectId", y.nom, y.regle, y.reglements,
           y."allocationCents", y."allocationDate", y.dote, y.cumul, y.enregistre
    FROM (SELECT calcules."periodKey", calcules.rang, calcules.source, calcules.id, calcules."coreProjectId", calcules.nom,
                 calcules.regle, calcules.reglements, calcules."allocationCents", calcules."allocationDate", calcules.dote,
                 calcules.cumul, false AS enregistre FROM calcules
          UNION ALL
          SELECT enregistres."periodKey", enregistres.rang, enregistres.source, enregistres.id, enregistres."coreProjectId",
                 enregistres.nom, enregistres.regle, enregistres.reglements, enregistres."allocationCents",
                 enregistres."allocationDate", enregistres.dote, enregistres.cumul, true FROM enregistres) y
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('financement.depenseNette', ARRAY['montantRegle', 'estEntree'],
                                    ARRAY['i.cents', '(i.direction = ''income'')::integer']),
    coalesce(outils."FUNC_formule_decimales"('financement.depenseNette')::text, 'NULL'))
  USING profil, jour;
END $$;

-- Postes dans chaque bilan calculé (sorte) :
--  - 'vie'         les cinq postes du budget de vie qui ont le plus payé dans la période (hors projets) ;
--  - 'projet'      les postes des dépenses des projets imputées au cycle, avec le nom des projets concernés ;
--  - 'depassement' les postes dont les dépenses payées dépassent le plafond du cycle (budget.paye, puis
--                  budget.depassementPaye) : plafonds figés par la clôture pour un cycle clos, sinon ceux du budget
--                  de vie ; les postes sont ceux du profil (postes standards du réglage selon son type, puis les siens).
-- Un poste sans fiche reste sous la référence « autre » et le libellé « Poste à préciser ».
CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_postes"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, sorte text, rang integer, ref text, label text, "paidCents" bigint,
               "capCents" bigint, "overCents" bigint, projects text[])
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH p AS (
      SELECT x."periodKey", x."periodStart", x."periodEnd", x."closureId", x."capsFrozen", x.vie
      FROM "FUNC_CL_periodes_bilans"($1, $2) x
      WHERE NOT x."bilanRecorded"
    ),
    l AS (
      SELECT p."periodKey", r.id, r."realizedCents" AS cents, r."selectedDate", r.label, r."costCenterRef" AS ref,
             r."costCenterLabel" AS poste, r."projectCharge" AS projet, r."budgetName", r.direction
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") r
    ),
    -- Ordre du registre : date retenue, libellé, identifiant (départage des postes à égalité : premier rencontré).
    o AS (SELECT l."periodKey", l.id, l.cents, l.ref, l.poste, l.projet, l."budgetName", l.direction,
                 row_number() OVER (PARTITION BY l."periodKey" ORDER BY l."selectedDate", l.label, l.id) AS n
          FROM l WHERE l.direction = 'charge'),
    -- Projets cités par chaque poste des dépenses de projets, dans l'ordre où ils apparaissent.
    nm AS (
      SELECT x."periodKey", x.ref, array_agg(x.nom ORDER BY x.premier) AS projets
      FROM (SELECT o."periodKey", coalesce(o.ref, 'autre') AS ref, o."budgetName" AS nom, min(o.n) AS premier
            FROM o WHERE o.projet AND o."budgetName" IS NOT NULL GROUP BY 1, 2, 3) x
      GROUP BY x."periodKey", x.ref
    ),
    g AS (
      SELECT o."periodKey", o.projet, coalesce(o.ref, 'autre') AS ref, min(o.n) AS premier, sum(o.cents)::bigint AS paye,
             coalesce((array_agg(o.poste ORDER BY o.n))[1], 'Poste à préciser') AS libelle
      FROM o
      GROUP BY o."periodKey", o.projet, coalesce(o.ref, 'autre')
    ),
    vie AS (
      SELECT g."periodKey", 'vie'::text AS sorte, (row_number() OVER (PARTITION BY g."periodKey" ORDER BY g.paye DESC, g.premier))::integer AS rang,
             g.ref, g.libelle, g.paye, NULL::bigint AS plafond, NULL::bigint AS depasse, NULL::text[] AS projets
      FROM g WHERE NOT g.projet
    ),
    projet ("periodKey", sorte, rang, ref, libelle, paye, plafond, depasse, projets) AS (
      SELECT g."periodKey", 'projet'::text, (row_number() OVER (PARTITION BY g."periodKey" ORDER BY g.paye DESC, g.premier))::integer,
             g.ref, g.libelle, g.paye, NULL::bigint, NULL::bigint, coalesce(nm.projets, '{}'::text[])
      FROM g LEFT JOIN nm ON (nm."periodKey", nm.ref) = (g."periodKey", g.ref) WHERE g.projet
    ),
    -- Postes de dépense du profil : standards du réglage (selon son type d'utilisateur), puis ses propres fiches.
    k AS (
      SELECT 'std:' || (s.v ->> 'key') AS ref, s.v ->> 'label' AS libelle, s.n AS ordre
      FROM jsonb_array_elements(coalesce(outils."FUNC_reglage"('budget.centresStandards'), '[]'::jsonb)) WITH ORDINALITY AS s(v, n)
      WHERE s.v ->> 'direction' = 'charge'
        AND (s.v -> 'userTypes' IS NULL OR jsonb_typeof(s.v -> 'userTypes') = 'null'
             OR (s.v -> 'userTypes') ? (SELECT u."userType" FROM "SY_users" u WHERE u.id = $1))
      UNION ALL
      SELECT c.id, c.label, 1000000 + c.ord FROM "MB_cost_centers" c WHERE c.user_id = $1 AND c.direction = 'charge'
    ),
    m AS (
      SELECT p."periodKey", k.ref, k.libelle, k.ordre,
             CASE WHEN p."capsFrozen" THEN cc."capCents" ELSE bc."capCents" END AS plafond,
             outils."FUNC_arrondi"(coalesce(sum(%1$s), 0), %2$s)::bigint AS paye
      FROM p CROSS JOIN k
      LEFT JOIN "CL_closure_caps" cc ON p."capsFrozen" AND (cc.user_id, cc."closureId", cc."costCenterRef") = ($1, p."closureId", k.ref)
      LEFT JOIN "MB_budget_caps" bc ON NOT p."capsFrozen" AND (bc.user_id, bc."budgetId", bc."costCenterRef") = ($1, p.vie, k.ref) AND bc.state = 'active'
      LEFT JOIN o ON o."periodKey" = p."periodKey" AND o.ref = k.ref
      GROUP BY p."periodKey", k.ref, k.libelle, k.ordre, p."capsFrozen", cc."capCents", bc."capCents"
    ),
    d AS (SELECT m."periodKey", m.ref, m.libelle, m.ordre, m.plafond, m.paye, (%3$s)::bigint AS depasse FROM m),
    depassement ("periodKey", sorte, rang, ref, libelle, paye, plafond, depasse, projets) AS (
      SELECT d."periodKey", 'depassement'::text, (row_number() OVER (PARTITION BY d."periodKey" ORDER BY d.depasse DESC, d.ordre))::integer,
             d.ref, d.libelle, d.paye, d.plafond, d.depasse, NULL::text[]
      FROM d WHERE d.depasse > 0
    )
    SELECT y."periodKey" || '|' || y.sorte || '|' || y.rang, y."periodKey", y.sorte, y.rang, y.ref, y.libelle, y.paye, y.plafond, y.depasse, y.projets
    FROM (SELECT vie."periodKey", vie.sorte, vie.rang, vie.ref, vie.libelle, vie.paye, vie.plafond, vie.depasse, vie.projets FROM vie WHERE vie.rang <= 5
          UNION ALL SELECT projet."periodKey", projet.sorte, projet.rang, projet.ref, projet.libelle, projet.paye, projet.plafond, projet.depasse, projet.projets FROM projet
          UNION ALL SELECT depassement."periodKey", depassement.sorte, depassement.rang, depassement.ref, depassement.libelle, depassement.paye,
                           depassement.plafond, depassement.depasse, depassement.projets FROM depassement) y
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('budget.paye', ARRAY['montantRegle', 'estEntree'], ARRAY['o.cents', '0']),
    coalesce(outils."FUNC_formule_decimales"('budget.paye')::text, 'NULL'),
    outils."FUNC_formule_arrondie"('budget.depassementPaye', ARRAY['paye', 'plafond'], ARRAY['m.paye', 'm.plafond']))
  USING profil, jour;
END $$;

-- Faits de chaque bilan calculé (période sans bilan enregistré) : les lignes réglées du registre (entrées reçues,
-- dépenses payées et leur nature, plus grosse dépense), ses lignes prévues (échéances jamais réglées d'un cycle clos :
-- budget.nonRealiseSigne ; encore attendues : budget.ouvertSigne), les décisions de financement prises dans la période
-- sur les projets du profil (parts accordées, comptées une fois par tâche pour la part qu'elle garde : financement.parts ;
-- refusées ; dépassements accordés et facturés), ses projets (retenu par le cycle : patrimoine.retenuParLeCycle,
-- prélevé hors cycle : patrimoine.preleveHorsCycle, enveloppes attribuées), ses postes en dépassement, et les résultats
-- des autres cycles clos du même cycle (meilleur, plus faible, nombre).
CREATE OR REPLACE FUNCTION "FUNC_CL_bilans"(profil text, jour date)
RETURNS TABLE (id text, "cycleLinkId" text, "periodKey" text, "closureId" text, "receivedCount" integer, "paidCount" integer,
               "indispensablePaidCents" bigint, "indispensableCount" integer, "courantePaidCents" bigint, "couranteCount" integer,
               "projetPaidCents" bigint, "projetCount" integer, "projectsCents" bigint, "withdrawnCents" bigint,
               "allocatedCount" integer, "allocatedCents" bigint, "allocatedNames" text, "capsOverCount" integer,
               "capsOverCents" bigint, "unrealizedCount" integer, "unrealizedCents" bigint, "openCount" integer,
               "openCents" bigint, "biggestLabel" text, "biggestCents" bigint, "biggestDate" date, "biggestProject" text,
               "sharesGranted" integer, "sharesGrantedCents" bigint, "sharesRefused" integer, "overrunsApproved" integer,
               "overrunsApprovedCents" bigint, "overrunsBilledCents" bigint, "otherClosedCount" integer,
               "otherBestCents" bigint, "otherWorstCents" bigint, "closedCount" integer)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  ligne constant text[] := ARRAY['montantPrevu', 'montantRegle', 'estEntree', 'estRegle', 'estOuvert', 'estNonRealise', 'estSpeciale'];
  ligne_sql constant text[] := ARRAY['e."plannedCents"', 'NULL', '(e.direction = ''income'')::integer', 'e.settled::integer',
    '(e.status IN (''late'', ''due'', ''pending''))::integer', '(e.status = ''unrealized'')::integer', '0'];
  financee constant text[] := ARRAY['depense', 'financeParLeCycle', 'financeParLePatrimoine'];
  financee_sql constant text[] := ARRAY['j."paidCents"', '(j."fundingSource" = ''cycle'')::integer', '(j."fundingSource" = ''patrimoine'')::integer'];
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH p AS (
      SELECT x."cycleLinkId", x."periodKey", x."periodStart", x."periodEnd", x."closureId", x.vie
      FROM "FUNC_CL_periodes_bilans"($1, $2) x WHERE NOT x."bilanRecorded"
    ),
    s AS (
      SELECT b.id, b."coreProjectId", p."envelopeId"
      FROM "MB_budgets" b
      LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
      WHERE b.user_id = $1 AND b.role = 'standard'
    ),
    -- Lignes réglées : flux, natures et plus grosse dépense.
    r AS (
      SELECT p."periodKey", count(*) FILTER (WHERE l.direction = 'income')::integer AS recues,
             count(*) FILTER (WHERE l.direction = 'charge')::integer AS payees,
             coalesce(sum(l."realizedCents") FILTER (WHERE l.nature = 'indispensable'), 0)::bigint AS indispensable,
             count(*) FILTER (WHERE l.nature = 'indispensable')::integer AS n_indispensable,
             coalesce(sum(l."realizedCents") FILTER (WHERE l.nature = 'courante'), 0)::bigint AS courante,
             count(*) FILTER (WHERE l.nature = 'courante')::integer AS n_courante,
             coalesce(sum(l."realizedCents") FILTER (WHERE l.nature = 'projet'), 0)::bigint AS projet,
             count(*) FILTER (WHERE l.nature = 'projet')::integer AS n_projet
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") l
      GROUP BY p."periodKey"
    ),
    gros AS (
      SELECT DISTINCT ON (p."periodKey") p."periodKey", l.label, l."realizedCents", l."realizedDate",
             CASE WHEN l."projectCharge" THEN l."budgetName" END AS projet
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") l
      WHERE l.direction = 'charge' AND l."realizedCents" > 0
      ORDER BY p."periodKey", l."realizedCents" DESC, l."selectedDate", l.label, l.id
    ),
    -- Lignes prévues du budget de vie : échéances non réalisées (cycle clos) et encore ouvertes.
    e AS (
      SELECT p."periodKey",
             count(*) FILTER (WHERE e.status = 'unrealized')::integer AS n_non_realise,
             outils."FUNC_arrondi"(coalesce(sum(%1$s) FILTER (WHERE e.status = 'unrealized'), 0), %2$s)::bigint AS non_realise,
             count(*) FILTER (WHERE e.status IN ('late', 'due', 'pending'))::integer AS n_ouvert,
             outils."FUNC_arrondi"(coalesce(sum(%3$s) FILTER (WHERE e.status IN ('late', 'due', 'pending')), 0), %4$s)::bigint AS ouvert
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_prevues"($1, p.vie, p."cycleLinkId", p."periodStart", p."periodEnd", $2) e
      GROUP BY p."periodKey"
    ),
    -- Parts accordées pendant la période : une tâche compte une fois, pour la part qu'elle garde aujourd'hui (`MP_tasks.allocatedShareCents`).
    pa AS (
      SELECT DISTINCT p."periodKey", s.id AS "budgetId", d."requesterId" AS "taskId", t."allocatedShareCents" AS part
      FROM p
      JOIN "FN_envelope_requests" d ON d.user_id = $1 AND d.status = 'approved' AND d."requesterType" = 'task'
       AND outils."FUNC_dans_periode"(d."decidedAt", p."periodStart", p."periodEnd")
      JOIN s ON s."envelopeId" = d."envelopeId"
      JOIN "MP_tasks" t ON (t.user_id, t.id) = ($1, d."requesterId")
      WHERE t."allocatedShareCents" IS NOT NULL
    ),
    parts AS (
      SELECT pa."periodKey", count(*)::integer AS accordees,
             outils."FUNC_arrondi"(coalesce(sum(%5$s), 0), %6$s)::bigint AS accordees_cents
      FROM pa GROUP BY pa."periodKey"
    ),
    refus AS (
      SELECT p."periodKey", count(*)::integer AS refusees
      FROM p
      JOIN "FN_envelope_requests" d ON d.user_id = $1 AND d.status = 'refused' AND d."requesterType" = 'task'
       AND outils."FUNC_dans_periode"(d."decidedAt", p."periodStart", p."periodEnd")
      JOIN s ON s."envelopeId" = d."envelopeId"
      GROUP BY p."periodKey"
    ),
    dep AS (
      SELECT p."periodKey",
             count(*) FILTER (WHERE x.status IN ('approved', 'billed') AND outils."FUNC_dans_periode"(x."decidedAt", p."periodStart", p."periodEnd"))::integer AS accordes,
             coalesce(sum(x."amountCents") FILTER (WHERE x.status IN ('approved', 'billed') AND outils."FUNC_dans_periode"(x."decidedAt", p."periodStart", p."periodEnd")), 0)::bigint AS accordes_cents,
             coalesce(sum(x."amountCents") FILTER (WHERE x.status = 'billed' AND outils."FUNC_dans_periode"(x."billedAt", p."periodStart", p."periodEnd")), 0)::bigint AS factures_cents
      FROM p
      JOIN "FN_envelope_overruns" x ON x.user_id = $1
      JOIN s ON s."envelopeId" = x."envelopeId"
      GROUP BY p."periodKey"
    ),
    -- Projets du bilan : retenu par le cycle, prélevé sur le patrimoine, enveloppes attribuées dans la période.
    j AS (SELECT j."periodKey", j.rang, j."fundingSource", j."paidCents", j."allocationCents", j."allocatedInPeriod", j.name
          FROM "FUNC_CL_bilans_projets"($1, $2) j WHERE NOT j.recorded),
    pr AS (
      SELECT j."periodKey",
             outils."FUNC_arrondi"(coalesce(sum(%7$s), 0), %8$s)::bigint AS retenu,
             outils."FUNC_arrondi"(coalesce(sum(%9$s), 0), %10$s)::bigint AS preleve,
             count(*) FILTER (WHERE j."allocatedInPeriod")::integer AS dotes,
             coalesce(sum(coalesce(j."allocationCents", 0)) FILTER (WHERE j."allocatedInPeriod"), 0)::bigint AS dotes_cents,
             nullif(array_to_string((array_agg(btrim(j.name) ORDER BY j.rang) FILTER (WHERE j."allocatedInPeriod"))[1:3], ', '), '') AS dotes_noms
      FROM j GROUP BY j."periodKey"
    ),
    pl AS (
      SELECT q."periodKey", count(*)::integer AS depasses, coalesce(sum(q."overCents"), 0)::bigint AS depasses_cents
      FROM "FUNC_CL_bilans_postes"($1, $2) q WHERE q.sorte = 'depassement' GROUP BY q."periodKey"
    ),
    -- Résultats des autres cycles clos du même cycle.
    cl AS (
      SELECT p."periodKey", count(k.id)::integer AS autres, max(k."resultCents") AS meilleur, min(k."resultCents") AS pire
      FROM p LEFT JOIN "CL_closures" k ON k.user_id = $1 AND k."cycleLinkId" = p."cycleLinkId" AND k."periodKey" <> p."periodKey"
      GROUP BY p."periodKey"
    )
    SELECT p."periodKey", p."cycleLinkId", p."periodKey", p."closureId", coalesce(r.recues, 0), coalesce(r.payees, 0),
           coalesce(r.indispensable, 0), coalesce(r.n_indispensable, 0), coalesce(r.courante, 0), coalesce(r.n_courante, 0),
           coalesce(r.projet, 0), coalesce(r.n_projet, 0), coalesce(pr.retenu, 0), coalesce(pr.preleve, 0),
           coalesce(pr.dotes, 0), coalesce(pr.dotes_cents, 0), pr.dotes_noms, coalesce(pl.depasses, 0), coalesce(pl.depasses_cents, 0),
           coalesce(e.n_non_realise, 0), coalesce(e.non_realise, 0), coalesce(e.n_ouvert, 0), coalesce(e.ouvert, 0),
           gros.label, gros."realizedCents", gros."realizedDate", gros.projet,
           coalesce(parts.accordees, 0), coalesce(parts.accordees_cents, 0), coalesce(refus.refusees, 0),
           coalesce(dep.accordes, 0), coalesce(dep.accordes_cents, 0), coalesce(dep.factures_cents, 0),
           cl.autres, cl.meilleur, cl.pire, cl.autres + 1
    FROM p
    LEFT JOIN r ON r."periodKey" = p."periodKey"
    LEFT JOIN gros ON gros."periodKey" = p."periodKey"
    LEFT JOIN e ON e."periodKey" = p."periodKey"
    LEFT JOIN parts ON parts."periodKey" = p."periodKey"
    LEFT JOIN refus ON refus."periodKey" = p."periodKey"
    LEFT JOIN dep ON dep."periodKey" = p."periodKey"
    LEFT JOIN pr ON pr."periodKey" = p."periodKey"
    LEFT JOIN pl ON pl."periodKey" = p."periodKey"
    JOIN cl ON cl."periodKey" = p."periodKey"
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('budget.nonRealiseSigne', ligne, ligne_sql),
    coalesce(outils."FUNC_formule_decimales"('budget.nonRealiseSigne')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('budget.ouvertSigne', ligne, ligne_sql),
    coalesce(outils."FUNC_formule_decimales"('budget.ouvertSigne')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.parts', ARRAY['montant'], ARRAY['pa.part']),
    coalesce(outils."FUNC_formule_decimales"('financement.parts')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('patrimoine.retenuParLeCycle', financee, financee_sql),
    coalesce(outils."FUNC_formule_decimales"('patrimoine.retenuParLeCycle')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('patrimoine.preleveHorsCycle', financee, financee_sql),
    coalesce(outils."FUNC_formule_decimales"('patrimoine.preleveHorsCycle')::text, 'NULL'))
  USING profil, jour;
END $$;

-- Totaux des bilans de chaque cycle (36 dernières périodes) : chaque bilan est relu tel qu'enregistré à la clôture, ou
-- calculé ("FUNC_CL_bilans", lignes réglées du registre) ; on en tire le versé par les cycles clos
-- (patrimoine.verseDesCyclesClos), ce que les projets ont retenu sur les cycles clos (patrimoine.projetsDesCyclesClos),
-- le prélevé hors cycle sur toutes les périodes (patrimoine.preleveDesBilans) et leur somme
-- (patrimoine.retenuParLesProjets). Pour la tendance de la météo : moyenne des trois derniers résultats des cycles clos
-- qui ont eu des flux, et des trois précédents.
CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_totaux"(profil text, jour date)
RETURNS TABLE (id text, "closedCount" integer, "capitalizedCents" bigint, "projectsClosedCents" bigint,
               "withdrawnCents" bigint, "projectsRetainedCents" bigint, "recentAverageCents" bigint,
               "previousAverageCents" bigint, direction text)
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH p AS (
      SELECT x."cycleLinkId", x."periodKey", x."periodStart", x."periodEnd", x."closureId", x."closureResultCents",
             x."bilanRecorded", x."capitalizedCents", x."projectsCents", x."withdrawnCents", x."receivedCents", x."spentCents", x.vie
      FROM "FUNC_CL_periodes_bilans"($1, $2) x
    ),
    b AS (SELECT y."periodKey", y."projectsCents", y."withdrawnCents" FROM "FUNC_CL_bilans"($1, $2) y),
    f AS (
      SELECT p."periodKey", coalesce(sum(l."realizedCents") FILTER (WHERE l.direction = 'income'), 0) AS recu,
             coalesce(sum(l."realizedCents") FILTER (WHERE l.direction = 'charge'), 0) AS paye
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") l
      WHERE NOT p."bilanRecorded" AND p."closureId" IS NOT NULL
      GROUP BY p."periodKey"
    ),
    v AS (
      SELECT p."cycleLinkId", p."periodStart", p."closureId" IS NOT NULL AS clos,
             CASE WHEN p."bilanRecorded" THEN p."capitalizedCents" ELSE p."closureResultCents" END AS verse,
             CASE WHEN p."bilanRecorded" THEN coalesce(p."capitalizedCents", p."closureResultCents")
                  ELSE p."closureResultCents" END AS resultat,
             CASE WHEN p."bilanRecorded" THEN p."projectsCents" ELSE b."projectsCents" END AS projets,
             CASE WHEN p."bilanRecorded" THEN p."withdrawnCents" ELSE b."withdrawnCents" END AS preleve,
             coalesce(CASE WHEN p."bilanRecorded" THEN coalesce(p."receivedCents", 0) <> 0
                                                       OR coalesce(p."spentCents", 0) <> 0
                           ELSE f.recu <> 0 OR f.paye <> 0 END, false) AS flux
      FROM p
      LEFT JOIN b ON b."periodKey" = p."periodKey"
      LEFT JOIN f ON f."periodKey" = p."periodKey"
    ),
    -- Cycles clos qui ont eu des flux, du plus récent au plus ancien.
    t AS (SELECT v."cycleLinkId", coalesce(v.resultat, 0) AS resultat,
                 row_number() OVER (PARTITION BY v."cycleLinkId" ORDER BY v."periodStart" DESC) AS n
          FROM v WHERE v.clos AND v.flux),
    m AS (
      SELECT t."cycleLinkId", outils."FUNC_arrondi"(avg(t.resultat) FILTER (WHERE t.n <= 3), 0)::bigint AS recents,
             outils."FUNC_arrondi"(avg(t.resultat) FILTER (WHERE t.n BETWEEN 4 AND 6), 0)::bigint AS precedents
      FROM t GROUP BY t."cycleLinkId"
    ),
    s AS (
      SELECT v."cycleLinkId", count(*) FILTER (WHERE v.clos)::integer AS clos,
             outils."FUNC_arrondi"(coalesce(sum(%1$s) FILTER (WHERE v.clos), 0), %2$s)::bigint AS verse,
             outils."FUNC_arrondi"(coalesce(sum(%3$s) FILTER (WHERE v.clos), 0), %4$s)::bigint AS projets_clos,
             outils."FUNC_arrondi"(coalesce(sum(%5$s), 0), %6$s)::bigint AS preleve
      FROM v GROUP BY v."cycleLinkId"
    )
    SELECT s."cycleLinkId", s.clos, s.verse, s.projets_clos, s.preleve, (%7$s)::bigint, m.recents, m.precedents,
           CASE WHEN m.recents IS NULL OR m.precedents IS NULL THEN NULL
                WHEN m.recents > m.precedents THEN 'hausse' WHEN m.recents < m.precedents THEN 'baisse' ELSE 'stable' END
    FROM s LEFT JOIN m ON m."cycleLinkId" = s."cycleLinkId"
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('patrimoine.verseDesCyclesClos', ARRAY['montant'], ARRAY['coalesce(v.verse, 0)']),
    coalesce(outils."FUNC_formule_decimales"('patrimoine.verseDesCyclesClos')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('patrimoine.projetsDesCyclesClos', ARRAY['montant'], ARRAY['coalesce(v.projets, 0)']),
    coalesce(outils."FUNC_formule_decimales"('patrimoine.projetsDesCyclesClos')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('patrimoine.preleveDesBilans', ARRAY['montant'], ARRAY['coalesce(v.preleve, 0)']),
    coalesce(outils."FUNC_formule_decimales"('patrimoine.preleveDesBilans')::text, 'NULL'),
    outils."FUNC_formule_arrondie"('patrimoine.retenuParLesProjets', ARRAY['projetsClos', 'preleve'], ARRAY['s.projets_clos', 's.preleve']))
  USING profil, jour;
END $$;

-- Réglé de chaque projet de la vie sur les bilans du cycle (36 dernières périodes, du plus récent au plus ancien) :
-- chaque projet est décrit par le bilan le plus récent qui le cite ; ce qu'il a réglé sur les cycles clos
-- (financement.regleDesCyclesClos) et sur les cycles encore ouverts (financement.regleDesCyclesOuverts). Un projet sans
-- règlement ni enveloppe ne reste pas.
CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_registre"(profil text, jour date)
RETURNS TABLE (id text, rang integer, "budgetId" text, "coreProjectId" text, name text, "fundingSource" text,
               "allocationCents" bigint, "closedCents" bigint, "provisionalCents" bigint)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  regle constant text[] := ARRAY['regle', 'estClos'];
  regle_sql constant text[] := ARRAY['j."paidCents"', '(p."closureId" IS NOT NULL)::integer'];
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH p AS (SELECT x."periodKey", x."periodStart", x."closureId" FROM "FUNC_CL_periodes_bilans"($1, $2) x),
    j AS (
      SELECT j."periodKey", j.rang, j."budgetId", j."coreProjectId", j.name, j."fundingSource", j."allocationCents", j."paidCents",
             row_number() OVER (PARTITION BY j."budgetId" ORDER BY p."periodStart" DESC, j.rang) AS vu,
             dense_rank() OVER (ORDER BY p."periodStart" DESC, j.rang) AS ordre
      FROM "FUNC_CL_bilans_projets"($1, $2) j
      JOIN p ON p."periodKey" = j."periodKey"
    ),
    a AS (
      SELECT j."budgetId", min(j.ordre) AS ordre, count(*) FILTER (WHERE coalesce(j."paidCents", 0) <> 0) AS cycles,
             outils."FUNC_arrondi"(coalesce(sum(%1$s) FILTER (WHERE coalesce(j."paidCents", 0) <> 0), 0), %2$s)::bigint AS clos,
             outils."FUNC_arrondi"(coalesce(sum(%3$s) FILTER (WHERE coalesce(j."paidCents", 0) <> 0), 0), %4$s)::bigint AS ouverts
      FROM j JOIN p ON p."periodKey" = j."periodKey"
      GROUP BY j."budgetId"
    )
    SELECT d."budgetId", (row_number() OVER (ORDER BY a.clos + a.ouverts DESC, a.ordre))::integer, d."budgetId", d."coreProjectId",
           d.name, coalesce(d."fundingSource", 'cycle'), d."allocationCents", a.clos, a.ouverts
    FROM j d JOIN a ON a."budgetId" = d."budgetId"
    WHERE d.vu = 1 AND (a.cycles > 0 OR d."allocationCents" IS NOT NULL)
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('financement.regleDesCyclesClos', regle, regle_sql),
    coalesce(outils."FUNC_formule_decimales"('financement.regleDesCyclesClos')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.regleDesCyclesOuverts', regle, regle_sql),
    coalesce(outils."FUNC_formule_decimales"('financement.regleDesCyclesOuverts')::text, 'NULL'))
  USING profil, jour;
END $$;

-- ===================================================================================================================
-- Procédures (mécanisme commun, voir 08-procedures.sql)
-- ===================================================================================================================

-- Entrées communes des bilans : tout ce qui change leurs chiffres, une ligne par objet lu (sorte, identifiant,
-- valeurs), dans un ordre fixe — budgets, mouvements, récurrences, liaisons de cycle, compositions, clôtures (bilan
-- enregistré compris), demandes de part, dépassements, postes, projets du noyau, type d'utilisateur —, puis les
-- réglages et les formules en vigueur.
CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_entrees_communes"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'budget' AS sorte, b.id, row(b.ord, b.role, b.name, b."parentBudgetId", b."coreProjectId")::text AS valeurs
    FROM "MB_budgets" b WHERE b.user_id = profil
    UNION ALL
    SELECT 'plafond', bc.id, row(bc."budgetId", bc."costCenterRef", bc."capCents", bc.state)::text
    FROM "MB_budget_caps" bc WHERE bc.user_id = profil AND bc.state = 'active'
    UNION ALL
    SELECT 'enveloppe', e.id, row(e."amountCents", e."allocationDate", e."fundingSource")::text
    FROM "FN_envelopes" e WHERE e.user_id = profil
    UNION ALL
    SELECT 'tache', t.id, row(t."projectId", t."allocatedShareCents")::text
    FROM "MP_tasks" t WHERE t.user_id = profil
    UNION ALL
    SELECT 'mouvement', o.id, row(o."budgetId", o."taskId", o.status, o.direction, o.label, o."amountCents", o."realizedAmountCents",
                                  o.date, o."accountingDate", o."realizedDate", o."recurrenceId", o."occurrenceDate",
                                  o."fundingSource", o."plannedFundingSource", o."independentIncome", o."costCenterId",
                                  o."standardCostCenter")::text
    FROM "MQ_operations" o WHERE o.user_id = profil
    UNION ALL
    SELECT 'recurrence', r.id, row(r."budgetId", r.direction, r.label, r."amountCents", r.cadence, r."firstDate", r."endDate",
                                   r."cancelledAt")::text
    FROM "MB_recurrences" r WHERE r.user_id = profil
    UNION ALL
    SELECT 'liaison', l.id, row(l."anchorDay", l."startDate", l.state, l."bpmCompositionId")::text FROM "CL_cycle_links" l WHERE l.user_id = profil
    UNION ALL
    SELECT 'composition', m.id, row(m."budgetId", m."patrimoineId")::text FROM "CL_bpm_compositions" m WHERE m.user_id = profil
    UNION ALL
    SELECT 'cloture', k.id, row(k."cycleLinkId", k."periodKey", k."periodStart", k."periodEnd", k."resultCents",
                                k."capsFrozen", k."bilanRecorded", k."capitalizedCents", k."projectsCents",
                                k."withdrawnCents", k."receivedCents", k."spentCents")::text
    FROM "CL_closures" k WHERE k.user_id = profil
    UNION ALL
    SELECT 'plafond_cloture', cc.id, row(cc."closureId", cc."costCenterRef", cc."capCents")::text
    FROM "CL_closure_caps" cc WHERE cc.user_id = profil
    UNION ALL
    SELECT 'projet_cloture', cp.id, row(cp."closureId", cp.rang, cp."fundingSource", cp."budgetId", cp."coreProjectId",
                                        cp.name, cp."paidCents", cp."paymentCount", cp."allocationCents", cp."allocationDate",
                                        cp."allocatedInPeriod", cp."paidToDateCents")::text
    FROM "CL_closure_projects" cp WHERE cp.user_id = profil
    UNION ALL
    SELECT 'demande', d.id, row(d."envelopeId", d."requesterType", d."requesterId", d.status, d."decidedAt")::text
    FROM "FN_envelope_requests" d WHERE d.user_id = profil
    UNION ALL
    SELECT 'depassement', x.id, row(x."envelopeId", x.status, x."amountCents", x."decidedAt", x."billedAt")::text
    FROM "FN_envelope_overruns" x WHERE x.user_id = profil
    UNION ALL
    SELECT 'poste', c.id, row(c.ord, c.label, c.direction)::text FROM "MB_cost_centers" c WHERE c.user_id = profil
    UNION ALL
    SELECT 'projet', t.id, row(t.title, t."envelopeId")::text FROM "MP_core_projects" t WHERE t.user_id = profil
    UNION ALL
    SELECT 'utilisateur', u.id, row(u."userType")::text FROM "SY_users" u WHERE u.id = profil
    UNION ALL
    SELECT 'reglage', g.cle, outils."FUNC_reglage"(g.cle)::text
    FROM unnest(ARRAY['budget.centresStandards', 'bpm.chargesIndispensables']) AS g(cle)
    UNION ALL
    SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
    FROM unnest(ARRAY['financement.depenseNette', 'budget.paye', 'budget.depassementPaye', 'budget.nonRealiseSigne',
                      'budget.ouvertSigne', 'financement.parts', 'patrimoine.retenuParLeCycle', 'patrimoine.preleveHorsCycle',
                      'patrimoine.verseDesCyclesClos', 'patrimoine.projetsDesCyclesClos', 'patrimoine.preleveDesBilans',
                      'patrimoine.retenuParLesProjets', 'financement.regleDesCyclesClos', 'financement.regleDesCyclesOuverts']) AS f(cle)
  ) x
  ORDER BY x.sorte, x.id $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_projets_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_postes_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_totaux_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_bilans_registre_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_entrees_communes"(profil) e $$;

-- Tables des entrées enregistrées et des résultats enregistrés (mêmes colonnes que les fonctions de calcul).
CREATE TABLE IF NOT EXISTS "CL_ent_bilans" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_bilans" (
  user_id text NOT NULL, id text NOT NULL, "cycleLinkId" text, "periodKey" text, "closureId" text, "receivedCount" integer, "paidCount" integer, "indispensablePaidCents" bigint, "indispensableCount" integer, "courantePaidCents" bigint, "couranteCount" integer, "projetPaidCents" bigint, "projetCount" integer, "projectsCents" bigint, "withdrawnCents" bigint, "allocatedCount" integer, "allocatedCents" bigint, "allocatedNames" text, "capsOverCount" integer, "capsOverCents" bigint, "unrealizedCount" integer, "unrealizedCents" bigint, "openCount" integer, "openCents" bigint, "biggestLabel" text, "biggestCents" bigint, "biggestDate" date, "biggestProject" text, "sharesGranted" integer, "sharesGrantedCents" bigint, "sharesRefused" integer, "overrunsApproved" integer, "overrunsApprovedCents" bigint, "overrunsBilledCents" bigint, "otherClosedCount" integer, "otherBestCents" bigint, "otherWorstCents" bigint, "closedCount" integer,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_bilans_projets" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_bilans_projets" (
  user_id text NOT NULL, id text NOT NULL, "periodKey" text, rang integer, "fundingSource" text, "budgetId" text, "coreProjectId" text, name text, "paidCents" bigint, "paymentCount" integer, "allocationCents" bigint, "allocationDate" date, "allocatedInPeriod" boolean, "paidToDateCents" bigint, recorded boolean,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_bilans_postes" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_bilans_postes" (
  user_id text NOT NULL, id text NOT NULL, "periodKey" text, sorte text, rang integer, ref text, label text, "paidCents" bigint, "capCents" bigint, "overCents" bigint, projects text[],
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_bilans_totaux" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_bilans_totaux" (
  user_id text NOT NULL, id text NOT NULL, "closedCount" integer, "capitalizedCents" bigint, "projectsClosedCents" bigint, "withdrawnCents" bigint, "projectsRetainedCents" bigint, "recentAverageCents" bigint, "previousAverageCents" bigint, direction text,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_bilans_registre" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_bilans_registre" (
  user_id text NOT NULL, id text NOT NULL, rang integer, "budgetId" text, "coreProjectId" text, name text, "fundingSource" text, "allocationCents" bigint, "closedCents" bigint, "provisionalCents" bigint,
  PRIMARY KEY (user_id, id));

-- Faits des bilans calculés du profil, au jour donné (calcul : "FUNC_CL_bilans").
CREATE OR REPLACE PROCEDURE "PROC_CL_bilans"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_bilans';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `bilans` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('bilans', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_bilans_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_bilans" WHERE user_id = profil;
      INSERT INTO "CL_ent_bilans" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."cycleLinkId", r."periodKey", r."closureId", r."receivedCount", r."paidCount",
        r."indispensablePaidCents", r."indispensableCount", r."courantePaidCents", r."couranteCount",
        r."projetPaidCents", r."projetCount", r."projectsCents", r."withdrawnCents", r."allocatedCount",
        r."allocatedCents", r."allocatedNames", r."capsOverCount", r."capsOverCents", r."unrealizedCount",
        r."unrealizedCents", r."openCount", r."openCents", r."biggestLabel", r."biggestCents", r."biggestDate",
        r."biggestProject", r."sharesGranted", r."sharesGrantedCents", r."sharesRefused", r."overrunsApproved",
        r."overrunsApprovedCents", r."overrunsBilledCents", r."otherClosedCount", r."otherBestCents",
        r."otherWorstCents", r."closedCount"
        FROM "CL_res_bilans" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."cycleLinkId", f."periodKey", f."closureId", f."receivedCount", f."paidCount",
        f."indispensablePaidCents", f."indispensableCount", f."courantePaidCents", f."couranteCount",
        f."projetPaidCents", f."projetCount", f."projectsCents", f."withdrawnCents", f."allocatedCount",
        f."allocatedCents", f."allocatedNames", f."capsOverCount", f."capsOverCents", f."unrealizedCount",
        f."unrealizedCents", f."openCount", f."openCents", f."biggestLabel", f."biggestCents", f."biggestDate",
        f."biggestProject", f."sharesGranted", f."sharesGrantedCents", f."sharesRefused", f."overrunsApproved",
        f."overrunsApprovedCents", f."overrunsBilledCents", f."otherClosedCount", f."otherBestCents",
        f."otherWorstCents", f."closedCount"
        FROM "FUNC_CL_bilans"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_bilans" WHERE user_id = profil;
    INSERT INTO "CL_ent_bilans" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_entrees"(profil) e;
    DELETE FROM "CL_res_bilans" WHERE user_id = profil;
    INSERT INTO "CL_res_bilans" (user_id, id, "cycleLinkId", "periodKey", "closureId", "receivedCount", "paidCount", "indispensablePaidCents",
      "indispensableCount", "courantePaidCents", "couranteCount", "projetPaidCents", "projetCount",
      "projectsCents", "withdrawnCents", "allocatedCount", "allocatedCents", "allocatedNames", "capsOverCount",
      "capsOverCents", "unrealizedCount", "unrealizedCents", "openCount", "openCents", "biggestLabel",
      "biggestCents", "biggestDate", "biggestProject", "sharesGranted", "sharesGrantedCents", "sharesRefused",
      "overrunsApproved", "overrunsApprovedCents", "overrunsBilledCents", "otherClosedCount", "otherBestCents",
      "otherWorstCents", "closedCount")
    SELECT profil, f.id, f."cycleLinkId", f."periodKey", f."closureId", f."receivedCount", f."paidCount",
      f."indispensablePaidCents", f."indispensableCount", f."courantePaidCents", f."couranteCount",
      f."projetPaidCents", f."projetCount", f."projectsCents", f."withdrawnCents", f."allocatedCount",
      f."allocatedCents", f."allocatedNames", f."capsOverCount", f."capsOverCents", f."unrealizedCount",
      f."unrealizedCents", f."openCount", f."openCents", f."biggestLabel", f."biggestCents", f."biggestDate",
      f."biggestProject", f."sharesGranted", f."sharesGrantedCents", f."sharesRefused", f."overrunsApproved",
      f."overrunsApprovedCents", f."overrunsBilledCents", f."otherClosedCount", f."otherBestCents",
      f."otherWorstCents", f."closedCount"
    FROM "FUNC_CL_bilans"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."cycleLinkId", r."periodKey", r."closureId", r."receivedCount", r."paidCount",
    r."indispensablePaidCents", r."indispensableCount", r."courantePaidCents", r."couranteCount",
    r."projetPaidCents", r."projetCount", r."projectsCents", r."withdrawnCents", r."allocatedCount",
    r."allocatedCents", r."allocatedNames", r."capsOverCount", r."capsOverCents", r."unrealizedCount",
    r."unrealizedCents", r."openCount", r."openCents", r."biggestLabel", r."biggestCents", r."biggestDate",
    r."biggestProject", r."sharesGranted", r."sharesGrantedCents", r."sharesRefused", r."overrunsApproved",
    r."overrunsApprovedCents", r."overrunsBilledCents", r."otherClosedCount", r."otherBestCents",
    r."otherWorstCents", r."closedCount"
    FROM "CL_res_bilans" r WHERE r.user_id = profil;
END $$;

-- Projets de la vie dans chaque bilan du profil, au jour donné (calcul : "FUNC_CL_bilans_projets").
CREATE OR REPLACE PROCEDURE "PROC_CL_bilans_projets"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_bilans_projets';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `bilans` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('bilans', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_bilans_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_bilans_projets" WHERE user_id = profil;
      INSERT INTO "CL_ent_bilans_projets" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_projets_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_projets_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."periodKey", r.rang, r."fundingSource", r."budgetId", r."coreProjectId", r.name, r."paidCents",
        r."paymentCount", r."allocationCents", r."allocationDate", r."allocatedInPeriod", r."paidToDateCents",
        r.recorded
        FROM "CL_res_bilans_projets" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."periodKey", f.rang, f."fundingSource", f."budgetId", f."coreProjectId", f.name, f."paidCents",
        f."paymentCount", f."allocationCents", f."allocationDate", f."allocatedInPeriod", f."paidToDateCents",
        f.recorded
        FROM "FUNC_CL_bilans_projets"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_bilans_projets" WHERE user_id = profil;
    INSERT INTO "CL_ent_bilans_projets" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_projets_entrees"(profil) e;
    DELETE FROM "CL_res_bilans_projets" WHERE user_id = profil;
    INSERT INTO "CL_res_bilans_projets" (user_id, id, "periodKey", rang, "fundingSource", "budgetId", "coreProjectId", name, "paidCents", "paymentCount",
      "allocationCents", "allocationDate", "allocatedInPeriod", "paidToDateCents", recorded)
    SELECT profil, f.id, f."periodKey", f.rang, f."fundingSource", f."budgetId", f."coreProjectId", f.name, f."paidCents",
      f."paymentCount", f."allocationCents", f."allocationDate", f."allocatedInPeriod", f."paidToDateCents",
      f.recorded
    FROM "FUNC_CL_bilans_projets"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."periodKey", r.rang, r."fundingSource", r."budgetId", r."coreProjectId", r.name, r."paidCents",
    r."paymentCount", r."allocationCents", r."allocationDate", r."allocatedInPeriod", r."paidToDateCents",
    r.recorded
    FROM "CL_res_bilans_projets" r WHERE r.user_id = profil;
END $$;

-- Postes dans chaque bilan calculé du profil, au jour donné (calcul : "FUNC_CL_bilans_postes").
CREATE OR REPLACE PROCEDURE "PROC_CL_bilans_postes"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_bilans_postes';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `bilans` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('bilans', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_bilans_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_bilans_postes" WHERE user_id = profil;
      INSERT INTO "CL_ent_bilans_postes" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_postes_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_postes_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."periodKey", r.sorte, r.rang, r.ref, r.label, r."paidCents", r."capCents", r."overCents",
        r.projects
        FROM "CL_res_bilans_postes" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."periodKey", f.sorte, f.rang, f.ref, f.label, f."paidCents", f."capCents", f."overCents",
        f.projects
        FROM "FUNC_CL_bilans_postes"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_bilans_postes" WHERE user_id = profil;
    INSERT INTO "CL_ent_bilans_postes" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_postes_entrees"(profil) e;
    DELETE FROM "CL_res_bilans_postes" WHERE user_id = profil;
    INSERT INTO "CL_res_bilans_postes" (user_id, id, "periodKey", sorte, rang, ref, label, "paidCents", "capCents", "overCents", projects)
    SELECT profil, f.id, f."periodKey", f.sorte, f.rang, f.ref, f.label, f."paidCents", f."capCents", f."overCents",
      f.projects
    FROM "FUNC_CL_bilans_postes"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."periodKey", r.sorte, r.rang, r.ref, r.label, r."paidCents", r."capCents", r."overCents",
    r.projects
    FROM "CL_res_bilans_postes" r WHERE r.user_id = profil;
END $$;

-- Totaux des bilans de chaque cycle du profil, au jour donné (calcul : "FUNC_CL_bilans_totaux").
CREATE OR REPLACE PROCEDURE "PROC_CL_bilans_totaux"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_bilans_totaux';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `bilans` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('bilans', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_bilans_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_bilans_totaux" WHERE user_id = profil;
      INSERT INTO "CL_ent_bilans_totaux" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_totaux_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_totaux_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."closedCount", r."capitalizedCents", r."projectsClosedCents", r."withdrawnCents",
        r."projectsRetainedCents", r."recentAverageCents", r."previousAverageCents", r.direction
        FROM "CL_res_bilans_totaux" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."closedCount", f."capitalizedCents", f."projectsClosedCents", f."withdrawnCents",
        f."projectsRetainedCents", f."recentAverageCents", f."previousAverageCents", f.direction
        FROM "FUNC_CL_bilans_totaux"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_bilans_totaux" WHERE user_id = profil;
    INSERT INTO "CL_ent_bilans_totaux" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_totaux_entrees"(profil) e;
    DELETE FROM "CL_res_bilans_totaux" WHERE user_id = profil;
    INSERT INTO "CL_res_bilans_totaux" (user_id, id, "closedCount", "capitalizedCents", "projectsClosedCents", "withdrawnCents", "projectsRetainedCents",
      "recentAverageCents", "previousAverageCents", direction)
    SELECT profil, f.id, f."closedCount", f."capitalizedCents", f."projectsClosedCents", f."withdrawnCents",
      f."projectsRetainedCents", f."recentAverageCents", f."previousAverageCents", f.direction
    FROM "FUNC_CL_bilans_totaux"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."closedCount", r."capitalizedCents", r."projectsClosedCents", r."withdrawnCents",
    r."projectsRetainedCents", r."recentAverageCents", r."previousAverageCents", r.direction
    FROM "CL_res_bilans_totaux" r WHERE r.user_id = profil;
END $$;

-- Réglé de chaque projet sur les bilans du profil, au jour donné (calcul : "FUNC_CL_bilans_registre").
CREATE OR REPLACE PROCEDURE "PROC_CL_bilans_registre"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_bilans_registre';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `bilans` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('bilans', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_bilans_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_bilans_registre" WHERE user_id = profil;
      INSERT INTO "CL_ent_bilans_registre" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_registre_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_registre_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r.rang, r."budgetId", r."coreProjectId", r.name, r."fundingSource", r."allocationCents",
        r."closedCents", r."provisionalCents"
        FROM "CL_res_bilans_registre" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f.rang, f."budgetId", f."coreProjectId", f.name, f."fundingSource", f."allocationCents",
        f."closedCents", f."provisionalCents"
        FROM "FUNC_CL_bilans_registre"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_bilans_registre" WHERE user_id = profil;
    INSERT INTO "CL_ent_bilans_registre" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_bilans_registre_entrees"(profil) e;
    DELETE FROM "CL_res_bilans_registre" WHERE user_id = profil;
    INSERT INTO "CL_res_bilans_registre" (user_id, id, rang, "budgetId", "coreProjectId", name, "fundingSource", "allocationCents", "closedCents",
      "provisionalCents")
    SELECT profil, f.id, f.rang, f."budgetId", f."coreProjectId", f.name, f."fundingSource", f."allocationCents",
      f."closedCents", f."provisionalCents"
    FROM "FUNC_CL_bilans_registre"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r.rang, r."budgetId", r."coreProjectId", r.name, r."fundingSource", r."allocationCents",
    r."closedCents", r."provisionalCents"
    FROM "CL_res_bilans_registre" r WHERE r.user_id = profil;
END $$;
