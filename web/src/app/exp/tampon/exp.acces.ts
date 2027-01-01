import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../../chub/chub-client.service';
import type {
  ExpAlertEscaladeResult,
  ExpAlertEvalRow,
  ExpAlertRow,
  ExpAlertStatus,
  ExpBackupLocation,
  ExpBackupRow,
  ExpBaselineCompRow,
  ExpBaselineRow,
  ExpBenchKind,
  ExpBenchmarkRow,
  ExpCapacitySimResult,
  ExpCatalogueDistribData,
  ExpCheckRow,
  ExpCheckType,
  ExpCompatResult,
  ExpConfigExport,
  ExpDeploymentRow,
  ExpDeploymentStatus,
  ExpEnvironment,
  ExpIncStatsRow,
  ExpIncidentKbResult,
  ExpIncidentPreuveResult,
  ExpIncidentRow,
  ExpIncidentStatus,
  ExpInstallMode,
  ExpInstallPlan,
  ExpInstallationRow,
  ExpInstallationStatus,
  ExpInstanceRow,
  ExpInstanceStatus,
  ExpManifestRow,
  ExpMatriceFlotteData,
  ExpMcoEtatData,
  ExpMetricComparator,
  ExpMetricDefRow,
  ExpPackageCategory,
  ExpPackageRow,
  ExpPostmortemExport,
  ExpProbeRow,
  ExpReleaseRow,
  ExpReqIdResult,
  ExpRitualRow,
  ExpRunbookRow,
  ExpSecretCategory,
  ExpSecretCloreResult,
  ExpSecretRotationRow,
  ExpSeverity,
  ExpSloData,
  ExpSloParcData,
  ExpSloTargetRow,
  ExpSnapshotRow,
  ExpSqlHealthData,
  ExpSyntheseData,
  ExpTopologieData,
  ExpUninstallPlan,
} from './exp.types';

/**
 * Passerelle CHUB unique de Maintenance, MCO et Supervision (`exp`, Frontière #1).
 * 100 % des 26 opérations transitent par `ChubClient` sous des intentions `CHUB.EXP.*` :
 *   - `entree` (Classe 2) : données métier uniquement (jamais de `requestKey` ni d'`expectedRevision`) ;
 *   - `contexte` (Classe 3) : `{ expectedRevision }` en 3e argument (et `requestKey` géré par `ChubClient`).
 */
@Injectable({ providedIn: 'root' })
export class ExpAcces {
  private readonly chub = inject(ChubClient);

  initialiser(): Promise<{ instanceId: string; dejaInitialise: boolean }> {
    return this.chub.executerDonnees('CHUB.EXP.INITIALISER', {});
  }

  // --- EP_EXP_ : Core, Inventaire, Synthèse & Manifestes ---
  listerInstances(environment?: string): Promise<{ items: ExpInstanceRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.CORE.INSTANCES.LISTER', environment ? { environment } : {});
  }

  creerInstance(input: {
    code: string;
    label: string;
    environment: ExpEnvironment;
    installMode: ExpInstallMode;
    baseUrl?: string;
    pgVersion?: string;
    appVersion?: string;
    notes?: string;
  }): Promise<{ instanceId: string; instance: ExpInstanceRow }> {
    return this.chub.executerDonnees('CHUB.EXP.CORE.INSTANCES.CREER', { ...input });
  }

