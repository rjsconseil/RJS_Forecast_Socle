-- Projets financés par le budget de vie (section Mes projets, MP_).

CALL "M_PROC_declarer_traitement"(
  'FUNC_MP_vie_synthese',
  'profil text, jour date',
  $$TABLE (id text, "projectCount" integer, "fundedCount" integer, "deficitCount" integer, "allocatedCents" bigint,
           "paidCents" bigint, "approvedOverrunCents" bigint, "billedOverrunCents" bigint, "overrunCents" bigint,
           "sharesCents" bigint, "availableCents" bigint, "remainingCents" bigint, "periodPaidCents" bigint,
           "billableCents" bigint, "lifeSharesCents" bigint, "lifeApprovedOverrunCents" bigint,
           "lifeBilledOverrunCents" bigint, "lifePendingRequestsCents" bigint)$$,
  $q$
    WITH v AS (
      SELECT DISTINCT m."budgetId" AS vie, l.id AS lien, "FUNC_CL_cycle_actif"(l.state) AS actif
      FROM "CL_bpm_compositions" m
      LEFT JOIN "CL_cycle_links" l ON l.user_id = $1 AND l."bpmCompositionId" = m.id
      WHERE m.user_id = $1
    ),
    p AS (
      SELECT v.vie, x."periodStart", x."periodEnd"
      FROM v JOIN "FUNC_CL_periodes"($1, $2) x ON x."cycleLinkId" = v.lien AND x."current"
      WHERE v.actif
    ),
    f AS (
      SELECT v.vie, b.id, b."envelopeId", f.regime, f.deficit, f."allocationCents", f."paidCents", f."approvedOverrunCents",
             f."billedOverrunCents", f."sharesCents", f."availableCents", f."remainingCents"
      FROM v
      CROSS JOIN LATERAL "FUNC_MB_budgets_cycle"($1, v.vie, false, false) b
      JOIN "FUNC_FN_enveloppes"($1, $2) f ON f.id = b."envelopeId"
    ),
    s AS (SELECT x."budgetId", x."periodStart", x."projectPaidCents" FROM "FUNC_MB_sommes_periodes"($1, $2) x),
    pf AS (
      SELECT f.vie, coalesce(sum(s."projectPaidCents"), 0)::bigint AS cents
      FROM f JOIN p ON p.vie = f.vie
      LEFT JOIN s ON s."budgetId" = f.id AND s."periodStart" = p."periodStart"
      GROUP BY f.vie
    ),
    t AS (
      SELECT f.vie, count(*)::integer AS projets, count(*) FILTER (WHERE f.regime)::integer AS finances,
             count(*) FILTER (WHERE f.deficit)::integer AS deficits,
             (@somme(financement.sommeDesEnveloppes | montant => coalesce(f."allocationCents", 0)))::bigint AS enveloppes,
             coalesce(sum(f."paidCents") FILTER (WHERE f.regime), 0)::bigint AS regle,
             (@somme(financement.depassementsDesProjets | montant => f."approvedOverrunCents"))::bigint AS accordes,
             (@somme(financement.depassementsFacturesDesProjets | montant => f."billedOverrunCents"))::bigint AS factures,
             (@somme(financement.partsDesProjets | montant => f."sharesCents"))::bigint AS parts,
             coalesce(sum(f."availableCents"), 0)::bigint AS disponible,
             coalesce(sum(f."remainingCents"), 0)::bigint AS reste,
             (@somme_filtre(financement.parts ; f.regime | montant => f."allocationCents"))::bigint AS parts_vie
      FROM f GROUP BY f.vie
    ),
    o AS (
      SELECT f.vie,
             (@somme(financement.depassementsAccordes | montant => o."amountCents", estAccorde => ("FUNC_FN_depassement_accorde"(o.status))::integer, estFacture => ("FUNC_FN_depassement_facture"(o.status))::integer))::bigint AS accordes,
             (@somme(financement.depassementsFactures | montant => o."amountCents", estAccorde => ("FUNC_FN_depassement_accorde"(o.status))::integer, estFacture => ("FUNC_FN_depassement_facture"(o.status))::integer))::bigint AS factures,
             (@somme_filtre(financement.facturable ; "FUNC_FN_depassement_accorde"(o.status) AND (o."billingDate" IS NULL OR o."billingDate" <= $2) | montant => o."amountCents", estAccorde => ("FUNC_FN_depassement_accorde"(o.status))::integer, estFacture => ("FUNC_FN_depassement_facture"(o.status))::integer))::bigint AS facturable
      FROM f JOIN "FN_envelope_overruns" o ON o.user_id = $1 AND o."envelopeId" = f."envelopeId"
      GROUP BY f.vie
    ),
    d AS (
      SELECT f.vie,
             (@somme(financement.demandesEnAttente | montant => d."amountCents", estAccorde => (d.status = 'approved')::integer, estFacture => (d.status = 'billed')::integer))::bigint AS attente
      FROM f JOIN "FN_envelope_requests" d ON d.user_id = $1 AND d."envelopeId" = f."envelopeId" AND d.status = 'awaiting-life'
      GROUP BY f.vie
    )
    SELECT v.vie, coalesce(t.projets, 0), coalesce(t.finances, 0), coalesce(t.deficits, 0), coalesce(t.enveloppes, 0),
           coalesce(t.regle, 0), coalesce(t.accordes, 0), coalesce(t.factures, 0),
           (@formule(financement.depassementsDuFinancement | accordes => coalesce(t.accordes, 0), factures => coalesce(t.factures, 0)))::bigint,
           coalesce(t.parts, 0), coalesce(t.disponible, 0), coalesce(t.reste, 0),
           CASE WHEN p.vie IS NOT NULL THEN coalesce(pf.cents, 0) END,
           coalesce(o.facturable, 0), coalesce(t.parts_vie, 0), coalesce(o.accordes, 0), coalesce(o.factures, 0),
           coalesce(d.attente, 0)
    FROM (SELECT DISTINCT v.vie FROM v) v
    LEFT JOIN t ON t.vie = v.vie
    LEFT JOIN p ON p.vie = v.vie
    LEFT JOIN pf ON pf.vie = v.vie
    LEFT JOIN o ON o.vie = v.vie
    LEFT JOIN d ON d.vie = v.vie
    ORDER BY 1
  $q$,
  '15-projets-finances.sql'
);

