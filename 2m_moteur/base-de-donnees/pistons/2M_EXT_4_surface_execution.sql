-- PISTON NATIF ÉTAGE 4 (2M9) — Surface d'exécution O(1) du Protocole Amont (hot path unique par `seq_code` ou `id_2iam`).
-- Remplace le chargement complet O(N) de tous les écrans lors de chaque appel IA : 1 seule lecture indexée retourne
-- séquence, contrôle, prérequis, contrat amont, statut 100 % ISO et politique live `protocole.iso_strict`.
-- Respecte strictement la loi DAG `j < k` (lit étages 0 et 1 + tables internes uniquement).
CREATE VIEW "2M_EXT_4_surface_execution" AS
SELECT
  tc.id_projet,
  tc.seq_code,
  tc.id_2iam,
  tc.couple_lisible,
  tc.est_sentinelle,
  tc.est_actif AS est_actif_seq,
  tc.statut AS statut_seq,
  tc.fichier_source,
  ee.code_ecran,
  sn.route_ecran,
  sn.est_point_entree,
  sn.est_accessible_direct,
  coalesce(sn.prerequis_ecrans, ARRAY[]::text[]) AS prerequis_ecran,
  ee.type_controle,
  ee.libelle AS libelle_controle,
  ee.zone,
  ee.est_visible,
  ee.est_actif AS est_actif_controle,
  ee.est_obligatoire,
  coalesce(ee.incidence_back, false) AS incidence_back,
  coalesce(ee.prerequis_ecrans, ARRAY[]::text[]) AS prerequis_controle,
  coalesce(ee.etat_initial, '{}'::jsonb) AS etat_initial,
  ee.ecran_arrivee,
  ee.id_statut_retour,
  coalesce(cap_ref.id_capture, cap_bus.id_capture) AS id_capture,
  coalesce(cap_ref.methode, cap_bus.methode) AS methode,
  coalesce(cap_ref.cible_amont, cap_bus.cible_amont) AS cible_amont,
  coalesce(cap_ref.entetes_json, '{}'::jsonb) AS entetes_json,
  coalesce(cap_ref.requete_json, cap_bus.requete_json, '{}'::jsonb) AS requete_json,
  coalesce(cap_ref.reponse_json, cap_bus.reponse_json, '{}'::jsonb) AS reponse_json,
  coalesce(cap_ref.statut_sortie, cap_bus.statut_sortie) AS statut_sortie,
  coalesce(
    cap_ref.classe_interaction,
    CASE WHEN cap_bus.id_capture IS NOT NULL THEN CASE WHEN coalesce(ee.incidence_back, false) THEN 'B' ELSE 'A' END END
  ) AS classe_interaction,
  coalesce(cap_ref.iso_verifie, false) AS iso_verifie,
  (cap_ref.id_capture IS NOT NULL OR cap_bus.id_capture IS NOT NULL) AS a_contrat_amont,
  coalesce(("2M_FUNC_reglage"('protocole.iso_strict', tc.id_projet) #>> '{}')::boolean, false) AS politique_iso_strict
FROM "2M_EXT_1_table_transcodage" tc
LEFT JOIN "2M_ecrans_elements" ee
  ON ee.id_projet = tc.id_projet AND ee.id_2iam = tc.id_2iam
LEFT JOIN "2M_sitemap_noeuds" sn
  ON sn.id_projet = ee.id_projet AND sn.code_ecran = ee.code_ecran AND sn.statut = 'actif'
LEFT JOIN LATERAL (
  SELECT ic.*
  FROM "2M_ihm_captures" ic
  WHERE ic.id_projet = tc.id_projet
    AND (
      (ee.id_capture_reference IS NOT NULL AND ic.id_capture = ee.id_capture_reference)
      OR (ee.id_capture_reference IS NULL AND (ic.id_2iam = tc.id_2iam OR (NOT tc.est_sentinelle AND ic.seq_code = tc.seq_code)) AND ic.est_reference)
    )
  ORDER BY CASE WHEN ee.id_capture_reference IS NOT NULL AND ic.id_capture = ee.id_capture_reference THEN 0 ELSE 1 END,
           ic.iso_verifie DESC,
           ic.horodate DESC
  LIMIT 1
) cap_ref ON NOT tc.est_sentinelle
LEFT JOIN LATERAL (
  SELECT cb.*
  FROM "2M_EXT_0_captures" cb
  WHERE cb.id_projet = tc.id_projet
    AND (cb.id_2iam = tc.id_2iam OR (NOT tc.est_sentinelle AND cb.seq_code = tc.seq_code))
  ORDER BY cb.horodate DESC NULLS LAST, cb.id_capture DESC
  LIMIT 1
) cap_bus ON NOT tc.est_sentinelle AND cap_ref.id_capture IS NULL;
