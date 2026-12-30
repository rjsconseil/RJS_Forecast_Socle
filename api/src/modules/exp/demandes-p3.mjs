// Demandes CHUB de la brique EXP-P3 « Catalogue & Distribution d'Applications N3 » (Lot D).
// Toutes les demandes sont exposées sous `CHUB.EXP.DISTRIB.*` sur `/api/exp/distrib/*` (Moteur 2 : schéma "Operations").

export const EP_DST_DEMANDES = [
  { demande: 'CHUB.EXP.DISTRIB.CATALOGUE.LIRE', domaine: 'exp-distrib', methode: 'GET', route: '/distrib/catalogue', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.DISTRIB.PAQUET.PUBLIER', domaine: 'exp-distrib', methode: 'POST', route: '/distrib/paquets', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER', domaine: 'exp-distrib', methode: 'POST', route: '/distrib/releases', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER', domaine: 'exp-distrib', methode: 'POST', route: '/distrib/compatibilite', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.DISTRIB.MATRICE.LIRE', domaine: 'exp-distrib', methode: 'GET', route: '/distrib/matrice', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.DISTRIB.INSTALLATION.PLANIFIER', domaine: 'exp-distrib', methode: 'POST', route: '/distrib/installations/planifier', effet: 'apercu', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER', domaine: 'exp-distrib', methode: 'POST', route: '/distrib/installations', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.DISTRIB.DESINSTALLATION.PLANIFIER', domaine: 'exp-distrib', methode: 'POST', route: '/distrib/desinstallations/planifier', effet: 'apercu', exigeUtilisateur: true },
];
