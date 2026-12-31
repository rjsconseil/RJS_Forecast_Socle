// 2M9 — PROTOCOLE (Partie II · Versant 2 complet : Contrats Amont, Preuve 100 % ISO & Exécution O(1)).
// Regroupe 100 % des échanges amont passerelle hôte (`2M_ihm_captures`, prise `2M_EXT_0_captures`, plug `2M_EXT_R_capturerIhm`),
// le hot path O(1) (`2M_EXT_4_surface_execution`), la couverture ISO (`2M_EXT_5_couverture_iso`, 2-RTT), le verrou production
// `protocole.iso_strict`, et l'exécution unitaire ou guidée à la volée (sans stocker de catalogue de Modes côté protocole).
export const _2M_PROTOCOLE = Object.freeze({
  code: '2M9',
  id: 'protocole',
  part: 'protocole2iam',
  label: { en: 'Upstream Protocol, ISO Proof & O(1) Execution', fr: 'Protocole Amont, Preuve ISO & Exécution O(1)' },
  purpose: {
    en: 'Complete Side 2 (machine action upstream of host gateway): capture contracts, 100% ISO verification, O(1) execution surface and on-the-fly flows.',
    fr: 'Versant 2 complet (action machine en amont de la passerelle) : contrats capturés, preuve 100 % ISO, surface O(1) et exécution unitaire ou guidée à la volée.',
  },
  requires: ['registry', 'storage', 'objects', 'calculations', 'services', 'mapping', 'cartographie'],
  scripts: { tables: '2m_protocole' },
  sockets: {
    '2M_EXT_R_capturerIhm': 'single',
  },
  // 5e prise d'admission d'étage 0 (déclarée et alimentée nativement au même endroit dans 2M9).
  buses: {
    '2M_EXT_0_captures': {
      label: { en: 'Upstream UI interaction captures', fr: 'Captures amont des interactions IHM' },
      columns: [
        ['id_projet', 'text'],
        ['id_capture', 'text'],
        ['seq_code', 'integer', 'NULL'],
        ['id_2iam', 'text', 'NULL'],
        ['ecran', 'text', 'NULL'],
        ['methode', 'text'],
        ['cible_amont', 'text'],
        ['requete_json', 'jsonb', "'{}'::jsonb"],
        ['reponse_json', 'jsonb', "'{}'::jsonb"],
        ['statut_sortie', 'integer', '200'],
        ['horodate', 'timestamptz', 'now()'],
      ],
    },
  },
  feeds: {
    '2M_EXT_0_captures': {
      sql: `SELECT c.id_projet, c.id_capture, coalesce(c.seq_code, sm.seq_code) AS seq_code,
  coalesce(c.id_2iam, sm.id_2iam) AS id_2iam, c.ecran, c.methode, c.cible_amont,
  c.requete_json, c.reponse_json, c.statut_sortie, c.horodate
FROM "2M_ihm_captures" c
LEFT JOIN "2M_seq_mapping" sm
  ON sm.id_projet = c.id_projet
 AND ((c.id_2iam IS NOT NULL AND sm.id_2iam = c.id_2iam) OR (c.id_2iam IS NULL AND c.seq_code IS NOT NULL AND sm.seq_code = c.seq_code))`,
    },
  },
  lists: {
    parcours_type: {
      values: {
        libre: { label: { en: 'Single direct action', fr: 'Interaction unitaire directe' }, groups: ['execution'], initial: true, terminal: false },
        guide: { label: { en: 'On-the-fly guided flow', fr: 'Parcours guidé à la volée' }, groups: ['execution'], initial: false, terminal: false },
      },
    },
  },
  settings: {
    'protocole.iso_strict': {
      type: 'boolean',
      defaultValue: false,
      label: { en: 'Strict 100% ISO enforcement', fr: 'Verrou strict 100 % ISO en exécution' },
      purpose: {
        en: 'When true, Class B upstream execution refuses any control not yet proven 100% ISO.',
        fr: 'Activé (true) : interdit en exécution Classe B tout contrôle non encore prouvé 100 % ISO.',
      },
    },
    'protocole.cible_hote': {
      type: 'text',
      defaultValue: '',
      label: { en: 'Default host target', fr: 'Cible hôte par défaut' },
      purpose: {
        en: 'Optional opaque host target identifier forwarded to the upstream translator for this project.',
        fr: 'Identifiant opaque optionnel de cible hôte transmis au traducteur amont pour ce projet.',
      },
    },
  },
  pistons: [
    '2M_EXT_4_surface_execution',
    '2M_EXT_5_couverture_iso',
  ],
  readings: {
    couvertureIso: { piston: '2M_EXT_5_couverture_iso', position: 4, onDemand: true },
  },
  levers: {
    '2M_EXT_L_enregistrerCapture': {
      method: 'POST',
      path: '/protocole/projets/:idProjet/captures',
      label: { en: 'Register upstream interaction capture/contract', fr: 'Enregistrer une capture / contrat d’interaction amont' },
    },
    '2M_EXT_L_listerCaptures': {
      method: 'GET',
      path: '/protocole/projets/:idProjet/captures',
      label: { en: 'List upstream interaction captures', fr: 'Lister les captures d’interactions amont' },
    },
    '2M_EXT_L_capturerInteraction': {
      method: 'POST',
      path: '/protocole/projets/:idProjet/captures/simuler',
      label: { en: 'Capture UI interaction upstream of host gateway', fr: 'Capturer une interaction IHM en amont de la passerelle' },
    },
    '2M_EXT_L_verifierIso': {
      method: 'POST',
      path: '/protocole/projets/:idProjet/captures/:idCapture/verifier-iso',
      label: { en: 'Replay via 2IAM upstream and prove 100% ISO equivalence', fr: 'Rejouer via 2IAM en amont et prouver le 100 % ISO' },
    },
    '2M_EXT_L_executerCampagneIso': {
      method: 'POST',
      path: '/protocole/projets/:idProjet/captures/campagne-iso',
      label: { en: 'Run a full ISO capture & replay verification campaign', fr: 'Exécuter une campagne complète de capture & vérification ISO' },
    },
    '2M_EXT_L_executerInteraction': {
      method: 'POST',
      path: '/protocole/projets/:idProjet/executer',
      label: { en: 'Execute a single protocol interaction in O(1) upstream of host gateway', fr: 'Exécuter une interaction protocole en O(1) en amont de la passerelle' },
    },
    '2M_EXT_L_executerParcours': {
      method: 'POST',
      path: '/protocole/projets/:idProjet/parcours/executer',
      label: { en: 'Execute an on-the-fly guided flow with recovery branches', fr: 'Exécuter un parcours guidé à la volée avec branches de reprise' },
    },
    '2M_EXT_L_mesurerCouvertureIso': {
      method: 'GET',
      path: '/protocole/projets/:idProjet/couverture-iso',
      label: { en: 'Measure 100% ISO certification coverage (2-RTT stage 5)', fr: 'Mesurer la couverture de certification 100 % ISO (2-RTT étage 5)' },
    },
  },
  messages: {
    'protocole.captureNotFound': { en: 'Capture “{idCapture}” not found in project “{idProjet}”.', fr: 'Capture « {idCapture} » introuvable dans le projet « {idProjet} ».' },
    'protocole.transportRequired': { en: 'An upstream gateway transport (2M_EXT_T_host or transportAmont) is required.', fr: 'Un transport amont passerelle (2M_EXT_T_host ou transportAmont) est requis.' },
    'protocole.simulatorRequired': { en: 'Provide a UI capture simulator (2M_EXT_R_capturerIhm, simulateurIhm or echangeIhm).', fr: 'Fournir un simulateur de capture IHM (2M_EXT_R_capturerIhm, simulateurIhm ou echangeIhm).' },
    'protocole.idInvalid': { en: 'Invalid self-delimited 2IAM identifier: {id2iam}.', fr: 'Identifiant 2IAM auto-délimité invalide : {id2iam}.' },
    'protocole.controlInactive': { en: 'Control “{id2iam}” ({libelle}) is inactive (readable only, action forbidden).', fr: 'Le contrôle « {id2iam} » ({libelle}) est inactif (état lisible uniquement, action interdite).' },
    'protocole.prerequisitesMissing': { en: 'Sequential prerequisite screens missing before acting on “{id2iam}”.', fr: 'Écrans prérequis séquentiels manquants avant d’actionner « {id2iam} ».' },
    'protocole.sentinelNotActionable': { en: 'Sentinel 0 cannot be executed.', fr: 'La sentinelle 0 ne peut pas être actionnée.' },
    'protocole.archivedNotActionable': { en: 'Archived sequence {seqCode} ({id2iam}) cannot be executed.', fr: 'La séquence archivée {seqCode} ({id2iam}) ne peut pas être actionnée.' },
    'protocole.upstreamTargetMissing': { en: 'No upstream gateway target declared for “{id2iam}”.', fr: 'Aucune cible passerelle amont déclarée pour « {id2iam} ».' },
    'protocole.isoRequired': { en: 'Strict ISO mode is enabled: control “{id2iam}” ({seqCode}) is not yet proven 100% ISO.', fr: 'Mode ISO strict actif : le contrôle « {id2iam} » ({seqCode}) n’est pas encore prouvé 100 % ISO.' },
    'protocole.emptyFlow': { en: 'Guided flow must contain at least one step.', fr: 'Un parcours guidé doit contenir au moins une étape.' },
    'protocole.unknownBranch': { en: 'Branch target “{cible}” not found from step “{idEtape}”.', fr: 'Cible de branche « {cible} » introuvable depuis l’étape « {idEtape} ».' },
  },
});
