-- PISTON NATIF ÉTAGE 5 (2M9) — Couverture de certification 100 % ISO & surface exécutable d'un projet.
-- Compilé en lecture 2-RTT (`couvertureIso`, `onDemand: true`) ; respecte strictement `j < k` (lit étage 4 uniquement).
CREATE FUNCTION "2M_EXT_5_couverture_iso"(p_scope text, p_day date)
RETURNS TABLE (
  id text,
  id_projet text,
  politique_iso_strict boolean,
  nb_ecrans integer,
  nb_controles integer,
  nb_controles_actifs integer,
  nb_controles_inactifs integer,
  nb_controles_contrats integer,
  nb_controles_iso integer,
  taux_couverture_contrats numeric,
  taux_couverture_iso numeric
) AS $$
  WITH stats_ecrans AS (
    SELECT count(*)::integer AS nb_ecrans
    FROM "2M_sitemap_noeuds"
    WHERE id_projet = p_scope AND statut = 'actif'
  ),
  stats_surface AS (
    SELECT
      count(*) FILTER (WHERE code_ecran IS NOT NULL)::integer AS nb_controles,
      count(*) FILTER (WHERE code_ecran IS NOT NULL AND est_actif_controle)::integer AS nb_controles_actifs,
      count(*) FILTER (WHERE code_ecran IS NOT NULL AND NOT est_actif_controle)::integer AS nb_controles_inactifs,
      count(*) FILTER (WHERE code_ecran IS NOT NULL AND est_actif_controle AND a_contrat_amont)::integer AS nb_controles_contrats,
      count(*) FILTER (WHERE code_ecran IS NOT NULL AND est_actif_controle AND a_contrat_amont AND iso_verifie)::integer AS nb_controles_iso
    FROM "2M_EXT_4_surface_execution"
    WHERE id_projet = p_scope
      AND est_actif_seq
      AND NOT est_sentinelle
  )
  SELECT
    p.id_projet AS id,
    p.id_projet,
    coalesce(("2M_FUNC_reglage"('protocole.iso_strict', p.id_projet) #>> '{}')::boolean, false) AS politique_iso_strict,
    se.nb_ecrans,
    ss.nb_controles,
    ss.nb_controles_actifs,
    ss.nb_controles_inactifs,
    ss.nb_controles_contrats,
    ss.nb_controles_iso,
    CASE
      WHEN ss.nb_controles_actifs > 0
      THEN round((ss.nb_controles_contrats::numeric * 100.0) / ss.nb_controles_actifs::numeric, 2)
      ELSE 100.00
    END AS taux_couverture_contrats,
    CASE
      WHEN ss.nb_controles_contrats > 0
      THEN round((ss.nb_controles_iso::numeric * 100.0) / ss.nb_controles_contrats::numeric, 2)
      ELSE 100.00
    END AS taux_couverture_iso
  FROM "2M_projets_hotes" p
  CROSS JOIN stats_ecrans se
  CROSS JOIN stats_surface ss
  WHERE p.id_projet = p_scope
$$;
