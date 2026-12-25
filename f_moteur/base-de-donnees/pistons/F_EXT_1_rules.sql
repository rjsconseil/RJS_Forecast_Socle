-- Étage 1 — Ce que suit chaque enveloppe : ses propres règles, ou celles d'origine quand elle n'en a pas.
-- `p_shared` choisit les enveloppes tenues pour un groupe, ou celles de la personne seule : une écriture de l'un ne fait pas recalculer
-- l'autre.
--   regime           un montant et une date d'attribution : l'enveloppe paie, à partir de `since`
--   source, multiple d'où vient son argent, et si elle réunit plusieurs sources ; overrun_source : qui paie un dépassement accordé
--   covered          chaque sous-élément réserve ce qui le couvre vraiment, et non sa part déclarée
--   billed           un dépassement accordé reste à facturer
--   stopped          l'enveloppe est arrêtée et rend ce qui n'est pas dépensé
CREATE FUNCTION "F_EXT_1_rules"(p_profile text, p_shared boolean DEFAULT false)
RETURNS TABLE (envelope_id text, regime boolean, since date, source text, multiple boolean, overrun_source text,
               covered boolean, billed boolean, stopped boolean, cost_mode text, unit_rate_cents bigint) AS $$
  SELECT e.id, x.regime, CASE WHEN x.regime THEN e."allocationDate" END, x.source, x.multiple,
         CASE WHEN x.multiple THEN coalesce(r."overrunFundingSource", @code(source.cycle)) ELSE x.source END,
         coalesce(r."subItemReservationMode" = @code(reservationMode.covered), false),
         coalesce(r."overrunBillingMode" <> @code(billingMode.none), true),
         coalesce(r."releaseOnInactive", false) AND "F_FUNC_envelope_stopped"(e.status),
         coalesce(r."taskCostMode", @code(costMode.timeLeft)), r."hourlyRateCents"
  FROM "F_envelopes" e
  LEFT JOIN "F_envelope_rules" r ON r.parent_id = e.id
  CROSS JOIN LATERAL (
    SELECT e."amountCents" IS NOT NULL AND e."allocationDate" IS NOT NULL AS regime, coalesce(e."fundingSource", @code(source.cycle)) AS source,
           "F_FUNC_source_multiple"(e."fundingSource") AS multiple
  ) x
  WHERE e.user_id = p_profile AND coalesce(e.shared, false) = p_shared
$$;
