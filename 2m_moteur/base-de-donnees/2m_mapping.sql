-- MOTEUR 2IAM (2M6) — Socle de données normatif (Partie II · Orientée 2IAM minimale).
-- 7 tables persistantes multi-projets (`keeps_data = true`), index couvrants `"2M_IDX_*"` et amorçage neutre des types d'éléments.
-- 100 % agnostique de tout projet hôte : aucun vocabulaire métier spécifique n'est embarqué ici.

-- ===================================================================================================================
-- 1. PROJETS HÔTES & COMPTEUR MONOTONE PAR PROJET (`prochain_seq`, non recyclable)
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_projets_hotes" (
  id_projet text PRIMARY KEY
    CHECK (id_projet ~ '^[a-z0-9][a-z0-9_-]{1,62}$'),
  nom_projet text NOT NULL
    CHECK (length(trim(nom_projet)) >= 1),
  description text NOT NULL DEFAULT '',
  mode_attribut text NOT NULL DEFAULT 'sequence'
    CHECK (mode_attribut IN ('sequence', 'id_complet')),
  prochain_seq integer NOT NULL DEFAULT 1
    CHECK (prochain_seq >= 1),
  statut text NOT NULL DEFAULT 'actif'
    CHECK (statut IN ('actif', 'archive')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now()
);

-- ===================================================================================================================
-- 2. TABLE D'INDIRECTION `0..N` NON RECYCLABLE (TOMBSTONE) : `"2M_seq_mapping"`
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_seq_mapping" (
  id_projet text NOT NULL
    REFERENCES "2M_projets_hotes"(id_projet) ON UPDATE CASCADE ON DELETE RESTRICT,
  seq_code integer NOT NULL
    CHECK (seq_code >= 0),
  id_2iam text NOT NULL,
  fichier_source text,
  statut text NOT NULL DEFAULT 'actif'
    CHECK (statut IN ('sentinelle', 'actif', 'archive')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now(),
  archive_le timestamptz,
  PRIMARY KEY (id_projet, seq_code),
  CONSTRAINT "2M_UNQ_seq_mapping_id" UNIQUE (id_projet, id_2iam),
  CONSTRAINT "2M_CHK_seq_sentinelle" CHECK (
    (seq_code = 0 AND statut = 'sentinelle' AND id_2iam = 'SENTINELLE_0')
    OR (seq_code >= 1 AND statut IN ('actif', 'archive') AND id_2iam ~ '^[A-Z0-9]{2}[A-Z0-9]{3}[0-9]{2,10}(END|AND[A-Za-z0-9_]+)$')
  ),
  CONSTRAINT "2M_CHK_seq_archive_date" CHECK (
    (statut = 'archive' AND archive_le IS NOT NULL)
    OR (statut <> 'archive' AND archive_le IS NULL)
  )
);

-- ===================================================================================================================
-- 3. RÉFÉRENTIEL CANONIQUE DES TYPES D'ÉLÉMENTS ADRESSABLES : `"2M_types_elements"`
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_types_elements" (
  type_element text PRIMARY KEY
    CHECK (type_element ~ '^[a-z][a-z0-9_]{1,62}$'),
  famille_type text NOT NULL
    CHECK (famille_type IN ('ui', 'navigation', 'service', 'passerelle', 'stockage', 'calcul', 'variable', 'module', 'autre')),
  espaces_autorises text[] NOT NULL DEFAULT ARRAY['N3', 'N2']::text[]
    CHECK (cardinality(espaces_autorises) >= 1),
  libelle text NOT NULL,
  description text NOT NULL DEFAULT '',
  porte_attribut_code boolean NOT NULL DEFAULT true,
  incidence_back_defaut boolean NOT NULL DEFAULT false,
  statut text NOT NULL DEFAULT 'actif'
    CHECK (statut IN ('actif', 'deprecie', 'archive')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now()
);

