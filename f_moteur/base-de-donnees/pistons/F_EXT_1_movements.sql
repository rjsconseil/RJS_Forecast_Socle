-- Étage 1 — Les mouvements qui comptent pour un profil, lus une seule fois quel que soit le nombre d'enveloppes.
-- `funds` : ce que le mouvement finance, sa cible désignée ou, à défaut, son conteneur. `cents` : le montant réel une fois réglé, le
-- montant prévu avant. Un mouvement partagé n'est réglé qu'à partir de sa date d'effet : une lecture à un jour passé le montre
-- encore à payer.
CREATE FUNCTION "F_EXT_1_movements"(p_profile text, p_day date)
RETURNS TABLE (id text, funds text, by_container boolean, item_type text, item_id text, direction text, flow_kind text, funding_source text,
               settled boolean, cents bigint, imputation_date date) AS $$
  SELECT m.id, coalesce(m.target_id, m.container_id), m.target_id IS NULL, m.item_type, m.item_id, m.direction, m.flow_kind, m.funding_source,
         s.settled, CASE WHEN s.settled THEN m.amount_cents ELSE m.planned_amount_cents END, m.imputation_date
  FROM "F_EXT_0_movements" m
  CROSS JOIN LATERAL (
    SELECT coalesce(m.settled, false) AND (NOT coalesce(m.shared, false) OR coalesce(m.effective_date <= p_day, false)) AS settled
  ) s
  WHERE m.user_id = p_profile AND m.counted
$$;
