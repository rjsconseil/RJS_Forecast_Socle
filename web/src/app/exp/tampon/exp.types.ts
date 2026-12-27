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

// ---------- EXP-P2 : Supervision, Alertes, Sondes synthétiques, SLO & Performances ----------

export type ExpMetricAxis = 'perf' | 'mco' | 'dispo';
export type ExpMetricComparator = 'gt' | 'lt' | 'eq';
export type ExpAlertSeverity = 'warning' | 'critical';
export type ExpAlertStatus = 'active' | 'acknowledged' | 'resolved';
export type ExpProbeType =
  | 'healthz'
  | 'api_health'
  | 'chub_session_etat'
  | 'etancheite_hors_chub_404'
  | 'csp_nonce_headers';
export type ExpBenchKind =
  | 'volumetrie_10k'
  | 'volumetrie_50k'
  | 'chub_bench'
  | 'charge_haute'
  | 'build_budgets';
export type ExpBenchStatus = 'ok' | 'regression';
export type ExpSloState = 'ok' | 'warning' | 'critical';
export type ExpCapacityProfile = 'T1' | 'T2' | 'T3' | 'T4';

export interface ExpAlertEvalRow {
  id: string;
  instanceId: string;
  metricName: string;
  ruleCode: string;
  family: string;
  axis: ExpMetricAxis;
  unit: string;
  comparator: ExpMetricComparator;
  runbookCode: string;
  warnThreshold: number | null;
  critThreshold: number | null;
  metricValue: number | null;
  seuilFranchi: number | null;
  etat: ExpSloState;
  depassement: boolean;
  snapshotId: string | null;
}

export interface ExpMetricDefRow {
  id: string;
  metricName: string;
  family: string;
  axis: ExpMetricAxis;
  unit: string;
  warnThreshold: number | null;
  critThreshold: number | null;
  comparator: ExpMetricComparator;
  runbookCode: string;
  enabled: boolean;
  revision: number;
  evaluation?: ExpAlertEvalRow | null;
}

export interface ExpSnapshotRow {
  id: string;
  instanceId: string;
  capturedAt: string | null;
  httpReqTotal: number;
  http5xxTotal: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  chubDemandes: number;
  chubErreurs: number;
  chub429: number;
  horsChub404: number;
  sseActive: number;
  draining: boolean;
  rssMb: number;
  lruLoaded: number;
  lruMax: number;
  lruEvictions: number;
  pgPoolTotal: number;
  pgPoolWaiting: number;
  pgListenOk: boolean;
  sqlDeadTuples: number;
  rawMetrics: Record<string, unknown>;
  revision: number;
}

export interface ExpAlertRow {
  id: string;
  instanceId: string;
  ruleCode: string;
  axis: ExpMetricAxis;
  severity: ExpAlertSeverity;
  metricValue: number | null;
  threshold: number | null;
  status: ExpAlertStatus;
  runbookCode: string | null;
  summary: string;
  firedAt: string | null;
  resolvedAt: string | null;
  linkedTicketId: string | null;
  revision: number;
}

export interface ExpConfigExport {
  schema: string;
  exportedAt: string;
  instance: {
    id: string;
    code: string;
    label: string;
    environment: ExpEnvironment;
    baseUrl: string;
  };
  prometheusYml: string;
  alertsForecastYml: string;
  grafanaDashboardJson: string;
}

export interface ExpProbeRow {
  id: string;
  instanceId: string;
  probedAt: string | null;
  probeType: ExpProbeType;
  httpStatus: number;
  latencyMs: number;
  ok: boolean;
  details: {
    mode?: string;
    baseUrl?: string;
    message?: string;
    [k: string]: unknown;
  };
  revision: number;
}

export interface ExpSloTargetRow {
  id: string;
  instanceId: string;
  availabilityPctX100: number;
  readP95Ms: number;
  writeP95Ms: number;
  maxNightAgeH: number;
  revision: number;
}

export interface ExpSloRow {
  id: string;
  availabilityPctX100: number;
  objectifDispoPct: number;
  readP95Ms: number;
  writeP95Ms: number;
  maxNightAgeH: number;
  sondes1jTotal: number;
  sondes1jOk: number;
  disponibilite1jPct: number;
  sondes7jTotal: number;
  sondes7jOk: number;
  disponibilite7jPct: number;
  sondes30jTotal: number;
  sondes30jOk: number;
  disponibilite30jPct: number;
  sondes90jTotal: number;
  sondes90jOk: number;
  disponibilite90jPct: number;
  budgetTotalMin: number;
  budgetConsommeMin: number;
  budgetRestantMin: number;
  budgetConsommePct: number;
  snapshots30jTotal: number;
  snapshotsP95Conformes: number;
  tauxConformiteLatencePct: number;
  derniereLatenceP95Ms: number;
  etatSlo: ExpSloState;
}

export interface ExpSloData {
  instanceId: string | null;
  target: ExpSloTargetRow | null;
  slo: ExpSloRow;
}

