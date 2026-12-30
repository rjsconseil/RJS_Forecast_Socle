-- PISTON NATIF ÉTAGE 6 (2M10) — Audit unifié de cohérence protocole (`0` ligne = projet 100 % sain).
-- Respecte strictement la loi DAG `j < k` (lit étages 1 et 4 + tables internes).
CREATE VIEW "2M_EXT_6_audit_coherence" AS
-- 1. Éléments vivants non conformes à leur contrat strict de facto
SELECT
  c.id_projet,
  'CONTRAT_NON_CONFORME'::text AS code_anomalie,
  'erreur'::text AS severite,
  c.id_2iam AS objet_cible,
  ('Clés obligatoires manquantes : ' || array_to_string(c.cles_obligatoires_manquantes, ', ')) AS detail
FROM "2M_EXT_1_contrats_resolus" c
WHERE "2M_FUNC_est_element_vivant"(c.statut_element)
  AND NOT c.est_conforme_contrat

UNION ALL

-- 2. Éléments vivants dépourvus de séquence active dans la table de transcodage
SELECT
  c.id_projet,
  'ELEMENT_SANS_SEQUENCE'::text AS code_anomalie,
  'erreur'::text AS severite,
  c.id_2iam AS objet_cible,
  'Élément présent dans 2M_elements_detail sans séquence active dans 2M_seq_mapping.'::text AS detail
FROM "2M_EXT_1_contrats_resolus" c
WHERE "2M_FUNC_est_element_vivant"(c.statut_element)
  AND NOT EXISTS (
    SELECT 1
    FROM "2M_EXT_1_table_transcodage" tc
    WHERE tc.id_projet = c.id_projet
      AND tc.id_2iam = c.id_2iam
      AND tc.est_actif
      AND NOT tc.est_sentinelle
  )

UNION ALL

-- 3. Contrôles d'écran encore visibles/actifs pointant une séquence archivée (tombstone)
SELECT
  ee.id_projet,
  'ECRAN_CONTROLE_ARCHIVE'::text AS code_anomalie,
  'erreur'::text AS severite,
  (ee.code_ecran || ':' || ee.id_2iam) AS objet_cible,
  ('Séquence archivée #' || tc.seq_code::text || ' encore référencée sur l''écran ' || ee.code_ecran) AS detail
FROM "2M_ecrans_elements" ee
JOIN "2M_EXT_1_table_transcodage" tc
  ON tc.id_projet = ee.id_projet AND tc.id_2iam = ee.id_2iam
WHERE (ee.est_visible OR ee.est_actif)
  AND (NOT tc.est_actif OR tc.est_sentinelle)

UNION ALL

-- 4. Contrôles actifs à incidence serveur (Classe B) dépourvus de contrat d'appel amont
SELECT
  se.id_projet,
  'CONTROLE_BACK_SANS_CONTRAT_AMONT'::text AS code_anomalie,
  'erreur'::text AS severite,
  (se.code_ecran || ':' || se.id_2iam) AS objet_cible,
  ('Contrôle serveur actif #' || se.seq_code::text || ' sans capture/contrat amont sur l''écran ' || se.code_ecran) AS detail
FROM "2M_EXT_4_surface_execution" se
WHERE se.est_actif_seq
  AND NOT se.est_sentinelle
  AND se.code_ecran IS NOT NULL
  AND se.est_actif_controle
  AND se.incidence_back
  AND NOT se.a_contrat_amont

UNION ALL

-- 5. Captures amont de référence non encore vérifiées 100 % ISO (avertissement de recette)
SELECT
  ic.id_projet,
  'CAPTURE_REF_NON_VERIFIEE_ISO'::text AS code_anomalie,
  'avertissement'::text AS severite,
  ic.id_capture AS objet_cible,
  ('Capture amont ' || ic.methode || ' ' || ic.cible_amont || ' non encore prouvée 100 % ISO.') AS detail
FROM "2M_ihm_captures" ic
WHERE ic.est_reference
  AND NOT ic.iso_verifie;
