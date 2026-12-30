-- PISTON NATIF ÉTAGE 6 (2M10) — Projection serveur O(1) consolidée par projet (séquences, écrans, couverture ISO & santé).
-- Compilé en lecture 2-RTT (`projectionO1`, `onDemand: true`) ; respecte strictement `j < k` (lit étages 1, 4 et 5 uniquement).
CREATE FUNCTION "2M_EXT_6_projection_o1"(p_scope text, p_day date)
RETURNS TABLE (
  id text,
  id_projet text,
  prochain_seq integer,
  checksum_seq bigint,
  checksum_sha256 text,
  nb_actifs integer,
  politique_iso_strict boolean,
  nb_ecrans integer,
  nb_controles integer,
  nb_controles_actifs integer,
  nb_controles_contrats integer,
  nb_controles_iso integer,
  taux_couverture_contrats numeric,
  taux_couverture_iso numeric,
  nb_anomalies_structurelles integer,
  entries jsonb
) AS $$
  SELECT
    p.id_projet AS id,
    p.id_projet,
    p.prochain_seq,
    coalesce(cs.somme_seq, 0::bigint) AS checksum_seq,
    coalesce(cs.checksum_sha256, '') AS checksum_sha256,
    coalesce((
      SELECT count(*)::integer
      FROM "2M_EXT_1_table_transcodage" tc
      WHERE tc.id_projet = p.id_projet AND tc.est_actif AND NOT tc.est_sentinelle
    ), 0) AS nb_actifs,
    coalesce(ci.politique_iso_strict, false) AS politique_iso_strict,
    coalesce(ci.nb_ecrans, 0) AS nb_ecrans,
    coalesce(ci.nb_controles, 0) AS nb_controles,
    coalesce(ci.nb_controles_actifs, 0) AS nb_controles_actifs,
    coalesce(ci.nb_controles_contrats, 0) AS nb_controles_contrats,
    coalesce(ci.nb_controles_iso, 0) AS nb_controles_iso,
    coalesce(ci.taux_couverture_contrats, 100.00) AS taux_couverture_contrats,
    coalesce(ci.taux_couverture_iso, 100.00) AS taux_couverture_iso,
    (
      coalesce((
        SELECT count(*)::integer
        FROM "2M_EXT_1_contrats_resolus" c
        WHERE c.id_projet = p.id_projet
          AND "2M_FUNC_est_element_vivant"(c.statut_element)
          AND NOT c.est_conforme_contrat
      ), 0)
      + coalesce((
        SELECT count(*)::integer
        FROM "2M_EXT_4_surface_execution" se
        WHERE se.id_projet = p.id_projet
          AND se.est_actif_seq
          AND NOT se.est_sentinelle
          AND se.code_ecran IS NOT NULL
          AND se.est_actif_controle
          AND se.incidence_back
          AND NOT se.a_contrat_amont
      ), 0)
    ) AS nb_anomalies_structurelles,
    coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'seqCode', tc.seq_code,
          'id2iam', tc.id_2iam,
          'statut', tc.statut,
          'fichierSource', tc.fichier_source
        )
        ORDER BY tc.seq_code ASC
      )
      FROM "2M_EXT_1_table_transcodage" tc
      WHERE tc.id_projet = p.id_projet
    ), '[]'::jsonb) AS entries
  FROM "2M_projets_hotes" p
  LEFT JOIN LATERAL "2M_FUNC_checksum_seq"(p.id_projet) cs ON true
  LEFT JOIN "2M_EXT_5_couverture_iso"(p_scope, p_day) ci
    ON ci.id_projet = p.id_projet
  WHERE p.id_projet = p_scope
$$;