-- ===================================================================================================================
-- 4. CONTRATS STRICTS DE PROPRIÉTÉS INTRINSÈQUES (STANDARD DE FACTO & CODAGE PAR EXCEPTION)
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_contrats_proprietes" (
  id_contrat text PRIMARY KEY
    CHECK (id_contrat ~ '^CTR_[A-Za-z0-9_]{3,80}$'),
  type_element text NOT NULL
    REFERENCES "2M_types_elements"(type_element) ON UPDATE CASCADE ON DELETE RESTRICT,
  localisation_archi text NOT NULL
    CHECK (length(trim(localisation_archi)) >= 2),
  version_contrat text NOT NULL DEFAULT '1.0'
    CHECK (version_contrat ~ '^[0-9]+\.[0-9]+(\.[0-9]+)?$'),
  proprietes_defacto jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(proprietes_defacto) = 'object'),
  cles_obligatoires text[] NOT NULL DEFAULT ARRAY[]::text[],
  cles_surchargeables text[] NOT NULL DEFAULT ARRAY[]::text[],
  description text NOT NULL DEFAULT '',
  actif boolean NOT NULL DEFAULT true,
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "2M_UNQ_contrat_type_loc_ver" UNIQUE (type_element, localisation_archi, version_contrat)
);

-- ===================================================================================================================
-- 5. REGISTRE PERSISTANT DES CLÉS PIVOTS 3D : `"2M_pivots_registre"`
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_pivots_registre" (
  id_projet text NOT NULL
    REFERENCES "2M_projets_hotes"(id_projet) ON UPDATE CASCADE ON DELETE RESTRICT,
  cle_pivot text NOT NULL
    CHECK (cle_pivot ~ '^[A-Z0-9]{2,6}-[A-Z0-9]{2,6}-[0-9]{3,}$'),
  code_element text NOT NULL
    CHECK (code_element ~ '^[A-Z0-9]{2,16}$'),
  onglet_xlsx text NOT NULL
    CHECK (length(trim(onglet_xlsx)) >= 2),
  nature text NOT NULL
    CHECK (length(trim(nature)) >= 2),
  nom_objet text NOT NULL
    CHECK (length(trim(nom_objet)) >= 1),
  fichier_source text NOT NULL
    CHECK (length(trim(fichier_source)) >= 2),
  doc_archi_ref text NOT NULL DEFAULT '',
  statut text NOT NULL DEFAULT 'actif'
    CHECK (statut IN ('actif', 'archive')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_projet, cle_pivot),
  CONSTRAINT "2M_UNQ_pivot_objet" UNIQUE (id_projet, onglet_xlsx, nature, nom_objet, fichier_source)
);

-- ===================================================================================================================
-- 6. TABLE 2 — DÉTAIL TYPÉ PAR `id_2iam`, ATTRIBUT ATTACHÉ, PROPRIÉTÉS INTRINSÈQUES & EXCEPTIONS
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_elements_detail" (
  id_projet text NOT NULL
    REFERENCES "2M_projets_hotes"(id_projet) ON UPDATE CASCADE ON DELETE RESTRICT,
  id_2iam text NOT NULL
    CHECK (id_2iam ~ '^[A-Z0-9]{2}[A-Z0-9]{3}[0-9]{2,10}(END|AND[A-Za-z0-9_]+)$'),
  espace_2iam text NOT NULL
    CHECK (espace_2iam ~ '^[A-Z0-9]{2}$'),
  trigramme text NOT NULL
    CHECK (trigramme ~ '^[A-Z0-9]{3}$'),
  type_element text NOT NULL
    REFERENCES "2M_types_elements"(type_element) ON UPDATE CASCADE ON DELETE RESTRICT,
  localisation_archi text NOT NULL DEFAULT 'GLOBAL'
    CHECK (length(trim(localisation_archi)) >= 2),
  attribut_attache text NOT NULL DEFAULT '',
  id_contrat text
    REFERENCES "2M_contrats_proprietes"(id_contrat) ON UPDATE CASCADE ON DELETE RESTRICT,
  proprietes_element jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(proprietes_element) = 'object'),
  exceptions_acceptees jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(exceptions_acceptees) = 'object'),
  motif_exceptions text NOT NULL DEFAULT '',
  schema_proprietes_ver text NOT NULL DEFAULT '1.0',
  statut_element text NOT NULL DEFAULT 'actif'
    CHECK (statut_element IN ('actif', 'deprecie', 'archive')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_projet, id_2iam),
  CONSTRAINT "2M_CHK_coherence_prefixe_id"
    CHECK (left(id_2iam, 2) = espace_2iam AND substr(id_2iam, 3, 3) = trigramme),
  CONSTRAINT "2M_CHK_exception_motivee"
    CHECK (exceptions_acceptees = '{}'::jsonb OR length(trim(motif_exceptions)) >= 8)
);

