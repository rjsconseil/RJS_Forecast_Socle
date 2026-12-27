// Demandes CHUB de l'application N3 « Suite Exploitation » (`exp`, Lots B, C, D & V2 / EXP-P1..P3 + 3 Familles V2).
// Toutes les demandes sont exposées sous `CHUB.EXP.*` sur `/api/exp/*` (Moteur 2 : schéma "Operations").
import { DEMANDES_EXP_P3 } from './demandes-p3.mjs';
import { DEMANDES_EXP_MAINTENANCE_V2 } from './demandes-maintenance-v2.mjs';
import { DEMANDES_EXP_MCO_V2 } from './demandes-mco-v2.mjs';
import { DEMANDES_EXP_SUPERVISION_V2 } from './demandes-supervision-v2.mjs';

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

  // --- EXP_S_ : Supervision 23+ métriques, Alertes SQL, Export OBS-01, 5 Sondes synthétiques & SLO ---
  { demande: 'CHUB.EXP.SUPERVISION.CATALOGUE.LIRE', domaine: 'exp-supervision', methode: 'GET', route: '/supervision/catalogue', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.SEUILS.MODIFIER', domaine: 'exp-supervision', methode: 'PUT', route: '/supervision/catalogue/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.CAPTURER', domaine: 'exp-supervision', methode: 'POST', route: '/supervision/capturer', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.SNAPSHOTS.LISTER', domaine: 'exp-supervision', methode: 'GET', route: '/supervision/snapshots', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.ALERTES.LISTER', domaine: 'exp-supervision', methode: 'GET', route: '/supervision/alertes', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER', domaine: 'exp-supervision', methode: 'POST', route: '/supervision/alertes/:id/acquitter', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.CONFIG_EXPORTER', domaine: 'exp-supervision', methode: 'GET', route: '/supervision/config-export', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.SONDES.EXECUTER', domaine: 'exp-supervision', methode: 'POST', route: '/supervision/sondes/executer', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.SONDES.LISTER', domaine: 'exp-supervision', methode: 'GET', route: '/supervision/sondes', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.SLO.LIRE', domaine: 'exp-supervision', methode: 'GET', route: '/supervision/slo', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.SUPERVISION.SLO.MODIFIER', domaine: 'exp-supervision', methode: 'PUT', route: '/supervision/slo', exigeUtilisateur: true },

  // --- EXP_P_ : Performances, Baselines officielles, Santé SQL PG 17, Corrélation x-request-id & Capacité T1–T4 ---
  { demande: 'CHUB.EXP.PERF.BASELINES.LISTER', domaine: 'exp-perf', methode: 'GET', route: '/perf/baselines', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.PERF.BASELINES.MODIFIER', domaine: 'exp-perf', methode: 'PUT', route: '/perf/baselines/:id', revision: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.PERF.BANCS.LISTER', domaine: 'exp-perf', methode: 'GET', route: '/perf/bancs', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.PERF.BANCS.IMPORTER', domaine: 'exp-perf', methode: 'POST', route: '/perf/bancs/importer', idempotence: true, exigeUtilisateur: true },
  { demande: 'CHUB.EXP.PERF.SQL_SANTE.LIRE', domaine: 'exp-perf', methode: 'GET', route: '/perf/sql-sante', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.PERF.REQID.RECHERCHER', domaine: 'exp-perf', methode: 'GET', route: '/perf/reqid', exigeUtilisateur: true },
  { demande: 'CHUB.EXP.PERF.SIMULER_CAPACITE', domaine: 'exp-perf', methode: 'POST', route: '/perf/simuler-capacite', effet: 'apercu', exigeUtilisateur: true },

  // --- EXP_D_ : Catalogue & Distribution d'Applications N3 (EXP-P3 / Lot D) ---
  ...DEMANDES_EXP_P3,

  // --- Extensions V2 (3 Familles : 1_Maintenance, 2_MCO, 3_Supervision) ---
  ...DEMANDES_EXP_MAINTENANCE_V2,
  ...DEMANDES_EXP_MCO_V2,
  ...DEMANDES_EXP_SUPERVISION_V2,
];
