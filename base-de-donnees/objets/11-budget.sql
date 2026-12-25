-- Sommes et cadres communs du budget (section Budget, MB_).

-- Réglages lus UNE fois par requête. Une fonction qui relit un réglage à chaque ligne coûte aussi cher que le reste du
-- calcul dès quelques centaines de mouvements : un traitement qui parcourt des lignes passe donc le réglage déjà lu,
-- par « (SELECT "FUNC_MB_libelles_standards"()) » ou « (SELECT "FUNC_MB_charges_indispensables"()) », que PostgreSQL
-- n'évalue qu'une fois.

-- Libellés des postes standard, par clé ; une clé en double garde son premier libellé.
CREATE OR REPLACE FUNCTION "FUNC_MB_libelles_standards"() RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(jsonb_object_agg(s.valeur ->> 'key', s.valeur ->> 'label' ORDER BY s.n DESC), '{}'::jsonb)
  FROM jsonb_array_elements(coalesce("M_FUNC_reglage"('budget.centresStandards'), '[]'::jsonb)) WITH ORDINALITY AS s(valeur, n)
  WHERE s.valeur ->> 'key' IS NOT NULL $$;

-- Références des postes dont la charge est indispensable.
CREATE OR REPLACE FUNCTION "FUNC_MB_charges_indispensables"() RETURNS jsonb
LANGUAGE sql STABLE AS $$ SELECT coalesce("M_FUNC_reglage"('bpm.chargesIndispensables'), '[]'::jsonb) $$;

-- Libellé d'un poste standard : un poste absent du réglage est signalé « (retiré) ».
CREATE OR REPLACE FUNCTION "FUNC_MB_poste_standard"(cle text, libelles jsonb) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT coalesce(libelles ->> cle, coalesce(cle, 'null') || ' (retiré)') $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_postes_profil"(profil text, sens text DEFAULT NULL)
RETURNS TABLE (ref text, key text, label text, direction text, standard boolean, ordre integer)
LANGUAGE sql STABLE ROWS 30 AS $$
  SELECT t.ref, t.cle, t.libelle, t.sens, t.standard, t.ordre
  FROM "M_EXT_1_taxonomie"(
    profil,
    'budget.centresStandards',
    (SELECT u."userType" FROM "SY_users" u WHERE u.id = profil),
    sens
  ) t $$;

-- Nature d'une charge : projet, indispensable (selon le réglage passé en paramètre) ou courante.
CREATE OR REPLACE FUNCTION "FUNC_MB_nature_charge"(
  sens text, ref text, est_projet boolean, marquer_projet boolean, indispensables jsonb)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN sens <> 'charge' THEN NULL
              WHEN est_projet THEN CASE WHEN marquer_projet THEN 'projet' ELSE NULL END
              WHEN indispensables ? ref THEN 'indispensable'
              ELSE 'courante' END $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_statut_echeance"(
  regle boolean, date_prevue date, jour date, dans_periode_close boolean)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN regle THEN 'settled'
              WHEN dans_periode_close THEN 'unrealized'
              WHEN "FUNC_MB_echeance_depassee"(date_prevue, jour) THEN 'late'
              WHEN date_prevue = jour THEN 'due'
              ELSE 'pending' END $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_budgets_cycle"(
  profil text, vie text, inclure_vie boolean DEFAULT true, en_regime_seulement boolean DEFAULT false)
RETURNS TABLE (id text, projet boolean, "coreProjectId" text, "envelopeId" text, "fundingSource" text,
               "allocationCents" bigint, "allocationDate" date, ord bigint, name text)
LANGUAGE sql STABLE ROWS 10 AS $$
  SELECT b.id, coalesce(b.id <> vie, true), b."coreProjectId", p."envelopeId", e."fundingSource",
         e."amountCents", e."allocationDate", b.ord, coalesce(p.title, b.name)
  FROM "MB_budgets" b
  LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
  LEFT JOIN "M_envelopes" e ON (e.user_id, e.id) = (p.user_id, p."envelopeId")
  WHERE b.user_id = profil
    AND ((inclure_vie AND b.id = vie)
         OR ("FUNC_MB_budget_de_projet"(b.role)
             AND (vie IS NULL OR b."parentBudgetId" = vie)
             AND (NOT en_regime_seulement OR "FUNC_FN_enveloppe_en_regime"(e."amountCents", e."allocationDate")))) $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_lignes_reglees"(profil text, vie text, debut date, fin date)