-- ===================================================================================================================
-- 7. TABLE 1 — MAPPING D'APPARTENANCE `1:N` CLÉ PIVOT 3D ↔ ID 2IAM : `"2M_mapping_pivots"`
-- ===================================================================================================================
CREATE TABLE IF NOT EXISTS "2M_mapping_pivots" (
  id_projet text NOT NULL,
  cle_pivot text NOT NULL,
  id_2iam text NOT NULL,
  relation_type text NOT NULL DEFAULT 'contient_element'
    CHECK (relation_type IN ('contient_element', 'pilote_action', 'expose_route', 'stocke_table', 'reference_doc')),
  onglet_xlsx text NOT NULL
    CHECK (length(trim(onglet_xlsx)) >= 2),
  fichier_source text NOT NULL
    CHECK (length(trim(fichier_source)) >= 2),
  doc_archi_ref text NOT NULL DEFAULT '',
  statut_sync text NOT NULL DEFAULT 'valide'
    CHECK (statut_sync IN ('valide', 'a_verifier', 'archive')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_projet, cle_pivot, id_2iam),
  FOREIGN KEY (id_projet, cle_pivot)
    REFERENCES "2M_pivots_registre"(id_projet, cle_pivot) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (id_projet, id_2iam)
    REFERENCES "2M_elements_detail"(id_projet, id_2iam) ON UPDATE CASCADE ON DELETE CASCADE
);

-- ===================================================================================================================
-- 8. INDEX COUVRANTS `"2M_IDX_*"`
-- ===================================================================================================================
CREATE INDEX IF NOT EXISTS "2M_IDX_seq_mapping_statut"
  ON "2M_seq_mapping" (id_projet, statut, seq_code);

CREATE INDEX IF NOT EXISTS "2M_IDX_seq_mapping_fichier"
  ON "2M_seq_mapping" (id_projet, fichier_source)
  WHERE fichier_source IS NOT NULL;

CREATE INDEX IF NOT EXISTS "2M_IDX_contrats_type_loc"
  ON "2M_contrats_proprietes" (type_element, localisation_archi)
  WHERE actif;

CREATE INDEX IF NOT EXISTS "2M_IDX_pivots_onglet"
  ON "2M_pivots_registre" (id_projet, onglet_xlsx, code_element);

CREATE INDEX IF NOT EXISTS "2M_IDX_pivots_fichier"
  ON "2M_pivots_registre" (id_projet, fichier_source);

CREATE INDEX IF NOT EXISTS "2M_IDX_elements_type_loc"
  ON "2M_elements_detail" (id_projet, type_element, localisation_archi);

CREATE INDEX IF NOT EXISTS "2M_IDX_elements_espace_tri"
  ON "2M_elements_detail" (id_projet, espace_2iam, trigramme);

CREATE INDEX IF NOT EXISTS "2M_IDX_elements_exceptions"
  ON "2M_elements_detail" (id_projet, type_element, id_2iam)
  WHERE exceptions_acceptees <> '{}'::jsonb;

CREATE INDEX IF NOT EXISTS "2M_IDX_mapping_id2iam"
  ON "2M_mapping_pivots" (id_projet, id_2iam);

CREATE INDEX IF NOT EXISTS "2M_IDX_mapping_statut"
  ON "2M_mapping_pivots" (id_projet, statut_sync, onglet_xlsx);

-- ===================================================================================================================
-- 9. AMORÇAGE IDEMPOTENT DES TYPES CANONIQUES NEUTRES (19 TYPES AGNOSTIQUES) & CONTRATS DE BASE GLOBAL (v0.1)
-- ===================================================================================================================
INSERT INTO "2M_types_elements"
  (type_element, famille_type, espaces_autorises, libelle, description, porte_attribut_code, incidence_back_defaut)
