-- PISTON NATIF ÉTAGE 3 (2M7) — Plan du Site complet enrichi des couples `id2IAM / numSeq` et liens sortants.
-- Compilé en lecture 2-RTT (`planDuSite`, `onDemand: true`) ; respecte strictement `j < k` (lit uniquement étage 1 + tables internes).
CREATE FUNCTION "2M_EXT_3_plan_du_site"(p_scope text, p_day date)
RETURNS TABLE (
  id text,
  id_projet text,
  code_ecran text,
  route_ecran text,
  libelle text,
  description text,
  ecran_parent text,
  id_2iam_ecran text,
  seq_code_ecran integer,
  couple_ecran text,
  cle_pivot text,
  est_point_entree boolean,
  est_accessible_direct boolean,
  prerequis_ecrans text[],
  nb_liens_sortants integer,
  nb_liens_entrants integer,
  sections_doc text[],
  liens_sortants jsonb
) AS $$
  SELECT
    n.code_ecran AS id,
    n.id_projet,
    n.code_ecran,
    n.route_ecran,
    n.libelle,
    n.description,
    n.ecran_parent,
    n.id_2iam_ecran,
    te.seq_code AS seq_code_ecran,
    te.couple_lisible AS couple_ecran,
    n.cle_pivot,
    n.est_point_entree,
    n.est_accessible_direct,
    n.prerequis_ecrans,
    coalesce((SELECT count(*)::integer FROM "2M_sitemap_liens" ls WHERE ls.id_projet = n.id_projet AND ls.ecran_source = n.code_ecran AND ls.actif), 0) AS nb_liens_sortants,
    coalesce((SELECT count(*)::integer FROM "2M_sitemap_liens" le WHERE le.id_projet = n.id_projet AND le.ecran_cible = n.code_ecran AND le.actif), 0) AS nb_liens_entrants,
    coalesce(
      ARRAY(
        SELECT s.id_section
        FROM "2M_DOC_sections_ia" s
        WHERE s.id_projet = n.id_projet
          AND s.statut = 'actif'
          AND (
            s.code_ecran = n.code_ecran
            OR (n.cle_pivot IS NOT NULL AND n.cle_pivot = ANY (s.cles_pivots))
            OR (n.id_2iam_ecran IS NOT NULL AND n.id_2iam_ecran = ANY (s.ids_2iam))
          )
        ORDER BY s.doc_source, s.ordre, s.id_section
      ),
      ARRAY[]::text[]
    ) AS sections_doc,
    coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'idLien', l.id_lien,
          'ecranCible', l.ecran_cible,
          'libelle', l.libelle,
          'typeLien', l.type_lien,
          'id2iamDeclencheur', l.id_2iam_declencheur,
          'seqCodeDeclencheur', td.seq_code,
          'coupleDeclencheur', td.couple_lisible,
          'incidenceBack', l.incidence_back,
          'prerequisEcrans', l.prerequis_ecrans,
          'poids', l.poids
        )
        ORDER BY l.poids ASC, l.id_lien ASC
      )
      FROM "2M_sitemap_liens" l
      LEFT JOIN "2M_EXT_1_table_transcodage" td
        ON td.id_projet = l.id_projet AND td.id_2iam = l.id_2iam_declencheur
      WHERE l.id_projet = n.id_projet
        AND l.ecran_source = n.code_ecran
        AND l.actif
    ), '[]'::jsonb) AS liens_sortants
  FROM "2M_sitemap_noeuds" n
  LEFT JOIN "2M_EXT_1_table_transcodage" te
    ON te.id_projet = n.id_projet AND te.id_2iam = n.id_2iam_ecran
  WHERE n.id_projet = p_scope
    AND n.statut = 'actif'
  ORDER BY n.est_point_entree DESC, n.code_ecran ASC
$$;
