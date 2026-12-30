-- Étage 4 — La synthèse de chaque enveloppe : son plafond, ce qu'elle réserve, dépense et garde, sa santé, et ce que donneraient une
-- facturation ou un abandon. Sans montant attribué (`regime` faux), les chiffres qui en dépendent sont inconnus.
CREATE FUNCTION "F_EXT_4_envelopes"(p_profile text, p_day date, p_shared boolean DEFAULT false)
RETURNS TABLE (id text, "targetType" text, "funderType" text, "funderId" text,
               "fundingSource" text, "fundingSourceLocked" boolean, regime boolean, "allocationCents" bigint,
               "allocationDate" date, "initialAllocationCents" bigint, "approvedOverrunCents" bigint,
               "billedOverrunCents" bigint, "ceilingCents" bigint, "sharesCents" bigint, "availableCents" bigint,
               "engagedCents" bigint, "paidCents" bigint, "remainingCents" bigint, "toPayCents" bigint,
               "uncommittedCents" bigint, "pendingRequestsCents" bigint, "paidBeforeAllocationCents" bigint,
               "unsharedChargesCents" bigint, state text, deficit boolean, "nextBillingDate" date,
               "sharesOverCeilingCents" bigint, "paidOverCeilingCents" bigint, "minAllocationForSharesCents" bigint,
               "minAllocationForPaidCents" bigint, "allocationAfterBillingCents" bigint,
               "allocationAfterAbandonCents" bigint, "abandonNeedCents" bigint, "releasedByAbandonCents" bigint,
               "gapCents" bigint, "keepCents" bigint, "giveBackCents" bigint,
               "allSubItemsDone" boolean, "returnsCount" integer, "pendingOverrunCents" bigint, released boolean,
               "provisionPeriods" integer, "provisionPerPeriodCents" bigint, "provisionStartKey" text,
               "provisionedCents" bigint, "earmarkedCents" bigint, "periodProvisionCents" bigint) AS $$
  WITH totals AS (
    SELECT b.envelope_id, sum(b.engaged_cents) AS engaged, sum(b.paid_cents) AS paid, sum(b.before_cents) AS before,
           sum(b.engaged_cents) FILTER (WHERE b.item_id IS NULL) AS outside_items,
           bool_or(b.has_paid) AS has_paid, bool_and(b.done) FILTER (WHERE b.declared) AS all_done,
           @sum_where(allocation.shares ; b.reserving | amount => b.reserved_cents) AS shares
    FROM "F_EXT_3_balances"(p_profile, p_day, p_shared) b
    GROUP BY b.envelope_id
  ),
  -- Les faits de chaque enveloppe, zéro quand rien ne s'y passe.
  facts AS (
    SELECT e.id, e."targetType", e."funderType", e."funderId", e."amountCents" AS amount,
           e."provisionPeriods", e."provisionPerPeriodCents", e."provisionStartKey", e."provisionedCents",
           r.regime, r.since, r.source, r.covered, r.billed, r.stopped,
           CASE WHEN r.regime THEN e."amountCents" END AS allocation,
           coalesce(t.engaged, 0)::bigint AS engaged, coalesce(t.paid, 0)::bigint AS paid, coalesce(t.before, 0)::bigint AS before,
           coalesce(t.outside_items, 0)::bigint AS outside_items, coalesce(t.shares, 0)::bigint AS shares,
           coalesce(t.has_paid, false) AS has_paid, coalesce(t.all_done, false) AS all_done,
           coalesce(d.approved_cents, 0) AS approved, coalesce(d.billed_cents, 0) AS already_billed, coalesce(d.granted_cents, 0) AS granted,
           CASE WHEN r.billed THEN coalesce(d.billable_cents, 0) ELSE 0 END AS billable, d.next_billing_date,
           coalesce(d.pending_cents, 0) AS pending, coalesce(d.requested_cents, 0) AS requested, coalesce(x.returns, 0) AS returns
    FROM "F_EXT_1_rules"(p_profile, p_shared) r
    JOIN "F_envelopes" e ON e.user_id = p_profile AND e.id = r.envelope_id
    LEFT JOIN totals t ON t.envelope_id = r.envelope_id
    LEFT JOIN "F_EXT_3_decisions"(p_profile, p_day) d ON d.envelope_id = r.envelope_id
    LEFT JOIN "F_EXT_3_returns"(p_profile) x ON x.envelope_id = r.envelope_id
  )
  SELECT f.id, f."targetType", f."funderType", f."funderId", f.source, f.regime AND f.has_paid, f.regime, f.allocation, f.since,
         f.allocation - f.already_billed, f.approved, f.already_billed, l.ceiling, f.shares, g.available, f.engaged, f.paid,
         l.ceiling - f.paid, f.engaged - f.paid, l.ceiling - f.engaged, f.requested, f.before, f.outside_items,
         CASE WHEN NOT f.regime THEN @code(envelopeHealth.unallocated)
              WHEN f.approved > 0 AND f.billed THEN @code(envelopeHealth.deficit)
              WHEN f.engaged > l.ceiling THEN @code(envelopeHealth.atRisk)
              ELSE @code(envelopeHealth.ok) END,
         f.regime AND f.approved > 0 AND f.billed, f.next_billing_date, f.shares - l.ceiling, f.paid - l.ceiling,
         f.shares - f.approved, f.paid - f.approved, f.amount + f.billable, l.after_abandonment, CASE WHEN f.regime THEN g.needed END,
         (@formula(lifecycle.releasedByAbandonment | ceilingBefore => coalesce(l.ceiling, 0), ceilingAfter => coalesce(l.after_abandonment + least(g.needed, f.granted), 0)))::bigint,
         g.available, g.kept, coalesce(f.amount - g.kept, 0), f.all_done, f.returns, f.pending, f.stopped,
         f."provisionPeriods", f."provisionPerPeriodCents", f."provisionStartKey", f."provisionedCents",
         g.earmarked, s.period_provision
  FROM facts f
  -- Le plafond du jour, et l'enveloppe qui resterait après un abandon.
  CROSS JOIN LATERAL (
    SELECT (CASE WHEN f.regime AND f.stopped THEN f.paid
                 WHEN f.regime THEN @formula(envelopes.ceiling | allocation => f.allocation, approved => f.approved) END)::bigint AS ceiling,
           (CASE WHEN f.regime THEN @formula(lifecycle.allocationAfterAbandonment | allocation => f.allocation, paid => f.paid, billed => f.already_billed) END)::bigint AS after_abandonment
  ) l
  -- Ce qui reste disponible ; ce que les dépassements accordés devraient encore couvrir après un abandon ; le moins que l'enveloppe doive garder ; l'épargne affectée.
  CROSS JOIN LATERAL (
    SELECT (CASE WHEN f.regime AND f.stopped THEN 0
                 WHEN f.regime THEN @formula(envelopes.available | ceiling => l.ceiling, reserved => f.shares, outsideItems => CASE WHEN f.covered THEN f.outside_items ELSE 0 END) END)::bigint AS available,
           greatest(0, f.paid - l.after_abandonment) AS needed,
           greatest(f.paid - f.approved, f.shares - f.approved, f.already_billed, 0) AS kept,
           (CASE WHEN f.regime AND NOT f.stopped AND f."provisionPeriods" IS NOT NULL
                 THEN @formula(envelopes.earmarked | provisioned => coalesce(f."provisionedCents", 0), ceiling => l.ceiling, paid => f.paid)
                 ELSE 0 END)::bigint AS earmarked
  ) g
  CROSS JOIN LATERAL (
    SELECT (CASE WHEN f.regime AND NOT f.stopped AND f."provisionPeriods" IS NOT NULL
                 THEN @formula(envelopes.periodProvision | perPeriod => coalesce(f."provisionPerPeriodCents", (@formula(envelopes.provisionPerPeriod | amount => f.allocation, periods => f."provisionPeriods"))::bigint, 0), ceiling => l.ceiling, paid => f.paid, earmarked => g.earmarked)
                 ELSE 0 END)::bigint AS period_provision
  ) s
  ORDER BY f.id
$$;
