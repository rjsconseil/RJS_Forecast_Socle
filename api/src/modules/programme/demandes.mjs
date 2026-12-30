// Demandes CHUB de l'application N3 « Pilotage Programme & Poste Exploitation » (Moteur 2 : "Program" + "Operations").
// Toutes les demandes sont exposées sous `CHUB.PRG.*` sur `/api/programme/*`.

export default [
  // --- 2.0 Cockpit & Initialisation ---
  { demande: 'CHUB.PRG.COCKPIT.LIRE', domaine: 'programme', methode: 'GET', route: '/cockpit', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.EXPLOITATION.INITIALISER', domaine: 'programme', methode: 'POST', route: '/initialiser', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.CORPUS.SYNCHRONISER', domaine: 'programme', methode: 'POST', route: '/corpus/synchroniser', exigeUtilisateur: true },

  // --- 2.1 Programmes, Chantiers, Projets, Tâches/Jalons, Chemin Critique, Risques, Livrables, Porte 8/8 & Arbitrages ---
  { demande: 'CHUB.PRG.PROGRAMMES.LISTER', domaine: 'programme', methode: 'GET', route: '/programmes', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PROGRAMMES.CREER', domaine: 'programme', methode: 'POST', route: '/programmes', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.FEUILLE_ROUTE.LIRE', domaine: 'programme', methode: 'GET', route: '/feuille-route', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.CHANTIERS.CREER', domaine: 'programme', methode: 'POST', route: '/chantiers', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PROJETS.LISTER', domaine: 'programme', methode: 'GET', route: '/projets', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PROJETS.CHEMIN_CRITIQUE', domaine: 'programme', methode: 'GET', route: '/projets/chemin-critique', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PROJETS.DETAIL.LIRE', domaine: 'programme', methode: 'GET', route: '/projets/:id', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PROJETS.BUDGET.LIRE', domaine: 'programme', methode: 'GET', route: '/projets/:id/budget', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PROJETS.ENVELOPPE.CREER', domaine: 'programme', methode: 'POST', route: '/projets/:id/enveloppe', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PROJETS.CREER', domaine: 'programme', methode: 'POST', route: '/projets', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PROJETS.MODIFIER', domaine: 'programme', methode: 'PUT', route: '/projets/:id', revision: true, exigeUtilisateur: true },

  { demande: 'CHUB.PRG.TACHES.LISTER', domaine: 'programme', methode: 'GET', route: '/taches', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.TACHES.CREER', domaine: 'programme', methode: 'POST', route: '/taches', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.TACHES.MODIFIER', domaine: 'programme', methode: 'PUT', route: '/taches/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.TACHES.TRANSITIONNER', domaine: 'programme', methode: 'POST', route: '/taches/:id/statut', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.TACHES.SUPPRIMER', domaine: 'programme', methode: 'POST', route: '/taches/:id/supprimer', revision: true, exigeUtilisateur: true },

  { demande: 'CHUB.PRG.RISQUES.LISTER', domaine: 'programme', methode: 'GET', route: '/risques', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.RISQUES.MATRICE.LIRE', domaine: 'programme', methode: 'GET', route: '/risques/matrice', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.RISQUES.CREER', domaine: 'programme', methode: 'POST', route: '/risques', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.RISQUES.MODIFIER', domaine: 'programme', methode: 'PUT', route: '/risques/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.RISQUES.CLORE', domaine: 'programme', methode: 'POST', route: '/risques/:id/clore', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.RISQUES.ESCALADER', domaine: 'programme', methode: 'POST', route: '/risques/:id/escalader', idempotence: true, exigeUtilisateur: true },

  { demande: 'CHUB.PRG.LIVRABLES.LISTER', domaine: 'programme', methode: 'GET', route: '/livrables', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.LIVRABLES.DETAIL.LIRE', domaine: 'programme', methode: 'GET', route: '/livrables/:id', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.LIVRABLES.CREER', domaine: 'programme', methode: 'POST', route: '/livrables', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.LIVRABLES.MODIFIER', domaine: 'programme', methode: 'PUT', route: '/livrables/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.SECTIONS.CREER', domaine: 'programme', methode: 'POST', route: '/livrables/:id/sections', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.SECTIONS.MODIFIER', domaine: 'programme', methode: 'PUT', route: '/sections/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PREUVES.AJOUTER', domaine: 'programme', methode: 'POST', route: '/livrables/:id/preuves', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.PROMOTION.EVALUER', domaine: 'programme', methode: 'POST', route: '/livrables/:id/promotion/:criterionCode', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.AUTO_EVOLUTION.LIRE', domaine: 'programme', methode: 'GET', route: '/auto-evolution', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.LACUNES.LISTER', domaine: 'programme', methode: 'GET', route: '/lacunes', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.LACUNES.CREER', domaine: 'programme', methode: 'POST', route: '/lacunes', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.LACUNES.RESOUDRE', domaine: 'programme', methode: 'POST', route: '/lacunes/:id/resoudre', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.DECISIONS.LISTER', domaine: 'programme', methode: 'GET', route: '/decisions', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.DECISIONS.CREER', domaine: 'programme', methode: 'POST', route: '/decisions', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.DECISIONS.ARBITRER', domaine: 'programme', methode: 'POST', route: '/decisions/:id/arbitrer', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.DECISIONS.MARKDOWN', domaine: 'programme', methode: 'GET', route: '/decisions/:id/markdown', exigeUtilisateur: true },

  // --- 2.2 Tickets & Incidents (workflow jusqu'à résolution + capitalisation KB) ---
  { demande: 'CHUB.PRG.TICKETS.LISTER', domaine: 'programme-tickets', methode: 'GET', route: '/tickets', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.TICKETS.DETAIL.LIRE', domaine: 'programme-tickets', methode: 'GET', route: '/tickets/:id', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.TICKETS.CREER', domaine: 'programme-tickets', methode: 'POST', route: '/tickets', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.TICKETS.TRANSITIONNER', domaine: 'programme-tickets', methode: 'POST', route: '/tickets/:id/statut', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.TICKETS.COMMENTER', domaine: 'programme-tickets', methode: 'POST', route: '/tickets/:id/commentaires', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.TICKETS.CAPITALISER_KB', domaine: 'programme-tickets', methode: 'POST', route: '/tickets/:id/capitaliser-kb', idempotence: true, exigeUtilisateur: true },

  // --- 2.3 Base de Connaissance vivante (KB) ---
  { demande: 'CHUB.PRG.KB.LISTER', domaine: 'programme-kb', methode: 'GET', route: '/kb', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.KB.DETAIL.LIRE', domaine: 'programme-kb', methode: 'GET', route: '/kb/:id', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.KB.CREER', domaine: 'programme-kb', methode: 'POST', route: '/kb', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.KB.MODIFIER', domaine: 'programme-kb', methode: 'PUT', route: '/kb/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.KB.EXPORTER', domaine: 'programme-kb', methode: 'GET', route: '/kb-export', exigeUtilisateur: true },

  // --- 2.4 Ordonnanceur MCO & Supervision live multi-moteurs ---
  { demande: 'CHUB.PRG.MCO.TACHES.LISTER', domaine: 'programme-mco', methode: 'GET', route: '/mco/taches', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.MCO.TACHES.CREER', domaine: 'programme-mco', methode: 'POST', route: '/mco/taches', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.MCO.TACHES.MODIFIER', domaine: 'programme-mco', methode: 'PUT', route: '/mco/taches/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.MCO.EXECUTER', domaine: 'programme-mco', methode: 'POST', route: '/mco/taches/:id/executer', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.MCO.EXECUTER_REEL', domaine: 'programme-mco', methode: 'POST', route: '/mco/taches/:id/executer-reel', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.PRG.SUPERVISION.LIRE', domaine: 'programme-mco', methode: 'GET', route: '/supervision', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.SUPERVISION.CAPTURER', domaine: 'programme-mco', methode: 'POST', route: '/supervision/capturer', idempotence: true, exigeUtilisateur: true },

  // --- 2.5 Portail des Outils Autonomes & Catalogue 3 Familles ---
  { demande: 'CHUB.PRG.OUTILS.LISTER', domaine: 'programme-portail', methode: 'GET', route: '/outils', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.OUTILS.CATALOGUE_FAMILLES', domaine: 'programme-portail', methode: 'GET', route: '/outils/catalogue-familles', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.OUTILS.SYNCHRONISER_MANIFESTE', domaine: 'programme-portail', methode: 'POST', route: '/outils/synchroniser-manifeste', exigeUtilisateur: true },
  { demande: 'CHUB.PRG.OUTILS.ENREGISTRER', domaine: 'programme-portail', methode: 'POST', route: '/outils', idempotence: true, exigeUtilisateur: true },
];
