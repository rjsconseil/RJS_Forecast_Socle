// Matrice RBAC fine des middlewares N2 d'exploitation (`FP-09.A03` & `RJSF-DE-01 §4`).
// Définit les 5 rôles de l'environnement d'exploitation et leurs permissions explicites.
// Module pur partagé (zéro accès base, zéro dépendance moteur).

export const ROLES_OPS = Object.freeze([
  'admin_programme',
  'chef_projet',
  'exploitant_mco',
  'observateur',
  'agent_ia',
]);

export const PERMISSIONS_OPS = Object.freeze([
  'ops.lire',
  'gouvernance.ecrire',
  'gouvernance.arbitrer',
  'gouvernance.promouvoir',
  'gouvernance.cloturer_programme',
  'gouvernance.preuve_ajouter',
  'gouvernance.exporter',
  'tickets.ecrire',
  'tickets.assigner',
  'tickets.emettre_ops',
  'kb.rediger_brouillon',
  'kb.publier',
  'kb.restaurer',
  'pieces_jointes.ecrire',
  'mco.ecrire',
  'mco.executer_reel',
  'mco.piloter_ordonnanceur',
  'notifications.configurer',
  'notifications.envoyer',
  'outils.enregistrer',
  'outils.sante_maj',
  'etats_outils.communiquer',
  'etats_outils.piloter',
  'rbac.gerer',
]);

export const MATRICE_RBAC_OPS = Object.freeze({
  admin_programme: Object.freeze([...PERMISSIONS_OPS]),
  chef_projet: Object.freeze([
    'ops.lire',
    'gouvernance.ecrire',
    'gouvernance.arbitrer',
    'gouvernance.promouvoir',
    'gouvernance.cloturer_programme',
    'gouvernance.preuve_ajouter',
    'gouvernance.exporter',
    'tickets.ecrire',
    'tickets.assigner',
    'tickets.emettre_ops',
    'kb.rediger_brouillon',
    'kb.publier',
    'kb.restaurer',
    'pieces_jointes.ecrire',
    'notifications.envoyer',
    'outils.sante_maj',
    'etats_outils.communiquer',
    'etats_outils.piloter',
  ]),
  exploitant_mco: Object.freeze([
    'ops.lire',
    'gouvernance.preuve_ajouter',
    'gouvernance.exporter',
    'tickets.ecrire',
    'tickets.assigner',
    'tickets.emettre_ops',
    'kb.rediger_brouillon',
    'kb.publier',
    'kb.restaurer',
    'pieces_jointes.ecrire',
    'mco.ecrire',
    'mco.executer_reel',
    'mco.piloter_ordonnanceur',
    'notifications.configurer',
    'notifications.envoyer',
    'outils.enregistrer',
    'outils.sante_maj',
    'etats_outils.communiquer',
  ]),
  observateur: Object.freeze([
    'ops.lire',
    'gouvernance.exporter',
  ]),
  // Conformément à RJSF-DE-01 §4 : un agent IA peut lire, émettre RJSF-OPS-EVENT, ajouter une preuve terrain
  // ou un brouillon KB, mettre à jour la santé/état d'un outil ; il ne peut JAMAIS arbitrer, promouvoir, clôturer
  // un programme, exécuter une commande shell MCO ni modifier la matrice RBAC.
  agent_ia: Object.freeze([
    'ops.lire',
    'gouvernance.preuve_ajouter',
    'gouvernance.exporter',
    'tickets.emettre_ops',
    'kb.rediger_brouillon',
    'pieces_jointes.ecrire',
    'outils.sante_maj',
    'etats_outils.communiquer',
  ]),
});

export const DESCRIPTIONS_ROLES_OPS = Object.freeze({
  admin_programme: 'Administration complète du programme, de la gouvernance, du MCO et des droits RBAC.',
  chef_projet: 'Pilotage programme/projets, risques, livrables, arbitrages, tickets et base de connaissance (sans exécution shell MCO).',
  exploitant_mco: 'Ordonnanceur MCO, exécution liste blanche, tickets/incidents, KB et alerting (sans arbitrage ni clôture programme).',
  observateur: 'Consultation lecture seule et exports de synthèse (aucune mutation autorisée).',
  agent_ia: 'Acteur automatisé borné : émission RJSF-OPS-EVENT, preuves terrain et brouillons KB (validation humaine obligatoire sur les actes souverains).',
});

/** Vérifie de façon pure si un rôle OPS détient une permission donnée. */
export function autoriserPermissionOps(roleCode, permission) {
  const liste = MATRICE_RBAC_OPS[roleCode];
  if (!liste) return false;
  return liste.includes(permission);
}
