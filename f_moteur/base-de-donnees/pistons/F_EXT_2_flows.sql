-- Étage 2 — Tout ce qui entre et sort des enveloppes d'un profil : les mouvements réels ou prévus, puis les échéances à venir des dépenses
-- répétées, sur l'horizon réglé.
-- Un mouvement qui désigne sa cible lui appartient quelle que soit sa date ; un mouvement de conteneur réglé avant l'attribution est
-- compté à part (`before`). Un remboursement diminue les dépenses à partir du jour de l'attribution.
CREATE FUNCTION "F_EXT_2_flows"(p_profile text, p_day date, p_shared boolean DEFAULT false)
RETURNS TABLE (envelope_id text, item_type text, item_id text, movement_id text, is_charge boolean, flow_kind text, funding_source text,
               cents bigint, paid boolean, before boolean, unbounded boolean) AS $$
  WITH containers AS MATERIALIZED (
    SELECT r.envelope_id, l.container_id, r.since
    FROM "F_EXT_1_rules"(p_profile, p_shared) r
    JOIN "F_EXT_0_links" l ON (l.user_id, l.envelope_id) = (p_profile, r.envelope_id)
  ),
  horizon AS MATERIALIZED (
    SELECT p_day + ("F_FUNC_setting"('time.horizonDays', p_profile) #>> '{}')::integer AS day
  ),
  matched_series AS MATERIALIZED (
    SELECT c.envelope_id, c.since, s.id, s.container_id, s.item_type, s.item_id, s.funding_source, s.amount_cents, s.start_date, s.cadence, s.end_date
    FROM "F_EXT_0_series" s
    JOIN containers c ON c.container_id = s.container_id
    WHERE s.user_id = p_profile AND s.direction = @code(direction.charge) AND s.cancelled_on IS NULL
  )
  SELECT c.envelope_id, m.item_type, m.item_id, m.id, x.charge, m.flow_kind, m.funding_source,
         CASE WHEN x.refund THEN -m.cents ELSE m.cents END,
         x.refund OR (m.settled AND NOT x.early), x.charge AND m.settled AND x.early, false
  FROM "F_EXT_1_movements"(p_profile, p_day) m
  JOIN containers c ON c.container_id = m.funds
  CROSS JOIN LATERAL (
    SELECT m.direction = @code(direction.charge) AS charge,
           m.direction = @code(direction.income) AND m.flow_kind = @code(flowKind.spending) AS refund,
           m.by_container AND coalesce(m.imputation_date < c.since, false) AS early
  ) x
  WHERE x.charge OR m.flow_kind = @code(flowKind.funding)
     OR (x.refund AND m.settled AND coalesce(m.imputation_date >= c.since, false))
  UNION ALL
  -- Une échéance qui a déjà son mouvement, même annulé, n'est pas projetée une seconde fois.
  SELECT s.envelope_id, s.item_type, s.item_id, NULL, true, @code(flowKind.spending), s.funding_source, s.amount_cents, false, false, s.end_date IS NULL
  FROM matched_series s
  CROSS JOIN horizon
  CROSS JOIN LATERAL "F_FUNC_occurrences"(s.start_date, s.cadence, s.end_date, greatest(s.start_date, s.since), coalesce(s.end_date, horizon.day)) AS due(day)
  WHERE NOT EXISTS (
    SELECT 1 FROM "F_EXT_0_movements" m
    WHERE (m.user_id, m.container_id, m.series_id, m.occurrence_date) = (p_profile, s.container_id, s.id, due.day)
  )
$$;
