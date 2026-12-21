-- Postes et plafonds du budget de vie (section Mon budget, MB_).

CALL "M_PROC_declarer_traitement"(
  'FUNC_MB_postes',
  'profil text, jour date',
  $$TABLE (id text, "periodKey" text, ref text, key text, direction text, label text, standard boolean,
           connu boolean, ordre integer, "paidCents" bigint, "remainingCents" bigint, "unrealizedCents" bigint,
           "plannedCents" bigint, "engagedCents" bigint, "capCents" bigint, "marginCents" bigint,
           "periodCapCents" bigint, "periodMarginCents" bigint, "usedPct" double precision, "sharePct" double precision)$$,
  $q$
    WITH p AS MATERIALIZED (
      SELECT c."periodKey", c."periodStart", c."periodEnd", c.vie, c."closureId" AS cloture, c."capsFrozen"
      FROM "FUNC_CL_cadre_periodes"($1, $2) c
    ),
    lr AS MATERIALIZED (
      SELECT p."periodKey", r.id, r."projectCharge", r."realizedDate", r.label, r.direction, r."costCenterRef", r."realizedCents"
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") r
    ),
    x AS MATERIALIZED (
      SELECT lr."periodKey", CASE WHEN lr."projectCharge" THEN 1 ELSE 0 END AS groupe, lr."realizedDate" AS d, lr.label,
             lr.direction, lr."costCenterRef" AS ref, lr."realizedCents" AS regle, o."amountCents" AS prevu,
             1 AS est_regle, 0 AS est_ouvert, 0 AS est_non_realise
      FROM lr
      JOIN "MQ_operations" o ON (o.user_id, o.id) = ($1, lr.id)
      UNION ALL
      SELECT p."periodKey", 2, e."plannedDate", e.label, e.direction,
             "FUNC_MB_ref_poste"(e."costCenterId", e."standardCostCenter"), NULL, e."plannedCents",
             0, (p.cloture IS NULL)::integer, (p.cloture IS NOT NULL)::integer
      FROM p CROSS JOIN LATERAL "FUNC_MB_echeances"($1, p."periodStart", p."periodEnd", $2) e
      WHERE e."budgetId" = p.vie AND NOT e.settled
    ),
    k AS MATERIALIZED (
      SELECT ref, key AS cle, label AS libelle, direction AS sens, standard AS std, ordre
      FROM "FUNC_MB_postes_profil"($1, NULL)
    ),
    live_pf AS MATERIALIZED (
      SELECT v.vie, pf.ref, pf."capCents"
      FROM (SELECT DISTINCT vie FROM p) v
      CROSS JOIN LATERAL "M_EXT_2_plafonds"($1, v.vie, NULL) pf
    ),
    per_pf AS MATERIALIZED (
      SELECT p."periodKey", pf.ref, pf."capCents"
      FROM p
      CROSS JOIN LATERAL "M_EXT_2_plafonds"($1, p.vie, CASE WHEN p."capsFrozen" THEN p.cloture END) pf
    ),
    r AS (
      SELECT x."periodKey", x.ref, x.direction,
             (2000000 + row_number() OVER (PARTITION BY x."periodKey", x.direction ORDER BY min(x.groupe), min(x.d), min(x.label)))::integer AS ordre
      FROM x
      WHERE NOT EXISTS (SELECT 1 FROM k WHERE k.ref = x.ref AND k.sens = x.direction)
      GROUP BY x."periodKey", x.ref, x.direction
    ),
    q AS (
      SELECT p."periodKey", k.ref, k.cle, k.sens, k.libelle, k.std, true AS connu, k.ordre, p.vie
      FROM p CROSS JOIN k
      UNION ALL
      SELECT r."periodKey", r.ref, replace(r.ref, 'std:', ''), r.direction, replace(r.ref, 'std:', '') || ' (retiré)',
             r.ref LIKE 'std:%', false, r.ordre, p.vie
      FROM r JOIN p ON p."periodKey" = r."periodKey"
    ),
    m AS (
      SELECT q."periodKey", q.ref, q.cle, q.sens, q.libelle, q.std, q.connu, q.ordre,
             coalesce(sum(x.regle) FILTER (WHERE x.est_regle = 1), 0)::bigint AS paye,
             coalesce(sum(x.prevu) FILTER (WHERE x.est_ouvert = 1), 0)::bigint AS reste,
             (@somme(budget.nonRealise | montantPrevu => x.prevu, estNonRealise => x.est_non_realise))::bigint AS non_realise,
             (@somme(budget.prevu | montantPrevu => x.prevu))::bigint AS prevu,
             CASE WHEN q.sens = 'charge' THEN live."capCents" END AS plafond,
             CASE WHEN q.sens = 'charge' THEN pf."capCents" END AS plafond_periode
      FROM q
      LEFT JOIN live_pf live ON q.sens = 'charge' AND live.vie = q.vie AND live.ref = q.ref
      LEFT JOIN per_pf pf ON q.sens = 'charge' AND pf."periodKey" = q."periodKey" AND pf.ref = q.ref
      LEFT JOIN x ON (x."periodKey", x.ref, x.direction) = (q."periodKey", q.ref, q.sens)
      GROUP BY q."periodKey", q.ref, q.cle, q.sens, q.libelle, q.std, q.connu, q.ordre, live."capCents", pf."capCents"
    ),
    b AS (
      SELECT m."periodKey",
             sum(m.paye) FILTER (WHERE m.sens = 'income') AS recu, sum(m.paye) FILTER (WHERE m.sens = 'charge') AS depense
      FROM m GROUP BY m."periodKey"
    ),
    n AS (
      SELECT m.*, (@formule(budget.engage | paye => m.paye, aPayer => m.reste))::bigint AS engage,
             CASE WHEN m.sens = 'income' OR (b.recu > 0 AND b.recu >= b.depense) THEN b.recu ELSE b.depense END AS base
      FROM m JOIN b ON b."periodKey" = m."periodKey"
    )
    SELECT n."periodKey" || '|' || n.ref || '|' || n.sens, n."periodKey", n.ref, n.cle, n.sens, n.libelle, n.std, n.connu,
           n.ordre, n.paye, n.reste, n.non_realise, n.prevu, n.engage, n.plafond,
           (@formule(budget.marge | plafond => n.plafond, paye => n.paye, aPayer => n.reste))::bigint,
           n.plafond_periode,
           (@formule(budget.marge | plafond => n.plafond_periode, paye => n.paye, aPayer => n.reste))::bigint,
           (@formule(budget.consommationPlafond | engage => n.engage, plafond => n.plafond_periode))::double precision,
           (@formule(budget.partDuPoste | paye => n.paye, base => n.base))::double precision
    FROM n
    ORDER BY n."periodKey", n.sens, n.ordre
  $q$,
  '16-postes.sql'
);

