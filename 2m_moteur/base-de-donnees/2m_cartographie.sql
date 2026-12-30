-- MOTEUR 2IAM (2M8) — Cartographie complète du Versant 1 : Modélisation 3D, Plan du Site & Écrans Annotés.
-- 4 tables persistantes multi-projets (`keeps_data = true`) et 8 index couvrants `"2M_IDX_*"` :
--   1. `"2M_DOC_sections_ia"` : paragraphes/sections documentaires ancrés sur `1..k` clés pivots `idClé/Objet` et `id_2iam` ;
--   2. `"2M_sitemap_noeuds"`  : nœuds écrans/routes du Plan du Site (hiérarchie parent, point d'entrée, prérequis séquentiels) ;
--   3. `"2M_sitemap_liens"`   : transitions dirigées entre écrans reliées au déclencheur `id_2iam` et à ses prérequis ;
--   4. `"2M_ecrans_elements"` : contrôles typés positionnés sur un écran (visibilité, état actif/inactif, prérequis, contrat).

-- ===================================================================================================================
-- 1. SECTIONS DOCUMENTAIRES ANCRÉES (`1..k` CLÉS PIVOTS `idClé/Objet`) : `"2M_DOC_sections_ia"`
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_DOC_sections_ia" (
  id_projet text NOT NULL
    REFERENCES "2M_projets_hotes"(id_projet) ON UPDATE CASCADE ON DELETE RESTRICT,
  id_section text NOT NULL
    CHECK (length(trim(id_section)) >= 2),
  doc_source text NOT NULL
    CHECK (length(trim(doc_source)) >= 2),
  chemin_md text,
  titre text NOT NULL
    CHECK (length(trim(titre)) >= 1),
  niveau integer NOT NULL DEFAULT 1
    CHECK (niveau BETWEEN 1 AND 6),
  ordre integer NOT NULL DEFAULT 0
    CHECK (ordre >= 0),
  resume_ia text NOT NULL DEFAULT '',
  contenu_paragraphe text NOT NULL DEFAULT '',
  cles_pivots text[] NOT NULL DEFAULT ARRAY[]::text[],
  ids_2iam text[] NOT NULL DEFAULT ARRAY[]::text[],
  code_ecran text,
  statut text NOT NULL DEFAULT 'actif'
    CHECK (statut IN ('actif', 'archive')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_projet, id_section)
);

-- ===================================================================================================================
-- 2. NŒUDS ÉCRANS / ROUTES DU PLAN DU SITE : `"2M_sitemap_noeuds"`
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_sitemap_noeuds" (
  id_projet text NOT NULL
    REFERENCES "2M_projets_hotes"(id_projet) ON UPDATE CASCADE ON DELETE RESTRICT,
  code_ecran text NOT NULL
    CHECK (code_ecran ~ '^[a-z0-9][a-z0-9_.:/-]{1,95}$'),
  route_ecran text NOT NULL
    CHECK (length(trim(route_ecran)) >= 1),
  libelle text NOT NULL
    CHECK (length(trim(libelle)) >= 1),
  description text NOT NULL DEFAULT '',
  ecran_parent text,
  id_2iam_ecran text
    CHECK (id_2iam_ecran IS NULL OR id_2iam_ecran ~ '^[A-Z0-9]{2}[A-Z0-9]{3}[0-9]{2,10}(END|AND[A-Za-z0-9_]+)$'),
  cle_pivot text,
  est_point_entree boolean NOT NULL DEFAULT false,
  est_accessible_direct boolean NOT NULL DEFAULT true,
  prerequis_ecrans text[] NOT NULL DEFAULT ARRAY[]::text[],
  meta_json jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(meta_json) = 'object'),
  statut text NOT NULL DEFAULT 'actif'
    CHECK (statut IN ('actif', 'archive')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_projet, code_ecran),
  FOREIGN KEY (id_projet, ecran_parent)
    REFERENCES "2M_sitemap_noeuds"(id_projet, code_ecran) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT "2M_CHK_sitemap_no_self_parent"
    CHECK (ecran_parent IS NULL OR ecran_parent <> code_ecran)
);

