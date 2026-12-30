-- PISTON NATIF ÉTAGE 3 (2M7) — Graphe 360° complet de la Modélisation 3D :
-- Section Doc (paragraphe) ↔ Clé Pivot (`idClé/Objet`) ↔ Fichier code ↔ `id_2iam / seq_code` ↔ Contrat effectif.
-- Respecte strictement la loi DAG `j < k` (lit uniquement étages 0 et 1 + tables internes 2M_*).
CREATE VIEW "2M_EXT_3_graphe_360" AS
SELECT
  p.id_projet,
  p.cle_pivot,
  p.code_element,
  p.onglet_xlsx,
  p.nature AS nature_objet,
  p.nom_objet,
  p.fichier_source AS fichier_source_objet,
  coalesce(nullif(mp.doc_archi_ref, ''), p.doc_archi_ref) AS doc_archi_ref,
  mp.relation_type,
  mp.statut_sync,
  c.id_2iam,
  coalesce(t.seq_code, c.seq_code) AS seq_code,
  coalesce(t.couple_lisible, CASE WHEN c.seq_code IS NOT NULL THEN c.id_2iam || ' / ' || c.seq_code::text END) AS couple_lisible,
  coalesce(t.statut, 'non_alloue') AS statut_seq,
  c.espace_2iam,
  c.trigramme,
  c.type_element,
  c.localisation_archi,
  c.attribut_attache,
  c.id_contrat,
  c.proprietes_effectives,
  c.est_exception,
  c.est_conforme_contrat,
  c.statut_element,
  coalesce(
    ARRAY(
      SELECT s.id_section
      FROM "2M_DOC_sections_ia" s
      WHERE s.id_projet = p.id_projet
        AND s.statut = 'actif'
        AND (p.cle_pivot = ANY (s.cles_pivots) OR (c.id_2iam IS NOT NULL AND c.id_2iam = ANY (s.ids_2iam)))
      ORDER BY s.doc_source, s.ordre, s.id_section
    ),
    ARRAY[]::text[]
  ) AS sections_doc
FROM "2M_EXT_0_pivots" p
LEFT JOIN "2M_mapping_pivots" mp
  ON mp.id_projet = p.id_projet AND mp.cle_pivot = p.cle_pivot AND mp.statut_sync <> 'archive'
LEFT JOIN "2M_EXT_1_contrats_resolus" c
  ON c.id_projet = mp.id_projet AND c.id_2iam = mp.id_2iam
LEFT JOIN "2M_EXT_1_table_transcodage" t
  ON t.id_projet = c.id_projet AND t.id_2iam = c.id_2iam
WHERE p.statut <> 'archive';
