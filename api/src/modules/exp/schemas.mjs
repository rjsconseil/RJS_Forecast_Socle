// Schémas déclaratifs M_EXT_C_schema de la Suite Exploitation (`exp`, Lots B, C & D / EXP-P1 + EXP-P2 + EXP-P3) :
//   - 22 tables dans le schéma isolé "Operations" sous les sous-préfixes exclusifs
//     EXP_C_* (Core), EXP_I_* (Installation), EXP_M_* (MCO), EXP_INC_* (Incidents/Runbooks),
//     EXP_S_* (Supervision, Alertes, Sondes & SLO), EXP_P_* (Performances, Baselines & Santé SQL),
//     EXP_D_* (Catalogue & Distribution N3).
//   - Zéro collision de table ni de préfixe OM avec `programme` ou le Moteur 1.
//   - Aucune colonne nommée `kind` (réservée à M_OM_BASE).
//   - Aucune valeur de secret stockée en base (uniquement métadonnées/dates dans EXP_M_secret_rotations).
import { COLLECTIONS_EXP_P2_OPERATIONS, KINDS_EXP_P2, SCHEMAS_EXP_P2 } from './schemas-p2.mjs';
import { COLLECTIONS_EXP_P3, KINDS_EXP_P3, SCHEMAS_EXP_P3 } from './schemas-p3.mjs';

/** Collections de l'application `exp` résidant physiquement dans le schéma "Operations". */
export const COLLECTIONS_EXP_OPERATIONS = Object.freeze([
  'expInstances',
  'expManifests',
  'expDeployments',
  'expChecks',
  'expNights',
  'expBackups',
  'expRituals',
  'expSecretRotations',
  'expRunbooks',
  'expIncidents',
  ...COLLECTIONS_EXP_P2_OPERATIONS,
  ...COLLECTIONS_EXP_P3,
]);

/** Natures d'objets de la Suite Exploitation (`exp`) avec préfixes OM uniques. */
export const KINDS_EXP = Object.freeze({
  expInstance: {
    prefix: 'eci',
    collection: 'expInstances',
    label: 'Instance Forecast',
  },
  expManifest: {
    prefix: 'ecm',
    collection: 'expManifests',
    label: 'Manifeste forecast-instance.yaml',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expDeployment: {
    prefix: 'eid',
    collection: 'expDeployments',
    label: 'Déploiement',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expCheck: {
    prefix: 'eic',
    collection: 'expChecks',
    label: 'Contrôle de réception',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expNight: {
    prefix: 'emn',
    collection: 'expNights',
    label: 'Travail de nuit',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expBackup: {
    prefix: 'emb',
    collection: 'expBackups',
    label: 'Sauvegarde 3-2-1',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expRitual: {
    prefix: 'emr',
    collection: 'expRituals',
    label: 'Rituel MCO',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expSecretRotation: {
    prefix: 'ems',
    collection: 'expSecretRotations',
    label: 'Rotation de secret',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  expRunbook: {
    prefix: 'eir',
    collection: 'expRunbooks',
    label: 'Runbook incident',
  },
  expIncident: {
    prefix: 'eit',
    collection: 'expIncidents',
    label: 'Incident ou exercice',
    references: {
      instanceId: { kind: 'expInstance', required: true },
    },
  },
  ...KINDS_EXP_P2,
  ...KINDS_EXP_P3,
});

/** Schémas déclaratifs M_EXT_C_schema (22 tables dans "Operations"). */
export const SCHEMAS_EXP = Object.freeze({
  expInstances: {
    table: 'EXP_C_instances',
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
  expManifests: {
    table: 'EXP_C_manifests',
    champs: {
      instanceId: 'fk!:expInstances',
      versionLabel: 'text!',
      yamlContent: 'text!',
      validationOk: 'boolean',
      validationErrors: 'jsonb',
      validatedAt: 'timestamptz',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  expDeployments: {
    table: 'EXP_I_deployments',
    champs: {
      instanceId: 'fk!:expInstances',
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
  expChecks: {
    table: 'EXP_I_checks',
    champs: {
      instanceId: 'fk!:expInstances',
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
  expNights: {
    table: 'EXP_M_nights',
    champs: {
      instanceId: 'fk!:expInstances',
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
  expBackups: {
    table: 'EXP_M_backups',
    champs: {
      instanceId: 'fk!:expInstances',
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
  expRituals: {
    table: 'EXP_M_rituals',
    champs: {
      instanceId: 'fk!:expInstances',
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
  expSecretRotations: {
    table: 'EXP_M_secret_rotations',
    champs: {
      instanceId: 'fk!:expInstances',
      secretCategory: 'enum:SOCLE_AUTH_SECRET|SOCLE_METRICS_TOKEN|TLS_CERT|PG_PASSWORD',
      rotatedAt: 'timestamptz',
      previousRemovedAt: 'timestamptz',
      nextDueAt: 'date',
      owner: 'text',
      notes: 'text',
    },
    index: [{ field: 'instanceId', parUtilisateur: true }],
  },
  expRunbooks: {
    table: 'EXP_INC_runbooks',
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
  expIncidents: {
    table: 'EXP_INC_tickets',
    champs: {
      instanceId: 'fk!:expInstances',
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
  ...SCHEMAS_EXP_P2,
  ...SCHEMAS_EXP_P3,
});