VALUES
  ('ecran',                 'ui',         ARRAY['N3'],       'Écran / Vue applicative',    'Vue complète routée dans une application cliente.', true,  false),
  ('bouton_navigation',     'navigation', ARRAY['N3'],       'Bouton de navigation pure',  'Déclenche un changement de vue sans effet côté serveur.', true,  false),
  ('lien_navigation',       'navigation', ARRAY['N3'],       'Lien de navigation pure',    'Lien ou fil d''Ariane vers un autre écran sans effet serveur.', true,  false),
  ('onglet',                'navigation', ARRAY['N3'],       'Onglet de section',          'Commutateur d''onglet interne à un écran.', true,  false),
  ('bouton_action_back',    'ui',         ARRAY['N3'],       'Bouton d''action serveur',   'Action déclenchant un traitement ou une écriture via la passerelle hôte.', true,  true),
  ('formulaire',            'ui',         ARRAY['N3'],       'Formulaire structuré',       'Bloc de saisie validé soumettant une commande vers un service.', true,  true),
  ('champ_saisie',          'ui',         ARRAY['N3'],       'Champ de saisie',            'Contrôle élémentaire (input, select, case à cocher) d''un formulaire.', true,  false),
  ('liste_selection',       'ui',         ARRAY['N3'],       'Liste de sélection',         'Sélecteur déroulant ou liste d''options normées.', true,  false),
  ('case_a_cocher',         'ui',         ARRAY['N3'],       'Case à cocher / Interrupteur','Contrôle booléen activable ou inactif selon le contexte.', true,  false),
  ('zone_affichage',        'ui',         ARRAY['N3'],       'Zone d''affichage / Indicateur','Zone de lecture seule présentant une valeur calculée.', true,  false),
  ('table_grille',          'ui',         ARRAY['N3'],       'Tableau / Grille de données','Liste structurée triable ou filtrable reliée à une lecture.', true,  false),
  ('statut_retour',         'ui',         ARRAY['N3'],       'Zone de statut de retour',   'Indicateur d''état d''exécution serveur exposé au protocole.', true,  false),
  ('module_applicatif',     'module',     ARRAY['N3'],       'Module applicatif client',   'Enveloppe applicative de premier niveau de l''hôte.', true,  false),
  ('service_metier',        'service',    ARRAY['N2'],       'Service métier',             'Service serveur matérialisant une ligne de service.', true,  true),
  ('service_transverse',    'service',    ARRAY['N2'],       'Service transverse partagé', 'Service partagé consommé par d''autres services serveur.', true,  true),
  ('entree_passerelle',     'passerelle', ARRAY['N2'],       'Entrée de passerelle',       'Point d''entrée normalisé du contrat d''échange client-serveur.', true,  true),
  ('table_stockage',        'stockage',   ARRAY['N2'],       'Table de stockage',          'Table persistante d''un moteur ou d''un service serveur.', false, true),
  ('routine_calcul',        'calcul',     ARRAY['N2'],       'Routine / Vue / Trigger',    'Objet calculé, vue ou trigger de base de données.', false, true),
  ('variable_structurante', 'variable',   ARRAY['N3', 'N2'], 'Variable structurante',      'Variable portant un concept structurant d''architecture.', false, false)
ON CONFLICT (type_element) DO NOTHING;

-- Socle minimal neutre de 19 contrats de facto `GLOBAL` (version `0.1`, sans clés obligatoires bloquantes) :
-- tout contrat hôte spécialisé ou `GLOBAL` version `1.0` prend automatiquement la priorité (`version_contrat DESC`).
INSERT INTO "2M_contrats_proprietes"
  (id_contrat, type_element, localisation_archi, version_contrat, proprietes_defacto, cles_obligatoires, cles_surchargeables, description)
