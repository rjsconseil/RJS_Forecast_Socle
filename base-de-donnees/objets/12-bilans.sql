-- Bilans des cycles (section Cycle, CL_).
-- Traitements pré-compilés via M_PROC_declarer_traitement (@formule) et procédures auto-générées.

CALL "M_PROC_declarer_traitement"(
  'FUNC_CL_bilans_projets',
  'profil text, jour date',
  $$TABLE (id text, "periodKey" text, rang integer, "fundingSource" text, "budgetId" text, "coreProjectId" text,
           name text, "paidCents" bigint, "paymentCount" integer, "allocationCents" bigint, "allocationDate" date,
           "allocatedInPeriod" boolean, "paidToDateCents" bigint, recorded boolean)$$,
  $q$
    WITH p AS (SELECT x."periodKey", x."periodStart", x."periodEnd", x."closureId", x."bilanRecorded", x.vie FROM "FUNC_CL_cadre_periodes"($1, $2, 36) x),
    s AS (
      SELECT b.id, b.ord, b."coreProjectId", b.name AS nom, b."allocationCents",
             b."allocationDate", coalesce(b."fundingSource", 'cycle') AS source_budget
      FROM "FUNC_MB_budgets_cycle"($1, NULL, false, false) b
    ),
    f AS (SELECT 'cycle'::text AS source, 1 AS ordre UNION ALL SELECT 'patrimoine', 2),
    i AS (
      SELECT i."budgetId", i."parentBudgetId", i."effectiveFundingSource" AS source, i."effectiveAccountingDate" AS imputation,
             o.direction, o."realizedAmountCents" AS cents
      FROM "FUNC_MP_imputations"($1) i
      JOIN "MQ_operations" o ON (o.user_id, o.id) = ($1, i.id)
    ),
    c AS (
      SELECT p."periodKey", s.id, f.source, f.ordre, s.ord, s."coreProjectId", s.nom, s."allocationCents", s."allocationDate",
             f.source = s.source_budget AND "M_FUNC_dans_periode"(s."allocationDate", p."periodStart", p."periodEnd") AS dote,
             (@somme_filtre(financement.depenseNette ; "M_FUNC_dans_periode"(i.imputation, p."periodStart", p."periodEnd") | montantRegle => i.cents, estEntree => (i.direction = 'income')::integer))::bigint AS regle,
             (count(i.cents) FILTER (WHERE "M_FUNC_dans_periode"(i.imputation, p."periodStart", p."periodEnd")))::integer AS reglements,
             (@somme_filtre(financement.depenseNette ; i.imputation <= p."periodEnd" | montantRegle => i.cents, estEntree => (i.direction = 'income')::integer))::bigint AS cumul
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
      SELECT p."periodKey", si.rang, coalesce(si.payload ->> 'fundingSource', 'cycle') AS source,
             si.payload ->> 'budgetId' AS id,
             si.payload ->> 'coreProjectId' AS "coreProjectId",
             si.payload ->> 'name' AS nom,
             (si.payload ->> 'paidCents')::bigint AS regle,
             (si.payload ->> 'paymentCount')::integer AS reglements,
             (si.payload ->> 'allocationCents')::bigint AS "allocationCents",
             NULLIF(si.payload ->> 'allocationDate', '')::date AS "allocationDate",
             coalesce((si.payload ->> 'allocatedInPeriod')::boolean, false) AS dote,
             (si.payload ->> 'paidToDateCents')::bigint AS cumul
      FROM p
      JOIN "M_snapshot_items" si ON (si.user_id, si.snapshot_id, si.kind) = ($1, p."closureId", 'project')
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
  '12-bilans.sql'
);

CALL "M_PROC_declarer_traitement"(
  'FUNC_CL_bilans_postes',
  'profil text, jour date',
  $$TABLE (id text, "periodKey" text, sorte text, rang integer, ref text, label text, "paidCents" bigint,
           "capCents" bigint, "overCents" bigint, projects text[])$$,
  $q$
    WITH p AS MATERIALIZED (
      SELECT x."periodKey", x."periodStart", x."periodEnd", x."closureId", x."capsFrozen", x.vie
      FROM "FUNC_CL_cadre_periodes"($1, $2, 36) x
      WHERE NOT x."bilanRecorded"
    ),
    l AS MATERIALIZED (
      SELECT p."periodKey", r.id, r."realizedCents" AS cents, r."selectedDate", r.label, r."costCenterRef" AS ref,
             r."costCenterLabel" AS poste, r."projectCharge" AS projet, r."budgetName", r.direction
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") r
    ),
    o AS (SELECT l."periodKey", l.id, l.cents, l.ref, l.poste, l.projet, l."budgetName", l.direction,
                 row_number() OVER (PARTITION BY l."periodKey" ORDER BY l."selectedDate", l.label, l.id) AS n
          FROM l WHERE l.direction = 'charge'),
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
    k AS MATERIALIZED (
      SELECT ref, label AS libelle, ordre FROM "FUNC_MB_postes_profil"($1, 'charge')
    ),
    per_pf AS MATERIALIZED (
      SELECT p."periodKey", pf.ref, pf."capCents"
      FROM p
      CROSS JOIN LATERAL "M_EXT_2_plafonds"($1, p.vie, CASE WHEN p."capsFrozen" THEN p."closureId" END) pf
    ),
    m AS (
      SELECT p."periodKey", k.ref, k.libelle, k.ordre,
             pf."capCents" AS plafond,
             (@somme(budget.paye | montantRegle => o.cents, estEntree => 0))::bigint AS paye
      FROM p CROSS JOIN k
      LEFT JOIN per_pf pf ON pf."periodKey" = p."periodKey" AND pf.ref = k.ref
      LEFT JOIN o ON o."periodKey" = p."periodKey" AND o.ref = k.ref
      GROUP BY p."periodKey", k.ref, k.libelle, k.ordre, pf."capCents"
    ),
    d AS (
      SELECT m."periodKey", m.ref, m.libelle, m.ordre, m.plafond, m.paye,
             (@formule(budget.depassementPaye | paye => m.paye, plafond => m.plafond))::bigint AS depasse
      FROM m
    ),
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
  '12-bilans.sql'
);

CALL "M_PROC_declarer_traitement"(
  'FUNC_CL_bilans',
  'profil text, jour date',
  $$TABLE (id text, "cycleLinkId" text, "periodKey" text, "closureId" text, "receivedCount" integer, "paidCount" integer,
           "indispensablePaidCents" bigint, "indispensableCount" integer, "courantePaidCents" bigint, "couranteCount" integer,
           "projetPaidCents" bigint, "projetCount" integer, "projectsCents" bigint, "withdrawnCents" bigint,
           "allocatedCount" integer, "allocatedCents" bigint, "allocatedNames" text, "capsOverCount" integer,
           "capsOverCents" bigint, "unrealizedCount" integer, "unrealizedCents" bigint, "openCount" integer,
           "openCents" bigint, "biggestLabel" text, "biggestCents" bigint, "biggestDate" date, "biggestProject" text,
           "sharesGranted" integer, "sharesGrantedCents" bigint, "sharesRefused" integer, "overrunsApproved" integer,
           "overrunsApprovedCents" bigint, "overrunsBilledCents" bigint, "otherClosedCount" integer,
           "otherBestCents" bigint, "otherWorstCents" bigint, "closedCount" integer,
           "investedCents" bigint, "investedCount" integer)$$,
  $q$
    WITH p AS (
      SELECT x."cycleLinkId", x."periodKey", x."periodStart", x."periodEnd", x."closureId", x.vie
      FROM "FUNC_CL_cadre_periodes"($1, $2, 36) x WHERE NOT x."bilanRecorded"
    ),
    s AS (
      SELECT b.id, b."coreProjectId", b."envelopeId"
      FROM "FUNC_MB_budgets_cycle"($1, NULL, false, false) b
    ),
    lr AS (
      SELECT p."periodKey", l.id, l.direction, l.nature, l.label, l."realizedCents", l."realizedDate",
             l."selectedDate", l."projectCharge", l."budgetName"
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") l
    ),
    r AS (
      SELECT l."periodKey", count(*) FILTER (WHERE l.direction = 'income')::integer AS recues,
             count(*) FILTER (WHERE l.direction = 'charge')::integer AS payees,
             coalesce(sum(l."realizedCents") FILTER (WHERE l.nature = 'indispensable'), 0)::bigint AS indispensable,
             count(*) FILTER (WHERE l.nature = 'indispensable')::integer AS n_indispensable,
             coalesce(sum(l."realizedCents") FILTER (WHERE l.nature = 'courante'), 0)::bigint AS courante,
             count(*) FILTER (WHERE l.nature = 'courante')::integer AS n_courante,
             coalesce(sum(l."realizedCents") FILTER (WHERE l.nature = 'projet'), 0)::bigint AS projet,
             count(*) FILTER (WHERE l.nature = 'projet')::integer AS n_projet
      FROM lr l
      GROUP BY l."periodKey"
    ),
    gros AS (
      SELECT DISTINCT ON (l."periodKey") l."periodKey", l.label, l."realizedCents", l."realizedDate",
             CASE WHEN l."projectCharge" THEN l."budgetName" END AS projet
      FROM lr l
      WHERE l.direction = 'charge' AND l."realizedCents" > 0
      ORDER BY l."periodKey", l."realizedCents" DESC, l."selectedDate", l.label, l.id
    ),
    e AS (
      SELECT p."periodKey",
             count(*) FILTER (WHERE e.status = 'unrealized')::integer AS n_non_realise,
             (@somme_filtre(budget.nonRealiseSigne ; e.status = 'unrealized' | montantPrevu => e."plannedCents", montantRegle => NULL, estEntree => (e.direction = 'income')::integer, estRegle => e.settled::integer, estOuvert => (e.status IN ('late', 'due', 'pending'))::integer, estNonRealise => (e.status = 'unrealized')::integer, estSpeciale => 0))::bigint AS non_realise,
             count(*) FILTER (WHERE e.status IN ('late', 'due', 'pending'))::integer AS n_ouvert,
             (@somme_filtre(budget.ouvertSigne ; e.status IN ('late', 'due', 'pending') | montantPrevu => e."plannedCents", montantRegle => NULL, estEntree => (e.direction = 'income')::integer, estRegle => e.settled::integer, estOuvert => (e.status IN ('late', 'due', 'pending'))::integer, estNonRealise => (e.status = 'unrealized')::integer, estSpeciale => 0))::bigint AS ouvert
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_prevues_cadre"($1, p.vie, p."cycleLinkId", p."periodStart", p."periodEnd", $2, 'vie') e
      GROUP BY p."periodKey"
    ),
    pa AS (
      SELECT DISTINCT p."periodKey", s.id AS "budgetId", d."requesterId" AS "taskId", t."allocatedShareCents" AS part
      FROM p
      JOIN "M_envelope_requests" d ON d.user_id = $1 AND d.status = 'approved' AND d."requesterType" = 'task'
       AND "M_FUNC_dans_periode"(d."decidedAt", p."periodStart", p."periodEnd")
      JOIN s ON s."envelopeId" = d."envelopeId"
      JOIN "MP_tasks" t ON (t.user_id, t.id) = ($1, d."requesterId")
      WHERE t."allocatedShareCents" IS NOT NULL
    ),
    parts AS (
      SELECT pa."periodKey", count(*)::integer AS accordees,
             (@somme(financement.parts | montant => pa.part))::bigint AS accordees_cents
      FROM pa GROUP BY pa."periodKey"
    ),
    refus AS (
      SELECT p."periodKey", count(*)::integer AS refusees
      FROM p
      JOIN "M_envelope_requests" d ON d.user_id = $1 AND d.status = 'refused' AND d."requesterType" = 'task'
       AND "M_FUNC_dans_periode"(d."decidedAt", p."periodStart", p."periodEnd")
      JOIN s ON s."envelopeId" = d."envelopeId"
      GROUP BY p."periodKey"
    ),
    dep AS (
      SELECT p."periodKey",
             count(*) FILTER (WHERE "FUNC_FN_depassement_engage"(x.status) AND "M_FUNC_dans_periode"(x."decidedAt", p."periodStart", p."periodEnd"))::integer AS accordes,
             coalesce(sum(x."amountCents") FILTER (WHERE "FUNC_FN_depassement_engage"(x.status) AND "M_FUNC_dans_periode"(x."decidedAt", p."periodStart", p."periodEnd")), 0)::bigint AS accordes_cents,
             coalesce(sum(x."amountCents") FILTER (WHERE "FUNC_FN_depassement_facture"(x.status) AND "M_FUNC_dans_periode"(x."billedAt", p."periodStart", p."periodEnd")), 0)::bigint AS factures_cents
      FROM p
      JOIN "M_envelope_overruns" x ON x.user_id = $1
      JOIN s ON s."envelopeId" = x."envelopeId"
      GROUP BY p."periodKey"
    ),
    j AS (SELECT j."periodKey", j.rang, j."fundingSource", j."paidCents", j."allocationCents", j."allocatedInPeriod", j.name
          FROM "FUNC_CL_bilans_projets"($1, $2) j WHERE NOT j.recorded),
    pr AS (
      SELECT j."periodKey",
             (@somme(patrimoine.retenuParLeCycle | depense => j."paidCents", financeParLeCycle => (j."fundingSource" = 'cycle')::integer, financeParLePatrimoine => (j."fundingSource" = 'patrimoine')::integer))::bigint AS retenu,
             (@somme(patrimoine.preleveHorsCycle | depense => j."paidCents", financeParLeCycle => (j."fundingSource" = 'cycle')::integer, financeParLePatrimoine => (j."fundingSource" = 'patrimoine')::integer))::bigint AS preleve,
             count(*) FILTER (WHERE j."allocatedInPeriod")::integer AS dotes,
             coalesce(sum(coalesce(j."allocationCents", 0)) FILTER (WHERE j."allocatedInPeriod"), 0)::bigint AS dotes_cents,
             nullif(array_to_string((array_agg(btrim(j.name) ORDER BY j.rang) FILTER (WHERE j."allocatedInPeriod"))[1:3], ', '), '') AS dotes_noms
      FROM j GROUP BY j."periodKey"
    ),
    pl AS (
      SELECT q."periodKey", count(*)::integer AS depasses, coalesce(sum(q."overCents"), 0)::bigint AS depasses_cents
      FROM "FUNC_CL_bilans_postes"($1, $2) q WHERE q.sorte = 'depassement' GROUP BY q."periodKey"
    ),
    cl AS (
      SELECT p."periodKey", count(k.id)::integer AS autres, max(k."resultCents") AS meilleur, min(k."resultCents") AS pire
      FROM p LEFT JOIN "M_closures" k ON k.user_id = $1 AND k."cycleLinkId" = p."cycleLinkId" AND k."periodKey" <> p."periodKey"
      GROUP BY p."periodKey"
    ),
    inv AS (
      SELECT l."periodKey",
             coalesce(sum(l."realizedCents"), 0)::bigint AS investi,
             count(*)::integer AS n_investi
      FROM lr l
      JOIN "MQ_operations" o ON (o.user_id, o.id) = ($1, l.id)
      WHERE l.direction = 'charge' AND o."assetId" IS NOT NULL
      GROUP BY l."periodKey"
    )
    SELECT p."periodKey", p."cycleLinkId", p."periodKey", p."closureId", coalesce(r.recues, 0), coalesce(r.payees, 0),
           coalesce(r.indispensable, 0), coalesce(r.n_indispensable, 0), coalesce(r.courante, 0), coalesce(r.n_courante, 0),
           coalesce(r.projet, 0), coalesce(r.n_projet, 0), coalesce(pr.retenu, 0), coalesce(pr.preleve, 0),
           coalesce(pr.dotes, 0), coalesce(pr.dotes_cents, 0), pr.dotes_noms, coalesce(pl.depasses, 0), coalesce(pl.depasses_cents, 0),
           coalesce(e.n_non_realise, 0), coalesce(e.non_realise, 0), coalesce(e.n_ouvert, 0), coalesce(e.ouvert, 0),
           gros.label, gros."realizedCents", gros."realizedDate", gros.projet,
           coalesce(parts.accordees, 0), coalesce(parts.accordees_cents, 0), coalesce(refus.refusees, 0),
           coalesce(dep.accordes, 0), coalesce(dep.accordes_cents, 0), coalesce(dep.factures_cents, 0),
           cl.autres, cl.meilleur, cl.pire, cl.autres + 1,
           coalesce(inv.investi, 0), coalesce(inv.n_investi, 0)
    FROM p
    LEFT JOIN r ON r."periodKey" = p."periodKey"
    LEFT JOIN gros ON gros."periodKey" = p."periodKey"
    LEFT JOIN e ON e."periodKey" = p."periodKey"
    LEFT JOIN parts ON parts."periodKey" = p."periodKey"
    LEFT JOIN refus ON refus."periodKey" = p."periodKey"
    LEFT JOIN dep ON dep."periodKey" = p."periodKey"
    LEFT JOIN pr ON pr."periodKey" = p."periodKey"
    LEFT JOIN pl ON pl."periodKey" = p."periodKey"
    LEFT JOIN inv ON inv."periodKey" = p."periodKey"
    JOIN cl ON cl."periodKey" = p."periodKey"
    ORDER BY 1
  $q$,
  '12-bilans.sql'
);

CALL "M_PROC_declarer_traitement"(
  'FUNC_CL_bilans_totaux',
  'profil text, jour date',
  $$TABLE (id text, "closedCount" integer, "capitalizedCents" bigint, "projectsClosedCents" bigint,
           "withdrawnCents" bigint, "projectsRetainedCents" bigint, "recentAverageCents" bigint,
           "previousAverageCents" bigint, direction text)$$,
  $q$
    WITH p AS (
      SELECT x."cycleLinkId", x."periodKey", x."periodStart", x."periodEnd", x."closureId", x."closureResultCents",
             x."bilanRecorded", x."capitalizedCents", x."projectsCents", x."withdrawnCents", x."receivedCents", x."spentCents", x.vie
      FROM "FUNC_CL_cadre_periodes"($1, $2, 36) x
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
    t AS (SELECT v."cycleLinkId", coalesce(v.resultat, 0) AS resultat,
                 row_number() OVER (PARTITION BY v."cycleLinkId" ORDER BY v."periodStart" DESC) AS n
          FROM v WHERE v.clos AND v.flux),
    m AS (
      SELECT t."cycleLinkId", "M_FUNC_arrondi"(avg(t.resultat) FILTER (WHERE t.n <= 3), 0)::bigint AS recents,
             "M_FUNC_arrondi"(avg(t.resultat) FILTER (WHERE t.n BETWEEN 4 AND 6), 0)::bigint AS precedents
      FROM t GROUP BY t."cycleLinkId"
    ),
    s AS (
      SELECT v."cycleLinkId", count(*) FILTER (WHERE v.clos)::integer AS clos,
             (@somme_filtre(patrimoine.verseDesCyclesClos ; v.clos | montant => coalesce(v.verse, 0)))::bigint AS verse,
             (@somme_filtre(patrimoine.projetsDesCyclesClos ; v.clos | montant => coalesce(v.projets, 0)))::bigint AS projets_clos,
             (@somme(patrimoine.preleveDesBilans | montant => coalesce(v.preleve, 0)))::bigint AS preleve
      FROM v GROUP BY v."cycleLinkId"
    )
    SELECT s."cycleLinkId", s.clos, s.verse, s.projets_clos, s.preleve,
           (@formule(patrimoine.retenuParLesProjets | projetsClos => s.projets_clos, preleve => s.preleve))::bigint,
           m.recents, m.precedents,
           "M_FUNC_tendance_glissante"(m.recents, m.precedents)
    FROM s LEFT JOIN m ON m."cycleLinkId" = s."cycleLinkId"
    ORDER BY 1
  $q$,
  '12-bilans.sql'
);

CALL "M_PROC_declarer_traitement"(
  'FUNC_CL_bilans_registre',
  'profil text, jour date',
  $$TABLE (id text, rang integer, "budgetId" text, "coreProjectId" text, name text, "fundingSource" text,
           "allocationCents" bigint, "closedCents" bigint, "provisionalCents" bigint)$$,
  $q$
    WITH p AS (SELECT x."periodKey", x."periodStart", x."closureId" FROM "FUNC_CL_cadre_periodes"($1, $2, 36) x),
    j AS (
      SELECT j."periodKey", j.rang, j."budgetId", j."coreProjectId", j.name, j."fundingSource", j."allocationCents", j."paidCents",
             row_number() OVER (PARTITION BY j."budgetId" ORDER BY p."periodStart" DESC, j.rang) AS vu,
             dense_rank() OVER (ORDER BY p."periodStart" DESC, j.rang) AS ordre
      FROM "FUNC_CL_bilans_projets"($1, $2) j
      JOIN p ON p."periodKey" = j."periodKey"
    ),
    a AS (
      SELECT j."budgetId", min(j.ordre) AS ordre, count(*) FILTER (WHERE coalesce(j."paidCents", 0) <> 0) AS cycles,
             (@somme_filtre(financement.regleDesCyclesClos ; coalesce(j."paidCents", 0) <> 0 | regle => j."paidCents", estClos => (p."closureId" IS NOT NULL)::integer))::bigint AS clos,
             (@somme_filtre(financement.regleDesCyclesOuverts ; coalesce(j."paidCents", 0) <> 0 | regle => j."paidCents", estClos => (p."closureId" IS NOT NULL)::integer))::bigint AS ouverts
      FROM j JOIN p ON p."periodKey" = j."periodKey"
      GROUP BY j."budgetId"
    )
    SELECT d."budgetId", (row_number() OVER (ORDER BY a.clos + a.ouverts DESC, a.ordre))::integer, d."budgetId", d."coreProjectId",
           d.name, coalesce(d."fundingSource", 'cycle'), d."allocationCents", a.clos, a.ouverts
    FROM j d JOIN a ON a."budgetId" = d."budgetId"
    WHERE d.vu = 1 AND (a.cycles > 0 OR d."allocationCents" IS NOT NULL)
    ORDER BY 1
  $q$,
  '12-bilans.sql'
);

CALL "M_PROC_declarer_procedure"('CL', 'bilans', 20, '12-bilans.sql', p_lecture => 'bilans');
CALL "M_PROC_declarer_procedure"('CL', 'bilans_projets', 21, '12-bilans.sql', p_lecture => 'bilansProjets');
CALL "M_PROC_declarer_procedure"('CL', 'bilans_postes', 22, '12-bilans.sql', p_lecture => 'bilansPostes');
CALL "M_PROC_declarer_procedure"('CL', 'bilans_totaux', 23, '12-bilans.sql', p_lecture => 'bilansTotaux');
CALL "M_PROC_declarer_procedure"('CL', 'bilans_registre', 24, '12-bilans.sql', p_lecture => 'bilansRegistre');
