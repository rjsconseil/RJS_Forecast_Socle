// États et transitions verrouillées en PostgreSQL (M_etats + M_transitions, SQLSTATE 23514)
// pour l'application N3 « Suite Exploitation » (`exp`, Lot B / EXP-P1).

export const ETATS_EXP = Object.freeze([
  // Cycle de vie d'une instance Forecast (Operations."EXP_C_instances".status)
  { entite: 'expInstance', table: 'EXP_C_instances', champ: 'status', code: 'actif', libelle: 'Active', groupes: ['operationnelles'], ordre: 1, initial: true, terminal: false },
  { entite: 'expInstance', table: 'EXP_C_instances', champ: 'status', code: 'maintenance', libelle: 'En maintenance', groupes: ['operationnelles'], ordre: 2, initial: false, terminal: false },
  { entite: 'expInstance', table: 'EXP_C_instances', champ: 'status', code: 'hors_ligne', libelle: 'Hors ligne', groupes: ['degradees'], ordre: 3, initial: false, terminal: false },
  { entite: 'expInstance', table: 'EXP_C_instances', champ: 'status', code: 'archive', libelle: 'Archivée', groupes: ['archives'], ordre: 4, initial: false, terminal: false },

  // Cycle de vie d'un incident ou exercice Game Day (Operations."EXP_INC_tickets".status)
  { entite: 'expIncident', table: 'EXP_INC_tickets', champ: 'status', code: 'ouvert', libelle: 'Ouvert', groupes: ['ouverts'], ordre: 1, initial: true, terminal: false },
  { entite: 'expIncident', table: 'EXP_INC_tickets', champ: 'status', code: 'diagnostic', libelle: 'Diagnostic', groupes: ['ouverts'], ordre: 2, initial: false, terminal: false },
  { entite: 'expIncident', table: 'EXP_INC_tickets', champ: 'status', code: 'remediation', libelle: 'Remédiation', groupes: ['ouverts'], ordre: 3, initial: false, terminal: false },
  { entite: 'expIncident', table: 'EXP_INC_tickets', champ: 'status', code: 'resolu', libelle: 'Résolu', groupes: ['resolus'], ordre: 4, initial: false, terminal: false },
  { entite: 'expIncident', table: 'EXP_INC_tickets', champ: 'status', code: 'clos', libelle: 'Clos', groupes: ['resolus', 'termines'], ordre: 5, initial: false, terminal: true },

  // Cycle de vie d'une alerte de supervision (Operations."EXP_S_alerts".status)
  { entite: 'expAlert', table: 'EXP_S_alerts', champ: 'status', code: 'active', libelle: 'Active', groupes: ['ouvertes'], ordre: 1, initial: true, terminal: false },
  { entite: 'expAlert', table: 'EXP_S_alerts', champ: 'status', code: 'acknowledged', libelle: 'Acquittée', groupes: ['ouvertes'], ordre: 2, initial: false, terminal: false },
  { entite: 'expAlert', table: 'EXP_S_alerts', champ: 'status', code: 'resolved', libelle: 'Résolue', groupes: ['resolues'], ordre: 3, initial: false, terminal: true },
]);

export const TRANSITIONS_EXP = Object.freeze([
  // Instances
  { table: 'EXP_C_instances', champ: 'status', depuis: 'actif', vers: 'maintenance' },
  { table: 'EXP_C_instances', champ: 'status', depuis: 'actif', vers: 'hors_ligne' },
  { table: 'EXP_C_instances', champ: 'status', depuis: 'actif', vers: 'archive' },
  { table: 'EXP_C_instances', champ: 'status', depuis: 'maintenance', vers: 'actif' },
  { table: 'EXP_C_instances', champ: 'status', depuis: 'maintenance', vers: 'hors_ligne' },
  { table: 'EXP_C_instances', champ: 'status', depuis: 'maintenance', vers: 'archive' },
  { table: 'EXP_C_instances', champ: 'status', depuis: 'hors_ligne', vers: 'actif' },
  { table: 'EXP_C_instances', champ: 'status', depuis: 'hors_ligne', vers: 'maintenance' },
  { table: 'EXP_C_instances', champ: 'status', depuis: 'hors_ligne', vers: 'archive' },
  { table: 'EXP_C_instances', champ: 'status', depuis: 'archive', vers: 'actif' },

  // Incidents & exercices : impossible de passer directement de `ouvert` à `clos` (résolution obligatoire avant clôture).
  { table: 'EXP_INC_tickets', champ: 'status', depuis: 'ouvert', vers: 'diagnostic' },
  { table: 'EXP_INC_tickets', champ: 'status', depuis: 'ouvert', vers: 'remediation' },
  { table: 'EXP_INC_tickets', champ: 'status', depuis: 'ouvert', vers: 'resolu' },
  { table: 'EXP_INC_tickets', champ: 'status', depuis: 'diagnostic', vers: 'remediation' },
  { table: 'EXP_INC_tickets', champ: 'status', depuis: 'diagnostic', vers: 'resolu' },
  { table: 'EXP_INC_tickets', champ: 'status', depuis: 'remediation', vers: 'resolu' },
  { table: 'EXP_INC_tickets', champ: 'status', depuis: 'resolu', vers: 'clos' },
  { table: 'EXP_INC_tickets', champ: 'status', depuis: 'resolu', vers: 'remediation' },

  // Alertes de supervision : une alerte résolue est terminale (verrouillée par M_transitions SQLSTATE 23514).
  { table: 'EXP_S_alerts', champ: 'status', depuis: 'active', vers: 'acknowledged' },
  { table: 'EXP_S_alerts', champ: 'status', depuis: 'active', vers: 'resolved' },
  { table: 'EXP_S_alerts', champ: 'status', depuis: 'acknowledged', vers: 'resolved' },
]);

/** Constantes nommées des états `exp` (zéro chaîne d'état répétée en dur dans la logique métier). */
export const STATUTS_EXP = Object.freeze({
  instance: Object.freeze({
    actif: 'actif',
    maintenance: 'maintenance',
    horsLigne: 'hors_ligne',
    archive: 'archive',
  }),
  incident: Object.freeze({
    ouvert: 'ouvert',
    diagnostic: 'diagnostic',
    remediation: 'remediation',
    resolu: 'resolu',
    clos: 'clos',
  }),
  rituel: Object.freeze({
    actif: 'actif',
    enPause: 'en_pause',
    archive: 'archive',
  }),
  deploiement: Object.freeze({
    planifie: 'planifie',
    enCours: 'en_cours',
    reussi: 'reussi',
    echec: 'echec',
    annule: 'annule',
    rollback: 'rollback',
  }),
  controle: Object.freeze({
    ok: 'ok',
    warning: 'warning',
    fail: 'fail',
  }),
  alerte: Object.freeze({
    active: 'active',
    acknowledged: 'acknowledged',
    resolved: 'resolved',
  }),
  severiteAlerte: Object.freeze({
    warning: 'warning',
    critical: 'critical',
  }),
  benchmark: Object.freeze({
    ok: 'ok',
    regression: 'regression',
  }),
});
