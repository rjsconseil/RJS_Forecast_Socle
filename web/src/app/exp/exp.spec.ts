import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { EP_EXP_APPLICATION } from './exp.application';
import { ExpCadrePage } from './cadre/exp-cadre.page';
import { ExpAcces } from './tampon/exp.acces';
import { ExpStore } from './tampon/exp.store';
import type { ExpSyntheseData } from './tampon/exp.types';
import { ExpCatalogueN3Page } from './vues/exp-catalogue-n3.page';
import { ExpIncidentsPage } from './vues/exp-incidents.page';
import { ExpInstallationPage } from './vues/exp-installation.page';
import { ExpInventairePage } from './vues/exp-inventaire.page';
import { ExpMcoPage } from './vues/exp-mco.page';
import { ExpSupervisionPage } from './vues/exp-supervision.page';
import { ExpDisponibilitePage } from './vues/exp-disponibilite.page';
import { ExpPerformancesPage } from './vues/exp-performances.page';

const SYNTHESE_MOCK: ExpSyntheseData = {
  initialise: true,
  instanceId: 'eci_1',
  instances: [
    {
      id: 'eci_1', code: 'MAC-LOCAL', label: 'Poste Mac local', environment: 'local', installMode: 'M2',
      baseUrl: 'http://127.0.0.1:4300', pgVersion: '17', nodeVersion: 'v26.13.1', appVersion: '1.3.0',
      status: 'actif', isLocal: true, notes: '', revision: 1,
      synthese: {
        id: 'eci_1', code: 'MAC-LOCAL', label: 'Poste Mac local', environment: 'local', installMode: 'M2',
        status: 'actif', isLocal: true, nuitsTotal: 2, ageDerniereNuitHeures: 5, dernierEtatNuit: 'ok',
        sauvegardesLocales: 1, sauvegardesExternesChiffrees: 1, sauvegardesVerifiees: 2, regle321Conforme: true,
        rituelsActifs: 6, rituelsEnRetard: 0, incidentsOuverts: 1, incidentsP1P2Ouverts: 0,
        dernierDeploiementStatut: 'reussi', dernierControleStatut: 'ok', manifestesValides: 1,
        scoreSante: 95, niveauSante: 'en_ordre',
      },
    },
    {
      id: 'eci_2', code: 'VPS-STG', label: 'Staging VPS', environment: 'staging', installMode: 'M3',
      baseUrl: 'https://staging.exemple.fr', pgVersion: '17', nodeVersion: 'v26.13.1', appVersion: '1.3.0',
      status: 'maintenance', isLocal: false, notes: '', revision: 1,
      synthese: null,
    },
  ],
  synthese: {
    id: 'eci_1', code: 'MAC-LOCAL', label: 'Poste Mac local', environment: 'local', installMode: 'M2',
    status: 'actif', isLocal: true, nuitsTotal: 2, ageDerniereNuitHeures: 5, dernierEtatNuit: 'ok',
    sauvegardesLocales: 1, sauvegardesExternesChiffrees: 1, sauvegardesVerifiees: 2, regle321Conforme: true,
    rituelsActifs: 6, rituelsEnRetard: 0, incidentsOuverts: 1, incidentsP1P2Ouverts: 0,
    dernierDeploiementStatut: 'reussi', dernierControleStatut: 'ok', manifestesValides: 1,
    scoreSante: 95, niveauSante: 'en_ordre',
  },
  syntheses: [],
  etatMco: null,
  incStats: {
    id: 'eci_1', ticketsTotal: 1, incidentsOuverts: 1, incidentsP1Ouverts: 0, incidentsP2Ouverts: 0,
    incidentsP3Ouverts: 1, incidentsResolus: 0, incidentsClos: 0, exercicesTotal: 1, mttrMinutes: 12,
    runbooksTotal: 12, runbooksEprouves: 1, couvertureRunbooksPct: 8,
  },
};

