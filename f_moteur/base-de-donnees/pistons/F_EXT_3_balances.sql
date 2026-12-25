-- Étage 3 — Le solde de chaque sous-élément d'une enveloppe : ce qui est payé, engagé, réglé avant l'attribution, et ce qu'il réserve.
-- Une ligne sans `item_id` réunit les charges hors de tout sous-élément.
-- Dans une enveloppe « couverte », un sous-élément réserve le plus grand entre sa part et ce qui y est payé ou engagé ; terminé, ou dans une
-- enveloppe arrêtée, seulement ce qui est payé. Ailleurs, il réserve sa part déclarée. `reserving` : la ligne compte dans les parts.
CREATE FUNCTION "F_EXT_3_balances"(p_profile text, p_day date, p_shared boolean DEFAULT false)
RETURNS TABLE (envelope_id text, item_type text, item_id text, declared boolean, share_cents bigint, planned_units numeric, spent_units numeric,
               done boolean, stored_gauge_cents bigint, stored_spent_cents bigint, engaged_cents bigint, paid_cents bigint, before_cents bigint,
               unbounded boolean, has_charges boolean, has_before boolean, has_paid boolean, reserving boolean, reserved_cents bigint) AS $$
  WITH spent AS (
    SELECT f.envelope_id, f.item_type, f.item_id,
           coalesce(sum(f.cents) FILTER (WHERE NOT f.before), 0)::bigint AS engaged,
           coalesce(sum(f.cents) FILTER (WHERE f.paid), 0)::bigint AS paid,
           coalesce(sum(f.cents) FILTER (WHERE f.before), 0)::bigint AS before,
           coalesce(bool_or(f.unbounded), false) AS unbounded, bool_or(NOT f.before) AS has_charges, bool_or(f.before) AS has_before, bool_or(f.paid) AS has_paid
    FROM "F_EXT_2_flows"(p_profile, p_day, p_shared) f
    WHERE f.flow_kind = @code(flowKind.spending)
    GROUP BY f.envelope_id, f.item_type, f.item_id
  ),
  items AS (
    SELECT i.envelope_id, i.item_type, i.item_id, i.share_cents, i.planned_units, i.spent_units, i.done, i.stored_gauge_cents, i.stored_spent_cents
    FROM "F_EXT_0_items" i
    WHERE i.user_id = p_profile
  ),
  lines AS (
    SELECT coalesce(i.envelope_id, s.envelope_id) AS envelope_id, coalesce(i.item_type, s.item_type) AS item_type, coalesce(i.item_id, s.item_id) AS item_id,
           i.item_id IS NOT NULL AS declared, i.share_cents, i.planned_units, i.spent_units, i.done, i.stored_gauge_cents, i.stored_spent_cents,
           coalesce(s.engaged, 0) AS engaged, coalesce(s.paid, 0) AS paid, coalesce(s.before, 0) AS before,
           coalesce(s.unbounded, false) AS unbounded, coalesce(s.has_charges, false) AS has_charges, coalesce(s.has_before, false) AS has_before,
           coalesce(s.has_paid, false) AS has_paid
    FROM items i
    FULL JOIN spent s ON (s.envelope_id, s.item_type, s.item_id) = (i.envelope_id, i.item_type, i.item_id)
  )
  SELECT l.envelope_id, l.item_type, l.item_id, l.declared, l.share_cents, l.planned_units, l.spent_units, l.done, l.stored_gauge_cents, l.stored_spent_cents,
         l.engaged, l.paid, l.before, l.unbounded, l.has_charges, l.has_before, l.has_paid,
         l.item_id IS NOT NULL AND CASE WHEN r.covered THEN l.declared OR l.has_charges ELSE l.share_cents IS NOT NULL END,
         (CASE WHEN NOT r.covered OR NOT (l.declared OR l.has_charges) THEN coalesce(l.share_cents, 0)
               WHEN r.stopped OR coalesce(l.done, false) THEN l.paid
               ELSE @formula(allocation.reservedByItem | share => coalesce(l.share_cents, 0), paid => l.paid, engaged => l.engaged - l.paid) END)::bigint
  FROM lines l
  JOIN "F_EXT_1_rules"(p_profile, p_shared) r ON r.envelope_id = l.envelope_id
$$;
