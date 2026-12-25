-- Étage 5 — Chaque sous-élément d'une enveloppe : sa part, ce qui y est payé ou engagé, le temps prévu et passé, ce qu'il lui reste, et ce que
-- donnerait la demande qu'il attend. Une ligne par sous-élément déclaré, dépensé ou demandeur.
CREATE FUNCTION "F_EXT_5_items"(p_profile text, p_day date, p_shared boolean DEFAULT false)
RETURNS TABLE (id text, "envelopeId" text, "requesterType" text, "requesterId" text,
               "shareCents" bigint, "engagedCents" bigint, "paidCents" bigint,
               "openCents" bigint, unbounded boolean, "paidBeforeCents" bigint, "restMode" text, "restCents" bigint,
               "spentCostCents" bigint, "timeRemainingPct" double precision, "timeRemainingCents" bigint,
               "timeConsumptionPercent" double precision, "timeConsumedCents" bigint, "workConsumptionPercent" double precision,
               "purchaseConsumptionPercent" double precision, "purchaseEquivalentHours" double precision,
               "cashRemainingCents" bigint, "remainingCents" bigint, over boolean, "unusedCents" bigint,
               "requestCents" bigint, "requestOverCeilingCents" bigint, "requestTopUpOverCeilingCents" bigint,
               "hasCharges" boolean, "hasPaidBefore" boolean, "notPlannedCents" bigint,
               "budgetGaugeCents" bigint, "effectiveSpentCents" bigint, "computedGaugeCents" bigint, "reservedCents" bigint) AS $$
  WITH requests AS (
    SELECT r."envelopeId" AS envelope_id, r."requesterType" AS item_type, r."requesterId" AS item_id, max(r."amountCents") AS requested
    FROM "F_envelope_requests" r
    WHERE r.user_id = p_profile AND "F_FUNC_request_open"(r.status) AND r."requesterId" IS NOT NULL
    GROUP BY r."envelopeId", r."requesterType", r."requesterId"
  ),
  balances AS (
    SELECT b.envelope_id, b.item_type, b.item_id, b.share_cents, b.engaged_cents, b.paid_cents, b.before_cents, b.unbounded, b.has_charges, b.has_before,
           b.planned_units, b.spent_units, b.done, b.stored_gauge_cents, b.stored_spent_cents, b.reserved_cents
    FROM "F_EXT_3_balances"(p_profile, p_day, p_shared) b
    WHERE b.item_id IS NOT NULL
  ),
  lines AS (
    SELECT coalesce(b.envelope_id, q.envelope_id) AS envelope_id, coalesce(b.item_type, q.item_type) AS item_type, coalesce(b.item_id, q.item_id) AS item_id,
           b.share_cents AS share, coalesce(b.engaged_cents, 0) AS engaged, coalesce(b.paid_cents, 0) AS paid, coalesce(b.before_cents, 0) AS before,
           coalesce(b.unbounded, false) AS unbounded, coalesce(b.has_charges, false) AS has_charges, coalesce(b.has_before, false) AS has_before,
           b.planned_units AS planned, coalesce(b.spent_units, 0) AS spent, coalesce(b.done, false) AS done, q.requested,
           b.stored_gauge_cents, b.stored_spent_cents, coalesce(b.reserved_cents, 0) AS reserved
    FROM balances b
    FULL JOIN requests q ON (q.envelope_id, q.item_type, q.item_id) = (b.envelope_id, b.item_type, b.item_id)
  )
  SELECT l.envelope_id || '|' || l.item_id, l.envelope_id, l.item_type, l.item_id, l.share, l.engaged, l.paid, l.engaged - l.paid, l.unbounded, l.before,
         r.cost_mode, CASE WHEN r.cost_mode = @code(costMode.timeSpent) THEN t.cost ELSE t.rest END, t.cost, t.remaining_percent, t.rest,
         t.consumed_percent, (@formula(allocation.consumedValue | share => l.share, rest => t.rest))::bigint, t.consumed_percent,
         (@formula(allocation.purchaseConsumption | paid => l.paid, share => l.share))::double precision,
         CASE WHEN l.planned > 0 AND l.share > 0 THEN l.planned::double precision * (l.paid::double precision / l.share::double precision) END,
         (@formula(allocation.cashRemaining | share => l.share, paid => l.paid))::bigint, t.rest,
         coalesce(t.rest < 0, false) OR coalesce(l.paid > l.share, false),
         (@formula(allocation.unusedShare | done => l.done::integer, open => l.engaged - l.paid, share => l.share, paid => l.paid))::bigint,
         l.requested, e."sharesCents" - coalesce(l.share, 0) + l.requested - e."ceilingCents",
         CASE WHEN l.requested IS NOT NULL THEN e."sharesCents" + greatest(0, l.requested - coalesce(l.share, 0)) - e."ceilingCents" END,
         l.has_charges, l.has_before, l.share - l.engaged, l.stored_gauge_cents, l.stored_spent_cents, coalesce(l.share, 0) - l.paid, l.reserved
  FROM lines l
  JOIN "F_EXT_1_rules"(p_profile, p_shared) r ON r.envelope_id = l.envelope_id
  JOIN "F_EXT_4_envelopes"(p_profile, p_day, p_shared) e ON e.id = l.envelope_id
  -- Ce que disent les unités prévues et passées (des heures, des jours) : ce qu'il reste de la part, et ce que le temps passé a coûté.
  CROSS JOIN LATERAL (
    SELECT (@formula(allocation.restByUnits | share => l.share, plannedUnits => l.planned, spentUnits => l.spent))::bigint AS rest,
           (@formula(allocation.spentUnitsCost | unitRate => r.unit_rate_cents, spentUnits => l.spent))::bigint AS cost,
           (@formula(allocation.unitsRemaining | plannedUnits => l.planned, spentUnits => l.spent))::double precision AS remaining_percent,
           (@formula(allocation.unitsConsumed | plannedUnits => l.planned, spentUnits => l.spent))::double precision AS consumed_percent
  ) t
  ORDER BY 1
$$;
