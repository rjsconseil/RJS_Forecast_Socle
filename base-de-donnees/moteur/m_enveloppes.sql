-- MOTEUR M8 — Enveloppes & Allocation générique (`M_envelopes`, `M_envelope_requests`, `M_envelope_overruns`, `M_envelope_returns`).
-- 100 % agnostique des domaines consommateurs : aucune mention de projets, tâches, budgets, opérations ou récurrences.
-- Consomme uniquement les pistons d'étage 0 (`M_EXT_0_liens_enveloppes`, `M_EXT_0_mouvements`, `M_EXT_0_series`, `M_EXT_0_elements`)
-- et les primitives de temps M6 (`M_FUNC_occurrences`) pour produire l'étage 2 (`M_EXT_2_enveloppes`, DAG 2 > 0).

CREATE OR REPLACE FUNCTION "M_FUNC_enveloppe_active"(montant bigint, attribution date) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT montant IS NOT NULL AND attribution IS NOT NULL $$;

-- Flux d'enveloppes 100 % agnostique (mouvements réels/prévus + occurrences récurrentes de charges sur horizon réglé).
CREATE OR REPLACE FUNCTION "M_FUNC_enveloppe_flux"(profil text, jour date)
RETURNS TABLE (
  "envelopeId" text,
  "requesterType" text,
  "requesterId" text,
  cents bigint,
  paid boolean,
  before boolean,
  unbounded boolean,
  "operationId" text,
  is_charge boolean
) LANGUAGE sql STABLE AS $$
  WITH cibles AS (
    SELECT e.user_id, e.id AS envelope_id, lnk.conteneur_id,
           "M_FUNC_enveloppe_active"(e."amountCents", e."allocationDate") AS regime,
           e."allocationDate" AS attribution,
           CASE WHEN "M_FUNC_enveloppe_active"(e."amountCents", e."allocationDate") THEN e."allocationDate" END AS depuis
    FROM "M_envelopes" e
    JOIN "M_EXT_0_liens_enveloppes" lnk ON (lnk.user_id, lnk.enveloppe_id) = (e.user_id, e.id)
    WHERE e.user_id = profil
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
         CASE WHEN m.sens = 'income' THEN -m.montant
              WHEN coalesce(m.regle, false) THEN m.montant
              ELSE m.montant_prevu END,
         m.sens = 'income' OR (coalesce(m.regle, false) AND NOT coalesce(m.date_imputation < c.depuis, false)),
         m.sens = 'charge' AND coalesce(m.regle, false) AND coalesce(m.date_imputation < c.depuis, false),
         false,
         m.id,
         m.sens = 'charge'
  FROM "M_EXT_0_mouvements" m
  JOIN cibles c ON (c.user_id, c.conteneur_id) = (m.user_id, m.conteneur_id)
  WHERE coalesce(m.compte, false)
    AND (m.sens = 'charge'
         OR (m.sens = 'income'
             AND coalesce(m.regle, false)
             AND c.regime
             AND coalesce(m.date_imputation >= c.attribution, false)))
  UNION ALL
  SELECT c.envelope_id,
         s.element_type,
         s.element_id,
         s.montant,
         false,
         false,
         s.date_fin IS NULL,
         NULL::text,
         true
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
CREATE OR REPLACE FUNCTION "M_EXT_2_enveloppes"(profil text, jour date)
RETURNS TABLE (
  id text,
  "targetType" text,
  "funderType" text,
  "funderId" text,
  "fundingSource" text,
  regime boolean,
  "allocationCents" bigint,
  "allocationDate" date,
  "approvedOverrunCents" bigint,
  "billedOverrunCents" bigint,
  "ceilingCents" bigint,
  "sharesCents" bigint,
  "availableCents" bigint,
  "engagedCents" bigint,
  "paidCents" bigint,
  "remainingCents" bigint,
  "pendingRequestsCents" bigint,
  state text
) LANGUAGE sql STABLE AS $$
  WITH e AS (
    SELECT e.id, e."targetType", e."funderType", e."funderId", e."fundingSource",
           e."amountCents", e."allocationDate",
           "M_FUNC_enveloppe_active"(e."amountCents", e."allocationDate") AS regime
    FROM "M_envelopes" e
    WHERE e.user_id = profil
  ),
  l AS (
    SELECT fl."envelopeId",
           coalesce(sum(fl.cents) FILTER (WHERE fl.paid AND NOT fl.before), 0)::bigint AS paye,
           coalesce(sum(fl.cents) FILTER (WHERE NOT fl.before), 0)::bigint AS engage
    FROM "M_FUNC_enveloppe_flux"(profil, jour) fl
    GROUP BY fl."envelopeId"
  ),
  d AS (
    SELECT o."envelopeId",
           coalesce(sum(o."amountCents") FILTER (WHERE o.status = 'approved'), 0)::bigint AS accordes,
           coalesce(sum(o."amountCents") FILTER (WHERE o.status = 'billed'), 0)::bigint AS factures
    FROM "M_envelope_overruns" o
    WHERE o.user_id = profil
    GROUP BY o."envelopeId"
  ),
  p AS (
    SELECT el.enveloppe_id AS "envelopeId", coalesce(sum(el.part_allouee), 0)::bigint AS parts
    FROM "M_EXT_0_elements" el
    WHERE el.user_id = profil AND el.part_allouee IS NOT NULL
    GROUP BY el.enveloppe_id
  ),
  r AS (
    SELECT x."envelopeId",
           coalesce(sum(greatest(0, x."amountCents" - coalesce(el.part_allouee, 0))), 0)::bigint AS demandes
    FROM "M_envelope_requests" x
    LEFT JOIN "M_EXT_0_elements" el
      ON (el.user_id, el.enveloppe_id, el.element_type, el.element_id) = (x.user_id, x."envelopeId", x."requesterType", x."requesterId")
    WHERE x.user_id = profil AND x.status IN ('pending', 'awaiting-life', 'awaiting-funder')
    GROUP BY x."envelopeId"
  )
  SELECT e.id, e."targetType", e."funderType", e."funderId", e."fundingSource", e.regime,
         CASE WHEN e.regime THEN e."amountCents" END,
         CASE WHEN e.regime THEN e."allocationDate" END,
         coalesce(d.accordes, 0),
         coalesce(d.factures, 0),
         CASE WHEN e.regime THEN e."amountCents" + coalesce(d.accordes, 0) END AS plafond,
         coalesce(p.parts, 0),
         CASE WHEN e.regime THEN e."amountCents" + coalesce(d.accordes, 0) - coalesce(p.parts, 0) END,
         coalesce(l.engage, 0),
         coalesce(l.paye, 0),
         CASE WHEN e.regime THEN e."amountCents" + coalesce(d.accordes, 0) - coalesce(l.paye, 0) END,
         coalesce(r.demandes, 0),
         CASE WHEN NOT e.regime THEN 'unallocated'
              WHEN coalesce(d.accordes, 0) > 0 THEN 'deficit'
              WHEN coalesce(l.engage, 0) > (e."amountCents" + coalesce(d.accordes, 0)) THEN 'at-risk'
              ELSE 'ok' END
  FROM e
  LEFT JOIN l ON l."envelopeId" = e.id
  LEFT JOIN d ON d."envelopeId" = e.id
  LEFT JOIN p ON p."envelopeId" = e.id
  LEFT JOIN r ON r."envelopeId" = e.id
  ORDER BY e.id $$;
