-- Étage 4 — Ce que chaque source apporte à une enveloppe et ce qu'il en reste. Une enveloppe à une seule source n'a qu'une ligne. Un
-- dépassement accordé s'ajoute à la source que l'enveloppe désigne. `poolBalanceCents` est le solde d'une réserve dédiée, comme une
-- cagnotte : ce qui y a été versé, moins ce qu'elle a déjà payé. Une enveloppe arrêtée qui rend l'argent non dépensé n'a plus rien à
-- prendre nulle part.
CREATE FUNCTION "F_EXT_4_sources"(p_profile text, p_day date, p_shared boolean DEFAULT false)
RETURNS TABLE (id text, "envelopeId" text, source text, "allocatedCents" bigint, "approvedOverrunCents" bigint, "paidCents" bigint,
               "engagedCents" bigint, "fundedInflowCents" bigint, "remainingCents" bigint, "poolBalanceCents" bigint) AS $$
  WITH rules AS (
    SELECT r.envelope_id, r.source, r.multiple, r.overrun_source, r.stopped FROM "F_EXT_1_rules"(p_profile, p_shared) r
  ),
  amounts AS (
    SELECT r.envelope_id, s.source, s."amountCents" AS allocated, 0 AS approved, 0 AS paid, 0 AS engaged, 0 AS funded
    FROM rules r JOIN "F_envelope_sources" s ON s.parent_id = r.envelope_id
    WHERE r.multiple
    UNION ALL
    SELECT r.envelope_id, r.source, coalesce(e."amountCents", 0), 0, 0, 0, 0
    FROM rules r JOIN "F_envelopes" e ON e.user_id = p_profile AND e.id = r.envelope_id
    WHERE NOT r.multiple
    UNION ALL
    SELECT r.envelope_id, r.overrun_source, 0, coalesce(o."amountCents", 0), 0, 0, 0
    FROM rules r JOIN "F_envelope_overruns" o ON (o.user_id, o."envelopeId") = (p_profile, r.envelope_id)
    WHERE "F_FUNC_overrun_approved"(o.status)
    UNION ALL
    SELECT r.envelope_id, coalesce(f.funding_source, CASE WHEN r.multiple THEN @code(source.cycle) ELSE r.source END), 0, 0,
           CASE WHEN f.paid AND f.flow_kind = @code(flowKind.spending) THEN f.cents ELSE 0 END,
           CASE WHEN f.flow_kind = @code(flowKind.spending) THEN f.cents ELSE 0 END,
           CASE WHEN f.paid AND f.flow_kind = @code(flowKind.funding) THEN f.cents ELSE 0 END
    FROM rules r JOIN "F_EXT_2_flows"(p_profile, p_day, p_shared) f ON f.envelope_id = r.envelope_id
    WHERE NOT f.before
  ),
  lines AS (
    SELECT a.envelope_id, a.source, sum(a.allocated) AS allocated, sum(a.approved) AS approved, sum(a.paid) AS paid, sum(a.engaged) AS engaged, sum(a.funded) AS funded
    FROM amounts a
    GROUP BY a.envelope_id, a.source
  )
  SELECT l.envelope_id || '|' || l.source, l.envelope_id, l.source, l.allocated::bigint, l.approved::bigint, l.paid::bigint, l.engaged::bigint, l.funded::bigint,
         (CASE WHEN r.stopped THEN 0 ELSE @formula(allocation.sourceRemaining | planned => l.allocated + l.approved, paid => l.paid) END)::bigint,
         (l.funded - l.paid)::bigint
  FROM lines l
  JOIN rules r ON r.envelope_id = l.envelope_id
  ORDER BY 1
$$;