RETURNS TABLE (id text, "budgetId" text, direction text, "realizedCents" bigint, "realizedDate" date,
               "selectedDate" date, label text, "costCenterRef" text, "costCenterLabel" text,
               "projectCharge" boolean, "budgetName" text, nature text)
LANGUAGE sql STABLE ROWS 50 AS $$
  WITH l AS (
    SELECT o.id, o."budgetId", o.direction, o."realizedAmountCents" AS cents, o."realizedDate" AS reelle,
           "FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate") AS choisie, o.label, o."costCenterId",
           o."standardCostCenter", false AS projet
    FROM "MQ_operations" o
    WHERE o.user_id = profil AND o."budgetId" = vie AND "FUNC_MQ_mouvement_regle"(o.status)
      AND "M_FUNC_dans_periode"(o."realizedDate", debut, fin)
    UNION ALL
    SELECT o.id, o."budgetId", o.direction, o."realizedAmountCents", o."realizedDate", i."effectiveAccountingDate",
           o.label, o."costCenterId", o."standardCostCenter", true
    FROM "FUNC_MP_imputations"(profil) i
    JOIN "MQ_operations" o ON (o.user_id, o.id) = (profil, i.id)
    WHERE i."parentBudgetId" = vie AND i."effectiveFundingSource" = 'cycle'
      AND "M_FUNC_dans_periode"(i."effectiveAccountingDate", debut, fin)
  )
  SELECT l.id, l."budgetId", l.direction, l.cents, l.reelle, l.choisie, btrim(l.label),
         "FUNC_MB_ref_poste"(l."costCenterId", l."standardCostCenter"),
         CASE WHEN l."costCenterId" IS NOT NULL THEN c.label ELSE "FUNC_MB_poste_standard"(l."standardCostCenter", (SELECT "FUNC_MB_libelles_standards"())) END,
         l.projet, b.name,
         "FUNC_MB_nature_charge"(l.direction, "FUNC_MB_ref_poste"(l."costCenterId", l."standardCostCenter"),
                                 l.projet OR "FUNC_MB_budget_de_projet"(b.role), true,
                                 (SELECT "FUNC_MB_charges_indispensables"()))
  FROM l
  JOIN "MB_budgets" b ON (b.user_id, b.id) = (profil, l."budgetId")
  LEFT JOIN "MB_cost_centers" c ON (c.user_id, c.id) = (profil, l."costCenterId") $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_lignes_prevues_cadre"(
  profil text, vie text, lien text, debut date, fin date, jour date, portee text DEFAULT 'vie')
RETURNS TABLE (id text, "pointId" text, kind text, "operationId" text, "recurrenceId" text, "occurrenceDate" date,
               "budgetId" text, projet boolean, direction text, label text, "plannedDate" date, "plannedCents" bigint,
               "realizedDate" date, "realizedCents" bigint, settled boolean, "costCenterId" text,
               "standardCostCenter" text, "categoryId" text, "taskId" text, ref text, nature text,
               point boolean, status text, herite boolean, "ecartCents" bigint)
