// États et transitions verrouillées en PostgreSQL (M_states + M_transitions, SQLSTATE 23514)
// pour l'application N3 « Suite Exploitation » (`exp`, Lot B / EXP-P1).

export const EP_EXP_ETATS = Object.freeze([
  // Cycle de vie d'une instance Forecast (Operations."EP_EXP_instances".status)
  { entite: 'ep_exp_instance', table: 'EP_EXP_instances', champ: 'status', code: 'actif', libelle: 'Active', groupes: ['operationnelles'], ordre: 1, initial: true, terminal: false },
  { entite: 'ep_exp_instance', table: 'EP_EXP_instances', champ: 'status', code: 'maintenance', libelle: 'En maintenance', groupes: ['operationnelles'], ordre: 2, initial: false, terminal: false },
  { entite: 'ep_exp_instance', table: 'EP_EXP_instances', champ: 'status', code: 'hors_ligne', libelle: 'Hors ligne', groupes: ['degradees'], ordre: 3, initial: false, terminal: false },
  { entite: 'ep_exp_instance', table: 'EP_EXP_instances', champ: 'status', code: 'archive', libelle: 'Archivée', groupes: ['archives'], ordre: 4, initial: false, terminal: false },

  // Cycle de vie d'un incident ou exercice Game Day (Operations."EP_INC_tickets".status)
  { entite: 'ep_inc_ticket', table: 'EP_INC_tickets', champ: 'status', code: 'ouvert', libelle: 'Ouvert', groupes: ['ouverts'], ordre: 1, initial: true, terminal: false },
  { entite: 'ep_inc_ticket', table: 'EP_INC_tickets', champ: 'status', code: 'diagnostic', libelle: 'Diagnostic', groupes: ['ouverts'], ordre: 2, initial: false, terminal: false },
  { entite: 'ep_inc_ticket', table: 'EP_INC_tickets', champ: 'status', code: 'remediation', libelle: 'Remédiation', groupes: ['ouverts'], ordre: 3, initial: false, terminal: false },
  { entite: 'ep_inc_ticket', table: 'EP_INC_tickets', champ: 'status', code: 'resolu', libelle: 'Résolu', groupes: ['resolus'], ordre: 4, initial: false, terminal: false },
  { entite: 'ep_inc_ticket', table: 'EP_INC_tickets', champ: 'status', code: 'clos', libelle: 'Clos', groupes: ['resolus', 'termines'], ordre: 5, initial: false, terminal: true },

  // Cycle de vie d'une alerte de supervision (Operations."EP_SUP_alerts".status)
  { entite: 'ep_sup_alert', table: 'EP_SUP_alerts', champ: 'status', code: 'active', libelle: 'Active', groupes: ['ouvertes'], ordre: 1, initial: true, terminal: false },
  { entite: 'ep_sup_alert', table: 'EP_SUP_alerts', champ: 'status', code: 'acknowledged', libelle: 'Acquittée', groupes: ['ouvertes'], ordre: 2, initial: false, terminal: false },
  { entite: 'ep_sup_alert', table: 'EP_SUP_alerts', champ: 'status', code: 'resolved', libelle: 'Résolue', groupes: ['resolues'], ordre: 3, initial: false, terminal: true },
]);

export const EP_EXP_TRANSITIONS = Object.freeze([
  // Instances
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'actif', vers: 'maintenance' },
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'actif', vers: 'hors_ligne' },
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'actif', vers: 'archive' },
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'maintenance', vers: 'actif' },
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'maintenance', vers: 'hors_ligne' },
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'maintenance', vers: 'archive' },
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'hors_ligne', vers: 'actif' },
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'hors_ligne', vers: 'maintenance' },
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'hors_ligne', vers: 'archive' },
  { table: 'EP_EXP_instances', champ: 'status', depuis: 'archive', vers: 'actif' },

  // Incidents & exercices : impossible de passer directement de `ouvert` à `clos` (résolution obligatoire avant clôture).
  { table: 'EP_INC_tickets', champ: 'status', depuis: 'ouvert', vers: 'diagnostic' },
  { table: 'EP_INC_tickets', champ: 'status', depuis: 'ouvert', vers: 'remediation' },
  { table: 'EP_INC_tickets', champ: 'status', depuis: 'ouvert', vers: 'resolu' },
  { table: 'EP_INC_tickets', champ: 'status', depuis: 'diagnostic', vers: 'remediation' },
  { table: 'EP_INC_tickets', champ: 'status', depuis: 'diagnostic', vers: 'resolu' },
  { table: 'EP_INC_tickets', champ: 'status', depuis: 'remediation', vers: 'resolu' },
  { table: 'EP_INC_tickets', champ: 'status', depuis: 'resolu', vers: 'clos' },
  { table: 'EP_INC_tickets', champ: 'status', depuis: 'resolu', vers: 'remediation' },

  // Alertes de supervision : une alerte résolue est terminale (verrouillée par M_transitions SQLSTATE 23514).
  { table: 'EP_SUP_alerts', champ: 'status', depuis: 'active', vers: 'acknowledged' },
  { table: 'EP_SUP_alerts', champ: 'status', depuis: 'active', vers: 'resolved' },
  { table: 'EP_SUP_alerts', champ: 'status', depuis: 'acknowledged', vers: 'resolved' },
]);

/** Constantes nommées des états `exp` (zéro chaîne d'état répétée en dur dans la logique métier). */
export const EP_EXP_STATUTS = Object.freeze({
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