-- ===================================================================================================================
-- 3. LIENS DIRIGÉS DE NAVIGATION DU PLAN DU SITE : `"2M_sitemap_liens"`
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_sitemap_liens" (
  id_projet text NOT NULL,
  id_lien text NOT NULL
    CHECK (length(trim(id_lien)) >= 2),
  ecran_source text NOT NULL,
  ecran_cible text NOT NULL,
  libelle text NOT NULL DEFAULT '',
  type_lien text NOT NULL DEFAULT 'navigation'
    CHECK (type_lien IN ('navigation', 'action_back', 'onglet', 'modale', 'retour')),
  id_2iam_declencheur text
    CHECK (id_2iam_declencheur IS NULL OR id_2iam_declencheur ~ '^[A-Z0-9]{2}[A-Z0-9]{3}[0-9]{2,10}(END|AND[A-Za-z0-9_]+)$'),
  incidence_back boolean NOT NULL DEFAULT false,
  prerequis_ecrans text[] NOT NULL DEFAULT ARRAY[]::text[],
  poids integer NOT NULL DEFAULT 1
    CHECK (poids >= 1),
  actif boolean NOT NULL DEFAULT true,
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_projet, id_lien),
  FOREIGN KEY (id_projet, ecran_source)
    REFERENCES "2M_sitemap_noeuds"(id_projet, code_ecran) ON UPDATE CASCADE ON DELETE CASCADE,
  FOREIGN KEY (id_projet, ecran_cible)
    REFERENCES "2M_sitemap_noeuds"(id_projet, code_ecran) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT "2M_UNQ_sitemap_lien_decl"
    UNIQUE (id_projet, ecran_source, ecran_cible, id_2iam_declencheur)
);

-- ===================================================================================================================
-- 4. CONTRÔLES POSITIONNÉS DES ÉCRANS ANNOTÉS : `"2M_ecrans_elements"`
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_ecrans_elements" (
  id_projet text NOT NULL,
  code_ecran text NOT NULL,
  id_2iam text NOT NULL
    CHECK (id_2iam ~ '^[A-Z0-9]{2}[A-Z0-9]{3}[0-9]{2,10}(END|AND[A-Za-z0-9_]+)$'),
  type_controle text NOT NULL
    CHECK (type_controle IN ('bouton', 'input', 'liste', 'checkbox', 'lien', 'onglet', 'formulaire', 'table_grille', 'zone_affichage', 'statut_retour')),
  libelle text NOT NULL
    CHECK (length(trim(libelle)) >= 1),
  zone text NOT NULL DEFAULT 'principal'
    CHECK (length(trim(zone)) >= 1),
  ligne integer NOT NULL DEFAULT 1
    CHECK (ligne >= 1),
  colonne integer NOT NULL DEFAULT 1
    CHECK (colonne >= 1),
  ordre integer NOT NULL DEFAULT 0
    CHECK (ordre >= 0),
  est_visible boolean NOT NULL DEFAULT true,
  est_actif boolean NOT NULL DEFAULT true,
  est_obligatoire boolean NOT NULL DEFAULT false,
  incidence_back boolean NOT NULL DEFAULT false,
  prerequis_ecrans text[] NOT NULL DEFAULT ARRAY[]::text[],
  etat_initial jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(etat_initial) = 'object'),
  id_capture_reference text,
  ecran_arrivee text,
  id_statut_retour text
    CHECK (id_statut_retour IS NULL OR id_statut_retour ~ '^[A-Z0-9]{2}[A-Z0-9]{3}[0-9]{2,10}(END|AND[A-Za-z0-9_]+)$'),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_projet, code_ecran, id_2iam),
  FOREIGN KEY (id_projet, code_ecran)
    REFERENCES "2M_sitemap_noeuds"(id_projet, code_ecran) ON UPDATE CASCADE ON DELETE CASCADE
);

-- ===================================================================================================================
-- 5. INDEX COUVRANTS `"2M_IDX_*"`
-- ===================================================================================================================
CREATE INDEX IF NOT EXISTS "2M_IDX_doc_sections_doc"
  ON "2M_DOC_sections_ia" (id_projet, doc_source, ordre);

CREATE INDEX IF NOT EXISTS "2M_IDX_doc_sections_pivots"
  ON "2M_DOC_sections_ia" USING gin (cles_pivots);

CREATE INDEX IF NOT EXISTS "2M_IDX_sitemap_noeuds_route"
  ON "2M_sitemap_noeuds" (id_projet, route_ecran);

CREATE INDEX IF NOT EXISTS "2M_IDX_sitemap_noeuds_id2iam"
  ON "2M_sitemap_noeuds" (id_projet, id_2iam_ecran)
  WHERE id_2iam_ecran IS NOT NULL;

CREATE INDEX IF NOT EXISTS "2M_IDX_sitemap_liens_src"
  ON "2M_sitemap_liens" (id_projet, ecran_source)
  WHERE actif;

CREATE INDEX IF NOT EXISTS "2M_IDX_sitemap_liens_cible"
  ON "2M_sitemap_liens" (id_projet, ecran_cible)
  WHERE actif;

CREATE INDEX IF NOT EXISTS "2M_IDX_ecrans_elements_ecran"
  ON "2M_ecrans_elements" (id_projet, code_ecran, zone, ligne, colonne, ordre);

CREATE INDEX IF NOT EXISTS "2M_IDX_ecrans_elements_id2iam"
  ON "2M_ecrans_elements" (id_projet, id_2iam);