LANGUAGE sql STABLE ROWS 50 AS $$
  WITH b AS (
    SELECT x.id, x.projet, x."fundingSource"
    FROM "FUNC_MB_budgets_cycle"(profil, vie, true, portee = 'cloture') x
    WHERE portee <> 'vie' OR NOT x.projet
  ),
  base AS (
    SELECT e.*, b.projet,
           "FUNC_MB_ref_poste"(e."costCenterId", e."standardCostCenter") AS ref,
           CASE WHEN b.projet THEN
             "FUNC_MP_source_financement"(o."fundingSource",
                                          CASE WHEN o.id IS NOT NULL THEN o."plannedFundingSource" ELSE r."plannedFundingSource" END,
                                          b."fundingSource")
           END AS source_effective,
           o."entryStatus", o.status AS op_status, o."carriedFromLineId", o."closedAt",
           om."lastChange", o."realizedAmountCents" AS op_realized, o."amountCents" AS op_amount
    FROM "FUNC_MB_echeances"(profil, debut, fin, jour) e
    JOIN b ON b.id = e."budgetId"
    LEFT JOIN "MQ_operations" o ON portee <> 'vie' AND (o.user_id, o.id) = (profil, e."operationId")
    LEFT JOIN "M_objet_meta" om ON portee <> 'vie' AND om.table_name = 'MQ_operations' AND om.object_id = o.id
    LEFT JOIN "MB_recurrences" r ON portee <> 'vie' AND (r.user_id, r.id) = (profil, e."recurrenceId")
  )
  SELECT x.id,
         coalesce(x."recurrenceId" || '@' || to_char(x."occurrenceDate", 'YYYY-MM-DD'), x.id),
         x.kind, x."operationId", x."recurrenceId", x."occurrenceDate", x."budgetId", x.projet,
         x.direction, x.label, x."plannedDate", x."plannedCents", x."realizedDate", x."realizedCents",
         x.settled, x."costCenterId", x."standardCostCenter", x."categoryId", x."taskId",
         x.ref,
         CASE WHEN portee = 'cycle' THEN "FUNC_MB_nature_charge"(x.direction, x.ref, x.projet, false,
                                                             (SELECT "FUNC_MB_charges_indispensables"())) END,
         x.kind = 'occurrence' OR x."recurrenceId" IS NOT NULL
           OR CASE WHEN x."entryStatus" IS NOT NULL THEN x."entryStatus" = 'planned'
                   ELSE x.op_status <> 'realized' OR x."carriedFromLineId" IS NOT NULL OR x."closedAt" IS NOT NULL
                        OR coalesce(x."lastChange" ->> 'command' = 'realizeOperation', false) END,
         "FUNC_MB_statut_echeance"(
           x.settled, x."plannedDate", jour,
           NOT (x.projet AND x.source_effective = 'patrimoine')
             AND EXISTS (SELECT 1 FROM "M_closures" k
                         WHERE k.user_id = profil AND k."cycleLinkId" = lien
                           AND "M_FUNC_dans_periode"(x."plannedDate", k."periodStart", k."periodEnd"))),
         x."carriedFromLineId" IS NOT NULL,
         coalesce("FUNC_MQ_ecart"(x.op_status, x.op_realized, x.op_amount),
                  coalesce(x."realizedCents", x."plannedCents") - x."plannedCents")
  FROM base x
  WHERE portee <> 'cloture' OR NOT x.projet OR x.source_effective <> 'patrimoine' $$;

-- ===================================================================================================================
-- Calculs
-- ===================================================================================================================

CREATE OR REPLACE FUNCTION "FUNC_MB_sommes_periodes"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "periodStart" date, "periodEnd" date,
               "incomeRealizedCents" bigint, "chargeRealizedCents" bigint, "incomePlannedCents" bigint,
               "chargePlannedCents" bigint, "incomeRemainingCents" bigint, "chargeRemainingCents" bigint,
               "incomeAdvanceCents" bigint, "chargeAdvanceCents" bigint, "projectChargesCents" bigint,
               "projectIncomesCents" bigint, "patrimoineDrawnCents" bigint, "patrimoineDrawnToEndCents" bigint,
               "patrimoineDrawnBeforeCents" bigint, "projectPaidCents" bigint, "unlinkedCount" integer,
               "unlinkedCents" bigint, "projectIncomeRemainingCents" bigint, "projectChargeRemainingCents" bigint,
               "projectEnvelopeReservedCents" bigint)
