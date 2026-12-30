-- Étage 4 — Soldes synthétiques de chaque sous-élément rattaché à une enveloppe (individuelle ou partagée) :
-- expose la lecture `balances` (`F_PROC_balances` + table de résultats `F_res_balances`) sans jamais exposer les pistons internes.
CREATE FUNCTION "F_EXT_4_item_balances"(p_profile text, p_day date, p_shared boolean DEFAULT false)
RETURNS TABLE (id text, "envelopeId" text, "requesterType" text, "requesterId" text,
               covered boolean, "reservedCents" bigint, "paidCents" bigint, "engagedCents" bigint) AS $$
  SELECT b.envelope_id || '|' || b.item_type || '|' || b.item_id,
         b.envelope_id, b.item_type, b.item_id,
         r.covered, b.reserved_cents, b.paid_cents, b.engaged_cents
  FROM "F_EXT_3_balances"(p_profile, p_day, p_shared) b
  JOIN "F_EXT_1_rules"(p_profile, p_shared) r ON r.envelope_id = b.envelope_id
  WHERE b.item_id IS NOT NULL
  ORDER BY 1
$$;
