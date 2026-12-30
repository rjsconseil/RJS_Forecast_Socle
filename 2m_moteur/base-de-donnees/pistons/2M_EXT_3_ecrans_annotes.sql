-- PISTON NATIF ÉTAGE 3 (2M8) — Écrans annotés complets (`ecran / id_Sequence_2IAM / id_2IAM` + contrats d'appel amont).
-- Compilé en lecture 2-RTT (`ecransAnnotes`, `onDemand: true`) ; respecte strictement `j < k` (lit étages 0 et 1 + tables internes).
CREATE FUNCTION "2M_EXT_3_ecrans_annotes"(p_scope text, p_day date)
RETURNS TABLE (
  id text,
  id_projet text,
  code_ecran text,
  route_ecran text,
  libelle text,
  description text,
  id_2iam_ecran text,
  seq_code_ecran integer,
  couple_ecran text,
  est_accessible_direct boolean,
  prerequis_ecrans text[],
  nb_controles integer,
  nb_controles_actifs integer,
  nb_controles_inactifs integer,
  nb_contrats_amont integer,
  controles jsonb
) AS $$
  SELECT
    n.code_ecran AS id,
    n.id_projet,
    n.code_ecran,
    n.route_ecran,
    n.libelle,
    n.description,
    n.id_2iam_ecran,
    te.seq_code AS seq_code_ecran,
    te.couple_lisible AS couple_ecran,
    n.est_accessible_direct,
    n.prerequis_ecrans,
    coalesce((SELECT count(*)::integer FROM "2M_ecrans_elements" ee WHERE ee.id_projet = n.id_projet AND ee.code_ecran = n.code_ecran), 0) AS nb_controles,
    coalesce((SELECT count(*)::integer FROM "2M_ecrans_elements" ee WHERE ee.id_projet = n.id_projet AND ee.code_ecran = n.code_ecran AND ee.est_actif), 0) AS nb_controles_actifs,
    coalesce((SELECT count(*)::integer FROM "2M_ecrans_elements" ee WHERE ee.id_projet = n.id_projet AND ee.code_ecran = n.code_ecran AND NOT ee.est_actif), 0) AS nb_controles_inactifs,
    coalesce((
      SELECT count(*)::integer
      FROM "2M_ecrans_elements" ee
      WHERE ee.id_projet = n.id_projet
        AND ee.code_ecran = n.code_ecran
        AND (
          ee.id_capture_reference IS NOT NULL
          OR EXISTS (
            SELECT 1 FROM "2M_EXT_0_captures" cap
            WHERE cap.id_projet = ee.id_projet AND cap.id_2iam = ee.id_2iam
          )
        )
    ), 0) AS nb_contrats_amont,
    coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id2iam', ee.id_2iam,
          'seqCode', tc.seq_code,
          'coupleLisible', tc.couple_lisible,
          'statutSeq', coalesce(tc.statut, 'non_alloue'),
          'typeControle', ee.type_controle,
          'libelle', ee.libelle,
          'zone', ee.zone,
          'ligne', ee.ligne,
          'colonne', ee.colonne,
          'ordre', ee.ordre,
          'estVisible', ee.est_visible,
          'estActif', ee.est_actif,
          'estObligatoire', ee.est_obligatoire,
          'incidenceBack', ee.incidence_back,
          'prerequisEcrans', ee.prerequis_ecrans,
          'etatInitial', ee.etat_initial,
          'ecranArrivee', ee.ecran_arrivee,
          'idStatutRetour', ee.id_statut_retour,
          'idContrat', cr.id_contrat,
          'estConformeContrat', cr.est_conforme_contrat,
          'contratAmont', CASE
            WHEN cap_ref.id_capture IS NOT NULL THEN jsonb_build_object(
              'idCapture', cap_ref.id_capture,
              'methode', cap_ref.methode,
              'cibleAmont', cap_ref.cible_amont,
              'entetes', cap_ref.entetes_json,
              'requeteModele', cap_ref.requete_json,
              'reponseModele', cap_ref.reponse_json,
              'statutSortie', cap_ref.statut_sortie,
              'classeInteraction', cap_ref.classe_interaction,
              'isoVerifie', cap_ref.iso_verifie
            )
            WHEN cap_bus.id_capture IS NOT NULL THEN jsonb_build_object(
              'idCapture', cap_bus.id_capture,
              'methode', cap_bus.methode,
              'cibleAmont', cap_bus.cible_amont,
              'entetes', '{}'::jsonb,
              'requeteModele', cap_bus.requete_json,
              'reponseModele', cap_bus.reponse_json,
              'statutSortie', cap_bus.statut_sortie,
              'classeInteraction', CASE WHEN ee.incidence_back THEN 'B' ELSE 'A' END,
              'isoVerifie', false
            )
            ELSE NULL
          END
        )
        ORDER BY ee.zone ASC, ee.ligne ASC, ee.colonne ASC, ee.ordre ASC, ee.id_2iam ASC
      )
      FROM "2M_ecrans_elements" ee
      LEFT JOIN "2M_EXT_1_table_transcodage" tc
        ON tc.id_projet = ee.id_projet AND tc.id_2iam = ee.id_2iam
      LEFT JOIN "2M_EXT_1_contrats_resolus" cr
        ON cr.id_projet = ee.id_projet AND cr.id_2iam = ee.id_2iam
      LEFT JOIN LATERAL (
        SELECT ic.*
        FROM "2M_ihm_captures" ic
        WHERE ic.id_projet = ee.id_projet
          AND (
            (ee.id_capture_reference IS NOT NULL AND ic.id_capture = ee.id_capture_reference)
            OR (ee.id_capture_reference IS NULL AND ic.id_2iam = ee.id_2iam AND ic.est_reference)
          )
        ORDER BY CASE WHEN ic.id_capture = ee.id_capture_reference THEN 0 ELSE 1 END,
                 ic.iso_verifie DESC,
                 ic.horodate DESC
        LIMIT 1
      ) cap_ref ON true
      LEFT JOIN LATERAL (
        SELECT cb.*
        FROM "2M_EXT_0_captures" cb
        WHERE cb.id_projet = ee.id_projet
          AND (cb.id_2iam = ee.id_2iam OR (tc.seq_code IS NOT NULL AND cb.seq_code = tc.seq_code))
        ORDER BY cb.horodate DESC NULLS LAST, cb.id_capture DESC
        LIMIT 1
      ) cap_bus ON cap_ref.id_capture IS NULL
      WHERE ee.id_projet = n.id_projet
        AND ee.code_ecran = n.code_ecran
    ), '[]'::jsonb) AS controles
  FROM "2M_sitemap_noeuds" n
  LEFT JOIN "2M_EXT_1_table_transcodage" te
    ON te.id_projet = n.id_projet AND te.id_2iam = n.id_2iam_ecran
  WHERE n.id_projet = p_scope
    AND n.statut = 'actif'
  ORDER BY n.est_point_entree DESC, n.code_ecran ASC
$$;
