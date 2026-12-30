-- PISTON NATIF ÉTAGE 2 (2M6) — Vue complète des éléments exposant ensemble `id_2iam`, `seq_code`, contrat effectif et clés pivots.
-- Compilé en traitement 2-RTT (`elementsComplets`) ; respecte strictement `j < k` (lit étages 0 et 1 uniquement).
CREATE FUNCTION "2M_EXT_2_elements_complets"(p_scope text, p_day date)
RETURNS TABLE (
  id text,
  id_projet text,
  id_2iam text,
  seq_code integer,
  couple_lisible text,
  espace_2iam text,
  trigramme text,
  type_element text,
  localisation_archi text,
  attribut_attache text,
  id_contrat text,
  version_contrat text,
  proprietes_effectives jsonb,
  exceptions_acceptees jsonb,
  est_exception boolean,
  motif_exceptions text,
  cles_obligatoires_manquantes text[],
  est_conforme_contrat boolean,
  statut_element text,
  statut_seq text,
  fichier_source text,
  cles_pivots text[]
) AS $$
  SELECT
    c.id_2iam AS id,
    c.id_projet,
    c.id_2iam,
    coalesce(t.seq_code, c.seq_code) AS seq_code,
    coalesce(t.couple_lisible, CASE WHEN c.seq_code IS NOT NULL THEN c.id_2iam || ' / ' || c.seq_code::text END) AS couple_lisible,
    c.espace_2iam,
    c.trigramme,
    c.type_element,
    c.localisation_archi,
    c.attribut_attache,
    c.id_contrat,
    c.version_contrat,
    c.proprietes_effectives,
    c.exceptions_acceptees,
    c.est_exception,
    c.motif_exceptions,
    c.cles_obligatoires_manquantes,
    c.est_conforme_contrat,
    c.statut_element,
    coalesce(t.statut, 'non_alloue') AS statut_seq,
    t.fichier_source,
    coalesce(
      ARRAY(
        SELECT DISTINCT mp.cle_pivot
        FROM "2M_mapping_pivots" mp
        JOIN "2M_EXT_0_pivots" pv
          ON pv.id_projet = mp.id_projet AND pv.cle_pivot = mp.cle_pivot AND pv.statut <> 'archive'
        WHERE mp.id_projet = c.id_projet
          AND mp.id_2iam = c.id_2iam
          AND mp.statut_sync <> 'archive'
        ORDER BY mp.cle_pivot
      ),
      ARRAY[]::text[]
    ) AS cles_pivots
  FROM "2M_EXT_1_contrats_resolus" c
  LEFT JOIN "2M_EXT_1_table_transcodage" t
    ON t.id_projet = c.id_projet AND t.id_2iam = c.id_2iam
  WHERE c.id_projet = p_scope
    AND "2M_FUNC_est_element_vivant"(c.statut_element)
  ORDER BY coalesce(t.seq_code, 2147483647), c.id_2iam
$$;
