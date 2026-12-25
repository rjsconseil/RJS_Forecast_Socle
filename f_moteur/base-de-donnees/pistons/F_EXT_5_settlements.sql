-- Étage 5 — Chaque règlement d'une enveloppe, avec ce qu'il faudrait accorder pour le couvrir : la place prise par son sous-élément, sa part, le
-- disponible et le plafond de l'enveloppe.
CREATE FUNCTION "F_EXT_5_settlements"(p_profile text, p_day date, p_shared boolean DEFAULT false)
RETURNS TABLE (id text, "envelopeId" text, "requesterType" text, "requesterId" text, "amountCents" bigint,
               "itemPaidCents" bigint, "itemPaidOthersCents" bigint, "neededShareCents" bigint, "shareCents" bigint,
               "overShareCents" bigint, "grantOverrunCents" bigint, "availableCents" bigint,
               "envelopePaidCents" bigint, "envelopePaidOthersCents" bigint, "ceilingCents" bigint, "overCeilingCents" bigint) AS $$
  WITH settled AS (
    SELECT f.movement_id, f.envelope_id, f.item_type, f.item_id, f.cents, f.is_charge,
           (sum(f.cents) OVER (PARTITION BY f.envelope_id, f.item_type, f.item_id))::bigint AS item_paid
    FROM "F_EXT_2_flows"(p_profile, p_day, p_shared) f
    WHERE f.paid AND f.movement_id IS NOT NULL AND f.flow_kind = @code(flowKind.spending)
  )
  SELECT s.movement_id, s.envelope_id, s.item_type, s.item_id, s.cents, s.item_paid, s.item_paid - s.cents, greatest(s.cents, s.item_paid),
         i.share_cents, s.item_paid - i.share_cents,
         (@formula(decisions.grantOverrun | needed => s.item_paid, share => i.share_cents, available => e."availableCents"))::bigint,
         e."availableCents", e."paidCents", e."paidCents" - s.cents, e."ceilingCents", e."paidCents" - e."ceilingCents"
  FROM settled s
  JOIN "F_EXT_4_envelopes"(p_profile, p_day, p_shared) e ON e.id = s.envelope_id AND e.regime
  LEFT JOIN "F_EXT_0_items" i ON (i.user_id, i.envelope_id, i.item_type, i.item_id) = (p_profile, s.envelope_id, s.item_type, s.item_id)
  WHERE s.is_charge
  ORDER BY 1
$$;
