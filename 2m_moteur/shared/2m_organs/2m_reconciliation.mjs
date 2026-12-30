// 2M7 — RÉCONCILIATION (Partie II · Orientée 2IAM) : seules intrusions extérieures sur le code hôte (`code hôte ↔ 2M6`).
// Porte exclusivement : parseur d'attributs configurable (`2M_EXT_R_parseurAttributs`), Shadow Workspace (+ verrou SHA-256),
// réglage de gel `reconciliation.auto_allouer`, garde preuve aller-retour bit-à-bit (`2M_EXT_G_preuveAllerRetour`) et lockfile.
// Zéro table SQL supplémentaire : opère uniquement sur le socle normatif `2M6`.
export const _2M_RECONCILIATION = Object.freeze({
  code: '2M7',
  id: 'reconciliation',
  part: 'protocole2iam',
  label: { en: 'Code Reconciliation', fr: 'Réconciliation Code' },
  purpose: {
    en: 'Sole host-code boundary of Part II: attribute parser, Shadow Workspace with SHA-256 lock, round-trip proof and deterministic lockfile.',
    fr: 'Seule frontière code hôte de la Partie II : parseur d’attributs, Shadow Workspace avec verrou SHA-256, preuve aller-retour et lockfile.',
  },
  requires: ['registry', 'storage', 'objects', 'calculations', 'mapping'],
  sockets: {
    '2M_EXT_R_parseurAttributs': 'single',
  },
  settings: {
    'reconciliation.auto_allouer': {
      type: 'boolean',
      defaultValue: true,
      label: { en: 'Auto-allocate sequences on replication', fr: 'Auto-allouer les séquences à la réplication' },
      purpose: {
        en: 'When true, new 2IAM identifiers authored in Shadow Workspace receive a sequence; when false, unknown IDs are blocked (strict freeze).',
        fr: 'Activé (true) : tout nouvel id_2iam posé dans le Shadow Workspace reçoit une séquence ; désactivé (false) : gel strict des séquences.',
      },
    },
  },
  guards: {
    '2M_EXT_G_preuveAllerRetour': {
      kind: 'reconciliation_lot',
      label: { en: 'Bit-exact round-trip proof', fr: 'Preuve aller-retour bit-à-bit' },
      purpose: {
        en: 'Verifies dehydrate(hydrate(file)) === file and Σ(seq) invariance before accepting a reconciliation batch.',
        fr: 'Vérifie dehydrater(hydrater(f)) === f et l’invariance Σ(seq) avant validation d’un lot de réconciliation.',
      },
    },
  },
  levers: {
    '2M_EXT_L_hydraterEspace': {
      method: 'POST',
      path: '/reconciliation/projets/:idProjet/hydrater',
      label: { en: 'Hydrate host workspace into Shadow Workspace (1..N → id_2iam)', fr: 'Hydrater le code hôte en Shadow Workspace (1..N → id_2iam)' },
    },
    '2M_EXT_L_repliquerVersCode': {
      method: 'POST',
      path: '/reconciliation/projets/:idProjet/repliquer',
      label: { en: 'Replicate Shadow Workspace back to host code (id_2iam → 1..N)', fr: 'Répliquer le Shadow Workspace vers le code hôte (id_2iam → 1..N)' },
    },
    '2M_EXT_L_prouverAllerRetour': {
      method: 'POST',
      path: '/reconciliation/projets/:idProjet/prouver',
      label: { en: 'Prove bit-exact round-trip & Σ(seq) invariance', fr: 'Prouver l’aller-retour bit-à-bit et l’invariance Σ(seq)' },
    },
    '2M_EXT_L_exporterLockfile': {
      method: 'GET',
      path: '/reconciliation/projets/:idProjet/lockfile',
      label: { en: 'Export deterministic 2iam-mapping.lock.json', fr: 'Exporter le fichier déterministe 2iam-mapping.lock.json' },
    },
    '2M_EXT_L_restaurerLockfile': {
      method: 'POST',
      path: '/reconciliation/lockfile/restaurer',
      label: { en: 'Restore 2M_seq_mapping from 2iam-mapping.lock.json', fr: 'Reconstruire 2M_seq_mapping depuis 2iam-mapping.lock.json' },
    },
  },
  messages: {
    'reconciliation.sourceRequired': { en: 'Provide either sourceDir or fichiers map.', fr: 'Fournir soit sourceDir, soit le dictionnaire fichiers.' },
    'reconciliation.shadowRequired': { en: 'Provide either shadowDir or fichiersShadow map.', fr: 'Fournir soit shadowDir, soit le dictionnaire fichiersShadow.' },
    'reconciliation.manifestRequired': { en: 'Shadow Workspace manifest (.2iam-shadow-manifest.json) is required.', fr: 'Le manifeste Shadow Workspace (.2iam-shadow-manifest.json) est requis.' },
    'reconciliation.projectMismatch': { en: 'Manifest belongs to project “{recu}”, expected “{attendu}”.', fr: 'Le manifeste appartient au projet « {recu} » (attendu : « {attendu} »).' },
    'reconciliation.concurrentEdit': { en: 'Concurrent human edit detected on “{fichier}” (SHA-256 mismatch).', fr: 'Modification humaine concurrente détectée sur « {fichier} » (SHA-256 divergent).' },
    'reconciliation.sentinelInCode': { en: 'Forbidden sentinel 0 found in host code “{fichier}” line {ligne}.', fr: 'Sentinelle 0 interdite trouvée dans « {fichier} » ligne {ligne}.' },
    'reconciliation.invalidToken': { en: 'Invalid 2IAM attribute “{valeur}” in “{fichier}” line {ligne}.', fr: 'Attribut 2IAM invalide « {valeur} » dans « {fichier} » ligne {ligne}.' },
    'reconciliation.unknownSeq': { en: 'Unknown sequence {seqCode} in “{fichier}” line {ligne}.', fr: 'Séquence inconnue {seqCode} dans « {fichier} » ligne {ligne}.' },
    'reconciliation.unknownId': { en: 'Unknown 2IAM identifier “{id2iam}” in “{fichier}” line {ligne} (autoAllouer disabled).', fr: 'Identifiant 2IAM inconnu « {id2iam} » dans « {fichier} » ligne {ligne} (autoAllouer désactivé).' },
    'reconciliation.archivedSeqInCode': { en: 'Archived tombstone sequence {seqCode} ({id2iam}) still referenced in “{fichier}” line {ligne}.', fr: 'Séquence archivée (tombstone) {seqCode} ({id2iam}) encore référencée dans « {fichier} » ligne {ligne}.' },
    'reconciliation.roundTripFailed': { en: 'Bit-exact round-trip proof failed on “{fichier}”.', fr: 'Échec de la preuve aller-retour bit-à-bit sur « {fichier} ».' },
    'reconciliation.lockfileInvalid': { en: 'Invalid 2iam-mapping.lock.json: {reason}', fr: 'Fichier 2iam-mapping.lock.json invalide : {reason}' },
  },
});
