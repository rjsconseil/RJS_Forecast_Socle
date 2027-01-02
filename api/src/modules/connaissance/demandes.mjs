// Demandes CHUB de l'application N3 « Connaissance Forecast » (Moteur #2 : Jambe 2 · CHUB.CON.*).
export default [
  { demande: 'CHUB.CON.ESPACES.LISTER', domaine: 'connaissance', methode: 'GET', route: '/espaces', exigeUtilisateur: true },
  { demande: 'CHUB.CON.ESPACES.CREER', domaine: 'connaissance', methode: 'POST', route: '/espaces', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.CON.ESPACES.DETAIL.LIRE', domaine: 'connaissance', methode: 'GET', route: '/espaces/:id', exigeUtilisateur: true },
  { demande: 'CHUB.CON.ESPACES.MODIFIER', domaine: 'connaissance', methode: 'PUT', route: '/espaces/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.CON.ARTICLES.RECHERCHER', domaine: 'connaissance', methode: 'GET', route: '/recherche', exigeUtilisateur: true },
  { demande: 'CHUB.CON.ARTICLES.EXPORTER', domaine: 'connaissance', methode: 'GET', route: '/export', exigeUtilisateur: true },
  { demande: 'CHUB.CON.ARTICLES.LISTER', domaine: 'connaissance', methode: 'GET', route: '/articles', exigeUtilisateur: true },
  { demande: 'CHUB.CON.ARTICLES.CREER', domaine: 'connaissance', methode: 'POST', route: '/articles', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.CON.ARTICLES.DETAIL.LIRE', domaine: 'connaissance', methode: 'GET', route: '/articles/:id', exigeUtilisateur: true },
  { demande: 'CHUB.CON.ARTICLES.MODIFIER', domaine: 'connaissance', methode: 'PUT', route: '/articles/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.CON.ARTICLES.REVISIONS.LISTER', domaine: 'connaissance', methode: 'GET', route: '/articles/:id/revisions', exigeUtilisateur: true },
  { demande: 'CHUB.CON.ARTICLES.DIFF.LIRE', domaine: 'connaissance', methode: 'GET', route: '/articles/:id/diff', exigeUtilisateur: true },
  { demande: 'CHUB.CON.ARTICLES.RESTAURER', domaine: 'connaissance', methode: 'POST', route: '/articles/:id/restaurer', revision: true, exigeUtilisateur: true },
];
