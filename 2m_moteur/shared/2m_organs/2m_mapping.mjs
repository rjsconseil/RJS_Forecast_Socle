// 2M6 — MAPPING (Partie II · Orientée 2IAM) : socle normatif 0..N, couple id2IAM/numSeq, Codage par Exception,
// pistons DAG étages 1..2, lecture 2-RTT `elementsComplets` et prise de projection O(1).
export const _2M_MAPPING = Object.freeze({
  code: '2M6',
  id: 'mapping',
  part: 'protocole2iam',
  label: { en: 'Mapping & Indirection', fr: 'Mapping & Indirection' },
  purpose: {
    en: 'Normative lifecycle of sequence indirection (0..N), de facto property contracts, pivot links, 2-RTT element reading and O(1) projection plug.',
    fr: 'Socle normatif d’indirection de séquence (0..N), contrats de propriétés de facto, liens pivots, lecture 2-RTT et prise projection O(1).',
  },
  requires: ['registry', 'storage', 'objects', 'calculations'],
  scripts: { tables: '2m_mapping', functions: '2m_mapping_fonctions' },
  sockets: {
    '2M_EXT_P_projection': 'single',
  },
  // 4 prises d'admission d'étage 0 du cœur normatif (alimentées nativement par les tables 2M_* ou substituées par l'hôte).
  buses: {
    '2M_EXT_0_seq_mapping': {
      label: { en: 'Sequence indirection mapping (0..N)', fr: 'Table d’indirection de séquence (0..N)' },
      columns: [
        ['id_projet', 'text'],
        ['seq_code', 'integer'],
        ['id_2iam', 'text'],
        ['fichier_source', 'text', 'NULL'],
        ['statut', 'text', "'actif'"],
      ],
    },
    '2M_EXT_0_pivots': {
      label: { en: '3D Pivot keys registry', fr: 'Registre des clés pivots 3D' },
      columns: [
        ['id_projet', 'text'],
        ['cle_pivot', 'text'],
        ['code_element', 'text', 'NULL'],
        ['onglet_xlsx', 'text', 'NULL'],
        ['nature', 'text', "'objet'"],
        ['nom_objet', 'text'],
        ['fichier_source', 'text', 'NULL'],
        ['doc_archi_ref', 'text', 'NULL'],
        ['statut', 'text', "'actif'"],
      ],
    },
    '2M_EXT_0_elements': {
      label: { en: 'Typed elements detail', fr: 'Détail des éléments typés' },
      columns: [
        ['id_projet', 'text'],
        ['id_2iam', 'text'],
        ['seq_code', 'integer', 'NULL'],
        ['espace_2iam', 'text'],
        ['trigramme', 'text'],
        ['type_element', 'text'],
        ['localisation_archi', 'text', "'GLOBAL'"],
        ['attribut_attache', 'text', 'NULL'],
        ['id_contrat', 'text', 'NULL'],
        ['proprietes_element', 'jsonb', "'{}'::jsonb"],
        ['exceptions_acceptees', 'jsonb', "'{}'::jsonb"],
        ['motif_exceptions', 'text', 'NULL'],
        ['statut_element', 'text', "'actif'"],
      ],
    },
    '2M_EXT_0_contrats': {
      label: { en: 'De facto property contracts', fr: 'Contrats de propriétés de facto' },
      columns: [
        ['id_contrat', 'text'],
        ['type_element', 'text'],
        ['localisation_archi', 'text', "'GLOBAL'"],
        ['version_contrat', 'text', "'1.0'"],
        ['proprietes_defacto', 'jsonb', "'{}'::jsonb"],
        ['cles_obligatoires', 'text[]', 'ARRAY[]::text[]'],
        ['cles_surchargeables', 'text[]', 'ARRAY[]::text[]'],
        ['actif', 'boolean', 'true'],
      ],
    },
  },
  // Alimentations natives des 4 prises étage 0 (remplacées automatiquement si un hôte branche ses propres tables).
  feeds: {
    '2M_EXT_0_seq_mapping': {
      sql: 'SELECT s.id_projet, s.seq_code, s.id_2iam, s.fichier_source, s.statut FROM "2M_seq_mapping" s',
    },
    '2M_EXT_0_pivots': {
      sql: 'SELECT p.id_projet, p.cle_pivot, p.code_element, p.onglet_xlsx, p.nature, p.nom_objet, p.fichier_source, p.doc_archi_ref, p.statut FROM "2M_pivots_registre" p',
    },
    '2M_EXT_0_elements': {
      sql: `SELECT d.id_projet, d.id_2iam, sm.seq_code, d.espace_2iam, d.trigramme, d.type_element,
  d.localisation_archi, nullif(d.attribut_attache, '') AS attribut_attache, d.id_contrat,
  d.proprietes_element, d.exceptions_acceptees, nullif(d.motif_exceptions, '') AS motif_exceptions, d.statut_element
FROM "2M_elements_detail" d
LEFT JOIN "2M_seq_mapping" sm ON sm.id_projet = d.id_projet AND sm.id_2iam = d.id_2iam`,
    },
    '2M_EXT_0_contrats': {
      sql: 'SELECT c.id_contrat, c.type_element, c.localisation_archi, c.version_contrat, c.proprietes_defacto, c.cles_obligatoires, c.cles_surchargeables, c.actif FROM "2M_contrats_proprietes" c',
    },
  },
  lists: {
    seq_statut: {
      values: {
        sentinelle: { label: { en: 'Sentinel (0)', fr: 'Sentinelle (0)' }, groups: ['systeme'], initial: true, terminal: true },
        actif: { label: { en: 'Active', fr: 'Actif' }, groups: ['vivant'], initial: true, terminal: false },
        archive: { label: { en: 'Archived (tombstone)', fr: 'Archivé (tombstone)' }, groups: ['clos'], initial: false, terminal: true },
      },
      transitions: {
        actif: ['archive'],
      },
    },
    element_statut: {
      values: {
        actif: { label: { en: 'Active', fr: 'Actif' }, groups: ['vivant'], initial: true, terminal: false },
        deprecie: { label: { en: 'Deprecated', fr: 'Déprécié' }, groups: ['vivant'], initial: false, terminal: false },
        archive: { label: { en: 'Archived', fr: 'Archivé' }, groups: ['clos'], initial: false, terminal: true },
      },
      transitions: {
        actif: ['deprecie', 'archive'],
        deprecie: ['actif', 'archive'],
      },
    },
  },
  filters: {
    '2M_FUNC_est_seq_vivant': ['seq_statut', 'vivant'],
    '2M_FUNC_est_element_vivant': ['element_statut', 'vivant'],
  },
  pistons: [
    '2M_EXT_1_table_transcodage',
    '2M_EXT_1_contrats_resolus',
    '2M_EXT_2_elements_complets',
  ],
  readings: {
    elementsComplets: { piston: '2M_EXT_2_elements_complets', position: 1, onDemand: true },
  },
  levers: {
    '2M_EXT_L_creerProjet': {
      method: 'POST',
      path: '/mapping/projets',
      label: { en: 'Register host project', fr: 'Enregistrer un projet hôte' },
    },
    '2M_EXT_L_allouerSeq': {
      method: 'POST',
      path: '/mapping/projets/:idProjet/sequences',
      label: { en: 'Allocate sequence indirection (1..N)', fr: 'Allouer une séquence d’indirection (1..N)' },
    },
    '2M_EXT_L_archiverSeq': {
      method: 'POST',
      path: '/mapping/projets/:idProjet/sequences/:seqCode/archiver',
      label: { en: 'Archive sequence tombstone', fr: 'Archiver une séquence (tombstone)' },
    },
    '2M_EXT_L_resoudreElement': {
      method: 'GET',
      path: '/mapping/projets/:idProjet/resoudre/:cle',
      label: { en: 'Resolve element by id_2iam or numSeq', fr: 'Résoudre un élément par id_2iam ou numSeq' },
    },
    '2M_EXT_L_listerElementsComplets': {
      method: 'GET',
      path: '/mapping/projets/:idProjet/elements',
      label: { en: 'List complete elements (2-RTT)', fr: 'Lister les éléments complets (2-RTT)' },
    },
    '2M_EXT_L_checksumSeq': {
      method: 'GET',
      path: '/mapping/projets/:idProjet/checksum',
      label: { en: 'Compute Σ(seq) invariance checksum', fr: 'Calculer l’empreinte d’invariance Σ(seq)' },
    },
    '2M_EXT_L_construireProjection': {
      method: 'GET',
      path: '/mapping/projets/:idProjet/projection',
      label: { en: 'Build O(1) contiguous entries[0..N] projection', fr: 'Construire la projection RAM O(1) entries[0..N]' },
    },
  },
  messages: {
    'mapping.idInvalid': { en: 'Invalid self-delimited 2IAM identifier: {id2iam}.', fr: 'Identifiant 2IAM auto-délimité invalide : {id2iam}.' },
    'mapping.projectNotFound': { en: 'Unknown host project: {idProjet}.', fr: 'Projet hôte introuvable : {idProjet}.' },
    'mapping.elementNotFound': { en: 'No mapping entry found for “{cle}” in project “{idProjet}”.', fr: 'Aucune entrée trouvée pour « {cle} » dans le projet « {idProjet} ».' },
    'mapping.ruleViolation': { en: '2IAM normative rule rejected the operation: {reason}', fr: 'Règle normative 2IAM violée : {reason}' },
    'mapping.conflict': { en: 'Uniqueness conflict in 2IAM registry: {reason}', fr: 'Conflit d’unicité dans le registre 2IAM : {reason}' },
    'mapping.referenceMissing': { en: 'Referenced 2IAM record does not exist: {reason}', fr: 'Enregistrement 2IAM référencé introuvable : {reason}' },
  },
});