function makeMockAcces() {
  return {
    initialiser: vi.fn().mockResolvedValue({ instanceId: 'eci_1', dejaInitialise: false }),
    lireSynthese: vi.fn().mockResolvedValue(SYNTHESE_MOCK),
    listerInstances: vi.fn().mockResolvedValue({ items: SYNTHESE_MOCK.instances }),
    creerInstance: vi.fn().mockResolvedValue({ instanceId: 'eci_3', instance: SYNTHESE_MOCK.instances[1] }),
    modifierInstance: vi.fn().mockResolvedValue({ instance: SYNTHESE_MOCK.instances[0] }),
    listerManifestes: vi.fn().mockResolvedValue({
      items: [{
        id: 'ecm_1', instanceId: 'eci_1', versionLabel: 'v1.3.0-local',
        yamlContent: 'apiVersion: forecast.rjs/v1\nkind: Instance\n',
        validationOk: true, validationErrors: [], validatedAt: '2026-12-27T08:00:00Z', revision: 1,
      }],
    }),
    enregistrerManifeste: vi.fn().mockResolvedValue({ manifestId: 'ecm_2', manifest: { id: 'ecm_2', versionLabel: 'v2', yamlContent: 'x', validationOk: true, validationErrors: [], validatedAt: null, revision: 1 }, validation: { valid: true, errors: [] } }),
    validerManifeste: vi.fn().mockResolvedValue({ manifest: { id: 'ecm_1', versionLabel: 'v1', yamlContent: 'x', validationOk: true, validationErrors: [], validatedAt: null, revision: 2 }, validation: { valid: true, errors: [] } }),
    listerDeploiements: vi.fn().mockResolvedValue({
      items: [{
        id: 'eid_1', instanceId: 'eci_1', source: 'github', targetRef: 'v1.3.0', commitSha: 'db6dcb58',
        dryRun: true, dbMigrated: true, status: 'reussi', startedAt: '2026-12-27T08:00:00Z',
        finishedAt: '2026-12-27T08:01:00Z', summary: 'OK', revision: 1,
      }],
    }),
    enregistrerDeploiement: vi.fn().mockResolvedValue({ deploymentId: 'eid_2', deployment: {} }),
    listerControles: vi.fn().mockResolvedValue({
      items: [{
        id: 'eic_1', instanceId: 'eci_1', checkType: 'controle_local', status: 'ok',
        attestationSha256: 'abc123', passedCount: 5, failedCount: 0, summary: '5/5 OK',
        details: {}, checkedAt: '2026-12-27T08:02:00Z', revision: 1,
      }],
    }),
    executerControleLocal: vi.fn().mockResolvedValue({ checkId: 'eic_2', check: { id: 'eic_2' } }),
    lireEtatMco: vi.fn().mockResolvedValue({
      instanceId: 'eci_1',
      etat: {
        id: 'eci_1', rpoEffectifHeures: 5, nuitsTotal30j: 2, nuitsOk30j: 2, tauxReussiteNuits30jPct: 100,
        sauvegardesTotal: 2, sauvegardesRestaurationVerifiee: 2, regle321Conforme: true,
        rituelsTotal: 6, rituelsEnRetard: 0, rotationsTotal: 1, rotationsDues: 0, secretsEnAttenteRetrait: 0,
      },
      nuits: [{
        id: 'emn_1', instanceId: 'eci_1', ranAt: '2026-12-27T03:30:00Z', durationMs: 2800,
        nightState: 'ok', backupFile: 'base-nuit.dump', backupBytes: 1024, restoreOk: true, checksCount: 170, anomaliesCount: 0,
      }],
    }),
    synchroniserNuits: vi.fn().mockResolvedValue({ importees: 1, fichierPresent: true }),
    listerSauvegardes: vi.fn().mockResolvedValue({
      items: [{
        id: 'emb_1', instanceId: 'eci_1', location: 'external_disk', encrypted: true,
        fileName: 'base-nuit.dump.age', sizeBytes: 1024, sha256: 'deadbeef', verifiedRestore: true,
        capturedAt: '2026-12-27T03:35:00Z', notes: '', revision: 1,
      }],
    }),
    enregistrerSauvegarde: vi.fn().mockResolvedValue({ backupId: 'emb_2', backup: {} }),
    listerRituels: vi.fn().mockResolvedValue({
      items: [{
        id: 'emr_1', instanceId: 'eci_1', code: 'RIT-01', cadence: 'quotidien',
        title: 'Travail de nuit complet', commandHint: 'npm run nuit', owner: 'Ops',
        status: 'actif', lastDoneAt: null, nextDueAt: '2026-12-28', lastNote: '', revision: 1,
      }],
    }),
    acquitterRituel: vi.fn().mockResolvedValue({ ritual: {} }),
    listerSecrets: vi.fn().mockResolvedValue({
      items: [{
        id: 'ems_1', instanceId: 'eci_1', secretCategory: 'SOCLE_AUTH_SECRET',
        rotatedAt: '2026-12-01T10:00:00Z', previousRemovedAt: '2026-12-15T10:00:00Z',
        nextDueAt: '2027-03-01', owner: 'admin', notes: 'Rotation trimestrielle', revision: 1,
      }],
    }),
    noterRotationSecret: vi.fn().mockResolvedValue({ rotationId: 'ems_2', rotation: {} }),
    listerRunbooks: vi.fn().mockResolvedValue({
      items: [
        {
          id: 'eir_1', code: 'I-01', severity: 'P1', category: 'Base & Démarrage',
          symptom: 'BASE_NON_INSTALLEE', probableCause: 'Version SQL divergente',
          diagnosticCmd: 'npm run base:verifier',
          remediationSteps: [
            { stepIndex: 1, label: 'Arrêter API', commandHint: 'stop' },
            { stepIndex: 2, label: 'Mettre à jour', commandHint: 'npm run base:mettre-a-jour' },
          ],
        },
        {
          id: 'eir_2', code: 'I-12', severity: 'P1', category: 'Intégrité & PRA',
          symptom: 'Anomalie intégrité', probableCause: 'Corruption',
          diagnosticCmd: 'npm run base:verifier',
          remediationSteps: [{ stepIndex: 1, label: 'Ne rien écraser', commandHint: 'npm run base:verifier' }],
        },
      ],
    }),
    listerTickets: vi.fn().mockResolvedValue({
      items: [{
        id: 'eit_1', instanceId: 'eci_1', runbookCode: 'I-01', isDrill: true, code: 'INC-001',
        severity: 'P1', title: 'Exercice I-01', symptom: 'BASE_NON_INSTALLEE', status: 'diagnostic',
        openedAt: '2026-12-27T09:00:00Z', resolvedAt: null, closedAt: null,
        completedSteps: [{ stepIndex: 1, label: 'Arrêter API', note: '', at: '2026-12-27T09:05:00Z', by: 'ops' }],
        postmortem: '', revision: 2,
      }],
      stats: SYNTHESE_MOCK.incStats,
    }),
    creerTicket: vi.fn().mockResolvedValue({
      incidentId: 'eit_2',
      incident: { id: 'eit_2', instanceId: 'eci_1', runbookCode: 'I-01', isDrill: false, code: 'INC-002', severity: 'P1', title: 'I-01', symptom: '', status: 'ouvert', openedAt: null, resolvedAt: null, closedAt: null, completedSteps: [], postmortem: '', revision: 1 },
    }),
    avancerEtape: vi.fn().mockResolvedValue({ incident: { id: 'eit_1' } }),
    cloturerTicket: vi.fn().mockResolvedValue({ incident: { id: 'eit_1' } }),
    exporterPostmortem: vi.fn().mockResolvedValue({ schema: 'rjs-forecast-postmortem/1.0', exportedAt: '2026-12-27', ticket: {}, runbook: null, instance: null, markdown: '# Post-mortem INC-001' }),
    lireCatalogueDistrib: vi.fn().mockResolvedValue({
      items: [
        {
          id: 'edp_1', appId: 'mon-projet-de-vie', label: 'Mon projet de vie', categorie: 'metier',
          description: 'Interface standard', sqlSchema: 'public', sqlPrefix: 'MPV', chubPrefix: 'CHUB.MPV.',
          basePath: '/mon-projet-de-vie', latestVersion: '1.3.0', servicesN2: ['budget'], revision: 1,
          releases: [{ id: 'edr_1', packageId: 'edp_1', version: '1.3.0', archiveName: 'mon-projet-de-vie-1.3.0.tgz', sizeBytes: 180000, sha256: 'aaa', manifest: {}, releaseNotes: '', publishedAt: '2026-12-27T08:00:00Z', revision: 1 }],
          latestRelease: { id: 'edr_1', packageId: 'edp_1', version: '1.3.0', archiveName: 'mon-projet-de-vie-1.3.0.tgz', sizeBytes: 180000, sha256: 'aaa', manifest: {}, releaseNotes: '', publishedAt: '2026-12-27T08:00:00Z', revision: 1 },
        },
        {
          id: 'edp_2', appId: 'programme', label: 'Pilotage Programme', categorie: 'programme',
          description: 'Poste de commandement', sqlSchema: 'Program', sqlPrefix: 'PRG', chubPrefix: 'CHUB.PRG.',
          basePath: '/programme', latestVersion: '1.3.0', servicesN2: [], revision: 1,
          releases: [{ id: 'edr_2', packageId: 'edp_2', version: '1.3.0', archiveName: 'programme-1.3.0.tgz', sizeBytes: 210000, sha256: 'bbb', manifest: {}, releaseNotes: '', publishedAt: '2026-12-27T08:00:00Z', revision: 1 }],
          latestRelease: { id: 'edr_2', packageId: 'edp_2', version: '1.3.0', archiveName: 'programme-1.3.0.tgz', sizeBytes: 210000, sha256: 'bbb', manifest: {}, releaseNotes: '', publishedAt: '2026-12-27T08:00:00Z', revision: 1 },
        },
        {
          id: 'edp_3', appId: 'exp', label: 'Suite Exploitation', categorie: 'exploitation',
          description: 'Suite Operations', sqlSchema: 'Operations', sqlPrefix: 'EXP', chubPrefix: 'CHUB.EXP.',
          basePath: '/exploitation', latestVersion: '1.3.0', servicesN2: [], revision: 1,
          releases: [{ id: 'edr_3', packageId: 'edp_3', version: '1.3.0', archiveName: 'exp-1.3.0.tgz', sizeBytes: 190000, sha256: 'ccc', manifest: {}, releaseNotes: '', publishedAt: '2026-12-27T08:00:00Z', revision: 1 }],
          latestRelease: { id: 'edr_3', packageId: 'edp_3', version: '1.3.0', archiveName: 'exp-1.3.0.tgz', sizeBytes: 190000, sha256: 'ccc', manifest: {}, releaseNotes: '', publishedAt: '2026-12-27T08:00:00Z', revision: 1 },
        },
      ],
      installations: [{ id: 'edi_1', instanceId: 'eci_1', releaseId: 'edr_1', packageId: 'edp_1', status: 'installe', installedAt: '2026-12-27T08:00:00Z', backupRef: '', dryRunReport: {}, revision: 1 }],
      compatChecks: [],
    }),
    lireMatriceFlotteDistrib: vi.fn().mockResolvedValue({
      items: [
        { id: 'eci_1:edp_1', instanceId: 'eci_1', instanceCode: 'MAC-LOCAL', packageId: 'edp_1', appId: 'mon-projet-de-vie', label: 'Mon projet de vie', categorie: 'metier', installedVersion: '1.3.0', latestVersion: '1.3.0', status: 'installe', aMettreAJour: false },
        { id: 'eci_1:edp_2', instanceId: 'eci_1', instanceCode: 'MAC-LOCAL', packageId: 'edp_2', appId: 'programme', label: 'Pilotage Programme', categorie: 'programme', installedVersion: '1.2.0', latestVersion: '1.3.0', status: 'maj_dispo', aMettreAJour: true },
        { id: 'eci_2:edp_3', instanceId: 'eci_2', instanceCode: 'VPS-STG', packageId: 'edp_3', appId: 'exp', label: 'Suite Exploitation', categorie: 'exploitation', installedVersion: null, latestVersion: '1.3.0', status: 'non_installe', aMettreAJour: false },
      ],
      instances: SYNTHESE_MOCK.instances,
      paquets: [],
    }),
    publierPaquetDistrib: vi.fn().mockResolvedValue({ packageId: 'edp_4', paquet: { id: 'edp_4', appId: 'atelier', label: 'Atelier', categorie: 'metier', description: '', sqlSchema: 'public', sqlPrefix: 'AT', chubPrefix: 'CHUB.AT.', basePath: '/atelier', latestVersion: '', servicesN2: [], revision: 1 } }),
    enregistrerReleaseDistrib: vi.fn().mockResolvedValue({ releaseId: 'edr_4', release: { id: 'edr_4', packageId: 'edp_2', version: '1.4.0', archiveName: 'programme-1.4.0.tgz', sizeBytes: 0, sha256: 'deadbeef', manifest: {}, releaseNotes: '', publishedAt: null, revision: 1 }, paquet: {} }),
    verifierCompatibiliteDistrib: vi.fn().mockResolvedValue({
      checkId: 'edc_1',
      check: { id: 'edc_1', instanceId: 'eci_1', releaseId: 'edr_2', compatible: false, conflicts: [{ type: 'sqlPrefix', detail: 'Collision SQL PRG' }], missingDeps: [{ type: 'socleVersion', detail: 'Socle requis >=2.0.0' }], checkedAt: '2026-12-27T09:00:00Z', revision: 1 },
      compatible: false,
      conflicts: [{ type: 'sqlPrefix', detail: 'Collision SQL PRG' }],
      missingDeps: [{ type: 'socleVersion', detail: 'Socle requis >=2.0.0' }],
      resume: 'Incompatible : 1 conflit(s) et 1 prérequis manquant(s)',
    }),
    planifierInstallationDistrib: vi.fn().mockResolvedValue({
      instanceId: 'eci_1', instanceCode: 'MAC-LOCAL', packageId: 'edp_2', appId: 'programme', label: 'Pilotage Programme',
      releaseId: 'edr_2', version: '1.3.0', archiveName: 'programme-1.3.0.tgz', sha256: 'bbb',
      compatible: true, conflicts: [], missingDeps: [], resume: 'Compatible : 0 conflit',
      dryRunReport: {},
      commandes: {
        empaqueter: 'npm run app:empaqueter -- --id programme --tarball',
        dryRun: 'npm run app:installer -- --paquet .livraison/applications/programme-1.3.0.tgz --dry-run',
        installer: 'npm run app:installer -- --paquet .livraison/applications/programme-1.3.0.tgz',
      },
      etapesApres: ['npm run chub:contrats', 'npm run build'],
    }),
    enregistrerInstallationDistrib: vi.fn().mockResolvedValue({ installationId: 'edi_2', installation: { id: 'edi_2' } }),
    planifierDesinstallationDistrib: vi.fn().mockResolvedValue({
      instanceId: 'eci_1', instanceCode: 'MAC-LOCAL', packageId: 'edp_2', appId: 'programme', label: 'Pilotage Programme',
      temps1: { titre: 'Temps 1', commandeSimulation: 'npm run app:desinstaller -- --id programme', commandeApplication: 'npm run app:desinstaller -- --id programme --confirmer', donneesPreservees: true },
      temps2: { titre: 'Temps 2', schema: 'Program', sqlPrefix: 'PRG', tables: [], sansCascade: true, gardeSqlState: '2BP01', commandePurge: 'npm run app:desinstaller -- --id programme --purger-donnees --schema Program --confirmer' },
      etapesApres: ['npm run chub:contrats', 'npm run build'],
    }),
    lireCatalogueMetriques: vi.fn().mockResolvedValue({
      instanceId: 'eci_1',
      items: [
        {
          id: 'esm_1', metricName: 'rjs_http_request_duration_ms_p95', family: 'http_chub', axis: 'perf',
          unit: 'ms', warnThreshold: 250, critThreshold: 1000, comparator: 'gt', runbookCode: 'I-09',
          enabled: true, revision: 1,
          evaluation: {
            id: 'eci_1:rjs_http_request_duration_ms_p95', instanceId: 'eci_1', metricName: 'rjs_http_request_duration_ms_p95',
            ruleCode: 'ForecastLatenceHttpP95Elevee', family: 'http_chub', axis: 'perf', unit: 'ms',
            comparator: 'gt', runbookCode: 'I-09', warnThreshold: 250, critThreshold: 1000,
            metricValue: 320, seuilFranchi: 250, etat: 'warning', depassement: true, snapshotId: 'ess_1',
          },
        },
        {
          id: 'esm_2', metricName: 'rjs_process_resident_memory_mb', family: 'process_lru', axis: 'perf',
          unit: 'Mo', warnThreshold: 768, critThreshold: 1024, comparator: 'gt', runbookCode: 'I-10',
          enabled: true, revision: 1,
          evaluation: {
            id: 'eci_1:rjs_process_resident_memory_mb', instanceId: 'eci_1', metricName: 'rjs_process_resident_memory_mb',
            ruleCode: 'ForecastMemoireRssElevee', family: 'process_lru', axis: 'perf', unit: 'Mo',
            comparator: 'gt', runbookCode: 'I-10', warnThreshold: 768, critThreshold: 1024,
            metricValue: 185, seuilFranchi: null, etat: 'ok', depassement: false, snapshotId: 'ess_1',
          },
        },
      ],
      evaluations: [],
    }),
    modifierSeuilsMetrique: vi.fn().mockResolvedValue({ metricDef: { id: 'esm_1', revision: 2 } }),
    capturerMetriques: vi.fn().mockResolvedValue({
      snapshotId: 'ess_2',
      snapshot: { id: 'ess_2', instanceId: 'eci_1', capturedAt: '2026-12-27T10:00:00Z', p95Ms: 42 },
      alertesDeclenchees: [],
      alertesResolues: [],
      evaluations: [],
    }),
    listerSnapshots: vi.fn().mockResolvedValue({
      instanceId: 'eci_1',
      items: [
        {
          id: 'ess_2', instanceId: 'eci_1', capturedAt: '2026-12-27T09:10:00Z', httpReqTotal: 150, http5xxTotal: 0,
          p50Ms: 12, p95Ms: 48, p99Ms: 95, chubDemandes: 140, chubErreurs: 1, chub429: 0, horsChub404: 0,
          sseActive: 2, draining: false, rssMb: 185, lruLoaded: 4, lruMax: 64, lruEvictions: 0,
          pgPoolTotal: 4, pgPoolWaiting: 0, pgListenOk: true, sqlDeadTuples: 10, rawMetrics: {}, revision: 1,
        },
        {
          id: 'ess_1', instanceId: 'eci_1', capturedAt: '2026-12-27T09:00:00Z', httpReqTotal: 100, http5xxTotal: 1,
          p50Ms: 18, p95Ms: 320, p99Ms: 520, chubDemandes: 90, chubErreurs: 2, chub429: 0, horsChub404: 0,
          sseActive: 2, draining: false, rssMb: 180, lruLoaded: 3, lruMax: 64, lruEvictions: 0,
          pgPoolTotal: 5, pgPoolWaiting: 0, pgListenOk: true, sqlDeadTuples: 12, rawMetrics: {}, revision: 1,
        },
      ],
      evaluations: [],
    }),
    listerAlertes: vi.fn().mockResolvedValue({
      instanceId: 'eci_1',
      items: [{
        id: 'esa_1', instanceId: 'eci_1', ruleCode: 'ForecastLatenceHttpP95Elevee', axis: 'perf',
        severity: 'warning', metricValue: 320, threshold: 250, status: 'active', runbookCode: 'I-09',
        summary: 'ForecastLatenceHttpP95Elevee : p95 = 320 ms', firedAt: '2026-12-27T09:00:00Z',
        resolvedAt: null, linkedTicketId: null, revision: 1,
      }],
      evaluations: [],
    }),
    acquitterAlerte: vi.fn().mockResolvedValue({ alert: { id: 'esa_1', status: 'acknowledged', revision: 2 } }),
    exporterConfigMonitoring: vi.fn().mockResolvedValue({
      schema: 'rjs-forecast-monitoring-config/1.0',
      exportedAt: '2026-12-27T10:00:00Z',
      instance: { id: 'eci_1', code: 'MAC-LOCAL', label: 'Poste Mac local', environment: 'local', baseUrl: 'http://127.0.0.1:4300' },
      prometheusYml: 'global:\n  scrape_interval: 15s\n',
      alertsForecastYml: 'groups:\n  - name: rjs-forecast-disponibilite\n',
      grafanaDashboardJson: '{"title":"RJS Forecast"}',
    }),
    executerSondes: vi.fn().mockResolvedValue({ instanceId: 'eci_1', probedAt: '2026-12-27T10:00:00Z', ok: true, reussies: 5, total: 5, probes: [] }),
    listerSondes: vi.fn().mockResolvedValue({
      instanceId: 'eci_1',
      items: [],
      dernierLot: [
        { id: 'esp_1', instanceId: 'eci_1', probedAt: '2026-12-27T09:00:00Z', probeType: 'healthz', httpStatus: 200, latencyMs: 4, ok: true, details: { message: 'OK' }, revision: 1 },
        { id: 'esp_2', instanceId: 'eci_1', probedAt: '2026-12-27T09:00:00Z', probeType: 'api_health', httpStatus: 200, latencyMs: 5, ok: true, details: { message: 'OK' }, revision: 1 },
        { id: 'esp_3', instanceId: 'eci_1', probedAt: '2026-12-27T09:00:00Z', probeType: 'chub_session_etat', httpStatus: 200, latencyMs: 7, ok: true, details: { message: 'OK' }, revision: 1 },
        { id: 'esp_4', instanceId: 'eci_1', probedAt: '2026-12-27T09:00:00Z', probeType: 'etancheite_hors_chub_404', httpStatus: 404, latencyMs: 3, ok: true, details: { message: '404 OK' }, revision: 1 },
        { id: 'esp_5', instanceId: 'eci_1', probedAt: '2026-12-27T09:00:00Z', probeType: 'csp_nonce_headers', httpStatus: 200, latencyMs: 6, ok: true, details: { message: 'CSP OK' }, revision: 1 },
      ],
    }),
    lireSlo: vi.fn().mockResolvedValue({
      instanceId: 'eci_1',
      target: { id: 'est_1', instanceId: 'eci_1', availabilityPctX100: 9990, readP95Ms: 100, writeP95Ms: 250, maxNightAgeH: 26, revision: 1 },
      slo: {
        id: 'eci_1', availabilityPctX100: 9990, objectifDispoPct: 99.9, readP95Ms: 100, writeP95Ms: 250, maxNightAgeH: 26,
        sondes1jTotal: 5, sondes1jOk: 5, disponibilite1jPct: 100,
        sondes7jTotal: 5, sondes7jOk: 5, disponibilite7jPct: 100,
        sondes30jTotal: 5, sondes30jOk: 5, disponibilite30jPct: 100,
        sondes90jTotal: 5, sondes90jOk: 5, disponibilite90jPct: 100,
        budgetTotalMin: 43.2, budgetConsommeMin: 0, budgetRestantMin: 43.2, budgetConsommePct: 0,
        snapshots30jTotal: 2, snapshotsP95Conformes: 2, tauxConformiteLatencePct: 100, derniereLatenceP95Ms: 48,
        etatSlo: 'ok',
      },
    }),
    modifierSlo: vi.fn().mockResolvedValue({ target: { id: 'est_1', revision: 2 } }),
    listerBaselines: vi.fn().mockResolvedValue({
      items: [
        { id: 'epb_1', benchKind: 'volumetrie_10k', metricKey: 'ecriture_p50_centiemes_ms', referenceVal: 903, regressionPctLimit: 25, unit: '0,01 ms', revision: 1 },
        { id: 'epb_2', benchKind: 'build_budgets', metricKey: 'initial_js_gzip_kb', referenceVal: 197, regressionPctLimit: 12, unit: 'kB gzip', revision: 1 },
      ],
    }),
    modifierBaseline: vi.fn().mockResolvedValue({ baseline: { id: 'epb_1', revision: 2 } }),
    listerBancs: vi.fn().mockResolvedValue({
      instanceId: 'eci_1',
      items: [
        {
          id: 'epc_1', instanceId: 'eci_1', benchKind: 'volumetrie_10k', commitSha: '33396c0d',
          ranAt: '2026-12-27T09:30:00Z', measuredVal: 920, metrics: {}, status: 'ok', notes: 'OK', revision: 1,
          comparaison: { id: 'epc_1', instanceId: 'eci_1', benchKind: 'volumetrie_10k', commitSha: '33396c0d', ranAt: '2026-12-27T09:30:00Z', metricKey: 'ecriture_p50_centiemes_ms', unit: '0,01 ms', referenceVal: 903, measuredVal: 920, regressionPctLimit: 25, ecartPct: 1.88, verdict: 'ok' },
        },
      ],
      comparaisons: [],
    }),
    importerBanc: vi.fn().mockResolvedValue({ benchmarkId: 'epc_2', benchmark: { id: 'epc_2', status: 'ok' }, comparaison: null }),
    lireSqlSante: vi.fn().mockResolvedValue({
      instanceId: 'eci_1',
      live: {
        cacheHitPctX100: 9992, cacheHitPct: 99.92, dbSizeMb: 48, activeConns: 3, maxConns: 100, deadTuplesTotal: 15,
        topBloat: [{ schemaname: 'Operations', relname: 'EP_SUP_snapshots', liveTuples: 10, deadTuples: 2, deadPctX100: 1667, totalSizeMb: 1, lastAutovacuum: null, lastAutoanalyze: null }],
        topQueries: [{ calls: 5, meanMs: 1.2, maxMs: 3.4, queryPreview: 'SELECT 1' }],
      },
      historique: [],
    }),
    rechercherReqId: vi.fn().mockResolvedValue({
      reqId: 'req-42',
      applicationNamePattern: 'rjs:req-42',
      activitesPg: [{ pid: 1234, applicationName: 'rjs:req-42', state: 'active', waitEventType: null, waitEvent: null, durationMs: 12, queryStart: '2026-12-27T09:00:00Z', queryPreview: 'SELECT * FROM "FUNC_EP_SUP_slo"' }],
      snapshotsCorrespondants: [],
    }),
    simulerCapacite: vi.fn().mockResolvedValue({
      entree: { users: 20, opsTotal: 150000, replicas: 2 },
      recommandation: {
        profil: 'T2', instancesApi: 2, soclePgPool: 10, soclePartitionCache: 64,
        sharedBuffersMb: 1024, workMemMb: 16, maxConnections: 100, ramTotaleGo: 4, pgBouncerRequis: false,
      },
    }),
    lireTopologie: vi.fn().mockResolvedValue({
      pgVersion: 'PostgreSQL 17.2',
      nodeVersion: 'v26.13.1',
      moteurPrincipalOk: true,
      moteurExploitationOk: true,
      sbomPresent: true,
      sbomPath: '.livraison/sbom-cyclonedx-1.5.json',
      schemas: [
        { nom: 'public', role: 'Moteur 1 · Socle & applications métier', moteur: 'Moteur Principal', present: true, tablesCount: 28, status: 'ok' },
        { nom: 'Financement', role: 'Moteur de financement isolé', moteur: 'Moteur Financement', present: true, tablesCount: 8, status: 'ok' },
        { nom: 'Program', role: 'Moteur 2 · Pilotage Programme', moteur: 'Moteur Exploitation', present: true, tablesCount: 11, status: 'ok' },
        { nom: 'Operations', role: 'Moteur 2 · Suite Exploitation & MCO', moteur: 'Moteur Exploitation', present: true, tablesCount: 22, status: 'ok' },
      ],
      liensAdmin: [
        { code: 'ADMIN', label: 'Administration Modules', route: '/admin' },
        { code: 'REGLAGES', label: 'Réglages Forecast', route: '/reglages' },
        { code: 'PORTAIL', label: 'Portail Programme', route: '/programme/portail' },
      ],
    }),
    cloreRotationSecret: vi.fn().mockResolvedValue({
      rotation: {
        id: 'ems_2', instanceId: 'eci_1', secretCategory: 'SOCLE_METRICS_TOKEN',
        rotatedAt: '2026-12-20T10:00:00Z', previousRemovedAt: '2026-12-27T10:00:00Z',
        nextDueAt: '2027-03-20', owner: 'admin', notes: 'Ancien retiré', revision: 2,
      },
    }),
    capitaliserIncidentEnKb: vi.fn().mockResolvedValue({
      kbArticleId: 'kba_1', articleCode: 'KB-001', title: 'INC-001 — Exercice I-01', incidentId: 'eit_1',
    }),
    enregistrerPreuveProgramme: vi.fn().mockResolvedValue({
      evidenceId: 'evd_1', deliverableCode: 'RJSF-ME-02', summary: 'Exercice PRA / Game Day INC-001', incidentId: 'eit_1',
    }),
    escaladerAlerteEnIncident: vi.fn().mockResolvedValue({
      alert: { id: 'esa_1', status: 'acknowledged', linkedTicketId: 'eit_9', revision: 2 },
      incidentId: 'eit_9',
      incident: { id: 'eit_9', code: 'INC-009', severity: 'P2', title: '[ForecastLatenceHttpP95Elevee]', status: 'ouvert' },
    }),
    lireSloParc: vi.fn().mockResolvedValue({
      instanceId: 'eci_1',
      items: [
        { instanceId: 'eci_1', code: 'MAC-LOCAL', label: 'Poste Mac local', environment: 'local', disponibilite30jPct: 100, objectifDispoPct: 99.9, budgetConsommePct: 0, budgetRestantMin: 43.2, etatSlo: 'ok', politiqueBudget: 'normal', sondes30jTotal: 5 },
        { instanceId: 'eci_2', code: 'VPS-STG', label: 'Staging VPS', environment: 'staging', disponibilite30jPct: 99.85, objectifDispoPct: 99.9, budgetConsommePct: 82, budgetRestantMin: 7.8, etatSlo: 'warning', politiqueBudget: 'vigilance', sondes30jTotal: 20 },
      ],
      jours30: [
        { date: '2026-12-25', status: 'empty', label: '2026-12-25 · aucune sonde' },
        { date: '2026-12-26', status: 'degraded', label: '2026-12-26 · dégradé' },
        { date: '2026-12-27', status: 'ok', label: '2026-12-27 · nominal' },
      ],
    }),
  };
}

