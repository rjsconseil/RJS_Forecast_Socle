/**
 * Table Anneau 1 pure des numéros de séquence `1..94` de Forge Forecast
 * (synchronisée avec `api/data/2iam/2iam-mapping.lock.json` et `"2IAM"."2M_seq_mapping"`).
 * Aucun identifiant long `N3...`/`N2...` dans le code TypeScript Front : toute résolution
 * `seqCode ↔ id_2iam` s'effectue côté serveur (`ops-2iam` RAM O(1) & Moteur `2IAM`).
 */
export const FORGE_SEQ = Object.freeze({
  // Écrans (Classe A cibles)
  ECRAN_CATALOGUE: '1',
  ECRAN_FORMULAIRE: '2',
  ECRAN_MANUEL: '3',
  ECRAN_LOGS: '4',
  ECRAN_CHUB: '40',

  // Contrôles & zones UI (Front)
  NAV_NOUVELLE_APP: '5',
  NAV_MODIFIER_APP: '6',
  ACT_RAFRAICHIR: '7',
  ACT_VERIFIER_CONFORMITE: '8',
  NAV_RETOUR_LISTE: '15',
  ACT_SIMULER_APP: '16',
  ACT_CREER_APP: '17',
  ACT_MODIFIER_APP: '18',
  ACT_RECHERCHER_LOGS: '19',
  ACT_SYNCHRO_IDS_JSON: '20',
  ZONE_INSPECTEUR_2IAM: '21',
  ACT_MAJ_CODE_IDS: '24',
  ACT_VERIFIER_COHERENCE_IDS: '25',
  NAV_ONGLET_CHUB: '41',
  ACT_CHUB_SIMULER: '46',
  ACT_CHUB_APPLIQUER: '47',
  ZONE_RESULTAT_CHUB: '49',

  // Actions Back-Office (références de secours côté erreur client)
  BACK_VUE_GLOBALE: '53',
  BACK_SIMULER_APP: '56',
  BACK_CREER_APP: '57',
  BACK_MODIFIER_APP: '58',
  BACK_SYNCHRO_IDS_JSON: '63',
  BACK_VERIFIER_CONFORMITE: '70',
  BACK_APPLIQUER_MAJ_CODE_IDS: '74',
  BACK_AUDITER_COHERENCE_IDS: '75',
  BACK_LIRE_PARAMS_CHUB: '92',
  BACK_SIMULER_PARAMS_CHUB: '93',
  BACK_APPLIQUER_PARAMS_CHUB: '94',
} as const);
