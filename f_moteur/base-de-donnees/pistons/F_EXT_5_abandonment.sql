-- Étage 5 — Ce que deviendrait chaque dépassement accordé si son enveloppe était abandonnée. Du plus ancien au plus récent, ils couvrent ce qui est
-- déjà payé au-delà de l'enveloppe : gardés tant qu'il reste à couvrir (`trimmed` : ramenés à ce reste), annulés ensuite.
CREATE FUNCTION "F_EXT_5_abandonment"(p_profile text, p_day date)
RETURNS TABLE (id text, "envelopeId" text, kept boolean, trimmed boolean, cancelled boolean, "keptCents" bigint) AS $$
  SELECT x.id, x.envelope_id, x.left_to_cover > 0, x.left_to_cover > 0 AND x.cents > x.left_to_cover, x.left_to_cover <= 0,
         (CASE WHEN x.left_to_cover > 0 THEN least(x.cents, x.left_to_cover) ELSE 0 END)::bigint
  FROM (
    SELECT o.id, o."envelopeId" AS envelope_id, o."amountCents" AS cents, row_number() OVER by_age AS rank,
           e."abandonNeedCents" - coalesce(sum(o."amountCents") OVER (by_age ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS left_to_cover
    FROM "F_envelope_overruns" o
    JOIN "F_EXT_4_envelopes"(p_profile, p_day) e ON e.id = o."envelopeId" AND e.regime
    WHERE o.user_id = p_profile AND o.shared IS NOT TRUE AND "F_FUNC_overrun_approved"(o.status)
    WINDOW by_age AS (PARTITION BY o."envelopeId" ORDER BY coalesce(o."decidedAt", o."requestedAt") NULLS FIRST, o."createdAt")
  ) x
  ORDER BY x.envelope_id, x.rank
$$;
