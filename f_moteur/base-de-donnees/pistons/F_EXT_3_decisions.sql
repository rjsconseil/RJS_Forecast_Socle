-- Étage 3 — Ce qui est décidé, facturé ou demandé sur chaque enveloppe.
-- `approved` : dépassements accordés, pas encore facturés ; `billable` : ceux qui peuvent l'être au jour donné ; `requested` : ce que les
-- demandes ouvertes ajouteraient aux parts déjà accordées.
CREATE FUNCTION "F_EXT_3_decisions"(p_profile text, p_day date)
RETURNS TABLE (envelope_id text, approved_cents bigint, billed_cents bigint, granted_cents bigint, billable_cents bigint, next_billing_date date,
               pending_cents bigint, requested_cents bigint) AS $$
  WITH overruns AS (
    SELECT o."envelopeId" AS envelope_id,
           @sum_where(decisions.approvedOverruns ; x.approved | amount => o."amountCents", isApproved => x.approved::integer, isBilled => x.billed::integer) AS approved,
           @sum(decisions.billedOverruns | amount => o."amountCents", isApproved => x.approved::integer, isBilled => x.billed::integer) AS billed,
           sum(o."amountCents") FILTER (WHERE x.approved) AS granted,
           sum(o."amountCents") FILTER (WHERE x.approved AND coalesce(o."billingDate" <= p_day, true)) AS billable,
           min(o."billingDate") FILTER (WHERE x.approved) AS next_billing_date,
           sum(o."amountCents") FILTER (WHERE "F_FUNC_overrun_pending"(o.status)) AS pending
    FROM "F_envelope_overruns" o
    CROSS JOIN LATERAL (SELECT "F_FUNC_overrun_approved"(o.status) AS approved, "F_FUNC_overrun_billed"(o.status) AS billed) x
    WHERE o.user_id = p_profile
    GROUP BY o."envelopeId"
  ),
  requests AS (
    SELECT r."envelopeId" AS envelope_id, sum(@formula(allocation.requestTopUp | requested => r."amountCents", share => i.share_cents)) AS requested
    FROM "F_envelope_requests" r
    LEFT JOIN "F_EXT_0_items" i ON (i.user_id, i.envelope_id, i.item_type, i.item_id) = (p_profile, r."envelopeId", r."requesterType", r."requesterId")
    WHERE r.user_id = p_profile AND "F_FUNC_request_open"(r.status)
    GROUP BY r."envelopeId"
  )
  SELECT coalesce(o.envelope_id, r.envelope_id), coalesce(o.approved, 0)::bigint, coalesce(o.billed, 0)::bigint, coalesce(o.granted, 0)::bigint,
         coalesce(o.billable, 0)::bigint, o.next_billing_date, coalesce(o.pending, 0)::bigint, coalesce(r.requested, 0)::bigint
  FROM overruns o
  FULL JOIN requests r ON r.envelope_id = o.envelope_id
$$;
