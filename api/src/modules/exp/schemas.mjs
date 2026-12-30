// Schémas déclaratifs M_EXT_C_schema de la Suite Exploitation (`exp`, Lots B, C & D / EXP-P1 + EXP-P2 + EXP-P3) :
//   - 22 tables dans le schéma isolé "Operations" sous les sous-préfixes exclusifs
//     EP_EP_* (Core), EP_INS_* (Installation), EP_MCO_* (MCO), EP_INC_* (Incidents/Runbooks),
//     EP_SUP_* (Supervision, Alertes, Sondes & SLO), EP_PRF_* (Performances, Baselines & Santé SQL),
//     EP_DST_* (Catalogue & Distribution N3).
//   - Zéro collision de table ni de préfixe OM avec `programme` ou le Moteur 1.
//   - Aucune colonne nommée `kind` (réservée à M_OM_BASE).
//   - Aucune valeur de secret stockée en base (uniquement métadonnées/dates dans EP_MCO_secret_rotations).
import { EP_SUP_COLLECTIONS_OPERATIONS, EP_SUP_KINDS, EP_SUP_SCHEMAS } from './schemas-p2.mjs';
import { EP_DST_COLLECTIONS, EP_DST_KINDS, EP_DST_SCHEMAS } from './schemas-p3.mjs';

/** Collections de l'application `exp` résidant physiquement dans le schéma "Operations". */
export const EP_EXP_COLLECTIONS_OPERATIONS = Object.freeze([
  'ep_exp_instances',
  'ep_exp_manifests',
  'ep_ins_deployments',
  'ep_ins_checks',
  'ep_mco_nights',
  'ep_mco_backups',
  'ep_mco_rituals',
  'ep_mco_secret_rotations',
  'ep_inc_runbooks',
  'ep_inc_tickets',
  ...EP_SUP_COLLECTIONS_OPERATIONS,
  ...EP_DST_COLLECTIONS,
]);

