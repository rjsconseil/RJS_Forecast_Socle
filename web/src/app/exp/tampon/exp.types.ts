/**
 * Types TypeScript stricts de la Zone Tampon CHUB de « Suite Exploitation » (`exp`, Lot B / EXP-P1).
 * 100 % alignés sur les 10 tables "Operations"."EXP_*" et les 3 procédures SQL PROC_EXP_*.
 */

export type ExpEnvironment = 'local' | 'staging' | 'prod';
export type ExpInstallMode = 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6';
export type ExpInstanceStatus = 'actif' | 'maintenance' | 'hors_ligne' | 'archive';
export type ExpHealthLevel = 'en_ordre' | 'attention' | 'critique';
export type ExpDeploymentStatus = 'planifie' | 'en_cours' | 'reussi' | 'echec' | 'annule' | 'rollback';
export type ExpCheckType = 'deploy_check' | 'base_verifier' | 'certifier_installation' | 'controle_local';
export type ExpCheckStatus = 'ok' | 'warning' | 'fail';
export type ExpBackupLocation = 'local' | 'external_disk' | 's3';
export type ExpRitualCadence = 'quotidien' | 'hebdomadaire' | 'mensuel' | 'trimestriel';
export type ExpSecretCategory = 'SOCLE_AUTH_SECRET' | 'SOCLE_METRICS_TOKEN' | 'TLS_CERT' | 'PG_PASSWORD';
export type ExpSeverity = 'P1' | 'P2' | 'P3';
export type ExpIncidentStatus = 'ouvert' | 'diagnostic' | 'remediation' | 'resolu' | 'clos';

export interface ExpSyntheseRow {
  id: string;
  code: string;
  label: string;
  environment: ExpEnvironment;
  installMode: ExpInstallMode;
  status: ExpInstanceStatus;
  isLocal: boolean;
  nuitsTotal: number;
  ageDerniereNuitHeures: number | null;
  dernierEtatNuit: string;
  sauvegardesLocales: number;
  sauvegardesExternesChiffrees: number;
  sauvegardesVerifiees: number;
  regle321Conforme: boolean;
  rituelsActifs: number;
  rituelsEnRetard: number;
  incidentsOuverts: number;
  incidentsP1P2Ouverts: number;
  dernierDeploiementStatut: string;
  dernierControleStatut: string;
  manifestesValides: number;
  scoreSante: number;
  niveauSante: ExpHealthLevel;
}

export interface ExpInstanceRow {
  id: string;
  code: string;
  label: string;
  environment: ExpEnvironment;
  installMode: ExpInstallMode;
  baseUrl: string;
  pgVersion: string;
  nodeVersion: string;
  appVersion: string;
  status: ExpInstanceStatus;
  isLocal: boolean;
  notes: string;
  revision: number;
  synthese?: ExpSyntheseRow | null;
}

export interface ExpEtatMcoRow {
  id: string;
  rpoEffectifHeures: number | null;
  nuitsTotal30j: number;
  nuitsOk30j: number;
  tauxReussiteNuits30jPct: number;
  sauvegardesTotal: number;
  sauvegardesRestaurationVerifiee: number;
  regle321Conforme: boolean;
  rituelsTotal: number;
  rituelsEnRetard: number;
  rotationsTotal: number;
  rotationsDues: number;
  secretsEnAttenteRetrait: number;
}

export interface ExpIncStatsRow {
  id: string;
  ticketsTotal: number;
  incidentsOuverts: number;
  incidentsP1Ouverts: number;
  incidentsP2Ouverts: number;
  incidentsP3Ouverts: number;
  incidentsResolus: number;
  incidentsClos: number;
  exercicesTotal: number;
  mttrMinutes: number;
  runbooksTotal: number;
  runbooksEprouves: number;
  couvertureRunbooksPct: number;
}

export interface ExpSyntheseData {
  initialise: boolean;
  instanceId: string | null;
  instances: ExpInstanceRow[];
  synthese: ExpSyntheseRow | null;
  syntheses: ExpSyntheseRow[];
  etatMco: ExpEtatMcoRow | null;
  incStats: ExpIncStatsRow | null;
}

export interface ExpManifestRow {
  id: string;
  instanceId: string;
  versionLabel: string;
  yamlContent: string;
  validationOk: boolean;
  validationErrors: string[];
  validatedAt: string | null;
  revision: number;
}

export interface ExpDeploymentRow {
  id: string;
  instanceId: string;
  source: 'github' | 'local';
  targetRef: string;
  commitSha: string;
  dryRun: boolean;
  dbMigrated: boolean;
  status: ExpDeploymentStatus;
  startedAt: string | null;
  finishedAt: string | null;
  summary: string;
  revision: number;
}

export interface ExpCheckDetailItem {
  code: string;
  ok: boolean;
  detail: string;
}

export interface ExpCheckRow {
  id: string;
  instanceId: string;
  checkType: ExpCheckType;
  status: ExpCheckStatus;
  attestationSha256: string;
  passedCount: number;
  failedCount: number;
  summary: string;
  details: {
    checks?: ExpCheckDetailItem[];
    nodeVersion?: string;
    rssMb?: number;
    appVersion?: string;
  };
  checkedAt: string | null;
  revision: number;
}

export interface ExpNightRow {
  id: string;
  instanceId: string;
  ranAt: string | null;
  durationMs: number;
  nightState: 'ok' | 'anomalies' | 'echec';
  backupFile: string;
  backupBytes: number;
  restoreOk: boolean;
  checksCount: number;
  anomaliesCount: number;
}

export interface ExpMcoEtatData {
  instanceId: string | null;
  etat: ExpEtatMcoRow;
  nuits: ExpNightRow[];
}