export interface ExpBaselineRow {
  id: string;
  benchKind: ExpBenchKind;
  metricKey: string;
  referenceVal: number;
  regressionPctLimit: number;
  unit: string;
  revision: number;
}

export interface ExpBaselineCompRow {
  id: string;
  instanceId: string;
  benchKind: ExpBenchKind;
  commitSha: string;
  ranAt: string | null;
  metricKey: string;
  unit: string;
  referenceVal: number;
  measuredVal: number;
  regressionPctLimit: number;
  ecartPct: number;
  verdict: ExpBenchStatus;
}

export interface ExpBenchmarkRow {
  id: string;
  instanceId: string;
  benchKind: ExpBenchKind;
  commitSha: string;
  ranAt: string | null;
  measuredVal: number;
  metrics: Record<string, unknown>;
  status: ExpBenchStatus;
  notes: string;
  revision: number;
  comparaison?: ExpBaselineCompRow | null;
}

export interface ExpSqlBloatRow {
  schemaname: string;
  relname: string;
  liveTuples: number;
  deadTuples: number;
  deadPctX100: number;
  totalSizeMb: number;
  lastAutovacuum: string | null;
  lastAutoanalyze: string | null;
}

export interface ExpSqlQueryRow {
  calls: number;
  meanMs: number;
  maxMs: number;
  queryPreview: string;
}

export interface ExpSqlHealthLive {
  cacheHitPctX100: number;
  cacheHitPct: number;
  dbSizeMb: number;
  activeConns: number;
  maxConns: number;
  deadTuplesTotal: number;
  topBloat: ExpSqlBloatRow[];
  topQueries: ExpSqlQueryRow[];
}

export interface ExpSqlHealthRow {
  id: string;
  instanceId: string;
  capturedAt: string | null;
  cacheHitPctX100: number;
  dbSizeMb: number;
  activeConns: number;
  maxConns: number;
  deadTuplesTotal: number;
  topBloat: ExpSqlBloatRow[];
  topQueries: ExpSqlQueryRow[];
}

export interface ExpSqlHealthData {
  instanceId: string | null;
  live: ExpSqlHealthLive | null;
  historique: ExpSqlHealthRow[];
}

export interface ExpPgActivityRow {
  pid: number;
  applicationName: string;
  state: string;
  waitEventType: string | null;
  waitEvent: string | null;
  durationMs: number;
  queryStart: string | null;
  queryPreview: string;
}

export interface ExpReqIdResult {
  reqId: string;
  applicationNamePattern: string;
  activitesPg: ExpPgActivityRow[];
  snapshotsCorrespondants: ExpSnapshotRow[];
}

export interface ExpCapacityRecommendation {
  profil: ExpCapacityProfile;
  instancesApi: number;
  soclePgPool: number;
  soclePartitionCache: number;
  sharedBuffersMb: number;
  workMemMb: number;
  maxConnections: number;
  ramTotaleGo: number;
  pgBouncerRequis: boolean;
}

export interface ExpCapacitySimResult {
  entree: {
    users: number;
    opsTotal: number;
    replicas: number | null;
  };
  recommandation: ExpCapacityRecommendation;
}

// ---------- V2 (T2A / T2B / T2C) : Topologie 4 schémas, Passerelles MCO/KB/Preuve & SLO Parc ----------
export interface ExpTopologieSchemaRow {
  nom: string;
  role: string;
  moteur: string;
  present: boolean;
  tablesCount: number;
  status: 'ok' | 'warning' | 'missing';
}

export interface ExpTopologieData {
  pgVersion: string;
  nodeVersion: string;
  moteurPrincipalOk: boolean;
  moteurExploitationOk: boolean;
  sbomPresent: boolean;
  sbomPath: string;
  schemas: ExpTopologieSchemaRow[];
  liensAdmin: Array<{ code: string; label: string; route: string }>;
}

export interface ExpSecretCloreResult {
  rotation: ExpSecretRotationRow;
}

export interface ExpIncidentKbResult {
  kbArticleId: string;
  articleCode: string;
  title: string;
  incidentId: string;
}

export interface ExpIncidentPreuveResult {
  evidenceId: string;
  deliverableCode: string;
  summary: string;
  incidentId: string;
}

export interface ExpAlertEscaladeResult {
  alert: ExpAlertRow;
  incidentId: string;
  incident: ExpIncidentRow;
}

export interface ExpUptimeDayItem {
  date: string;
  status: 'ok' | 'degraded' | 'down' | 'empty';
  label: string;
}

export interface ExpSloParcItem {
  instanceId: string;
  code: string;
  label: string;
  environment: ExpEnvironment;
  disponibilite30jPct: number;
  objectifDispoPct: number;
  budgetConsommePct: number;
  budgetRestantMin: number;
  etatSlo: ExpSloState;
  politiqueBudget: 'normal' | 'vigilance' | 'gel_recommande';
  sondes30jTotal: number;
}

export interface ExpSloParcData {
  instanceId: string | null;
  items: ExpSloParcItem[];
  jours30: ExpUptimeDayItem[];
}
