// Demandes CHUB de l'application N3 « Suite Exploitation » (`exp`, Lot B / EXP-P1 + Lot D / EXP-P3).
// Toutes les demandes sont exposées sous `CHUB.EXP.*` sur `/api/exp/*` (Moteur 2 : schéma "Operations").
import { DEMANDES_EXP_P3 } from './demandes-p3.mjs';

export default [
  // --- Initialisation idempotente ---
  { demande: 'CHUB.EXP.INITIALISER', domaine: 'exp-core', methode: 'POST', route: '/initialiser', idempotence: true, exigeUtilisateur: true },

  // --- EXP_C_ : Core, Inventaire, Synthèse SQL & Manifestes forecast-instance.yaml ---
  { demande: 'CHUB.EXP.CORE.INSTANCES.LISTER', domaine: 'exp-core', methode: 'GET', route: '/core/instances', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.CORE.INSTANCES.CREER', domaine: 'exp-core', methode: 'POST', route: '/core/instances', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.CORE.INSTANCES.MODIFIER', domaine: 'exp-core', methode: 'PUT', route: '/core/instances/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.CORE.SYNTHESE.LIRE', domaine: 'exp-core', methode: 'GET', route: '/core/synthese', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.CORE.MANIFESTES.LISTER', domaine: 'exp-core', methode: 'GET', route: '/core/manifestes', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.CORE.MANIFESTES.ENREGISTRER', domaine: 'exp-core', methode: 'POST', route: '/core/manifestes', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.CORE.MANIFESTES.VALIDER', domaine: 'exp-core', methode: 'POST', route: '/core/manifestes/:id/valider', revision: true, exigeUtilisateur: true },

  // --- EXP_I_ : Déploiements & Contrôles de réception ---
  { demande: 'CHUB.EXP.INSTALL.DEPLOIEMENTS.LISTER', domaine: 'exp-install', methode: 'GET', route: '/install/deploiements', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INSTALL.DEPLOIEMENTS.ENREGISTRER', domaine: 'exp-install', methode: 'POST', route: '/install/deploiements', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INSTALL.CONTROLES.LISTER', domaine: 'exp-install', methode: 'GET', route: '/install/controles', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INSTALL.CONTROLES.EXECUTER_LOCAL', domaine: 'exp-install', methode: 'POST', route: '/install/controles/executer-local', idempotence: true, exigeUtilisateur: true },

  // --- EXP_M_ : MCO, Nuits, Sauvegardes 3-2-1, Rituels & Rotations de secrets ---
  { demande: 'CHUB.EXP.MCO.ETAT.LIRE', domaine: 'exp-mco', methode: 'GET', route: '/mco/etat', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.MCO.NUITS.SYNCHRONISER', domaine: 'exp-mco', methode: 'POST', route: '/mco/nuits/synchroniser', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.MCO.SAUVEGARDES.LISTER', domaine: 'exp-mco', methode: 'GET', route: '/mco/sauvegardes', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.MCO.SAUVEGARDES.ENREGISTRER', domaine: 'exp-mco', methode: 'POST', route: '/mco/sauvegardes', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.MCO.RITUELS.LISTER', domaine: 'exp-mco', methode: 'GET', route: '/mco/rituels', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.MCO.RITUELS.ACQUITTER', domaine: 'exp-mco', methode: 'POST', route: '/mco/rituels/:id/acquitter', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.MCO.SECRETS.LISTER', domaine: 'exp-mco', methode: 'GET', route: '/mco/secrets', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.MCO.SECRETS.NOTER_ROTATION', domaine: 'exp-mco', methode: 'POST', route: '/mco/secrets/rotations', idempotence: true, exigeUtilisateur: true },

  // --- EXP_INC_ : 12 Runbooks I-01..I-12, Incidents, Exercices Game Day & Post-mortems ---
  { demande: 'CHUB.EXP.INCIDENTS.RUNBOOKS.LISTER', domaine: 'exp-incidents', methode: 'GET', route: '/incidents/runbooks', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INCIDENTS.TICKETS.LISTER', domaine: 'exp-incidents', methode: 'GET', route: '/incidents/tickets', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INCIDENTS.TICKETS.CREER', domaine: 'exp-incidents', methode: 'POST', route: '/incidents/tickets', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INCIDENTS.TICKETS.AVANCER_ETAPE', domaine: 'exp-incidents', methode: 'POST', route: '/incidents/tickets/:id/etapes', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INCIDENTS.TICKETS.CLOTURER', domaine: 'exp-incidents', methode: 'POST', route: '/incidents/tickets/:id/cloturer', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.INCIDENTS.TICKETS.EXPORTER_POSTMORTEM', domaine: 'exp-incidents', methode: 'GET', route: '/incidents/tickets/:id/postmortem', exigeUtilisateur: true },

  // --- EXP_D_ : Catalogue & Distribution d'Applications N3 (EXP-P3 / Lot D) ---
  ...DEMANDES_EXP_P3,
];