VALUES
  ('CTR_2M_ecran_GLOBAL_v0',                 'ecran',                 'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"expose_etat_protocole":true}'::jsonb,  ARRAY[]::text[], ARRAY['expose_etat_protocole','acces_lecture_ia'],          'Contrat neutre de base pour un écran client.'),
  ('CTR_2M_bouton_navigation_GLOBAL_v0',     'bouton_navigation',     'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"renvoie_page_arrivee":true}'::jsonb,   ARRAY[]::text[], ARRAY['confirmation_requise','autorise_ia_lecture'],        'Contrat neutre de base pour un bouton de navigation pure.'),
  ('CTR_2M_lien_navigation_GLOBAL_v0',       'lien_navigation',       'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"renvoie_page_arrivee":true}'::jsonb,   ARRAY[]::text[], ARRAY['autorise_ia_lecture'],                               'Contrat neutre de base pour un lien de navigation pure.'),
  ('CTR_2M_onglet_GLOBAL_v0',                'onglet',                'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"persiste_url":false}'::jsonb,          ARRAY[]::text[], ARRAY['persiste_url','autorise_ia_lecture'],                'Contrat neutre de base pour un onglet de section.'),
  ('CTR_2M_bouton_action_back_GLOBAL_v0',    'bouton_action_back',    'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":true,"journalise":true}'::jsonb,              ARRAY[]::text[], ARRAY['confirmation_requise','idempotence_requise'],        'Contrat neutre de base pour un bouton d''action serveur.'),
  ('CTR_2M_formulaire_GLOBAL_v0',            'formulaire',            'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":true,"validation_client":true}'::jsonb,       ARRAY[]::text[], ARRAY['validation_client','mode_edition'],                  'Contrat neutre de base pour un formulaire structuré.'),
  ('CTR_2M_champ_saisie_GLOBAL_v0',          'champ_saisie',          'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"lecture_seule":false}'::jsonb,         ARRAY[]::text[], ARRAY['obligatoire','lecture_seule'],                       'Contrat neutre de base pour un champ de saisie.'),
  ('CTR_2M_liste_selection_GLOBAL_v0',       'liste_selection',       'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"selection_multiple":false}'::jsonb,    ARRAY[]::text[], ARRAY['selection_multiple','obligatoire','lecture_seule'],  'Contrat neutre de base pour une liste de sélection.'),
  ('CTR_2M_case_a_cocher_GLOBAL_v0',         'case_a_cocher',         'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"lisible_si_inactif":true}'::jsonb,     ARRAY[]::text[], ARRAY['lecture_seule'],                                     'Contrat neutre de base pour une case à cocher.'),
  ('CTR_2M_zone_affichage_GLOBAL_v0',        'zone_affichage',        'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"lecture_seule":true}'::jsonb,          ARRAY[]::text[], ARRAY['autorise_ia_lecture'],                               'Contrat neutre de base pour une zone d''affichage.'),
  ('CTR_2M_table_grille_GLOBAL_v0',          'table_grille',          'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"pagination":true}'::jsonb,             ARRAY[]::text[], ARRAY['pagination','tri_actif','export_csv'],               'Contrat neutre de base pour un tableau ou une grille.'),
  ('CTR_2M_statut_retour_GLOBAL_v0',         'statut_retour',         'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"expose_statut_retour":true}'::jsonb,   ARRAY[]::text[], ARRAY['etats_possibles'],                                   'Contrat neutre de base pour une zone de statut de retour.'),
  ('CTR_2M_module_applicatif_GLOBAL_v0',     'module_applicatif',     'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"est_autonome":true}'::jsonb,           ARRAY[]::text[], ARRAY['est_autonome'],                                      'Contrat neutre de base pour un module applicatif client.'),
  ('CTR_2M_service_metier_GLOBAL_v0',        'service_metier',        'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":true,"unicite_ligne":true}'::jsonb,           ARRAY[]::text[], ARRAY['exige_utilisateur'],                                 'Contrat neutre de base pour un service métier serveur.'),
  ('CTR_2M_service_transverse_GLOBAL_v0',    'service_transverse',    'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":true,"lien_direct_interdit":true}'::jsonb,    ARRAY[]::text[], ARRAY['cout_ressource'],                                    'Contrat neutre de base pour un service transverse partagé.'),
  ('CTR_2M_entree_passerelle_GLOBAL_v0',     'entree_passerelle',     'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":true,"contrat_strict":true}'::jsonb,          ARRAY[]::text[], ARRAY['idempotence','revision','exige_utilisateur'],        'Contrat neutre de base pour une entrée de passerelle.'),
  ('CTR_2M_table_stockage_GLOBAL_v0',        'table_stockage',        'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":true,"persistante":true}'::jsonb,             ARRAY[]::text[], ARRAY['versionnee_moteur'],                                 'Contrat neutre de base pour une table de stockage.'),
  ('CTR_2M_routine_calcul_GLOBAL_v0',        'routine_calcul',        'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":true,"deterministe":true}'::jsonb,            ARRAY[]::text[], ARRAY['volatilite'],                                        'Contrat neutre de base pour une routine, vue ou trigger.'),
  ('CTR_2M_variable_structurante_GLOBAL_v0', 'variable_structurante', 'GLOBAL', '0.1', '{"norme_protocole":"2IAM","incidence_back":false,"portee_transverse":true}'::jsonb,      ARRAY[]::text[], ARRAY['mutabilite','portee_transverse'],                    'Contrat neutre de base pour une variable structurante.')
ON CONFLICT (id_contrat) DO NOTHING;
