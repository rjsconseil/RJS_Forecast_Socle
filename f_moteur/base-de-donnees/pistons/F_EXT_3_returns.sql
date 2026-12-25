-- Étage 3 — Combien de retours chaque enveloppe attend ou a déjà reçus, sans ceux qui sont annulés.
CREATE FUNCTION "F_EXT_3_returns"(p_profile text)
RETURNS TABLE (envelope_id text, returns integer) AS $$
  SELECT r."envelopeId", count(*)::integer
  FROM "F_envelope_returns" r
  WHERE r.user_id = p_profile AND r."cancelledAt" IS NULL
  GROUP BY r."envelopeId"
$$;