/** Natures d'objets de la Suite Exploitation (`exp`) avec préfixes OM uniques. */
export const EP_EXP_KINDS = Object.freeze({
  ep_exp_instance: {
    prefix: 'eci',
    collection: 'ep_exp_instances',
    label: 'Instance Forecast',
  },
  ep_exp_manifest: {
    prefix: 'ecm',
    collection: 'ep_exp_manifests',
    label: 'Manifeste forecast-instance.yaml',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_ins_deployment: {
    prefix: 'eid',
    collection: 'ep_ins_deployments',
    label: 'Déploiement',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_ins_check: {
    prefix: 'eic',
    collection: 'ep_ins_checks',
    label: 'Contrôle de réception',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_mco_night: {
    prefix: 'emn',
    collection: 'ep_mco_nights',
    label: 'Travail de nuit',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_mco_backup: {
    prefix: 'emb',
    collection: 'ep_mco_backups',
    label: 'Sauvegarde 3-2-1',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_mco_ritual: {
    prefix: 'emr',
    collection: 'ep_mco_rituals',
    label: 'Rituel MCO',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_mco_secret_rotation: {
    prefix: 'ems',
    collection: 'ep_mco_secret_rotations',
    label: 'Rotation de secret',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ep_inc_runbook: {
    prefix: 'eir',
    collection: 'ep_inc_runbooks',
    label: 'Runbook incident',
  },
  ep_inc_ticket: {
    prefix: 'eit',
    collection: 'ep_inc_tickets',
    label: 'Incident ou exercice',
    references: {
      instanceId: { kind: 'ep_exp_instance', required: true },
    },
  },
  ...EP_SUP_KINDS,
  ...EP_DST_KINDS,
});

/** Schémas déclaratifs M_EXT_C_schema (22 tables dans "Operations"). */
export const EP_EXP_SCHEMAS = Object.freeze({
  ep_exp_instances: {
    table: 'EP_EXP_instances',
    champs: {
      code: 'text!',
      label: 'text!',
      environment: 'enum:local|staging|prod',
      installMode: 'enum:M1|M2|M3|M4|M5|M6',
      baseUrl: 'text',
      pgVersion: 'text',
      nodeVersion: 'text',
      appVersion: 'text',
      status: 'enum:actif|maintenance|hors_ligne|archive',
      isLocal: 'boolean',
      notes: 'text',
    },
    index: [{ field: 'code', parUtilisateur: true, unique: true }],
  },
  ep_exp_manifests: {
    table: 'EP_EXP_manifests',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      versionLabel: 'text!',
      yamlContent: 'text!',
      validationOk: 'boolean',
      validationErrors: 'jsonb',
      validatedAt: 'timestamptz',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_ins_deployments: {
    table: 'EP_INS_deployments',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      source: 'enum:github|local',
      targetRef: 'text!',
      commitSha: 'text',
      dryRun: 'boolean',
      dbMigrated: 'boolean',
      status: 'enum:planifie|en_cours|reussi|echec|annule|rollback',
      startedAt: 'timestamptz',
      finishedAt: 'timestamptz',
      summary: 'text',
      details: 'jsonb',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_ins_checks: {
    table: 'EP_INS_checks',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      checkType: 'enum:deploy_check|base_verifier|certifier_installation|controle_local',
      status: 'enum:ok|warning|fail',
      attestationSha256: 'text',
      passedCount: 'int>=0',
      failedCount: 'int>=0',
      summary: 'text!',
      details: 'jsonb',
      checkedAt: 'timestamptz',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_mco_nights: {
    table: 'EP_MCO_nights',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      ranAt: 'timestamptz',
      durationMs: 'int>=0',
      nightState: 'enum:ok|anomalies|echec',
      backupFile: 'text',
      backupBytes: 'bigint>=0',
      restoreOk: 'boolean',
      checksCount: 'int>=0',
      anomaliesCount: 'int>=0',
      details: 'jsonb',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_mco_backups: {
    table: 'EP_MCO_backups',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      location: 'enum:local|external_disk|s3',
      encrypted: 'boolean',
      fileName: 'text!',
      sizeBytes: 'bigint>=0',
      sha256: 'text',
      verifiedRestore: 'boolean',
      capturedAt: 'timestamptz',
      notes: 'text',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_mco_rituals: {
    table: 'EP_MCO_rituals',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      code: 'text!',
      cadence: 'enum:quotidien|hebdomadaire|mensuel|trimestriel',
      title: 'text!',
      commandHint: 'text',
      owner: 'text',
      status: 'enum:actif|en_pause|archive',
      lastDoneAt: 'timestamptz',
      nextDueAt: 'date',
      lastNote: 'text',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_mco_secret_rotations: {
    table: 'EP_MCO_secret_rotations',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      secretCategory: 'enum:SOCLE_AUTH_SECRET|SOCLE_METRICS_TOKEN|TLS_CERT|PG_PASSWORD',
      rotatedAt: 'timestamptz',
      previousRemovedAt: 'timestamptz',
      nextDueAt: 'date',
      owner: 'text',
      notes: 'text',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ep_inc_runbooks: {
    table: 'EP_INC_runbooks',
    champs: {
      code: 'text!',
      severity: 'enum:P1|P2|P3',
      category: 'text!',
      symptom: 'text!',
      probableCause: 'text!',
      diagnosticCmd: 'text!',
      remediationSteps: 'jsonb',
    },
    index: [{ field: 'code', parUtilisateur: true, unique: true }],
  },
  ep_inc_tickets: {
    table: 'EP_INC_tickets',
    champs: {
      instanceId: 'fk!:ep_exp_instances',
      runbookCode: 'text',
      isDrill: 'boolean',
      code: 'text!',
      severity: 'enum:P1|P2|P3',
      title: 'text!',
      symptom: 'text',
      status: 'enum:ouvert|diagnostic|remediation|resolu|clos',
      openedAt: 'timestamptz',
      resolvedAt: 'timestamptz',
      closedAt: 'timestamptz',
      completedSteps: 'jsonb',
      postmortem: 'text',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  ...EP_SUP_SCHEMAS,
  ...EP_DST_SCHEMAS,
});
