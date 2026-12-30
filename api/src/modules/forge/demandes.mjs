// Demandes CHUB de l'application N3 « Forge Forecast » (Moteur #2 : Jambe 2 · CHUB.DEV.*).
export default [
  { demande: 'CHUB.DEV.VUE.LIRE', domaine: 'forge', methode: 'GET', route: '/vue', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.APPS.LISTER', domaine: 'forge', methode: 'GET', route: '/apps', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.APPS.SIMULER', domaine: 'forge', methode: 'POST', route: '/apps/simuler', effet: 'apercu', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.APPS.CREER', domaine: 'forge', methode: 'POST', route: '/apps', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.DEV.APPS.DETAIL', domaine: 'forge', methode: 'GET', route: '/apps/:code', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.APPS.MODIFIER', domaine: 'forge', methode: 'PUT', route: '/apps/:code', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.LIGNES.SIMULER', domaine: 'forge', methode: 'POST', route: '/apps/:code/lignes/simuler', effet: 'apercu', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.LIGNES.APPLIQUER', domaine: 'forge', methode: 'POST', route: '/apps/:code/lignes', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.DEV.TRANSVERSES.LISTER', domaine: 'forge', methode: 'GET', route: '/transverses', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.CONFORMITE.VERIFIER', domaine: 'forge', methode: 'POST', route: '/conformite/verifier', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.MANUEL_2IAM.LIRE', domaine: 'forge', methode: 'GET', route: '/manuel-2iam', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.LOGS_2IAM.LIRE', domaine: 'forge', methode: 'GET', route: '/logs-2iam', exigeUtilisateur: true },
  // Ligne de Service #3 (`dev-fab-2iam-ids` · Génération PG17 0 → Extraction Pool JSON 1)
  { demande: 'CHUB.DEV.IDS.LISTER', domaine: 'forge', methode: 'GET', route: '/ids-2iam', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.IDS.GENERER', domaine: 'forge', methode: 'POST', route: '/ids-2iam/generer', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.DEV.IDS.CATALOGUER_FORGE', domaine: 'forge', methode: 'POST', route: '/ids-2iam/cataloguer-forge', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.DEV.IDS.SYNCHRONISER_JSON', domaine: 'forge', methode: 'POST', route: '/ids-2iam/synchroniser', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.IDS.STATUT', domaine: 'forge', methode: 'POST', route: '/ids-2iam/:id/statut', exigeUtilisateur: true },
  // Ligne de Service #4 (`dev-fab-maj-code-ids` · Réinit séquences N3/N2, MAJ code depuis base & cohérence VCI)
  { demande: 'CHUB.DEV.MAJ_IDS.REINITIALISER_SEQUENCES', domaine: 'forge', methode: 'POST', route: '/maj-code-ids/reinitialiser-sequences', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.MAJ_IDS.SIMULER', domaine: 'forge', methode: 'POST', route: '/maj-code-ids/simuler', effet: 'apercu', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.MAJ_IDS.APPLIQUER', domaine: 'forge', methode: 'POST', route: '/maj-code-ids/appliquer', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE', domaine: 'forge', methode: 'POST', route: '/maj-code-ids/coherence', effet: 'apercu', exigeUtilisateur: true },
  // Ligne de Service #5 (`dev-fab-chub` · Console Paramètres CHUB & Multi-Instances)
  { demande: 'CHUB.DEV.CHUB.PARAMETRES.LIRE', domaine: 'forge', methode: 'GET', route: '/chub/parametres', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.CHUB.PARAMETRES.SIMULER', domaine: 'forge', methode: 'POST', route: '/chub/parametres/simuler', effet: 'apercu', exigeUtilisateur: true },
  { demande: 'CHUB.DEV.CHUB.PARAMETRES.APPLIQUER', domaine: 'forge', methode: 'POST', route: '/chub/parametres/appliquer', exigeUtilisateur: true },
];