CREATE OR REPLACE FUNCTION "FUNC_MP_vie_financement"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "periodKey" text, cents bigint)
LANGUAGE sql STABLE AS $$
  WITH p AS (SELECT x.vie, x."periodKey", x."periodStart", x."periodEnd" FROM "FUNC_CL_cadre_periodes"(profil, jour, 12) x),
  b AS (SELECT p.vie, p."periodKey", p."periodStart", p."periodEnd", x.id
        FROM p JOIN "MB_budgets" x ON x.user_id = profil AND x.role = 'standard' AND x."parentBudgetId" = p.vie),
  r AS (
    SELECT b.id, b."periodKey", coalesce(sum(i."projectMoveCents"), 0)::bigint AS cents
    FROM b
    LEFT JOIN "VIEW_MP_imputations" i ON i.user_id = profil AND i."budgetId" = b.id AND i."effectiveFundingSource" = 'cycle'
     AND "M_FUNC_dans_periode"(i."effectiveAccountingDate", b."periodStart", b."periodEnd")
    GROUP BY b.id, b."periodKey"
  )
  SELECT r.id || '|' || r."periodKey", r.id, r."periodKey", r.cents FROM r
  UNION ALL
  SELECT 'total|' || p."periodKey", NULL, p."periodKey",
         coalesce((SELECT sum(r.cents) FROM r WHERE r."periodKey" = p."periodKey"), 0)::bigint
  FROM p
  ORDER BY 1 $$;

CALL "M_PROC_declarer_procedure"('MP', 'vie_synthese', 10, '15-projets-finances.sql', p_lecture => 'vieSynthese');
CALL "M_PROC_declarer_procedure"('MP', 'vie_financement', 20, '15-projets-finances.sql', p_lecture => 'vieFinancement');