CREATE OR REPLACE FUNCTION "FUNC_MB_postes_totaux"(profil text, jour date)
RETURNS TABLE (id text, "receivedCents" bigint, "spentCents" bigint, "baseKind" text, "baseCents" bigint,
               "restCents" bigint, "restSharePct" double precision, "incomePaidCents" bigint, "incomeRemainingCents" bigint,
               "incomeUnrealizedCents" bigint, "incomePlannedCents" bigint, "chargePaidCents" bigint,
               "chargeRemainingCents" bigint, "chargeUnrealizedCents" bigint, "chargePlannedCents" bigint,
               "cappedCount" integer, "capTotalCents" bigint, "engagedTotalCents" bigint, "toCompensateCents" bigint,
               "headroomCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH t AS (
    SELECT s."periodKey",
           coalesce(sum(s."paidCents") FILTER (WHERE s.direction = 'income'), 0)::bigint AS recu,
           coalesce(sum(s."paidCents") FILTER (WHERE s.direction = 'charge'), 0)::bigint AS depense,
           coalesce(sum(s."remainingCents") FILTER (WHERE s.direction = 'income'), 0)::bigint AS e_reste,
           coalesce(sum(s."unrealizedCents") FILTER (WHERE s.direction = 'income'), 0)::bigint AS e_non_realise,
           coalesce(sum(s."plannedCents") FILTER (WHERE s.direction = 'income'), 0)::bigint AS e_prevu,
           coalesce(sum(s."remainingCents") FILTER (WHERE s.direction = 'charge'), 0)::bigint AS c_reste,
           coalesce(sum(s."unrealizedCents") FILTER (WHERE s.direction = 'charge'), 0)::bigint AS c_non_realise,
           coalesce(sum(s."plannedCents") FILTER (WHERE s.direction = 'charge'), 0)::bigint AS c_prevu,
           count(*) FILTER (WHERE s.connu AND s."periodCapCents" IS NOT NULL AND s.direction = 'charge')::integer AS plafonnes,
           coalesce(sum(s."periodCapCents") FILTER (WHERE s.connu AND s.direction = 'charge'), 0)::bigint AS plafonds,
           coalesce(sum(s."engagedCents") FILTER (WHERE s.connu AND s."periodCapCents" IS NOT NULL AND s.direction = 'charge'), 0)::bigint AS engages,
           coalesce(sum(-s."periodMarginCents") FILTER (WHERE s.connu AND s.direction = 'charge'
             AND s."periodCapCents" IS NOT NULL AND s."engagedCents" > s."periodCapCents"), 0)::bigint AS a_compenser,
           coalesce(sum(s."periodMarginCents") FILTER (WHERE s.connu AND s.direction = 'charge'
             AND s."periodCapCents" IS NOT NULL AND s."engagedCents" <= s."periodCapCents"), 0)::bigint AS marge
    FROM "FUNC_MB_postes"(profil, jour) s
    GROUP BY s."periodKey"
  ),
  u AS (SELECT t.*, CASE WHEN t.recu > 0 AND t.recu >= t.depense THEN 'received' ELSE 'spent' END AS sorte FROM t)
  SELECT u."periodKey", u.recu, u.depense, u.sorte, CASE WHEN u.sorte = 'received' THEN u.recu ELSE u.depense END,
         CASE WHEN u.sorte = 'received' THEN u.recu - u.depense END,
         CASE WHEN u.sorte = 'received' AND u.recu - u.depense > 0 THEN round((u.recu - u.depense) * 100.0 / u.recu, 1)::double precision END,
         u.recu, u.e_reste, u.e_non_realise, u.e_prevu, u.depense, u.c_reste, u.c_non_realise, u.c_prevu,
         u.plafonnes, u.plafonds, u.engages, u.a_compenser, u.marge
  FROM u
  ORDER BY 1 $$;

CALL "M_PROC_declarer_procedure"('MB', 'postes', 30, '16-postes.sql', p_lecture => 'postes');
CALL "M_PROC_declarer_procedure"('MB', 'postes_totaux', 40, '16-postes.sql', p_lecture => 'postesTotaux');