describe('Suite Exploitation (EXP-P1 + EXP-P2 + EXP-P3) · Cadre + 8 vues lazy-loaded', () => {
  it('EP_EXP_APPLICATION charge paresseusement le cadre et les 8 vues /exploitation/*', async () => {
    const rootRoute = EP_EXP_APPLICATION.routes[0];
    expect(await rootRoute.loadComponent?.()).toBe(ExpCadrePage);
    const loaded = await Promise.all((rootRoute.children ?? []).map((c) => c.loadComponent?.()));
    expect(loaded).toEqual([
      ExpInventairePage,
      ExpInstallationPage,
      ExpMcoPage,
      ExpIncidentsPage,
      ExpSupervisionPage,
      ExpDisponibilitePage,
      ExpPerformancesPage,
      ExpCatalogueN3Page,
    ]);
  });

  it('ExpCadrePage monte SuiteShell avec 8 onglets, sélecteur d’instance, relire, init et niveaux de santé', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpCadrePage],
      providers: [provideRouter([]), { provide: ExpAcces, useValue: acces }],
    });
    const f = TestBed.createComponent(ExpCadrePage);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();

    expect(acces.lireSynthese).toHaveBeenCalled();
    expect(f.nativeElement.querySelectorAll('.suite-nav-link').length).toBe(8);
    expect(f.nativeElement.querySelectorAll('.suite-engines rjs-suite-badge').length).toBe(2);
    expect(f.nativeElement.querySelectorAll('.astra-part-steps a').length).toBe(4);
    expect(f.nativeElement.querySelectorAll('.astra-bridge').length).toBe(4);

    // Actions rapides + Nouveau (capturer, sondes, nuits, incident, yaml)
    const rootCadre = f.nativeElement as HTMLElement;
    const createToggle = rootCadre.querySelector('.astra-new-button') as HTMLButtonElement | null;
    if (createToggle) {
      createToggle.click();
      f.detectChanges();
      const menuBtns = rootCadre.querySelectorAll<HTMLButtonElement>('.astra-new-menu button');
      if (menuBtns.length >= 2) {
        menuBtns[0].click();
        await f.whenStable();
        f.detectChanges();
        expect(acces.capturerMetriques).toHaveBeenCalled();
      }
      createToggle.click();
      f.detectChanges();
      const menuBtns2 = rootCadre.querySelectorAll<HTMLButtonElement>('.astra-new-menu button');
      if (menuBtns2.length >= 2) {
        menuBtns2[1].click();
        await f.whenStable();
        f.detectChanges();
        expect(acces.executerSondes).toHaveBeenCalled();
      }
    }

    const sel = f.nativeElement.querySelector('select.exp-select') as HTMLSelectElement;
    expect(sel).not.toBeNull();
    sel.value = 'eci_2';
    sel.dispatchEvent(new Event('change'));
    await f.whenStable();
    (f.nativeElement.querySelector('button.exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();

    // Cas non initialisé + santé attention/critique
    acces.lireSynthese.mockResolvedValueOnce({ ...SYNTHESE_MOCK, initialise: false, synthese: { ...SYNTHESE_MOCK.synthese!, niveauSante: 'attention' } });
    (f.nativeElement.querySelector('button.exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    f.detectChanges();
    const btnInit = f.nativeElement.querySelector('section.exp-alert-info button') as HTMLButtonElement;
    btnInit.click();
    await f.whenStable();
    expect(acces.initialiser).toHaveBeenCalled();

    acces.lireSynthese.mockResolvedValueOnce({ ...SYNTHESE_MOCK, synthese: { ...SYNTHESE_MOCK.synthese!, niveauSante: 'critique' } });
    (f.nativeElement.querySelector('button.exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    f.detectChanges();
  });

  it('Vue Inventaire : KPIs SQL navigables, filtres, sélection, création et modification complète d’instance', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpInventairePage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: acces }],
    });
    const store = TestBed.inject(ExpStore);
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    await store.chargerTout();

    const f = TestBed.createComponent(ExpInventairePage);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;
    const cards = root.querySelectorAll('.suite-kpi-card');
    expect(cards.length).toBe(6);
    (cards[1] as HTMLElement).click();
    expect(navSpy).toHaveBeenCalledWith('/exploitation/mco');

    // Filtre recherche + select environnement + boutons toolbar (contrôle local, synchro nuits)
    const search = root.querySelector('.suite-search-input') as HTMLInputElement;
    search.value = 'MAC'; search.dispatchEvent(new Event('input'));
    search.value = ''; search.dispatchEvent(new Event('input'));
    const envFilter = root.querySelector('select.exp-select') as HTMLSelectElement;
    envFilter.value = 'staging'; envFilter.dispatchEvent(new Event('change'));
    envFilter.value = ''; envFilter.dispatchEvent(new Event('change'));
    f.detectChanges();

    const tbBtns = root.querySelectorAll<HTMLButtonElement>('.suite-toolbar-actions button');
    tbBtns[0].click();
    await f.whenStable();
    f.detectChanges();
    tbBtns[1].click();
    await f.whenStable();
    f.detectChanges();
    expect(acces.executerControleLocal).toHaveBeenCalled();
    expect(acces.synchroniserNuits).toHaveBeenCalled();

    // Cliquer une ligne (ouvre Fiche Instance V2) + éditer + raccourcis + fermer + bouton sélectionner
    const rows = root.querySelectorAll<HTMLElement>('tbody tr');
    rows[1].click();
    await f.whenStable();
    f.detectChanges();
    expect(root.textContent).toContain('PostgreSQL 17.2');
    const ficheLabel = root.querySelector('#exp-fiche-label') as HTMLInputElement;
    if (ficheLabel) {
      ficheLabel.value = 'Staging VPS V2';
      ficheLabel.dispatchEvent(new Event('input'));
      f.detectChanges();
      (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
      await f.whenStable();
      f.detectChanges();
      (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement)?.click();
      f.detectChanges();
    }
    const secondRowBtns = rows[1].querySelectorAll<HTMLButtonElement>('button');
    secondRowBtns[0].click();
    await f.whenStable();
    f.detectChanges();

    // Création instance : renseigner tous les champs puis fermer/réouvrir
    tbBtns[2].click();
    f.detectChanges();
    (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    f.detectChanges();
    tbBtns[2].click();
    f.detectChanges();
    const setVal = (sel: string, v: string, ev: 'input' | 'change' = 'input') => {
      const el = root.querySelector(sel) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      el.value = v;
      el.dispatchEvent(new Event(ev));
    };
    setVal('#exp-inst-code', 'PROD-01');
    setVal('#exp-inst-label', 'Production EU');
    setVal('#exp-inst-env', 'prod', 'change');
    setVal('#exp-inst-mode', 'M4', 'change');
    setVal('#exp-inst-url', 'https://prod.exemple.fr');
    setVal('#exp-inst-pg', '17');
    setVal('#exp-inst-app', '1.3.0');
    setVal('#exp-inst-notes', 'Instance principale');
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerInstance).toHaveBeenCalled();

    // Modification instance + annuler (le dernier bouton de la ligne est Modifier)
    const rowBtns = root.querySelectorAll<HTMLButtonElement>('tbody tr:first-child button');
    rowBtns[rowBtns.length - 1].click();
    f.detectChanges();
    setVal('#exp-inst-status', 'maintenance', 'change');
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.modifierInstance).toHaveBeenCalled();

    const rowBtns2 = root.querySelectorAll<HTMLButtonElement>('tbody tr:first-child button');
    rowBtns2[rowBtns2.length - 1].click();
    f.detectChanges();
    const cancelBtn = root.querySelectorAll<HTMLButtonElement>('aside .exp-actions button')[1];
    cancelBtn.click();
    f.detectChanges();
  });

  it('Vue Installation : manifeste YAML, validation, historique, déploiement et contrôle local', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpInstallationPage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: acces }],
    });
    const store = TestBed.inject(ExpStore);
    await store.chargerTout();

    const f = TestBed.createComponent(ExpInstallationPage);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;

    const verInput = root.querySelector('#exp-yaml-version') as HTMLInputElement;
    verInput.value = 'v1.3.1'; verInput.dispatchEvent(new Event('input'));
    const yamlArea = root.querySelector('#exp-yaml-content') as HTMLTextAreaElement;
    yamlArea.value = 'apiVersion: forecast.rjs/v1\nkind: Instance\n'; yamlArea.dispatchEvent(new Event('input'));
    f.detectChanges();

    // Cliquer historique manifeste (click + keydown.enter)
    const manRow = root.querySelector('.exp-row-click') as HTMLElement;
    manRow.click();
    manRow.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    f.detectChanges();

    // Enregistrer + revalider manifeste
    (root.querySelector('.exp-panel .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    f.detectChanges();
    (root.querySelector('.exp-row-click') as HTMLElement).click();
    f.detectChanges();
    (root.querySelector('.exp-panel .exp-btn-ok') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.enregistrerManifeste).toHaveBeenCalled();
    expect(acces.validerManifeste).toHaveBeenCalled();

    // Basculer onglets déploiements, contrôles et retour manifestes
    const tabs = root.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs[1].click();
    f.detectChanges();
    expect(root.textContent).toContain('v1.3.0');
    tabs[2].click();
    f.detectChanges();
    expect(root.textContent).toContain('5/5 OK');
    tabs[0].click();
    f.detectChanges();

    const topBtns = root.querySelectorAll<HTMLButtonElement>('.exp-panel-head .exp-actions button');
    topBtns[1].click(); // contrôle local
    await f.whenStable();
    f.detectChanges();
    topBtns[0].click(); // tiroir déploiement
    f.detectChanges();
    (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    f.detectChanges();
    topBtns[0].click();
    f.detectChanges();

    const setDep = (sel: string, v: string, ev: 'input' | 'change' = 'input') => {
      const el = root.querySelector(sel) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      el.value = v; el.dispatchEvent(new Event(ev));
    };
    setDep('#exp-dep-source', 'local', 'change');
    setDep('#exp-dep-ref', 'v1.3.1');
    setDep('#exp-dep-sha', 'abc12345');
    setDep('#exp-dep-status', 'rollback', 'change');
    setDep('#exp-dep-summary', 'Déploiement test');
    const cbs = root.querySelectorAll<HTMLInputElement>('aside input[type="checkbox"]');
    cbs[0].checked = true; cbs[0].dispatchEvent(new Event('change'));
    cbs[1].checked = true; cbs[1].dispatchEvent(new Event('change'));
    f.detectChanges();

    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.executerControleLocal).toHaveBeenCalled();
    expect(acces.enregistrerDeploiement).toHaveBeenCalled();

    topBtns[0].click();
    f.detectChanges();
    root.querySelectorAll<HTMLButtonElement>('aside .exp-actions button')[1].click();
    f.detectChanges();

    // V2 : brouillon capacitaire, diff YAML ligne à ligne et assistant CLI M1–M6
    store.definirBrouillonYamlCapacite('apiVersion: forecast.rjs/v1\nkind: Instance\n');
    f.detectChanges();
    const capBtn = root.querySelector('section.exp-alert-info button.exp-btn-primary') as HTMLButtonElement;
    capBtn.click();
    f.detectChanges();
    expect(store.brouillonYamlCapacite()).toBeNull();

    topBtns[2].click(); // Comparer 2 révisions YAML
    f.detectChanges();
    expect(root.querySelector('.exp-diff-list')).not.toBeNull();
    (root.querySelectorAll<HTMLButtonElement>('aside .suite-drawer-close')[1])?.click();
    f.detectChanges();

    topBtns[3].click(); // Assistant CLI (M1-M6)
    f.detectChanges();
    const cliSel = root.querySelector('#exp-cli-mode') as HTMLSelectElement;
    if (cliSel) {
      cliSel.value = 'M4';
      cliSel.dispatchEvent(new Event('change'));
      f.detectChanges();
      expect(root.textContent).toContain('docker');
    }
  });

  it('Vue MCO : synchro nuit.json, sauvegarde 3-2-1, acquittement rituel et rotation secret', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpMcoPage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: acces }],
    });
    const store = TestBed.inject(ExpStore);
    await store.chargerTout();

    const f = TestBed.createComponent(ExpMcoPage);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;

    const topBtns = root.querySelectorAll<HTMLButtonElement>(':scope > .exp-actions > button');
    topBtns[0].click(); // sync nuit
    await f.whenStable();
    expect(acces.synchroniserNuits).toHaveBeenCalled();

    // Acquitter rituel
    (root.querySelector('.exp-btn-ok') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.acquitterRituel).toHaveBeenCalledWith('emr_1', 1, undefined);

    // Enregistrer sauvegarde : tous les champs + fermer/annuler
    topBtns[1].click();
    f.detectChanges();
    (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    f.detectChanges();
    topBtns[1].click();
    f.detectChanges();
    const bkpLoc = root.querySelector('#exp-bkp-loc') as HTMLSelectElement;
    bkpLoc.value = 's3'; bkpLoc.dispatchEvent(new Event('change'));
    const bkpFile = root.querySelector('#exp-bkp-file') as HTMLInputElement;
    bkpFile.value = 'backup-ext.dump.age'; bkpFile.dispatchEvent(new Event('input'));
    const bkpSha = root.querySelector('#exp-bkp-sha') as HTMLInputElement;
    bkpSha.value = 'abcd1234'; bkpSha.dispatchEvent(new Event('input'));
    const bkpCbs = root.querySelectorAll<HTMLInputElement>('aside input[type="checkbox"]');
    bkpCbs[0].checked = false; bkpCbs[0].dispatchEvent(new Event('change'));
    bkpCbs[1].checked = false; bkpCbs[1].dispatchEvent(new Event('change'));
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.enregistrerSauvegarde).toHaveBeenCalled();

    topBtns[1].click();
    f.detectChanges();
    root.querySelectorAll<HTMLButtonElement>('aside .exp-actions button')[1].click();
    f.detectChanges();

    // Noter rotation secret : catégorie + notes + fermer/annuler
    topBtns[2].click();
    f.detectChanges();
    (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    f.detectChanges();
    topBtns[2].click();
    f.detectChanges();
    const secCat = root.querySelector('#exp-sec-cat') as HTMLSelectElement;
    secCat.value = 'TLS_CERT'; secCat.dispatchEvent(new Event('change'));
    const secNotes = root.querySelector('#exp-sec-notes') as HTMLTextAreaElement;
    secNotes.value = 'Renouvellement certificat TLS'; secNotes.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.noterRotationSecret).toHaveBeenCalled();

    topBtns[2].click();
    f.detectChanges();
    root.querySelectorAll<HTMLButtonElement>('aside .exp-actions button')[1].click();
    f.detectChanges();

    // V2 : bascule Calendrier MCO + clôture fenêtre double-secret + nuit en échec
    store.secrets.set([
      ...store.secrets(),
      {
        id: 'ems_open', instanceId: 'eci_1', secretCategory: 'SOCLE_METRICS_TOKEN',
        rotatedAt: '2026-12-20T10:00:00Z', previousRemovedAt: null,
        nextDueAt: '2027-03-20', owner: 'admin', notes: 'Double-secret actif', revision: 1,
      },
    ]);
    store.etatMco.set({
      ...store.etatMco()!,
      nuits: [
        ...store.etatMco()!.nuits,
        { id: 'emn_ko', instanceId: 'eci_1', ranAt: '2026-12-26T03:30:00Z', durationMs: 900, nightState: 'echec', backupFile: '', backupBytes: 0, restoreOk: false, checksCount: 10, anomaliesCount: 2 },
      ],
    });
    f.detectChanges();
    const mcoTabs = root.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    mcoTabs[1].click(); // Calendrier MCO
    f.detectChanges();
    const cloreBtn = root.querySelector('.exp-btn-warn') as HTMLButtonElement;
    cloreBtn.click();
    await f.whenStable();
    expect(acces.cloreRotationSecret).toHaveBeenCalled();
    mcoTabs[0].click();
    f.detectChanges();
  });

  it('Vue Incidents : triage rapide, recherche runbooks, création, étapes, clôture et export post-mortem', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpIncidentsPage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: acces }],
    });
    const store = TestBed.inject(ExpStore);
    await store.chargerTout();

    const f = TestBed.createComponent(ExpIncidentsPage);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;

    // Filtrer via arbre de triage + recherche
    const triageTabs = root.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    triageTabs[5].click();
    f.detectChanges();
    expect(root.querySelectorAll('article.exp-card').length).toBe(1);
    triageTabs[0].click();
    f.detectChanges();
    const rbSearch = root.querySelector('.suite-search-input') as HTMLInputElement;
    rbSearch.value = 'I-01'; rbSearch.dispatchEvent(new Event('input'));
    f.detectChanges();
    expect(root.querySelectorAll('article.exp-card').length).toBe(1);
    rbSearch.value = ''; rbSearch.dispatchEvent(new Event('input'));
    f.detectChanges();

    // Ouvrir détail du ticket INC-001 (click + keydown.enter), valider étape 2, renseigner post-mortem, résoudre, exporter
    const ticketRow = root.querySelector('.exp-row-click') as HTMLElement;
    ticketRow.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    ticketRow.click();
    f.detectChanges();
    const pmArea = root.querySelector('#exp-inc-pm') as HTMLTextAreaElement;
    pmArea.value = 'Cause corrigée et validée'; pmArea.dispatchEvent(new Event('input'));
    f.detectChanges();

    const okBtns = root.querySelectorAll<HTMLButtonElement>('aside .exp-btn-ok');
    okBtns[0].click(); // valider étape 2
    await f.whenStable();
    f.detectChanges();
    okBtns[1].click(); // marquer résolu
    await f.whenStable();
    f.detectChanges();
    const allDrawerBtns = root.querySelectorAll<HTMLButtonElement>('aside button.exp-btn');
    allDrawerBtns[allDrawerBtns.length - 1].click(); // exporter post-mortem
    await f.whenStable();
    f.detectChanges();
    expect(acces.avancerEtape).toHaveBeenCalled();
    expect(acces.cloturerTicket).toHaveBeenCalled();
    expect(acces.exporterPostmortem).toHaveBeenCalledWith('eit_1');
    expect(root.textContent).toContain('# Post-mortem INC-001');

    // Simuler ticket résolu pour couvrir Clôturer + V2 Capitaliser KB + Enregistrer preuve RJSF-ME-02
    const fixerResolu = () => {
      store.incidents.set([{ ...store.incidents()[0], status: 'resolu' }]);
      f.detectChanges();
    };
    fixerResolu();
    const pontBtns1 = root.querySelectorAll<HTMLButtonElement>('#exp-inc-pont-prg-h ~ .exp-actions button');
    if (pontBtns1.length >= 2) {
      pontBtns1[0].click();
      await f.whenStable();
      expect(acces.capitaliserIncidentEnKb).toHaveBeenCalledWith('eit_1', {});
      fixerResolu();
      const pontBtns2 = root.querySelectorAll<HTMLButtonElement>('#exp-inc-pont-prg-h ~ .exp-actions button');
      pontBtns2[1].click();
      await f.whenStable();
      expect(acces.enregistrerPreuveProgramme).toHaveBeenCalledWith('eit_1', {});
      fixerResolu();
    }
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();

    // Ouvrir fiche runbook depuis une carte runbook
    (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    f.detectChanges();
    const rbCardBtns = root.querySelectorAll<HTMLButtonElement>('article.exp-card button');
    if (rbCardBtns.length >= 3) {
      rbCardBtns[2].click();
      f.detectChanges();
      (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement)?.click();
      f.detectChanges();
    }
    const headBtns = root.querySelectorAll<HTMLButtonElement>('.exp-panel-head .exp-actions button');
    headBtns[0].click();
    f.detectChanges();
    (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    f.detectChanges();
    headBtns[1].click();
    f.detectChanges();
    root.querySelectorAll<HTMLButtonElement>('aside .exp-actions button')[1].click();
    f.detectChanges();

    // Ouvrir depuis une carte runbook (exercice) puis soumettre
    (root.querySelectorAll<HTMLButtonElement>('article.exp-card button')[1]).click();
    f.detectChanges();
    const setInc = (sel: string, v: string, ev: 'input' | 'change' = 'input') => {
      const el = root.querySelector(sel) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      el.value = v; el.dispatchEvent(new Event(ev));
    };
    setInc('#exp-inc-title', 'Exercice I-01 complet');
    setInc('#exp-inc-sev', 'P2', 'change');
    setInc('#exp-inc-rb', 'I-12', 'change');
    setInc('#exp-inc-sym', 'Symptôme testé');
    const drillCb = root.querySelector('aside input[type="checkbox"]') as HTMLInputElement;
    drillCb.checked = false; drillCb.dispatchEvent(new Event('change'));
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.creerTicket).toHaveBeenCalled();
  });

  it('Vue Catalogue N3 (EXP-P3) : filtres, compatibilité SQL, matrice flotte, assistant install/désinstall 2 temps et tiroirs publication', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpCatalogueN3Page],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: acces }],
    });
    const store = TestBed.inject(ExpStore);
    await store.chargerTout();

    const f = TestBed.createComponent(ExpCatalogueN3Page);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;

    // 1. Catalogue des paquets N3 + filtres catégorie & recherche
    expect(root.querySelectorAll('article.exp-card').length).toBe(3);
    const catFilter = root.querySelector('#exp-dist-cat-filter') as HTMLSelectElement;
    catFilter.value = 'programme'; catFilter.dispatchEvent(new Event('change'));
    f.detectChanges();
    expect(root.querySelectorAll('article.exp-card').length).toBe(1);
    catFilter.value = ''; catFilter.dispatchEvent(new Event('change'));
    const search = root.querySelector('.suite-search-input') as HTMLInputElement;
    search.value = 'programme'; search.dispatchEvent(new Event('input'));
    f.detectChanges();
    expect(root.querySelectorAll('article.exp-card').length).toBe(1);
    search.value = ''; search.dispatchEvent(new Event('input'));
    f.detectChanges();

    // 2. Vérifier compatibilité SQL depuis une carte + afficher bannière conflits & prérequis
    const card2Btns = root.querySelectorAll<HTMLButtonElement>('article.exp-card:nth-child(2) button');
    card2Btns[0].click();
    await f.whenStable();
    f.detectChanges();
    expect(acces.verifierCompatibiliteDistrib).toHaveBeenCalled();
    expect(root.textContent).toContain('Collision SQL PRG');
    expect(root.textContent).toContain('Socle requis >=2.0.0');

    // 3. Planifier désinstallation depuis la carte programme (bascule vers Assistant)
    card2Btns[2].click();
    await f.whenStable();
    f.detectChanges();
    expect(acces.planifierDesinstallationDistrib).toHaveBeenCalled();
    expect(root.textContent).toContain('--purger-donnees');

    // 4. Onglet Matrice Flotte + filtre catégorie + planifier depuis une ligne non installée
    const tabs = root.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs[1].click();
    f.detectChanges();
    expect(root.querySelectorAll('tbody tr').length).toBe(3);
    const matCat = root.querySelector('#exp-dist-mat-cat') as HTMLSelectElement;
    matCat.value = 'exploitation'; matCat.dispatchEvent(new Event('change'));
    f.detectChanges();
    expect(root.querySelectorAll('tbody tr').length).toBe(1);
    (root.querySelector('tbody tr button') as HTMLButtonElement).click();
    await f.whenStable();
    f.detectChanges();
    expect(acces.planifierInstallationDistrib).toHaveBeenCalled();

    // 5. Assistant : changer instance, paquet, release, cible, remplacer, backupRef, tables + simuler/enregistrer/désinstaller
    const setVal = (sel: string, v: string, ev: 'input' | 'change' = 'input') => {
      const el = root.querySelector(sel) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      el.value = v; el.dispatchEvent(new Event(ev));
    };
    setVal('#exp-dist-ast-inst', 'eci_2', 'change');
    setVal('#exp-dist-ast-pkg', 'edp_2', 'change');
    setVal('#exp-dist-ast-rel', 'edr_2', 'change');
    setVal('#exp-dist-ast-cible', '/tmp/cible-test');
    setVal('#exp-dist-ast-backup', 'dump-test.dump');
    setVal('#exp-dist-ast-tables', 'PRG_items');
    const cbRemp = root.querySelector('#exp-dist-ast-remplacer') as HTMLInputElement;
    cbRemp.checked = true; cbRemp.dispatchEvent(new Event('change'));
    f.detectChanges();

    const astBtns = root.querySelectorAll<HTMLButtonElement>('.exp-grid-2 .exp-actions button');
    astBtns[0].click(); // compat
    await f.whenStable();
    astBtns[1].click(); // planifier install
    await f.whenStable();
    astBtns[3].click(); // planifier desinstall
    await f.whenStable();
    astBtns[2].click(); // enregistrer install (bascule matrice)
    await f.whenStable();
    f.detectChanges();
    expect(acces.enregistrerInstallationDistrib).toHaveBeenCalled();

    // 6. Tiroirs : Publier un paquet N3 + Enregistrer une version
    const headBtns = root.querySelectorAll<HTMLButtonElement>('.exp-panel-head .exp-actions button');
    headBtns[1].click(); // tiroir paquet
    f.detectChanges();
    setVal('#exp-dist-pkg-appid', 'atelier');
    setVal('#exp-dist-pkg-label', 'Atelier N3');
    setVal('#exp-dist-pkg-cat', 'metier', 'change');
    setVal('#exp-dist-pkg-desc', 'Application de test');
    setVal('#exp-dist-pkg-schema', 'public');
    setVal('#exp-dist-pkg-sqlprefix', 'AT');
    setVal('#exp-dist-pkg-chub', 'CHUB.AT.');
    setVal('#exp-dist-pkg-path', '/atelier');
    setVal('#exp-dist-pkg-n2', 'budget');
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    f.detectChanges();
    expect(acces.publierPaquetDistrib).toHaveBeenCalled();

    headBtns[0].click(); // tiroir release
    f.detectChanges();
    setVal('#exp-dist-rel-pkg', 'edp_2', 'change');
    setVal('#exp-dist-rel-ver', '1.4.0');
    setVal('#exp-dist-rel-archive', 'programme-1.4.0.tgz');
    setVal('#exp-dist-rel-sha', 'deadbeef');
    setVal('#exp-dist-rel-socle', '>=1.3.0 <2.0.0');
    setVal('#exp-dist-rel-notes', 'Release test');
    f.detectChanges();
    const drawers = root.querySelectorAll<HTMLElement>('aside');
    const relDrawer = drawers[drawers.length - 1];
    (relDrawer.querySelector('.exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.enregistrerReleaseDistrib).toHaveBeenCalled();

    // Revenir sur l'onglet catalogue, réinitialiser le filtre et couvrir Planifier installation + V2 import manifeste-app.json + simulateur désinstall 2 temps
    tabs[0].click();
    f.detectChanges();
    const catFilter2 = root.querySelector('#exp-dist-cat-filter') as HTMLSelectElement;
    catFilter2.value = ''; catFilter2.dispatchEvent(new Event('change'));
    f.detectChanges();
    (root.querySelectorAll<HTMLButtonElement>('article.exp-card:nth-child(2) button')[1]).click();
    await f.whenStable();

    // V2 : Simulateur désinstallation 2 temps depuis matrice croisée + Import guidé manifeste-app.json
    tabs[0].click();
    f.detectChanges();
    const simDesBtn = root.querySelector('#exp-dist-cross-h ~ .exp-table-wrap button.exp-btn-danger') as HTMLButtonElement;
    if (simDesBtn) {
      simDesBtn.click();
      await f.whenStable();
      f.detectChanges();
      expect(acces.planifierDesinstallationDistrib).toHaveBeenCalled();
    }
    headBtns[2].click(); // Importer manifeste-app.json
    f.detectChanges();
    const impArea = root.querySelector('#exp-dist-import-json') as HTMLTextAreaElement;
    if (impArea) {
      impArea.value = '{"id":"demo-n3","libelle":"Démo N3","version":"1.0.0","categorie":"metier","database":{"schema":"public","prefix":"DN"},"chubPrefix":"CHUB.DEMO.","empreinteGlobale":"abc123def456"}';
      impArea.dispatchEvent(new Event('input'));
      f.detectChanges();
      const analyseBtn = root.querySelector('#exp-dist-import-json')?.closest('.exp-form')?.querySelector('button.exp-btn-primary') as HTMLButtonElement;
      analyseBtn?.click();
      f.detectChanges();
      expect(root.textContent).toContain('demo-n3');
    }
  });

  it('Vue Supervision : alertes actives, acquittement, sparklines SVG, filtres, édition seuils et export OBS-01', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpSupervisionPage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: acces }],
    });
    const store = TestBed.inject(ExpStore);
    await store.chargerTout();

    const f = TestBed.createComponent(ExpSupervisionPage);
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;

    expect(root.querySelectorAll('rjs-suite-sparkline').length).toBe(4);
    expect(root.querySelectorAll('.exp-alert-item').length).toBe(1);

    // Acquitter, escalader et résoudre une alerte + profondeur 20/50/100
    (root.querySelector('.exp-alert-item .exp-btn-danger') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.escaladerAlerteEnIncident).toHaveBeenCalledWith('esa_1', {});
    (root.querySelector('.exp-alert-item .exp-btn-warn') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.acquitterAlerte).toHaveBeenCalledWith('esa_1', 1, { status: 'acknowledged' });
    (root.querySelector('.exp-alert-item .exp-btn-ok') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.acquitterAlerte).toHaveBeenCalledWith('esa_1', 1, { status: 'resolved' });
    const profBtns = root.querySelectorAll<HTMLButtonElement>('[role="group"] button.exp-tab');
    if (profBtns.length >= 2) {
      profBtns[1].click();
      f.detectChanges();
      profBtns[2]?.click();
      f.detectChanges();
    }

    // Capturer + Exporter config OBS-01 + basculer onglets prom/alerts/grafana + fermer
    const actionBtns = root.querySelectorAll<HTMLButtonElement>(':scope > .exp-actions button');
    actionBtns[0].click();
    await f.whenStable();
    expect(acces.capturerMetriques).toHaveBeenCalled();

    actionBtns[1].click();
    await f.whenStable();
    f.detectChanges();
    expect(acces.exporterConfigMonitoring).toHaveBeenCalled();
    const cfgTabs = root.querySelectorAll<HTMLButtonElement>('aside [role="tab"]');
    cfgTabs[1].click();
    f.detectChanges();
    expect(root.textContent).toContain('rjs-forecast-disponibilite');
    cfgTabs[2].click();
    f.detectChanges();
    expect(root.textContent).toContain('RJS Forecast');
    cfgTabs[0].click();
    f.detectChanges();
    (root.querySelector('aside .suite-drawer-close') as HTMLButtonElement).click();
    f.detectChanges();

    // Filtrer famille + ouvrir édition seuils + modifier et enregistrer
    const famTabs = root.querySelectorAll<HTMLButtonElement>('.exp-panel [role="tab"]');
    famTabs[1].click();
    f.detectChanges();
    expect(root.querySelectorAll('tbody tr').length).toBe(1);
    famTabs[0].click();
    f.detectChanges();
    expect(root.querySelectorAll('tbody tr').length).toBe(2);

    (root.querySelector('tbody button.exp-btn') as HTMLButtonElement).click();
    f.detectChanges();
    const warnIn = root.querySelector('#exp-sup-warn') as HTMLInputElement;
    warnIn.value = '220'; warnIn.dispatchEvent(new Event('input'));
    const critIn = root.querySelector('#exp-sup-crit') as HTMLInputElement;
    critIn.value = '950'; critIn.dispatchEvent(new Event('input'));
    const compSel = root.querySelector('#exp-sup-comp') as HTMLSelectElement;
    compSel.value = 'lt'; compSel.dispatchEvent(new Event('change'));
    const cb = root.querySelector('aside input[type="checkbox"]') as HTMLInputElement;
    cb.checked = false; cb.dispatchEvent(new Event('change'));
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.modifierSeuilsMetrique).toHaveBeenCalled();
  });

  it('Vue Disponibilité : jauges SVG SLO, budget d’erreur, 5 sondes synthétiques et édition cibles SLO', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpDisponibilitePage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: acces }],
    });
    const store = TestBed.inject(ExpStore);
    await store.chargerTout();

    const f = TestBed.createComponent(ExpDisponibilitePage);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;

    expect(root.querySelectorAll('rjs-suite-gauge').length).toBe(2);
    expect(root.querySelector('rjs-suite-uptime-bar')).not.toBeNull();
    expect(root.textContent).toContain('43.2');
    expect(root.textContent).toContain('VPS-STG');
    expect(root.textContent).toContain('csp_nonce_headers');

    const topBtns = root.querySelectorAll<HTMLButtonElement>(':scope > .exp-actions button');
    topBtns[0].click();
    await f.whenStable();
    expect(acces.executerSondes).toHaveBeenCalled();

    topBtns[1].click();
    f.detectChanges();
    const setIn = (sel: string, val: string) => {
      const el = root.querySelector(sel) as HTMLInputElement;
      el.value = val; el.dispatchEvent(new Event('input'));
    };
    setIn('#exp-slo-avail', '9950');
    setIn('#exp-slo-read', '120');
    setIn('#exp-slo-write', '300');
    setIn('#exp-slo-night', '24');
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.modifierSlo).toHaveBeenCalled();

    // Couvrir états warning/critical
    store.sloData.set({
      ...store.sloData()!,
      slo: { ...store.sloCourant()!, etatSlo: 'critical', budgetRestantMin: 0, budgetConsommePct: 100, tauxConformiteLatencePct: 70 },
    });
    f.detectChanges();
    store.sloData.set({
      ...store.sloData()!,
      slo: { ...store.sloCourant()!, etatSlo: 'warning', budgetRestantMin: 10, budgetConsommePct: 60, tauxConformiteLatencePct: 90 },
    });
    f.detectChanges();
  });

  it('Vue Performances : baselines, import banc JSON, santé PG 17, recherche x-request-id et simulateur T1–T4 SQL', async () => {
    const acces = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpPerformancesPage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: acces }],
    });
    const store = TestBed.inject(ExpStore);
    await store.chargerTout();

    const f = TestBed.createComponent(ExpPerformancesPage);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const root = f.nativeElement as HTMLElement;

    expect(acces.simulerCapacite).toHaveBeenCalled();
    expect(root.querySelectorAll('rjs-suite-gauge').length).toBe(1);
    expect(root.textContent).toContain('volumetrie_10k');
    expect(root.textContent).toContain('T2');

    // Recherche x-request-id
    const reqIn = root.querySelector('#exp-perf-reqid-input') as HTMLInputElement;
    reqIn.value = 'req-42'; reqIn.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('#exp-perf-reqid-h')!.closest('section')!.querySelector('button.exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    f.detectChanges();
    expect(acces.rechercherReqId).toHaveBeenCalledWith('req-42', 'eci_1');
    expect(root.textContent).toContain('rjs:req-42');

    // Simulateur presets T1..T4 + saisie manuelle
    const presetBtns = root.querySelectorAll<HTMLButtonElement>('#exp-perf-sim-h ~ .exp-actions button');
    presetBtns[3].click();
    await f.whenStable();
    const simReplicas = root.querySelector('#exp-sim-replicas') as HTMLInputElement;
    simReplicas.value = ''; simReplicas.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('#exp-perf-sim-h')!.closest('section')!.querySelector('button.exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();

    // Importer un banc JSON
    (root.querySelector(':scope > .exp-actions button') as HTMLButtonElement).click();
    f.detectChanges();
    const kindSel = root.querySelector('#exp-bench-kind') as HTMLSelectElement;
    kindSel.value = 'volumetrie_50k'; kindSel.dispatchEvent(new Event('change'));
    const shaIn = root.querySelector('#exp-bench-sha') as HTMLInputElement;
    shaIn.value = 'abc123'; shaIn.dispatchEvent(new Event('input'));
    const valIn = root.querySelector('#exp-bench-val') as HTMLInputElement;
    valIn.value = '1820'; valIn.dispatchEvent(new Event('input'));
    const jsonIn = root.querySelector('#exp-bench-json') as HTMLTextAreaElement;
    jsonIn.value = '{"p50Ms":18.2}'; jsonIn.dispatchEvent(new Event('input'));
    const notesIn = root.querySelector('#exp-bench-notes') as HTMLInputElement;
    notesIn.value = 'Test unitaire'; notesIn.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.importerBanc).toHaveBeenCalled();

    // Modifier une baseline
    (root.querySelector('#exp-perf-bl-h')!.closest('section')!.querySelector('tbody button.exp-btn') as HTMLButtonElement).click();
    f.detectChanges();
    const blRef = root.querySelector('#exp-bl-ref') as HTMLInputElement;
    blRef.value = '910'; blRef.dispatchEvent(new Event('input'));
    const blLim = root.querySelector('#exp-bl-limit') as HTMLInputElement;
    blLim.value = '20'; blLim.dispatchEvent(new Event('input'));
    f.detectChanges();
    (root.querySelector('aside .exp-btn-primary') as HTMLButtonElement).click();
    await f.whenStable();
    expect(acces.modifierBaseline).toHaveBeenCalled();

    // V2 : générer brouillon YAML depuis le simulateur capacitaire (OUT-SUP-03 -> OUT-MNT-01)
    const navSpyPerf = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const yamlGenBtn = root.querySelector('#exp-perf-sim-h')?.closest('section')?.querySelector('button.exp-btn-ok') as HTMLButtonElement;
    if (yamlGenBtn) {
      yamlGenBtn.click();
      f.detectChanges();
      expect(store.brouillonYamlCapacite()).toContain('apiVersion: forecast.rjs/v1');
      expect(navSpyPerf).toHaveBeenCalledWith('/exploitation/installation');
    }
  });

  it('Couverture V2 exhaustive : Cadre (4 bandeaux + 5 actions), Maintenance (Topologie/Diff/CLI/Import), MCO/Incidents (?runbook/PM) & Supervision/Perf', async () => {
    // 1. Cadre : 4 bandeaux d'alerte + 5 actions rapides + navigation rubriques
    const accesCadre = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpCadrePage],
      providers: [provideRouter([]), { provide: ExpAcces, useValue: accesCadre }],
    });
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fc = TestBed.createComponent(ExpCadrePage);
    fc.detectChanges();
    await fc.whenStable();
    fc.detectChanges();
    const storeCadre = fc.debugElement.injector.get(ExpStore);
    const rootC = fc.nativeElement as HTMLElement;

    // Bandeau alerte critique -> MCO -> SLO -> Perf
    storeCadre.alertes.set([{ ...storeCadre.alertes()[0], severity: 'critical', status: 'active' }]);
    fc.detectChanges();
    storeCadre.alertes.set([]);
    storeCadre.syntheseData.set({
      ...SYNTHESE_MOCK,
      synthese: { ...SYNTHESE_MOCK.synthese!, dernierEtatNuit: 'echec', regle321Conforme: false },
    });
    fc.detectChanges();
    storeCadre.syntheseData.set(SYNTHESE_MOCK);
    storeCadre.sloData.set({
      ...storeCadre.sloData()!,
      slo: { ...storeCadre.sloCourant()!, etatSlo: 'critical', budgetConsommePct: 85 },
    });
    fc.detectChanges();
    storeCadre.sloData.set({
      ...storeCadre.sloData()!,
      slo: { ...storeCadre.sloCourant()!, etatSlo: 'ok', budgetConsommePct: 5 },
    });
    storeCadre.bancs.set([{ ...storeCadre.bancs()[0], status: 'regression' }]);
    fc.detectChanges();

    // Déclencher les 3 autres actions rapides (sync-night, incident, install) + fermer toast
    const btnNew = rootC.querySelector('.astra-new-button') as HTMLButtonElement;
    for (const idx of [2, 3, 4]) {
      btnNew.click();
      fc.detectChanges();
      const items = rootC.querySelectorAll<HTMLButtonElement>('.astra-new-menu button');
      items[idx]?.click();
      await fc.whenStable();
      fc.detectChanges();
    }
    storeCadre.notifier({ text: 'Notification V2' });
    fc.detectChanges();
    (rootC.querySelector('.astra-toast-close') as HTMLButtonElement | null)?.click();
    fc.detectChanges();
    TestBed.resetTestingModule();

    // 2. Inventaire V2 : topologie absente puis dégradée + tous KPI clicks + fiche instance complète & vide
    const accesInv = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpInventairePage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: accesInv }],
    });
    const storeInv = TestBed.inject(ExpStore);
    const navInv = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await storeInv.chargerTout();
    const fi = TestBed.createComponent(ExpInventairePage);
    fi.detectChanges();
    await fi.whenStable();
    fi.detectChanges();
    const rootI = fi.nativeElement as HTMLElement;

    // Cliquer chaque KPI
    rootI.querySelectorAll<HTMLElement>('.suite-kpi-card').forEach((c) => c.click());
    expect(navInv).toHaveBeenCalled();

    // Topologie dégradée (moteurs KO, SBOM absent, schémas warning/missing)
    storeInv.topologie.set({
      pgVersion: 'PostgreSQL 17',
      nodeVersion: 'v26',
      moteurPrincipalOk: false,
      moteurExploitationOk: false,
      sbomPresent: false,
      sbomPath: '.livraison/sbom-cyclonedx-1.5.json',
      schemas: [
        { nom: 'public', role: 'M1', moteur: 'M1', present: true, tablesCount: 2, status: 'ok' },
        { nom: 'Financement', role: 'F', moteur: 'F', present: true, tablesCount: 0, status: 'warning' },
        { nom: 'Program', role: 'P', moteur: 'M2', present: false, tablesCount: 0, status: 'missing' },
        { nom: 'Operations', role: 'O', moteur: 'M2', present: true, tablesCount: 10, status: 'ok' },
      ],
      liensAdmin: [{ code: 'ADMIN', label: 'Admin', route: '/admin' }],
    });
    storeInv.syntheseData.set({
      ...SYNTHESE_MOCK,
      synthese: {
        ...SYNTHESE_MOCK.synthese!,
        ageDerniereNuitHeures: null,
        regle321Conforme: false,
        rituelsEnRetard: 2,
        incidentsP1P2Ouverts: 1,
        niveauSante: 'critique',
      },
    });
    fi.detectChanges();

    // Fiche Instance : raccourcis navigation + champs status/url/notes + sauvegarde
    const firstRow = rootI.querySelector('tbody tr') as HTMLElement;
    firstRow.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fi.detectChanges();
    const setI = (sel: string, val: string, ev: 'input' | 'change' = 'input') => {
      const el = rootI.querySelector(sel) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
      if (el) { el.value = val; el.dispatchEvent(new Event(ev)); }
    };
    setI('#exp-fiche-status', 'hors_ligne', 'change');
    setI('#exp-fiche-url', 'https://local.test');
    setI('#exp-fiche-notes', 'Notes fiche V2');
    fi.detectChanges();
    rootI.querySelectorAll<HTMLButtonElement>('aside button.exp-btn').forEach((b) => {
      if (b.textContent?.includes('Ouvrir')) b.click();
    });
    storeInv.topologie.set(null);
    fi.detectChanges();
    TestBed.resetTestingModule();

    // 3. Installation V2 : 2 révisions YAML (diff add/del/ctx + sélecteurs A/B), CLI M1..M6 + ignorer brouillon
    const accesInst = makeMockAcces();
    accesInst.listerManifestes.mockResolvedValue({
      items: [
        { id: 'ecm_2', instanceId: 'eci_1', versionLabel: 'v2.0', yamlContent: 'apiVersion: forecast.rjs/v1\nkind: Instance\nreplicas: 2\n', validationOk: false, validationErrors: ['Champ manquant'], validatedAt: null, revision: 1 },
        { id: 'ecm_1', instanceId: 'eci_1', versionLabel: 'v1.3', yamlContent: 'apiVersion: forecast.rjs/v1\nkind: Instance\nreplicas: 1\n', validationOk: true, validationErrors: [], validatedAt: '2026-12-27T08:00:00Z', revision: 1 },
      ],
    });
    TestBed.configureTestingModule({
      imports: [ExpInstallationPage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: accesInst }],
    });
    const storeInst = TestBed.inject(ExpStore);
    await storeInst.chargerTout();
    storeInst.definirBrouillonYamlCapacite('apiVersion: forecast.rjs/v1\n');
    const finst = TestBed.createComponent(ExpInstallationPage);
    finst.detectChanges();
    const rootInst = finst.nativeElement as HTMLElement;
    // Ignorer le brouillon capacitaire
    rootInst.querySelectorAll<HTMLButtonElement>('section.exp-alert-info button')[1]?.click();
    finst.detectChanges();
    expect(storeInst.brouillonYamlCapacite()).toBeNull();
    // Diff YAML avec 2 révisions distinctes + changer rev A et rev B
    const instTopBtns = rootInst.querySelectorAll<HTMLButtonElement>('.exp-panel-head .exp-actions button');
    instTopBtns[2].click();
    finst.detectChanges();
    const selA = rootInst.querySelector('#exp-diff-rev-a') as HTMLSelectElement;
    const selB = rootInst.querySelector('#exp-diff-rev-b') as HTMLSelectElement;
    selA.value = 'ecm_1'; selA.dispatchEvent(new Event('change'));
    selB.value = 'ecm_2'; selB.dispatchEvent(new Event('change'));
    finst.detectChanges();
    expect(rootInst.querySelectorAll('.exp-diff-line[data-kind="add"]').length).toBeGreaterThan(0);
    // CLI M1..M6 + copie
    instTopBtns[3].click();
    finst.detectChanges();
    const cliSel = rootInst.querySelector('#exp-cli-mode') as HTMLSelectElement;
    for (const mode of ['M1', 'M2', 'M3', 'M4', 'M5', 'M6']) {
      cliSel.value = mode; cliSel.dispatchEvent(new Event('change'));
      finst.detectChanges();
    }
    rootInst.querySelectorAll<HTMLButtonElement>('aside button.exp-btn')[0]?.click();
    TestBed.resetTestingModule();

    // 4. Catalogue N3 V2 : import JSON invalide puis valide -> pré-remplir paquet & release + copie désinstall
    const accesCat = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpCatalogueN3Page],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: accesCat }],
    });
    const storeCat = TestBed.inject(ExpStore);
    await storeCat.chargerTout();
    const fcat = TestBed.createComponent(ExpCatalogueN3Page);
    fcat.detectChanges();
    const rootCat = fcat.nativeElement as HTMLElement;
    const catHeadBtns = rootCat.querySelectorAll<HTMLButtonElement>('.exp-panel-head .exp-actions button');
    catHeadBtns[2].click(); // Importer manifeste-app.json
    fcat.detectChanges();
    const impArea = rootCat.querySelector('#exp-dist-import-json') as HTMLTextAreaElement;
    impArea.value = '{invalid json';
    impArea.dispatchEvent(new Event('input'));
    fcat.detectChanges();
    const impForm = impArea.closest('.exp-form')!;
    (impForm.querySelector('button.exp-btn-primary') as HTMLButtonElement).click();
    fcat.detectChanges();
    expect(rootCat.querySelector('.exp-alert-error')).not.toBeNull();
    impArea.value = '{"id":"test-pkg","libelle":"Test Pkg","version":"2.0.0","categorie":"programme","database":{"schema":"Program","prefix":"TP"},"chubPrefix":"CHUB.TP.","basePath":"/tp","empreinteGlobale":"deadbeef0123456789"}';
    impArea.dispatchEvent(new Event('input'));
    fcat.detectChanges();
    (impForm.querySelector('button.exp-btn-primary') as HTMLButtonElement).click();
    fcat.detectChanges();
    const previewBtns = impForm.querySelectorAll<HTMLButtonElement>('.exp-card button');
    previewBtns[0]?.click(); // Vers paquet
    fcat.detectChanges();
    catHeadBtns[2].click();
    fcat.detectChanges();
    const previewBtns2 = rootCat.querySelectorAll<HTMLButtonElement>('#exp-dist-import-json ~ * button, .exp-card button');
    previewBtns2[previewBtns2.length - 1]?.click(); // Vers release
    fcat.detectChanges();
    TestBed.resetTestingModule();

    // 5. Supervision & Performances V2 : aperçu seuil live (lt/eq/gt), copie JSON, T1 & T4 YAML + cacheHit dégradé
    const accesPerf = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpPerformancesPage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: accesPerf }],
    });
    const storePerf = TestBed.inject(ExpStore);
    await storePerf.chargerTout();
    storePerf.bancs.set([{ ...storePerf.bancs()[0], status: 'regression' }]);
    storePerf.sqlSante.set({
      ...storePerf.sqlSante()!,
      live: { ...storePerf.sqlSante()!.live!, cacheHitPct: 94.5 },
    });
    const fperf = TestBed.createComponent(ExpPerformancesPage);
    fperf.detectChanges();
    await fperf.whenStable();
    fperf.detectChanges();
    const rootP = fperf.nativeElement as HTMLElement;
    expect(rootP.querySelector('.exp-alert-warn')).not.toBeNull();
    rootP.querySelectorAll<HTMLButtonElement>(':scope > .exp-actions button')[1]?.click(); // Copier JSON
    // Preset T4 avec PgBouncer requis
    accesPerf.simulerCapacite.mockResolvedValueOnce({
      entree: { users: 600, opsTotal: 5500000, replicas: 8 },
      recommandation: { profil: 'T4', instancesApi: 8, soclePgPool: 32, soclePartitionCache: 256, sharedBuffersMb: 8192, workMemMb: 64, maxConnections: 400, ramTotaleGo: 32, pgBouncerRequis: true },
    });
    rootP.querySelectorAll<HTMLButtonElement>('#exp-perf-sim-h ~ .exp-actions button')[3]?.click();
    await fperf.whenStable();
    fperf.detectChanges();
    expect(rootP.textContent).toContain('T4');
    TestBed.resetTestingModule();

    // 6. Supervision V2 : aperçu seuil live (ok/warn/crit) + alerte liée + toutes familles
    const accesSup = makeMockAcces();
    TestBed.configureTestingModule({
      imports: [ExpSupervisionPage],
      providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: accesSup }],
    });
    const storeSup = TestBed.inject(ExpStore);
    await storeSup.chargerTout();
    storeSup.alertes.set([{ ...storeSup.alertes()[0], severity: 'critical', linkedTicketId: 'eit_9' }]);
    const fsup = TestBed.createComponent(ExpSupervisionPage);
    fsup.detectChanges();
    const rootS = fsup.nativeElement as HTMLElement;
    expect(rootS.querySelector('.exp-alert-error')).not.toBeNull();
    rootS.querySelectorAll<HTMLButtonElement>('.exp-panel [role="tab"]').forEach((t) => { t.click(); fsup.detectChanges(); });
    rootS.querySelectorAll<HTMLButtonElement>('.exp-panel [role="tab"]')[0]?.click();
    fsup.detectChanges();
    (rootS.querySelector('tbody button.exp-btn') as HTMLButtonElement).click();
    fsup.detectChanges();
    const wIn = rootS.querySelector('#exp-sup-warn') as HTMLInputElement;
    const cIn = rootS.querySelector('#exp-sup-crit') as HTMLInputElement;
    const cSel = rootS.querySelector('#exp-sup-comp') as HTMLSelectElement;
    for (const [comp, w, c] of [['gt', '100', '200'], ['lt', '500', '400'], ['eq', '320', '320'], ['gt', '', '']] as const) {
      cSel.value = comp; cSel.dispatchEvent(new Event('change'));
      wIn.value = w; wIn.dispatchEvent(new Event('input'));
      cIn.value = c; cIn.dispatchEvent(new Event('input'));
      fsup.detectChanges();
    }
  });
});