LANGUAGE sql STABLE SET jit = off AS $$
  WITH p AS (
    SELECT DISTINCT "FUNC_CL_periode_debut"(g.rang, l."anchorDay", coalesce(l.frequency, 'monthly')) AS debut,
                    "FUNC_CL_periode_fin"(g.rang, l."anchorDay", coalesce(l.frequency, 'monthly')) AS fin
    FROM "M_cycle_links" l
    CROSS JOIN LATERAL generate_series(
      "FUNC_CL_periode_rang"(l."startDate", l."anchorDay", coalesce(l.frequency, 'monthly')),
      greatest("FUNC_CL_periode_rang"(l."startDate", l."anchorDay", coalesce(l.frequency, 'monthly')),
               "FUNC_CL_periode_rang"("FUNC_MB_fenetre_fin"(jour), l."anchorDay", coalesce(l.frequency, 'monthly')))
    ) AS g(rang)
    WHERE l.user_id = profil AND l.shared IS NOT TRUE AND "FUNC_CL_cycle_actif"(l.state)
    UNION ALL
    SELECT NULL::date, jour
  ),
  b AS (SELECT b.id, b."coreProjectId" FROM "MB_budgets" b WHERE b.user_id = profil AND b.shared IS NOT TRUE),
  r AS (
    SELECT o."budgetId", p.debut, p.fin,
           sum(o."realizedAmountCents") FILTER (WHERE o.direction = 'income') AS recu,
           sum(o."realizedAmountCents") FILTER (WHERE o.direction = 'charge') AS paye
    FROM "MQ_operations" o
    JOIN p ON "M_FUNC_dans_periode"(o."realizedDate", p.debut, p.fin)
    WHERE o.user_id = profil AND o.shared IS NOT TRUE AND "FUNC_MQ_mouvement_regle"(o.status)
    GROUP BY o."budgetId", p.debut, p.fin
  ),
  f AS (
    SELECT e."budgetId", e."operationId", e."recurrenceId", e.direction, e."plannedDate", e."plannedCents",
           e."realizedDate", e."realizedCents", e.settled
    FROM "FUNC_MB_echeances"(profil, (SELECT min(p.debut) FROM p), (SELECT max(p.fin) FROM p WHERE p.debut IS NOT NULL), jour) e
  ),
  e AS (
    SELECT e."budgetId", p.debut, p.fin,
           sum(e."plannedCents") FILTER (WHERE e.direction = 'income') AS recu_prevu,
           sum(e."plannedCents") FILTER (WHERE e.direction = 'charge') AS paye_prevu,
           sum(e."plannedCents") FILTER (WHERE e.direction = 'income' AND NOT e.settled) AS recu_reste,
           sum(e."plannedCents") FILTER (WHERE e.direction = 'charge' AND NOT e.settled) AS paye_reste,
           sum(e."realizedCents") FILTER (WHERE e.direction = 'income' AND e.settled AND e."realizedDate" < p.debut) AS recu_avance,
           sum(e."realizedCents") FILTER (WHERE e.direction = 'charge' AND e.settled AND e."realizedDate" < p.debut) AS paye_avance
    FROM f e
    JOIN p ON p.debut IS NOT NULL AND "M_FUNC_dans_periode"(e."plannedDate", p.debut, p.fin)
    GROUP BY e."budgetId", p.debut, p.fin
  ),
  -- Achats et entrées de projet saisis mais pas encore réglés, financés par le cycle : portés par le budget de vie
  -- parent, à leur date prévue. Dès le règlement, la ligne sort d'ici et entre dans les mouvements validés (v).
  -- La source vient du mouvement saisi, sinon de la récurrence, sinon de l'enveloppe du projet : les lignes sans
  -- mouvement (occurrences à venir) ou sans récurrence sont gardées. Un projet sans enveloppe reste hors du budget de
  -- vie, avant comme après le paiement (même règle que "FUNC_MP_mouvement_valide") ; une entrée
  -- de projet, elle, compte toujours à sa réception, donc aussi avant.
  a_budget AS (
    SELECT b.id AS "childBudgetId", b."parentBudgetId" AS "budgetId", p.debut, p.fin,
           sum(f."plannedCents") FILTER (WHERE f.direction = 'income') AS recu_reste,
           sum(f."plannedCents") FILTER (WHERE f.direction = 'charge') AS paye_reste
    FROM f
    JOIN "FUNC_MB_budgets"(profil) b ON b.id = f."budgetId"
    JOIN p ON p.debut IS NOT NULL AND "M_FUNC_dans_periode"(f."plannedDate", p.debut, p.fin)
    LEFT JOIN "MQ_operations" o ON (o.user_id, o.id) = (profil, f."operationId")
    LEFT JOIN "MB_recurrences" r ON (r.user_id, r.id) = (profil, f."recurrenceId")
    WHERE NOT f.settled AND b."parentBudgetId" IS NOT NULL AND "FUNC_MB_budget_de_projet"(b.role)
      AND ("FUNC_FN_enveloppe_en_regime"(b."allocationCents", b."allocationDate")
           OR f.direction = 'income')
      AND "FUNC_MP_source_financement"(o."fundingSource",
                                       CASE WHEN o.id IS NOT NULL THEN o."plannedFundingSource" ELSE r."plannedFundingSource" END,
                                       b."fundingSource") = 'cycle'
    GROUP BY b.id, b."parentBudgetId", p.debut, p.fin
  ),
  a AS (
    SELECT "budgetId", debut, fin,
           sum(recu_reste) AS recu_reste,
           sum(paye_reste) AS paye_reste
    FROM a_budget
    GROUP BY "budgetId", debut, fin
  ),
  -- Reliquat non encore payé ni déjà compté dans les achats à payer de la période sur chaque enveloppe active
  -- financée par le cycle (Évolution B : zéro double comptage quand les achats sont saisis puis réglés).
  rv AS (
    SELECT pb."parentBudgetId" AS "budgetId", p.debut, p.fin,
           sum(greatest(coalesce(src."remainingCents", 0) - coalesce(ab.paye_reste, 0), 0))::bigint AS reserve
    FROM "FUNC_MB_budgets"(profil) pb
    JOIN "M_envelopes" env ON (env.user_id, env.id) = (profil, pb."envelopeId")
    JOIN "FUNC_FN_sources"(profil, jour) src ON src."envelopeId" = env.id AND src.source = 'cycle'
    JOIN p ON p.debut IS NOT NULL AND env."allocationDate" <= p.fin
    LEFT JOIN a_budget ab ON (ab."childBudgetId", ab.debut, ab.fin) = (pb.id, p.debut, p.fin)
    WHERE pb."parentBudgetId" IS NOT NULL AND "FUNC_MB_budget_de_projet"(pb.role)
      AND env.status = 'active'
      AND "FUNC_FN_enveloppe_en_regime"(env."amountCents", env."allocationDate")
    GROUP BY pb."parentBudgetId", p.debut, p.fin
  ),
  v AS (
    SELECT i."parentBudgetId" AS "budgetId", p.debut, p.fin,
           sum(i."realizedAmountCents") FILTER (WHERE i."effectiveFundingSource" = 'cycle' AND i.direction = 'charge'
             AND "M_FUNC_dans_periode"(i."effectiveAccountingDate", p.debut, p.fin)) AS charges_projets,
           sum(i."realizedAmountCents") FILTER (WHERE i."effectiveFundingSource" = 'cycle' AND i.direction = 'income'
             AND "M_FUNC_dans_periode"(i."effectiveAccountingDate", p.debut, p.fin)) AS revenus_projets,
           sum(i."projectMoveCents") FILTER (WHERE i."effectiveFundingSource" = 'patrimoine'
             AND i."effectiveAccountingDate" <= p.fin AND (p.debut IS NULL OR i."effectiveAccountingDate" >= p.debut)) AS preleve,
           sum(i."projectMoveCents") FILTER (WHERE i."effectiveFundingSource" = 'patrimoine'
             AND i."effectiveAccountingDate" <= p.fin) AS preleve_fin,
           sum(i."projectMoveCents") FILTER (WHERE i."effectiveFundingSource" = 'patrimoine'
             AND i."effectiveAccountingDate" <= coalesce(p.debut - 1, p.fin)) AS preleve_avant
    FROM "FUNC_MP_imputations"(profil) i
    CROSS JOIN p
    WHERE i."parentBudgetId" IS NOT NULL
    GROUP BY i."parentBudgetId", p.debut, p.fin
  ),
  m AS (
    SELECT i."budgetId", p.debut, p.fin, sum(i."projectMoveCents") AS regle,
           count(*) FILTER (WHERE t.id IS NULL)::integer AS sans_tache,
           sum(abs(i."projectMoveCents")) FILTER (WHERE t.id IS NULL) AS sans_tache_cents
    FROM "FUNC_MP_imputations"(profil) i
    JOIN p ON "M_FUNC_dans_periode"(i."effectiveAccountingDate", p.debut, p.fin)
    LEFT JOIN "MP_tasks" t ON t.user_id = profil AND t.id = i."taskId" AND t."projectId" = i."coreProjectId"
    GROUP BY i."budgetId", p.debut, p.fin
  )
  SELECT b.id || '|' || coalesce(p.debut::text, '') || '|' || p.fin::text, b.id, p.debut, p.fin,
         coalesce(r.recu, 0)::bigint, coalesce(r.paye, 0)::bigint, coalesce(e.recu_prevu, 0)::bigint,
         coalesce(e.paye_prevu, 0)::bigint, coalesce(e.recu_reste, 0)::bigint, coalesce(e.paye_reste, 0)::bigint,
         coalesce(e.recu_avance, 0)::bigint, coalesce(e.paye_avance, 0)::bigint, coalesce(v.charges_projets, 0)::bigint,
         coalesce(v.revenus_projets, 0)::bigint, coalesce(v.preleve, 0)::bigint, coalesce(v.preleve_fin, 0)::bigint,
         coalesce(v.preleve_avant, 0)::bigint, coalesce(m.regle, 0)::bigint, coalesce(m.sans_tache, 0),
         coalesce(m.sans_tache_cents, 0)::bigint, coalesce(a.recu_reste, 0)::bigint, coalesce(a.paye_reste, 0)::bigint,
         coalesce(rv.reserve, 0)::bigint
  FROM b
  CROSS JOIN p
  LEFT JOIN r ON (r."budgetId", r.debut, r.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  LEFT JOIN e ON (e."budgetId", e.debut, e.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  LEFT JOIN a ON (a."budgetId", a.debut, a.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  LEFT JOIN rv ON (rv."budgetId", rv.debut, rv.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  LEFT JOIN v ON (v."budgetId", v.debut, v.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  LEFT JOIN m ON (m."budgetId", m.debut, m.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  ORDER BY 1 $$;

CALL "M_PROC_declarer_traitement"(
  'FUNC_MB_progression_excedent',
  'profil text, jour date',
  $$TABLE (id text, "budgetId" text, "cycleLinkId" text, "targetCents" bigint, periods integer, "startKey" text,
           "cumulatedCents" bigint, "closedPeriods" integer, "perPeriodCents" bigint, "progressPct" double precision,
           "endKey" text, "targetToDateCents" bigint, "gapCents" bigint, "onTrack" boolean, "remainingPeriods" integer,
           "remainingCents" bigint, "requiredPerPeriodCents" bigint, reached boolean)$$,
  $q$
    WITH s AS (
      SELECT b.id, b."surplusTargetCents" AS objectif,
             b."surplusPeriods" AS periodes, b."surplusStartKey" AS depart
      FROM "MB_budgets" b
      WHERE b.user_id = $1
        AND b."surplusTargetCents" IS NOT NULL
        AND b."surplusPeriods" IS NOT NULL
        AND b."surplusStartKey" IS NOT NULL
    ),
    c AS (SELECT l.id FROM "M_cycle_links" l WHERE l.user_id = $1 AND l.shared IS NOT TRUE UNION ALL SELECT ''),
    x AS (
      SELECT s.id, c.id AS lien, s.objectif, s.periodes, s.depart,
             (@somme(budget.cumulResultats | montant => k."resultCents"))::bigint AS cumul, count(k.id)::integer AS clos
      FROM s CROSS JOIN c
      LEFT JOIN "M_closures" k ON k.user_id = $1 AND k."cycleLinkId" = c.id AND k."periodKey" >= s.depart
      GROUP BY s.id, c.id, s.objectif, s.periodes, s.depart
    ),
    y AS (
      SELECT x.id, x.lien, x.objectif, x.periodes, x.depart, x.cumul, x.clos,
             (@formule(budget.provisionParPeriode | objectif => x.objectif, periodes => x.periodes))::bigint AS par_periode,
             (@formule(budget.progressionExcedent | cumul => x.cumul, objectif => x.objectif))::double precision AS progression,
             greatest(x.periodes - x.clos, 0) AS restants
      FROM x
    ),
    z AS (
      SELECT y.id, y.lien, y.objectif, y.periodes, y.depart, y.cumul, y.clos, y.par_periode, y.progression, y.restants,
             (@formule(cycle.objectifADate | parPeriode => y.par_periode, periodesCloses => y.clos))::bigint AS a_date,
             (@formule(cycle.resteAConstituer | objectif => y.objectif, cumul => y.cumul))::bigint AS reste
      FROM y
    )
    SELECT z.id || '|' || z.lien, z.id, z.lien, z.objectif, z.periodes, z.depart, z.cumul, z.clos, z.par_periode,
           z.progression,
           to_char(to_date(z.depart || '-01', 'YYYY-MM-DD') + make_interval(months => z.periodes - 1), 'YYYY-MM'),
           z.a_date, (@formule(cycle.ecartALObjectif | cumul => z.cumul, objectifADate => z.a_date))::bigint,
           z.cumul >= z.a_date, z.restants, z.reste,
           (@formule(cycle.requisParPeriode | reste => z.reste, periodesRestantes => z.restants))::bigint,
           z.cumul >= z.objectif
    FROM z
    ORDER BY 1
  $q$,
  '11-budget.sql'
);

CALL "M_PROC_declarer_procedure"('MB', 'sommes_periodes', 10, '11-budget.sql', p_lecture => 'sommesPeriodes');
CALL "M_PROC_declarer_procedure"('MB', 'progression_excedent', 20, '11-budget.sql', p_lecture => 'progressionExcedent');