  modifierInstance(
    id: string,
    expectedRevision: number,
    patch: Partial<{
      label: string;
      environment: ExpEnvironment;
      installMode: ExpInstallMode;
      baseUrl: string;
      pgVersion: string;
      appVersion: string;
      status: ExpInstanceStatus;
      notes: string;
    }>,
  ): Promise<{ instance: ExpInstanceRow }> {
    return this.chub.executerDonnees('CHUB.EXP.CORE.INSTANCES.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  lireSynthese(instanceId?: string | null): Promise<ExpSyntheseData> {
    return this.chub.lireDonnees('CHUB.EXP.CORE.SYNTHESE.LIRE', instanceId ? { instanceId } : {});
  }

  listerManifestes(instanceId?: string | null): Promise<{ items: ExpManifestRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.CORE.MANIFESTES.LISTER', instanceId ? { instanceId } : {});
  }

  enregistrerManifeste(input: {
    instanceId: string;
    versionLabel: string;
    yamlContent: string;
  }): Promise<{ manifestId: string; manifest: ExpManifestRow; validation: { valid: boolean; errors: string[] } }> {
    return this.chub.executerDonnees('CHUB.EXP.CORE.MANIFESTES.ENREGISTRER', { ...input });
  }

  validerManifeste(
    id: string,
    expectedRevision: number,
    yamlContent?: string,
  ): Promise<{ manifest: ExpManifestRow; validation: { valid: boolean; errors: string[] } }> {
    return this.chub.executerDonnees(
      'CHUB.EXP.CORE.MANIFESTES.VALIDER',
      { id, ...(yamlContent !== undefined ? { yamlContent } : {}) },
      { expectedRevision },
    );
  }

  // --- EP_INS_ : Déploiements & Contrôles de réception ---
  listerDeploiements(instanceId?: string | null): Promise<{ items: ExpDeploymentRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.INSTALL.DEPLOIEMENTS.LISTER', instanceId ? { instanceId } : {});
  }

  enregistrerDeploiement(input: {
    instanceId: string;
    source: 'github' | 'local';
    targetRef: string;
    commitSha?: string;
    dryRun?: boolean;
    dbMigrated?: boolean;
    status?: ExpDeploymentStatus;
    summary?: string;
  }): Promise<{ deploymentId: string; deployment: ExpDeploymentRow }> {
    return this.chub.executerDonnees('CHUB.EXP.INSTALL.DEPLOIEMENTS.ENREGISTRER', { ...input });
  }

  listerControles(instanceId?: string | null): Promise<{ items: ExpCheckRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.INSTALL.CONTROLES.LISTER', instanceId ? { instanceId } : {});
  }

  executerControleLocal(
    instanceId?: string | null,
    checkType: ExpCheckType = 'controle_local',
  ): Promise<{ checkId: string; check: ExpCheckRow }> {
    return this.chub.executerDonnees('CHUB.EXP.INSTALL.CONTROLES.EXECUTER_LOCAL', {
      ...(instanceId ? { instanceId } : {}),
      checkType,
    });
  }

  // --- EP_MCO_ : MCO, Nuits, Sauvegardes 3-2-1, Rituels & Rotations de secrets ---
  lireEtatMco(instanceId?: string | null): Promise<ExpMcoEtatData> {
    return this.chub.lireDonnees('CHUB.EXP.MCO.ETAT.LIRE', instanceId ? { instanceId } : {});
  }

  synchroniserNuits(instanceId?: string | null): Promise<{ importees: number; fichierPresent: boolean }> {
    return this.chub.executerDonnees('CHUB.EXP.MCO.NUITS.SYNCHRONISER', instanceId ? { instanceId } : {});
  }

  listerSauvegardes(instanceId?: string | null): Promise<{ items: ExpBackupRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.MCO.SAUVEGARDES.LISTER', instanceId ? { instanceId } : {});
  }

  enregistrerSauvegarde(input: {
    instanceId: string;
    location: ExpBackupLocation;
    encrypted: boolean;
    fileName: string;
    sizeBytes?: number;
    sha256?: string;
    verifiedRestore?: boolean;
    notes?: string;
  }): Promise<{ backupId: string; backup: ExpBackupRow }> {
    return this.chub.executerDonnees('CHUB.EXP.MCO.SAUVEGARDES.ENREGISTRER', { ...input });
  }

  listerRituels(instanceId?: string | null): Promise<{ items: ExpRitualRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.MCO.RITUELS.LISTER', instanceId ? { instanceId } : {});
  }

  acquitterRituel(id: string, expectedRevision: number, note?: string): Promise<{ ritual: ExpRitualRow }> {
    return this.chub.executerDonnees(
      'CHUB.EXP.MCO.RITUELS.ACQUITTER',
      { id, ...(note ? { note } : {}) },
      { expectedRevision },
    );
  }

  listerSecrets(instanceId?: string | null): Promise<{ items: ExpSecretRotationRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.MCO.SECRETS.LISTER', instanceId ? { instanceId } : {});
  }

  noterRotationSecret(input: {
    instanceId: string;
    secretCategory: ExpSecretCategory;
    previousRemovedAt?: string | null;
    owner?: string;
    notes?: string;
  }): Promise<{ rotationId: string; rotation: ExpSecretRotationRow }> {
    return this.chub.executerDonnees('CHUB.EXP.MCO.SECRETS.NOTER_ROTATION', { ...input });
  }

  // --- EP_INC_ : 12 Runbooks I-01..I-12, Incidents & Post-mortems ---
  listerRunbooks(q?: string): Promise<{ items: ExpRunbookRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.INCIDENTS.RUNBOOKS.LISTER', q ? { q } : {});
  }

  listerTickets(instanceId?: string | null): Promise<{ items: ExpIncidentRow[]; stats: ExpIncStatsRow }> {
    return this.chub.lireDonnees('CHUB.EXP.INCIDENTS.TICKETS.LISTER', instanceId ? { instanceId } : {});
  }

  creerTicket(input: {
    instanceId: string;
    runbookCode?: string | null;
    isDrill?: boolean;
    severity?: ExpSeverity;
    title: string;
    symptom?: string;
  }): Promise<{ incidentId: string; incident: ExpIncidentRow }> {
    return this.chub.executerDonnees('CHUB.EXP.INCIDENTS.TICKETS.CREER', { ...input });
  }

  avancerEtape(
    id: string,
    expectedRevision: number,
    input: { stepIndex?: number; label: string; note?: string },
  ): Promise<{ incident: ExpIncidentRow }> {
    return this.chub.executerDonnees('CHUB.EXP.INCIDENTS.TICKETS.AVANCER_ETAPE', { id, ...input }, { expectedRevision });
  }

  cloturerTicket(
    id: string,
    expectedRevision: number,
    input: { status?: ExpIncidentStatus; postmortem?: string },
  ): Promise<{ incident: ExpIncidentRow }> {
    return this.chub.executerDonnees('CHUB.EXP.INCIDENTS.TICKETS.CLOTURER', { id, ...input }, { expectedRevision });
  }

  exporterPostmortem(id: string): Promise<ExpPostmortemExport> {
    return this.chub.lireDonnees('CHUB.EXP.INCIDENTS.TICKETS.EXPORTER_POSTMORTEM', { id });
  }

  // --- EP_DST_ : Catalogue & Distribution d'Applications N3 (EXP-P3 / Lot D) ---
  lireCatalogueDistrib(query?: { categorie?: string; q?: string; instanceId?: string | null }): Promise<ExpCatalogueDistribData> {
    return this.chub.lireDonnees('CHUB.EXP.DISTRIB.CATALOGUE.LIRE', {
      ...(query?.categorie ? { categorie: query.categorie } : {}),
      ...(query?.q ? { q: query.q } : {}),
      ...(query?.instanceId ? { instanceId: query.instanceId } : {}),
    });
  }

  publierPaquetDistrib(input: {
    appId: string;
    label: string;
    categorie: ExpPackageCategory;
    description?: string;
    sqlSchema?: string;
    sqlPrefix?: string;
    chubPrefix?: string;
    basePath?: string;
    latestVersion?: string;
    servicesN2?: string[];
  }): Promise<{ packageId: string; paquet: ExpPackageRow }> {
    return this.chub.executerDonnees('CHUB.EXP.DISTRIB.PAQUET.PUBLIER', { ...input });
  }

  enregistrerReleaseDistrib(input: {
    packageId?: string;
    appId?: string;
    version: string;
    archiveName?: string;
    sizeBytes?: number;
    sha256: string;
    manifest?: Record<string, unknown>;
    releaseNotes?: string;
  }): Promise<{ releaseId: string; release: ExpReleaseRow; paquet: ExpPackageRow }> {
    return this.chub.executerDonnees('CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER', { ...input });
  }

  verifierCompatibiliteDistrib(input: {
    instanceId: string;
    releaseId: string;
  }): Promise<ExpCompatResult> {
    return this.chub.executerDonnees('CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER', { ...input });
  }

  lireMatriceFlotteDistrib(query?: { instanceId?: string | null; categorie?: string }): Promise<ExpMatriceFlotteData> {
    return this.chub.lireDonnees('CHUB.EXP.DISTRIB.MATRICE.LIRE', {
      ...(query?.instanceId ? { instanceId: query.instanceId } : {}),
      ...(query?.categorie ? { categorie: query.categorie } : {}),
    });
  }

  planifierInstallationDistrib(input: {
    instanceId: string;
    releaseId: string;
    cible?: string;
    remplacer?: boolean;
  }): Promise<ExpInstallPlan> {
    return this.chub.apercevoirDonnees('CHUB.EXP.DISTRIB.INSTALLATION.PLANIFIER', { ...input });
  }

  enregistrerInstallationDistrib(input: {
    instanceId: string;
    releaseId: string;
    packageId?: string;
    status?: ExpInstallationStatus;
    backupRef?: string;
    dryRunReport?: Record<string, unknown>;
  }): Promise<{ installationId: string; installation: ExpInstallationRow }> {
    return this.chub.executerDonnees('CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER', { ...input });
  }

  planifierDesinstallationDistrib(input: {
    instanceId: string;
    packageId?: string;
    appId?: string;
    cible?: string;
    tables?: string[];
  }): Promise<ExpUninstallPlan> {
    return this.chub.apercevoirDonnees('CHUB.EXP.DISTRIB.DESINSTALLATION.PLANIFIER', { ...input });
  }

  // --- EP_SUP_ : Supervision 23+ métriques, Alertes SQL, Config OBS-01, 5 Sondes & SLO ---
  lireCatalogueMetriques(
    instanceId?: string | null,
    family?: string,
  ): Promise<{ instanceId: string | null; items: ExpMetricDefRow[]; evaluations: ExpAlertEvalRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.SUPERVISION.CATALOGUE.LIRE', {
      ...(instanceId ? { instanceId } : {}),
      ...(family ? { family } : {}),
    });
  }

  modifierSeuilsMetrique(
    id: string,
    expectedRevision: number,
    patch: Partial<{
      warnThreshold: number | null;
      critThreshold: number | null;
      comparator: ExpMetricComparator;
      runbookCode: string;
      enabled: boolean;
    }>,
  ): Promise<{ metricDef: ExpMetricDefRow }> {
    return this.chub.executerDonnees('CHUB.EXP.SUPERVISION.SEUILS.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  capturerMetriques(
    input: { instanceId?: string | null; [k: string]: unknown } = {},
  ): Promise<{
    snapshotId: string;
    snapshot: ExpSnapshotRow;
    alertesDeclenchees: ExpAlertRow[];
    alertesResolues: ExpAlertRow[];
    evaluations: ExpAlertEvalRow[];
  }> {
    return this.chub.executerDonnees('CHUB.EXP.SUPERVISION.CAPTURER', { ...input });
  }

  listerSnapshots(
    instanceId?: string | null,
  ): Promise<{ instanceId: string | null; items: ExpSnapshotRow[]; evaluations: ExpAlertEvalRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.SUPERVISION.SNAPSHOTS.LISTER', instanceId ? { instanceId } : {});
  }

  listerAlertes(
    instanceId?: string | null,
    status?: ExpAlertStatus,
  ): Promise<{ instanceId: string | null; items: ExpAlertRow[]; evaluations: ExpAlertEvalRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.SUPERVISION.ALERTES.LISTER', {
      ...(instanceId ? { instanceId } : {}),
      ...(status ? { status } : {}),
    });
  }

  acquitterAlerte(
    id: string,
    expectedRevision: number,
    input: { status?: ExpAlertStatus; linkedTicketId?: string | null } = {},
  ): Promise<{ alert: ExpAlertRow }> {
    return this.chub.executerDonnees(
      'CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER',
      { id, ...input },
      { expectedRevision },
    );
  }

  exporterConfigMonitoring(instanceId?: string | null): Promise<ExpConfigExport> {
    return this.chub.lireDonnees('CHUB.EXP.SUPERVISION.CONFIG_EXPORTER', instanceId ? { instanceId } : {});
  }

  executerSondes(input: {
    instanceId?: string | null;
    baseUrl?: string;
    mode?: 'reel' | 'simule';
  } = {}): Promise<{
    instanceId: string;
    probedAt: string;
    ok: boolean;
    reussies: number;
    total: number;
    probes: ExpProbeRow[];
  }> {
    return this.chub.executerDonnees('CHUB.EXP.SUPERVISION.SONDES.EXECUTER', { ...input });
  }

  listerSondes(
    instanceId?: string | null,
  ): Promise<{ instanceId: string | null; items: ExpProbeRow[]; dernierLot: ExpProbeRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.SUPERVISION.SONDES.LISTER', instanceId ? { instanceId } : {});
  }

  lireSlo(instanceId?: string | null): Promise<ExpSloData> {
    return this.chub.lireDonnees('CHUB.EXP.SUPERVISION.SLO.LIRE', instanceId ? { instanceId } : {});
  }

  modifierSlo(
    input: {
      instanceId?: string | null;
      availabilityPctX100?: number;
      readP95Ms?: number;
      writeP95Ms?: number;
      maxNightAgeH?: number;
    },
    expectedRevision?: number,
  ): Promise<{ target: ExpSloTargetRow }> {
    return this.chub.executerDonnees(
      'CHUB.EXP.SUPERVISION.SLO.MODIFIER',
      { ...input },
      expectedRevision !== undefined ? { expectedRevision } : undefined,
    );
  }

  // --- EP_PRF_ : Performances, Baselines officielles, Santé PG 17, x-request-id & Capacité T1–T4 ---
  listerBaselines(): Promise<{ items: ExpBaselineRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.PERF.BASELINES.LISTER', {});
  }

  modifierBaseline(
    id: string,
    expectedRevision: number,
    patch: Partial<{ metricKey: string; referenceVal: number; regressionPctLimit: number; unit: string }>,
  ): Promise<{ baseline: ExpBaselineRow }> {
    return this.chub.executerDonnees('CHUB.EXP.PERF.BASELINES.MODIFIER', { id, ...patch }, { expectedRevision });
  }

  listerBancs(
    instanceId?: string | null,
  ): Promise<{ instanceId: string | null; items: ExpBenchmarkRow[]; comparaisons: ExpBaselineCompRow[] }> {
    return this.chub.lireDonnees('CHUB.EXP.PERF.BANCS.LISTER', instanceId ? { instanceId } : {});
  }

  importerBanc(input: {
    instanceId?: string | null;
    benchKind: ExpBenchKind;
    commitSha?: string;
    measuredVal?: number;
    metrics?: Record<string, unknown>;
    notes?: string;
  }): Promise<{ benchmarkId: string; benchmark: ExpBenchmarkRow; comparaison: ExpBaselineCompRow | null }> {
    return this.chub.executerDonnees('CHUB.EXP.PERF.BANCS.IMPORTER', { ...input });
  }

  lireSqlSante(instanceId?: string | null): Promise<ExpSqlHealthData> {
    return this.chub.lireDonnees('CHUB.EXP.PERF.SQL_SANTE.LIRE', instanceId ? { instanceId } : {});
  }

  rechercherReqId(reqId: string, instanceId?: string | null): Promise<ExpReqIdResult> {
    return this.chub.lireDonnees('CHUB.EXP.PERF.REQID.RECHERCHER', {
      reqId,
      ...(instanceId ? { instanceId } : {}),
    });
  }

  simulerCapacite(input: {
    users: number;
    opsTotal: number;
    replicas?: number | null;
  }): Promise<ExpCapacitySimResult> {
    return this.chub.apercevoirDonnees('CHUB.EXP.PERF.SIMULER_CAPACITE', {
      users: input.users,
      opsTotal: input.opsTotal,
      ...(input.replicas !== undefined && input.replicas !== null ? { replicas: input.replicas } : {}),
    });
  }

  // --- V2 (T2A / T2B / T2C) : Topologie, Clôture Secret, Passerelles KB/Preuve, Escalade Alerte & SLO Parc ---
  lireTopologie(): Promise<ExpTopologieData> {
    return this.chub.lireDonnees('CHUB.EXP.CORE.TOPOLOGIE.LIRE', {});
  }

  cloreRotationSecret(id: string, expectedRevision: number, notes?: string): Promise<ExpSecretCloreResult> {
    return this.chub.executerDonnees(
      'CHUB.EXP.MCO.SECRETS.CLORE_ROTATION',
      { id, ...(notes ? { notes } : {}) },
      { expectedRevision },
    );
  }

  capitaliserIncidentEnKb(id: string, input: { title?: string; category?: string } = {}): Promise<ExpIncidentKbResult> {
    return this.chub.executerDonnees('CHUB.EXP.INCIDENTS.CAPITALISER_KB', { id, ...input });
  }

  enregistrerPreuveProgramme(
    id: string,
    input: { deliverableCode?: string; summary?: string } = {},
  ): Promise<ExpIncidentPreuveResult> {
    return this.chub.executerDonnees('CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME', { id, ...input });
  }

  escaladerAlerteEnIncident(
    id: string,
    input: { severity?: ExpSeverity; title?: string } = {},
  ): Promise<ExpAlertEscaladeResult> {
    return this.chub.executerDonnees('CHUB.EXP.SUPERVISION.ALERTES.ESCALADER', { id, ...input });
  }

  lireSloParc(instanceId?: string | null): Promise<ExpSloParcData> {
    return this.chub.lireDonnees('CHUB.EXP.SUPERVISION.SLO.PARC', instanceId ? { instanceId } : {});
  }
}
