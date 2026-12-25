-- MOTEUR DE FINANCEMENT F6 — Temps : échéances d'une dépense répétée.

-- Nombre de mois du calendrier entre deux jours (janvier → mars = 2), sans tenir compte du jour dans le mois.
CREATE FUNCTION "F_FUNC_months_between"(p_from date, p_until date) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT ((extract(year FROM p_until) - extract(year FROM p_from)) * 12 + extract(month FROM p_until) - extract(month FROM p_from))::integer $$;

-- Échéances d'une répétition commencée le `p_first`, entre `p_from` et le plus tôt de `p_end` et `p_until`. Le rang de départ se
-- calcule : une répétition ancienne ne coûte pas plus cher qu'une récente. Une cadence mensuelle garde son jour, ramené au dernier du mois.
CREATE FUNCTION "F_FUNC_occurrences"(p_first date, p_cadence text, p_end date, p_from date, p_until date) RETURNS SETOF date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  WITH pace AS (
    SELECT CASE p_cadence WHEN @code(cadence.daily) THEN 1 WHEN @code(cadence.weekly) THEN 7 END AS days,
           CASE p_cadence WHEN @code(cadence.monthly) THEN 1 WHEN @code(cadence.quarterly) THEN 3 WHEN @code(cadence.yearly) THEN 12 END AS months,
           least(p_end, p_until) AS last
  )
  SELECT x.day
  FROM pace p
  CROSS JOIN LATERAL generate_series(
    greatest(0, coalesce((p_from - p_first) / p.days, "F_FUNC_months_between"(p_first, p_from) / p.months) - 1),
    coalesce((p.last - p_first) / p.days, "F_FUNC_months_between"(p_first, p.last) / p.months)) AS n(rank)
  CROSS JOIN LATERAL (SELECT coalesce(p_first + n.rank * p.days, (p_first + make_interval(months => n.rank * p.months))::date) AS day) x
  WHERE x.day BETWEEN p_from AND p.last
  ORDER BY x.day $$;
