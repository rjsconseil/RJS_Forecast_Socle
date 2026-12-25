-- MOTEUR M8 — Enveloppes & Allocation générique (`M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns`).
-- 100 % agnostique des domaines consommateurs : aucune mention de projets, tâches, budgets, opérations ou récurrences.
-- Consomme uniquement les pistons d'étage 0 (`M_EXT_0_liens_enveloppes`, `M_EXT_0_mouvements`, `M_EXT_0_series`, `M_EXT_0_elements`)
-- et les primitives de temps M6 (`M_FUNC_occurrences`) pour produire l'étage 2 (`M_EXT_2_enveloppes`, DAG 2 > 0).

CREATE OR REPLACE FUNCTION "M_FUNC_enveloppe_active"(montant bigint, attribution date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT montant IS NOT NULL AND attribution IS NOT NULL $$;

-- Flux d'enveloppes 100 % agnostique (mouvements réels/prévus + occurrences récurrentes de charges sur horizon réglé).
-- Un mouvement finance ce qu'il désigne (`cible_id`), sinon son conteneur. Celui qui désigne sa cible lui appartient quelle que
-- soit sa date ; un mouvement de conteneur réglé avant l'attribution de l'enveloppe est compté à part (`before`). Un mouvement
-- partagé n'est payé qu'à partir du jour de son règlement : une lecture à une date passée le montre encore à payer.
-- `partagees` : les enveloppes tenues pour un groupe (`partage` de leur lien), ou celles de la personne seule.
-- `sorte_flux` : `courant` dépense l'enveloppe, `alimentation` remplit une de ses réserves et ne dépense rien.
CREATE OR REPLACE FUNCTION "M_FUNC_enveloppe_flux"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE (
  "envelopeId" text,
  "requesterType" text,
  "requesterId" text,
  cents bigint,
  paid boolean,
  before boolean,
  unbounded boolean,
  "operationId" text,
  is_charge boolean,
  source_financement text,
  sorte_flux text
) LANGUAGE sql STABLE AS $$
  WITH cibles AS (
    SELECT e.user_id, e.id AS envelope_id, lnk.conteneur_id,
           "M_FUNC_enveloppe_active"(e."amountCents", e."allocationDate") AS regime,
           e."allocationDate" AS attribution,
           CASE WHEN "M_FUNC_enveloppe_active"(e."amountCents", e."allocationDate") THEN e."allocationDate" END AS depuis
    FROM "M_envelopes" e
    JOIN "M_EXT_0_liens_enveloppes" lnk ON (lnk.user_id, lnk.enveloppe_id) = (e.user_id, e.id)
    WHERE e.user_id = profil AND coalesce(lnk.partage, false) = partagees
  ),
  -- Les mouvements de la personne, lus une seule fois quel que soit le nombre d'enveloppes.
  mouvements AS MATERIALIZED (
    SELECT coalesce(m.cible_id, m.conteneur_id) AS finance, m.element_type, m.element_id, m.sens, m.sorte_flux, m.montant, m.montant_prevu, m.id,
           m.source_financement, m.date_imputation,
           coalesce(m.regle, false) AND (NOT coalesce(m.partage, false) OR coalesce(m.date_effective <= jour, false)) AS regle,
           m.cible_id IS NULL AS par_conteneur
    FROM "M_EXT_0_mouvements" m
    WHERE m.user_id = profil AND coalesce(m.compte, false)
  ),
  horizon AS (
    SELECT coalesce(
      (SELECT (coalesce(r.value, reg.origine) #>> '{}')::integer
       FROM "M_reglages" reg
       LEFT JOIN "REG_parameters" r ON r.key = reg.cle AND NOT r."isDefault"
       WHERE reg.cle = 'seuil.horizon.engage'),
      365
    ) AS jours
  )
  SELECT c.envelope_id,
         m.element_type,
         m.element_id,
         CASE WHEN m.sens = 'income' AND m.sorte_flux = 'courant' THEN -m.montant
              WHEN m.regle THEN m.montant
              ELSE m.montant_prevu END,
         (m.sens = 'income' AND m.sorte_flux = 'courant') OR (m.regle AND NOT x.avant),
         m.sens = 'charge' AND m.regle AND x.avant,
         false,
         m.id,
         m.sens = 'charge',
         m.source_financement,
         m.sorte_flux
  FROM mouvements m
  JOIN cibles c ON c.conteneur_id = m.finance
  CROSS JOIN LATERAL (SELECT m.par_conteneur AND coalesce(m.date_imputation < c.depuis, false) AS avant) x
  WHERE m.sens = 'charge'
     OR m.sorte_flux = 'alimentation'
     OR (m.sens = 'income'
         AND m.regle
         AND c.regime
         AND coalesce(m.date_imputation >= c.attribution, false))
  UNION ALL
  SELECT c.envelope_id,
         s.element_type,
         s.element_id,
         s.montant,
         false,
         false,
         s.date_fin IS NULL,
         NULL::text,
         true,
         s.source_financement,
         'courant'
  FROM "M_EXT_0_series" s
  JOIN cibles c ON (c.user_id, c.conteneur_id) = (s.user_id, s.conteneur_id)
  CROSS JOIN horizon h
  CROSS JOIN LATERAL "M_FUNC_occurrences"(s.date_debut, s.cadence, s.date_fin, greatest(s.date_debut, c.depuis),
                     coalesce(s.date_fin, jour + h.jours)) AS d(jour)
  WHERE s.sens = 'charge' AND s.annulee IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM "M_EXT_0_mouvements" m
      WHERE (m.user_id, m.conteneur_id, m.serie_id, m.occurrence_date) = (s.user_id, s.conteneur_id, s.id, d.jour)
    ) $$;

-- Étage 2 DAG (`M_EXT_2_enveloppes`, consomme uniquement tables M_* et étages 0 : DAG 2 > 0).
-- Synthèse générique complète d'enveloppes, autonome même sur un moteur nu sans formules RJS Forecast.
CREATE OR REPLACE FUNCTION "M_EXT_2_enveloppes"(profil text, jour date, partagees boolean DEFAULT false)
RETURNS TABLE (
  id text,
  "targetType" text,
  "funderType" text,
  "funderId" text,
  "fundingSource" text,
  regime boolean,
  "rawAmountCents" bigint,
  "allocationCents" bigint,
  "allocationDate" date,
  "approvedOverrunCents" bigint,
  "billedOverrunCents" bigint,
  "billableOverrunCents" bigint,
  "nextBillingDate" date,
  "ceilingCents" bigint,
  "sharesCents" bigint,
  "availableCents" bigint,
  "engagedCents" bigint,
  "paidCents" bigint,
  "remainingCents" bigint,
  "pendingRequestsCents" bigint,
  "paidBeforeAllocationCents" bigint,
  "unsharedChargesCents" bigint,
  "hasPaid" boolean,
  "allSubItemsDone" boolean,
  "returnsCount" integer,
  state text,
  "pendingOverrunCents" bigint,
  "provisionPeriods" integer,
  "provisionPerPeriodCents" bigint,
  "provisionStartKey" text,
  "provisionedCents" bigint
) LANGUAGE sql STABLE AS $$
  WITH e AS (
    SELECT e.id, e."targetType", e."funderType", e."funderId", e."fundingSource",
           e."amountCents", e."allocationDate",
           e."provisionPeriods", e."provisionPerPeriodCents", e."provisionStartKey", e."provisionedCents",
           "M_FUNC_enveloppe_active"(e."amountCents", e."allocationDate") AS regime
    FROM "M_envelopes" e
    WHERE e.user_id = profil
      AND NOT EXISTS (SELECT 1 FROM "M_EXT_0_liens_enveloppes" lnk
                      WHERE (lnk.user_id, lnk.enveloppe_id) = (e.user_id, e.id) AND coalesce(lnk.partage, false) <> partagees)
  ),
  l AS (
    SELECT fl."envelopeId",
           coalesce(sum(fl.cents) FILTER (WHERE fl.paid AND NOT fl.before), 0)::bigint AS paye,
           coalesce(sum(fl.cents) FILTER (WHERE NOT fl.before), 0)::bigint AS engage,
           coalesce(sum(fl.cents) FILTER (WHERE fl.before), 0)::bigint AS avant,
           coalesce(sum(fl.cents) FILTER (WHERE NOT fl.before AND fl."requesterId" IS NULL), 0)::bigint AS hors_parts,
           coalesce(bool_or(fl.paid AND NOT fl.before), false) AS regle
    FROM "M_FUNC_enveloppe_flux"(profil, jour, partagees) fl
    WHERE fl.sorte_flux = 'courant'
    GROUP BY fl."envelopeId"
  ),
  d AS (
    SELECT o."envelopeId",
           coalesce(sum(o."amountCents") FILTER (WHERE o.status = 'approved'), 0)::bigint AS accordes,
           coalesce(sum(o."amountCents") FILTER (WHERE o.status = 'billed'), 0)::bigint AS factures,
           coalesce(sum(o."amountCents") FILTER (WHERE o.status = 'approved' AND coalesce(o."billingDate" <= jour, true)), 0)::bigint AS facturable,
           min(o."billingDate") FILTER (WHERE o.status = 'approved') AS prochaine,
           coalesce(sum(o."amountCents") FILTER (WHERE o.status = 'pending'), 0)::bigint AS demandes
    FROM "M_envelope_overruns" o
    WHERE o.user_id = profil
    GROUP BY o."envelopeId"
  ),
  el AS (
    SELECT x.enveloppe_id AS "envelopeId", x.element_type, x.element_id, x.part_allouee, x.termine
    FROM "M_EXT_0_elements" x
    WHERE x.user_id = profil
  ),
  p AS (
    SELECT el."envelopeId",
           coalesce(sum(el.part_allouee) FILTER (WHERE el.part_allouee IS NOT NULL), 0)::bigint AS parts,
           coalesce(bool_and(el.termine), false) AS finies
    FROM el
    GROUP BY el."envelopeId"
  ),
  r AS (
    SELECT x."envelopeId",
           coalesce(sum(greatest(0, x."amountCents" - coalesce(el.part_allouee, 0))), 0)::bigint AS demandes
    FROM "M_envelope_requests" x
    LEFT JOIN el
      ON (el."envelopeId", el.element_type, el.element_id) = (x."envelopeId", x."requesterType", x."requesterId")
    WHERE x.user_id = profil AND x.status IN ('pending', 'awaiting-life', 'awaiting-funder')
    GROUP BY x."envelopeId"
  ),
  ret AS (
    SELECT rt."envelopeId", count(*)::integer AS nb_retours
    FROM "M_envelope_returns" rt
    WHERE rt.user_id = profil AND rt."cancelledAt" IS NULL
    GROUP BY rt."envelopeId"
  )
  SELECT e.id, e."targetType", e."funderType", e."funderId", e."fundingSource", e.regime,
         e."amountCents",
         CASE WHEN e.regime THEN e."amountCents" END,
         CASE WHEN e.regime THEN e."allocationDate" END,
         coalesce(d.accordes, 0),
         coalesce(d.factures, 0),
         coalesce(d.facturable, 0),
         d.prochaine,
         CASE WHEN e.regime THEN e."amountCents" + coalesce(d.accordes, 0) END AS plafond,
         coalesce(p.parts, 0),
         CASE WHEN e.regime THEN e."amountCents" + coalesce(d.accordes, 0) - coalesce(p.parts, 0) END,
         coalesce(l.engage, 0),
         coalesce(l.paye, 0),
         CASE WHEN e.regime THEN e."amountCents" + coalesce(d.accordes, 0) - coalesce(l.paye, 0) END,
         coalesce(r.demandes, 0),
         coalesce(l.avant, 0),
         coalesce(l.hors_parts, 0),
         coalesce(l.regle, false),
         coalesce(p.finies, false),
         coalesce(ret.nb_retours, 0),
         CASE WHEN NOT e.regime THEN 'unallocated'
              WHEN coalesce(d.accordes, 0) > 0 THEN 'deficit'
              WHEN coalesce(l.engage, 0) > (e."amountCents" + coalesce(d.accordes, 0)) THEN 'at-risk'
              ELSE 'ok' END,
         coalesce(d.demandes, 0),
         e."provisionPeriods",
         e."provisionPerPeriodCents",
         e."provisionStartKey",
         e."provisionedCents"
  FROM e
  LEFT JOIN l ON l."envelopeId" = e.id
  LEFT JOIN d ON d."envelopeId" = e.id
  LEFT JOIN p ON p."envelopeId" = e.id
  LEFT JOIN r ON r."envelopeId" = e.id
  LEFT JOIN ret ON ret."envelopeId" = e.id
  ORDER BY e.id $$;