export interface ExpBackupRow {
  id: string;
  instanceId: string;
  location: ExpBackupLocation;
  encrypted: boolean;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  verifiedRestore: boolean;
  capturedAt: string | null;
  notes: string;
  revision: number;
}

export interface ExpRitualRow {
  id: string;
  instanceId: string;
  code: string;
  cadence: ExpRitualCadence;
  title: string;
  commandHint: string;
  owner: string;
  status: 'actif' | 'en_pause' | 'archive';
  lastDoneAt: string | null;
  nextDueAt: string | null;
  lastNote: string;
  revision: number;
}

export interface ExpSecretRotationRow {
  id: string;
  instanceId: string;
  secretCategory: ExpSecretCategory;
  rotatedAt: string | null;
  previousRemovedAt: string | null;
  nextDueAt: string | null;
  owner: string;
  notes: string;
  revision: number;
}

export interface ExpRunbookStep {
  stepIndex: number;
  label: string;
  commandHint?: string;
}

export interface ExpRunbookRow {
  id: string;
  code: string;
  severity: ExpSeverity;
  category: string;
  symptom: string;
  probableCause: string;
  diagnosticCmd: string;
  remediationSteps: ExpRunbookStep[];
}

export interface ExpCompletedStep {
  stepIndex: number;
  label: string;
  note: string;
  at: string;
  by: string;
}

export interface ExpIncidentRow {
  id: string;
  instanceId: string;
  runbookCode: string | null;
  isDrill: boolean;
  code: string;
  severity: ExpSeverity;
  title: string;
  symptom: string;
  status: ExpIncidentStatus;
  openedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  completedSteps: ExpCompletedStep[];
  postmortem: string;
  revision: number;
}

export interface ExpPostmortemExport {
  schema: string;
  exportedAt: string;
  ticket: ExpIncidentRow;
  runbook: ExpRunbookRow | null;
  instance: ExpInstanceRow | null;
  markdown: string;
}

// --- EXP_D_ : Catalogue & Distribution d'Applications N3 (EXP-P3 / Lot D) ---
export type ExpPackageCategory = 'metier' | 'programme' | 'exploitation';
export type ExpInstallationStatus = 'planifie' | 'installe' | 'maj_dispo' | 'desinstalle_code' | 'retire';
export type ExpMatriceStatus = ExpInstallationStatus | 'non_installe';

export interface ExpReleaseRow {
  id: string;
  packageId: string;
  version: string;
  archiveName: string;
  sizeBytes: number;
  sha256: string;
  manifest: Record<string, unknown>;
  releaseNotes: string;
  publishedAt: string | null;
  revision: number;
}

export interface ExpPackageRow {
  id: string;
  appId: string;
  label: string;
  categorie: ExpPackageCategory;
  description: string;
  sqlSchema: string;
  sqlPrefix: string;
  chubPrefix: string;
  basePath: string;
  latestVersion: string;
  servicesN2: string[];
  revision: number;
  releases?: ExpReleaseRow[];
  latestRelease?: ExpReleaseRow | null;
}

export interface ExpInstallationRow {
  id: string;
  instanceId: string;
  releaseId: string;
  packageId: string;
  status: ExpInstallationStatus;
  installedAt: string | null;
  backupRef: string;
  dryRunReport: Record<string, unknown>;
  revision: number;
}

export interface ExpCompatIssue {
  type: string;
  value?: string | null;
  required?: string | null;
  actual?: string | null;
  conflictingAppId?: string | null;
  conflictingLabel?: string | null;
  detail: string;
}

export interface ExpCompatCheckRow {
  id: string;
  instanceId: string;
  releaseId: string;
  compatible: boolean;
  conflicts: ExpCompatIssue[];
  missingDeps: ExpCompatIssue[];
  checkedAt: string | null;
  revision: number;
}

export interface ExpCompatResult {
  checkId: string;
  check: ExpCompatCheckRow;
  compatible: boolean;
  conflicts: ExpCompatIssue[];
  missingDeps: ExpCompatIssue[];
  resume: string;
}

export interface ExpCatalogueDistribData {
  items: ExpPackageRow[];
  installations: ExpInstallationRow[];
  compatChecks: ExpCompatCheckRow[];
}

export interface ExpMatriceFlotteRow {
  id: string;
  instanceId: string;
  instanceCode: string;
  packageId: string;
  appId: string;
  label: string;
  categorie: ExpPackageCategory;
  installedVersion: string | null;
  latestVersion: string;
  status: ExpMatriceStatus;
  aMettreAJour: boolean;
}

export interface ExpMatriceFlotteData {
  items: ExpMatriceFlotteRow[];
  instances: ExpInstanceRow[];
  paquets: ExpPackageRow[];
}

export interface ExpInstallPlan {
  instanceId: string;
  instanceCode: string;
  packageId: string;
  appId: string;
  label: string;
  releaseId: string;
  version: string;
  archiveName: string;
  sha256: string;
  compatible: boolean;
  conflicts: ExpCompatIssue[];
  missingDeps: ExpCompatIssue[];
  resume: string;
  dryRunReport: Record<string, unknown>;
  commandes: {
    empaqueter: string;
    dryRun: string;
    installer: string;
  };
  etapesApres: string[];
}

export interface ExpUninstallPlan {
  instanceId: string;
  instanceCode: string;
  packageId: string;
  appId: string;
  label: string;
  temps1: {
    titre: string;
    commandeSimulation: string;
    commandeApplication: string;
    donneesPreservees: boolean;
  };
  temps2: {
    titre: string;
    schema: string;
    sqlPrefix: string | null;
    tables: string[];
    sansCascade: boolean;
    gardeSqlState: string;
    commandePurge: string;
  };
  etapesApres: string[];
}
