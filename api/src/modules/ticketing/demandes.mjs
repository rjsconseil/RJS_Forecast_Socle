// Demandes CHUB de l'application N3 « Ticketing Forecast » (Moteur #2 : Jambe 2 · CHUB.TCK.*).
export default [
  { demande: 'CHUB.TCK.SLA.LIRE', domaine: 'ticketing', methode: 'GET', route: '/sla', exigeUtilisateur: true },
  { demande: 'CHUB.TCK.UNIFIES.LIRE', domaine: 'ticketing', methode: 'GET', route: '/unifies', exigeUtilisateur: true },
  { demande: 'CHUB.TCK.SYNCHRONISER_INCIDENTS', domaine: 'ticketing', methode: 'POST', route: '/synchroniser-incidents', exigeUtilisateur: true },
  { demande: 'CHUB.TCK.KB.SUGGERER', domaine: 'ticketing', methode: 'GET', route: '/suggestions-kb', exigeUtilisateur: true },
  { demande: 'CHUB.TCK.EVENEMENTS.EMETTRE', domaine: 'ticketing', methode: 'POST', route: '/events', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.TCK.TICKETS.LISTER', domaine: 'ticketing', methode: 'GET', route: '/tickets', exigeUtilisateur: true },
  { demande: 'CHUB.TCK.TICKETS.CREER', domaine: 'ticketing', methode: 'POST', route: '/tickets', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.TCK.TICKETS.DETAIL.LIRE', domaine: 'ticketing', methode: 'GET', route: '/tickets/:id', exigeUtilisateur: true },
  { demande: 'CHUB.TCK.TICKETS.MODIFIER', domaine: 'ticketing', methode: 'PUT', route: '/tickets/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.TCK.TICKETS.TRANSITIONNER', domaine: 'ticketing', methode: 'POST', route: '/tickets/:id/statut', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.TCK.TICKETS.COMMENTER', domaine: 'ticketing', methode: 'POST', route: '/tickets/:id/commentaires', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.TCK.TICKETS.CAPITALISER_KB', domaine: 'ticketing', methode: 'POST', route: '/tickets/:id/capitaliser-kb', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.TCK.TICKETS.LIER_INCIDENT', domaine: 'ticketing', methode: 'POST', route: '/tickets/:id/lier-incident', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.TCK.TICKETS.PLANIFIER_TACHE', domaine: 'ticketing', methode: 'POST', route: '/tickets/:id/tache', revision: true, exigeUtilisateur: true },
];
