import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import '../platform/interfaces.gen';
import { suiteTools } from '../suite-cadre';
import { texteDuSite } from '../core/textes';
import { SuiteEcran } from '../suite-cadre/essais/suite-ecran';
import { MaintenanceCadrePage } from './cadre/maintenance-cadre.page';
import { McoCadrePage } from './cadre/mco-cadre.page';
import { SupervisionCadrePage } from './cadre/supervision-cadre.page';
import { MAINTENANCE_APPLICATION, MAINTENANCE_SUITE } from './maintenance.application';
import { MCO_APPLICATION, MCO_SUITE } from './mco.application';
import { SUPERVISION_APPLICATION, SUPERVISION_SUITE } from './supervision.application';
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
import { McoAccueilPage } from './vues/mco-accueil.page';
import { SupervisionAccueilPage } from './vues/supervision-accueil.page';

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
          basePath: '/maintenance', latestVersion: '1.3.0', servicesN2: [], revision: 1,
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
        { nom: 'Operations', role: 'Moteur 2 · Maintenance, MCO et Supervision', moteur: 'Moteur Exploitation', present: true, tablesCount: 22, status: 'ok' },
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

/** Ouvre un outil, ses données lues ; `avant` change ces données avant qu'il ne se dessine. */
async function ouvrir<T>(page: Type<T>, { acces = makeMockAcces(), avant, seul = false }: { acces?: ReturnType<typeof makeMockAcces>; avant?: (store: ExpStore) => void; seul?: boolean } = {}) {
  TestBed.configureTestingModule({
    imports: [page],
    providers: [provideRouter([]), ExpStore, { provide: ExpAcces, useValue: acces }],
  });
  const commun = TestBed.inject(ExpStore);
  // Un cadre lit lui-même ce dont sa famille a besoin.
  if (!seul) await commun.chargerTout();
  avant?.(commun);
  const router = TestBed.inject(Router);
  const naviguer = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const vue = TestBed.createComponent(page);
  const ecran = new SuiteEcran(vue);
  await ecran.pret();
  // Le cadre tient sa propre mémoire ; un outil ouvert seul lit celle de l’essai.
  const store = vue.debugElement.injector.get(ExpStore);
  return { acces, ecran, store, naviguer };
}

describe('Les trois unions · leurs fiches et leurs cadres', () => {
  it('chaque fiche charge son cadre et ses écrans à l’ouverture', async () => {
    const cadres = await Promise.all([MAINTENANCE_APPLICATION, MCO_APPLICATION, SUPERVISION_APPLICATION].map((a) => a.routes[0].loadComponent?.()));
    expect(cadres).toEqual([MaintenanceCadrePage, McoCadrePage, SupervisionCadrePage]);
    const ecrans = await Promise.all([MAINTENANCE_SUITE, MCO_SUITE, SUPERVISION_SUITE].map((fiche) => Promise.all(suiteTools(fiche).map(({ tool }) => tool.load()))));
    expect(ecrans).toEqual([
      [ExpInventairePage, ExpInstallationPage, ExpCatalogueN3Page],
      [McoAccueilPage, ExpMcoPage, ExpIncidentsPage],
      [SupervisionAccueilPage, ExpSupervisionPage, ExpDisponibilitePage, ExpPerformancesPage],
    ]);
  });

  it('une ancienne adresse d’Exploitation mène à l’enfant, sans perdre ce qu’on lui demandait', () => {
    const anciennes = [MAINTENANCE_APPLICATION, MCO_APPLICATION, SUPERVISION_APPLICATION].flatMap((a) => a.routes.slice(1));
    expect(anciennes.map((route) => [route.path, route.redirectTo])).toEqual([
      ['exploitation', 'maintenance'], ['exploitation/installation', 'maintenance/installation'], ['exploitation/catalogue-n3', 'maintenance/catalogue'],
      ['exploitation/mco', 'mco/sauvegarde'], ['exploitation/incidents', 'mco/incidents'],
      ['exploitation/supervision', 'supervision/alertes'], ['exploitation/disponibilite', 'supervision/disponibilite'], ['exploitation/performances', 'supervision/performances'],
    ]);
  });

  it('un cadre montre ses enfants, même celui qui vit ailleurs, et ne lit que ce qu’ils montrent', async () => {
    const { acces, ecran } = await ouvrir(McoCadrePage, { seul: true });
    expect(ecran.tous('.suite-families li')).toHaveLength(0);
    expect(ecran.tous('.suite-nav-link')).toHaveLength(4);
    expect(ecran.tous('.suite-tab-out')).toHaveLength(1);
    expect(ecran.tous('.astra-bridge').map((pont) => pont.getAttribute('href'))).toEqual(['/maintenance', '/supervision', '/ticketing', '/programme/portail']);
    expect(ecran.tous('.suite-apps [data-teinte]')).toHaveLength(2);
    expect(acces.listerRituels).toHaveBeenCalled();
    expect(acces.listerAlertes).not.toHaveBeenCalled();
    expect(acces.listerManifestes).not.toHaveBeenCalled();
  });

  it('l’instance choisie reste la même d’une famille à l’autre', async () => {
    const { acces, ecran } = await ouvrir(MaintenanceCadrePage, { seul: true });
    const choix = ecran.un<HTMLSelectElement>('.suite-titlebar-commands select');
    expect(choix.value).toBe('eci_1');
    choix.value = 'eci_2';
    choix.dispatchEvent(new Event('change'));
    await ecran.pret();
    const voisine = new SuiteEcran(TestBed.createComponent(SupervisionCadrePage));
    await voisine.pret();
    expect(acces.lireSynthese).toHaveBeenLastCalledWith('eci_2');
  });

  const choisir = async (ecran: SuiteEcran<unknown>, lettre: string) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '+', cancelable: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: lettre, cancelable: true }));
    await ecran.pret();
  };

  it('« Nouveau » lance une mesure de Supervision', async () => {
    const { acces, ecran } = await ouvrir(SupervisionCadrePage);
    await choisir(ecran, 'C');
    expect(acces.capturerMetriques).toHaveBeenCalled();
    expect(ecran.un('.astra-toast a').getAttribute('href')).toBe('/supervision/alertes');
    await choisir(ecran, 'S');
    expect(acces.executerSondes).toHaveBeenCalled();
    expect(ecran.un('.astra-toast a').getAttribute('href')).toBe('/supervision/disponibilite');
  });

  it('« Nouveau » relit les nuits ou ouvre l’outil où saisir', async () => {
    const mco = await ouvrir(McoCadrePage);
    await choisir(mco.ecran, 'N');
    expect(mco.acces.synchroniserNuits).toHaveBeenCalled();
    await choisir(mco.ecran, 'I');
    expect(mco.naviguer.mock.calls.map(([adresse]) => adresse)).toEqual([['/mco/sauvegarde'], ['/mco/incidents']]);
    TestBed.resetTestingModule();
    const maintenance = await ouvrir(MaintenanceCadrePage);
    await choisir(maintenance.ecran, 'Y');
    expect(maintenance.naviguer).toHaveBeenCalledWith(['/maintenance/installation'], { queryParams: {} });
  });

  const alerte = async (ecran: SuiteEcran<unknown>) => { await ecran.pret(); return ecran.racine.querySelector('.astra-closing-banner a')?.getAttribute('href') ?? null; };

  it('Supervision montre une seule alerte, la plus pressante', async () => {
    const { ecran, store } = await ouvrir(SupervisionCadrePage);
    expect(await alerte(ecran)).toBeNull();
    store.bancs.set([{ ...store.bancs()[0], status: 'regression' }]);
    expect(await alerte(ecran)).toBe('/supervision/performances');
    store.sloData.set({ ...store.sloData()!, slo: { ...store.sloCourant()!, etatSlo: 'critical', budgetConsommePct: 85 } });
    expect(await alerte(ecran)).toBe('/supervision/disponibilite');
    store.alertes.set([{ ...store.alertes()[0], severity: 'critical', status: 'active' }]);
    expect(await alerte(ecran)).toBe('/supervision/alertes');
  });

  it('MCO fait passer un incident grave avant une sauvegarde à reprendre', async () => {
    const { ecran, store } = await ouvrir(McoCadrePage);
    expect(await alerte(ecran)).toBeNull();
    store.syntheseData.set({ ...SYNTHESE_MOCK, synthese: { ...SYNTHESE_MOCK.synthese!, dernierEtatNuit: 'echec' } });
    expect(await alerte(ecran)).toBe('/mco/sauvegarde');
    store.syntheseData.set({ ...SYNTHESE_MOCK, synthese: { ...SYNTHESE_MOCK.synthese!, dernierEtatNuit: 'echec', incidentsP1P2Ouverts: 1 } });
    expect(await alerte(ecran)).toBe('/mco/incidents');
  });

  it('Maintenance signale les applications à mettre à jour', async () => {
    const { ecran, store } = await ouvrir(MaintenanceCadrePage);
    store.matriceFlotte.set(store.matriceFlotte().map((m) => ({ ...m, aMettreAJour: false })));
    expect(await alerte(ecran)).toBeNull();
    store.matriceFlotte.set(store.matriceFlotte().map((m) => ({ ...m, aMettreAJour: true })));
    expect(await alerte(ecran)).toBe('/maintenance/catalogue');
  });

  it('vide, propose de se remplir', async () => {
    const acces = makeMockAcces();
    acces.lireSynthese.mockResolvedValue({ ...SYNTHESE_MOCK, initialise: false });
    const { ecran } = await ouvrir(MaintenanceCadrePage, { acces });
    await ecran.appuyer('libelle.exp.initialiser');
    expect(acces.initialiser).toHaveBeenCalled();
  });
});

describe('Les trois unions · leurs accueils', () => {
  it('l’accueil de MCO dit ce qui attend quelqu’un', async () => {
    const { acces, ecran, store } = await ouvrir(McoAccueilPage);
    expect(ecran.textes('[data-enfant] h3')).toEqual(['Sauvegarde', 'Incidents', 'Ordonnanceur']);
    expect(ecran.textes('.suite-ascendance li')).toEqual(['Interface', 'Programme', 'MCO']);
    const etat = store.etatMco()!;
    store.etatMco.set({ ...etat, etat: { ...etat.etat, regle321Conforme: false, rituelsEnRetard: 2, rotationsDues: 1, secretsEnAttenteRetrait: 1 } });
    store.syntheseData.set({ ...SYNTHESE_MOCK, synthese: { ...SYNTHESE_MOCK.synthese!, dernierEtatNuit: 'echec', ageDerniereNuitHeures: null, incidentsP1P2Ouverts: 1 } });
    await ecran.pret();
    expect(ecran.texte).toContain(texteDuSite('libelle.exp.union.echeance-rituels', { nb: 2 }));
    store.etatMco.set({ ...etat, etat: { ...etat.etat, regle321Conforme: true, rituelsEnRetard: 0, rotationsDues: 0, secretsEnAttenteRetrait: 0 } });
    store.incidents.set([]);
    await ecran.pret();
    expect(ecran.texte).toContain(texteDuSite('libelle.exp.union.echeances-vide'));
    expect(ecran.texte).toContain(texteDuSite('libelle.exp.union.incidents-vide'));
    await ecran.appuyer('libelle.exp.v2.cadre.action-nuits');
    expect(acces.synchroniserNuits).toHaveBeenCalled();
  });

  it('l’accueil de Supervision montre ses mesures, et « — » pour ce qui n’a jamais été mesuré', async () => {
    const { acces, ecran, store } = await ouvrir(SupervisionAccueilPage);
    expect(ecran.textes('[data-enfant] h3')).toEqual(['Alertes', 'Disponibilité', 'Performances']);
    await ecran.appuyer('libelle.exp.sup.capturer');
    await ecran.appuyer('libelle.exp.dispo.lancer-sondes');
    expect(acces.capturerMetriques).toHaveBeenCalled();
    expect(acces.executerSondes).toHaveBeenCalled();
    store.alertes.set([]);
    store.bancs.set([]);
    store.sloData.set(null);
    await ecran.pret();
    expect(ecran.textes('.suite-kpi-value')).toEqual(['0', '—', '—', '—']);
    expect(ecran.texte).toContain(texteDuSite('libelle.exp.union.alertes-vide'));
  });
});

describe('Exploitation · la famille Maintenance', () => {
  it('l’inventaire mène à l’outil de chaque chiffre, filtre et lance ses mesures', async () => {
    const { acces, ecran } = await ouvrir(ExpInventairePage);
    expect(ecran.tous('.suite-kpi-link').map((lien) => lien.getAttribute('href'))).toContain('/mco/sauvegarde');
    expect(ecran.texte).toContain('PostgreSQL 17.2');
    await ecran.filtrer(0, 'staging');
    expect(ecran.tous('tbody tr')).toHaveLength(1);
    await ecran.filtrer(0, '');
    await ecran.chercher('MAC');
    expect(ecran.tous('tbody tr')).toHaveLength(1);
    await ecran.appuyer('libelle.exp.inst.executer-local');
    await ecran.appuyer('libelle.exp.mco.sync-nuits');
    expect(acces.executerControleLocal).toHaveBeenCalled();
    expect(acces.synchroniserNuits).toHaveBeenCalled();
  });

  it('une instance s’ouvre sur sa fiche, se corrige, se choisit et se crée', async () => {
    const { acces, ecran, store } = await ouvrir(ExpInventairePage);
    await ecran.ouvrir('tbody tr', 1);
    await ecran.remplir('exp-fiche-label', 'Staging VPS V2');
    await ecran.remplir('exp-fiche-status', 'hors_ligne');
    await ecran.enregistrer();
    expect(acces.modifierInstance).toHaveBeenCalledWith('eci_2', 1, expect.objectContaining({ label: 'Staging VPS V2', status: 'hors_ligne' }));
    if (ecran.tiroir) await ecran.fermer();

    // Ouvrir une fiche choisit son instance ; le bouton de l’autre ligne y revient.
    expect(store.instanceId()).toBe('eci_2');
    await ecran.appuyer('libelle.exp.inv.selectionner');
    expect(store.instanceId()).toBe('eci_1');

    await ecran.appuyer('libelle.exp.inv.creer-btn');
    await ecran.remplir('exp-inst-code', 'PROD-01');
    await ecran.remplir('exp-inst-label', 'Production EU');
    await ecran.remplir('exp-inst-env', 'prod');
    await ecran.enregistrer();
    expect(acces.creerInstance).toHaveBeenCalledWith(expect.objectContaining({ code: 'PROD-01', environment: 'prod' }));

    await ecran.appuyer('libelle.commun.modifier');
    expect(ecran.tous('#exp-inst-code', ecran.tiroir!)).toHaveLength(0);
    await ecran.appuyer('libelle.commun.annuler');
    expect(ecran.tiroir).toBeNull();
  });

  it('une plateforme abîmée se voit : moteurs arrêtés, schéma absent, fiche sans rien de mesuré', async () => {
    const { ecran, store } = await ouvrir(ExpInventairePage);
    store.topologie.set({
      ...store.topologie()!, moteurPrincipalOk: false, moteurExploitationOk: false, sbomPresent: false,
      schemas: [
        { nom: 'Financement', role: 'F', moteur: 'F', present: true, tablesCount: 0, status: 'warning' },
        { nom: 'Program', role: 'P', moteur: 'M2', present: false, tablesCount: 0, status: 'missing' },
      ],
    });
    await ecran.pret();
    expect(ecran.tous('rjs-suite-badge [data-tone="danger"], rjs-suite-badge[data-tone="danger"], .suite-badge[data-tone="danger"]').length).toBeGreaterThan(0);
    store.topologie.set(null);
    store.manifestes.set([]);
    store.deploiements.set([]);
    await ecran.ouvrir('tbody tr', 1);
    expect(ecran.tiroir?.textContent).toContain(texteDuSite('libelle.exp.v2.mnt.fiche-aucune-donnee'));
  });

  it('un manifeste s’écrit, se relit et se revalide ; un déploiement se note', async () => {
    const { acces, ecran } = await ouvrir(ExpInstallationPage);
    await ecran.remplir('exp-yaml-version', 'v1.3.1');
    await ecran.remplir('exp-yaml-content', 'apiVersion: forecast.rjs/v1\n');
    await ecran.appuyer('libelle.exp.inst.enregistrer-manifeste');
    expect(acces.enregistrerManifeste).toHaveBeenCalled();
    await ecran.ouvrir('.suite-row-click');
    await ecran.appuyer('libelle.exp.inst.valider-manifeste');
    expect(acces.validerManifeste).toHaveBeenCalled();

    await ecran.onglet(1);
    expect(ecran.texte).toContain('v1.3.0');
    await ecran.onglet(2);
    expect(ecran.texte).toContain('5/5 OK');
    await ecran.appuyer('libelle.exp.inst.executer-local');
    expect(acces.executerControleLocal).toHaveBeenCalled();

    await ecran.appuyer('libelle.exp.inst.enregistrer-deploiement');
    await ecran.remplir('exp-dep-source', 'local');
    await ecran.remplir('exp-dep-ref', 'v1.3.1');
    await ecran.remplir('exp-dep-status', 'rollback');
    ecran.tous('rjs-suite-check input', ecran.tiroir!)[1].click();
    await ecran.enregistrer();
    expect(acces.enregistrerDeploiement).toHaveBeenCalledWith(expect.objectContaining({ source: 'local', targetRef: 'v1.3.1', status: 'rollback' }));
  });

  it('deux révisions se comparent ligne à ligne ; les commandes suivent le mode ; un brouillon se reprend ou s’ignore', async () => {
    const acces = makeMockAcces();
    const revision = { instanceId: 'eci_1', validationErrors: [] as string[], validatedAt: null, revision: 1 };
    acces.listerManifestes.mockResolvedValue({
      items: [
        { ...revision, id: 'ecm_2', versionLabel: 'v2.0', yamlContent: 'kind: Instance\nreplicas: 2\n', validationOk: false, validationErrors: ['Champ manquant'] },
        { ...revision, id: 'ecm_1', versionLabel: 'v1.3', yamlContent: 'kind: Instance\nreplicas: 1\n', validationOk: true },
      ],
    });
    const { ecran, store } = await ouvrir(ExpInstallationPage, { acces, avant: (lu) => lu.definirBrouillonYamlCapacite('kind: Instance\n') });
    await ecran.appuyer('libelle.exp.v2.mnt.cap-brouillon-charger');
    expect(ecran.un<HTMLTextAreaElement>('#exp-yaml-content').value).toBe('kind: Instance\n');
    expect(store.brouillonYamlCapacite()).toBeNull();
    store.definirBrouillonYamlCapacite('x');
    await ecran.pret();
    await ecran.appuyer('libelle.exp.v2.mnt.cap-brouillon-ignorer');
    expect(store.brouillonYamlCapacite()).toBeNull();

    await ecran.appuyer('libelle.exp.v2.mnt.diff-ouvrir');
    await ecran.remplir('exp-diff-rev-a', 'ecm_1');
    await ecran.remplir('exp-diff-rev-b', 'ecm_2');
    expect(ecran.textes('.diff-line[data-kind="add"]').join()).toContain('replicas: 2');
    expect(ecran.textes('.diff-line[data-kind="del"]').join()).toContain('replicas: 1');
    await ecran.remplir('exp-diff-rev-a', 'ecm_2');
    expect(ecran.tous('.diff-line[data-kind="add"]')).toHaveLength(0);
    await ecran.fermer();

    await ecran.appuyer('libelle.exp.v2.mnt.cli-ouvrir');
    const commandes = new Set<string>();
    for (const mode of ['M1', 'M2', 'M3', 'M4', 'M5', 'M6']) {
      await ecran.remplir('exp-cli-mode', mode);
      commandes.add(ecran.textes('rjs-suite-command pre')[1]);
    }
    expect(commandes.size).toBe(6);
  });

  it('le catalogue filtre ses paquets, dit les conflits et prépare une installation puis un retrait', async () => {
    const { acces, ecran } = await ouvrir(ExpCatalogueN3Page);
    expect(ecran.tous('article.suite-card')).toHaveLength(3);
    await ecran.filtrer(0, 'programme');
    expect(ecran.tous('article.suite-card')).toHaveLength(1);
    await ecran.appuyer('libelle.exp.dist.verifier-compat');
    expect(acces.verifierCompatibiliteDistrib).toHaveBeenCalled();
    expect(ecran.texte).toContain('Collision SQL PRG');
    await ecran.appuyer('libelle.exp.dist.planifier-desinstall');
    expect(acces.planifierDesinstallationDistrib).toHaveBeenCalled();
    expect(ecran.texte).toContain('--purger-donnees');
    await ecran.onglet(1);
    await ecran.filtrer(0, 'exploitation');
    await ecran.appuyer('libelle.exp.dist.planifier-install');
    expect(acces.planifierInstallationDistrib).toHaveBeenCalled();
  });

  it('l’assistant suit les choix faits et note l’installation', async () => {
    const { acces, ecran } = await ouvrir(ExpCatalogueN3Page);
    await ecran.onglet(2);
    await ecran.remplir('exp-dist-ast-inst', 'eci_2');
    await ecran.remplir('exp-dist-ast-pkg', 'edp_2');
    await ecran.remplir('exp-dist-ast-rel', 'edr_2');
    await ecran.remplir('exp-dist-ast-cible', '/tmp/cible-test');
    ecran.un('rjs-suite-check input').click();
    await ecran.appuyer('libelle.exp.dist.verifier-compat');
    await ecran.appuyer('libelle.exp.dist.planifier-install');
    expect(acces.planifierInstallationDistrib).toHaveBeenLastCalledWith(expect.objectContaining({ instanceId: 'eci_2', releaseId: 'edr_2' }));
    await ecran.appuyer('libelle.exp.dist.planifier-desinstall');
    await ecran.onglet(2);
    await ecran.appuyer('libelle.exp.dist.enregistrer-install');
    expect(acces.enregistrerInstallationDistrib).toHaveBeenCalled();
  });

  it('un paquet et une version se publient à la main ou depuis un manifeste lu', async () => {
    const { acces, ecran } = await ouvrir(ExpCatalogueN3Page);
    await ecran.appuyer('libelle.exp.v2.mnt.import-ouvrir');
    await ecran.remplir('exp-dist-import-json', '{invalide');
    await ecran.appuyer('libelle.exp.v2.mnt.import-analyser');
    expect(ecran.tous('.suite-alert-error', ecran.tiroir!)).toHaveLength(1);
    await ecran.remplir('exp-dist-import-json', JSON.stringify({
      id: 'test-pkg', libelle: 'Test Pkg', version: '2.0.0', categorie: 'programme', database: { schema: 'Program', prefix: 'TP' },
      chubPrefix: 'CHUB.TP.', basePath: '/tp', empreinteGlobale: 'deadbeef0123456789',
    }));
    await ecran.appuyer('libelle.exp.v2.mnt.import-analyser');
    await ecran.appuyer('libelle.exp.v2.mnt.import-vers-paquet');
    expect(ecran.un<HTMLInputElement>('#exp-dist-pkg-appid').value).toBe('test-pkg');
    await ecran.enregistrer();
    expect(acces.publierPaquetDistrib).toHaveBeenCalledWith(expect.objectContaining({ appId: 'test-pkg', label: 'Test Pkg' }));

    await ecran.appuyer('libelle.exp.dist.enregistrer-release');
    await ecran.remplir('exp-dist-rel-pkg', 'edp_2');
    await ecran.remplir('exp-dist-rel-ver', '1.4.0');
    await ecran.remplir('exp-dist-rel-sha', 'deadbeef');
    await ecran.enregistrer();
    expect(acces.enregistrerReleaseDistrib).toHaveBeenCalledWith(expect.objectContaining({ packageId: 'edp_2', version: '1.4.0' }));
  });
});

describe('Exploitation · la famille MCO', () => {
  it('relit les nuits, acquitte un rituel, note une sauvegarde et une rotation', async () => {
    const { acces, ecran } = await ouvrir(ExpMcoPage);
    await ecran.appuyer('libelle.exp.mco.sync-nuits');
    expect(acces.synchroniserNuits).toHaveBeenCalled();
    await ecran.appuyer('libelle.exp.mco.acquitter');
    expect(acces.acquitterRituel).toHaveBeenCalledWith('emr_1', 1, undefined);
    await ecran.appuyer('libelle.exp.mco.enregistrer-sauvegarde');
    await ecran.remplir('exp-bkp-loc', 's3');
    await ecran.remplir('exp-bkp-file', 'backup-ext.dump.age');
    await ecran.enregistrer();
    expect(acces.enregistrerSauvegarde).toHaveBeenCalledWith(expect.objectContaining({ location: 's3', fileName: 'backup-ext.dump.age' }));
    await ecran.appuyer('libelle.exp.mco.noter-rotation');
    await ecran.remplir('exp-sec-cat', 'TLS_CERT');
    await ecran.remplir('exp-sec-notes', 'Renouvellement');
    await ecran.enregistrer();
    expect(acces.noterRotationSecret).toHaveBeenCalled();
  });

  it('une nuit en échec mène à son runbook ; l’ancien secret se retire depuis le calendrier', async () => {
    const { acces, ecran } = await ouvrir(ExpMcoPage, {
      avant: (store) => {
        store.secrets.set([{ ...store.secrets()[0], id: 'ems_open', previousRemovedAt: null }]);
        const nuit = { ...store.etatMco()!.nuits[0], id: 'emn_ko', nightState: 'echec' as const, restoreOk: false, anomaliesCount: 2 };
        store.etatMco.set({ ...store.etatMco()!, nuits: [nuit] });
      },
    });
    expect(ecran.geste('libelle.exp.v2.mco.ouvrir-runbook-i11').getAttribute('href')).toBe('/mco/incidents?runbook=I-11');
    await ecran.onglet(1);
    await ecran.appuyer('libelle.exp.v2.mco.clore-ancien-secret');
    expect(acces.cloreRotationSecret).toHaveBeenCalled();
  });

  it('un incident avance étape par étape, se résout, s’exporte et nourrit la base de connaissance', async () => {
    const { acces, ecran, store } = await ouvrir(ExpIncidentsPage);
    await ecran.ouvrir('.suite-row-click');
    await ecran.remplir('exp-inc-pm', 'Cause corrigée et validée');
    await ecran.appuyer('libelle.exp.inc.valider-etape');
    expect(acces.avancerEtape).toHaveBeenCalled();
    await ecran.appuyer('libelle.exp.inc.exporter-postmortem');
    expect(acces.exporterPostmortem).toHaveBeenCalledWith('eit_1');
    expect(ecran.texte).toContain('INC-001');
    await ecran.appuyer('libelle.exp.inc.marquer-resolu');
    expect(acces.cloturerTicket).toHaveBeenCalledWith('eit_1', expect.anything(), expect.objectContaining({ status: 'resolu' }));

    const resolu = async () => { store.incidents.set([{ ...store.incidents()[0], status: 'resolu' }]); await ecran.pret(); };
    await resolu();
    await ecran.appuyer('libelle.exp.v2.mco.capitaliser-kb');
    expect(acces.capitaliserIncidentEnKb).toHaveBeenCalledWith('eit_1', {});
    await resolu();
    await ecran.appuyer('libelle.exp.v2.mco.enregistrer-preuve');
    expect(acces.enregistrerPreuveProgramme).toHaveBeenCalledWith('eit_1', {});
    await resolu();
    await ecran.appuyer('libelle.exp.inc.cloturer-btn');
    expect(acces.cloturerTicket).toHaveBeenLastCalledWith('eit_1', expect.anything(), expect.objectContaining({ status: 'clos' }));
  });

  it('un runbook se trouve par son sujet ou son code, et déclare un incident ou un exercice', async () => {
    const { acces, ecran } = await ouvrir(ExpIncidentsPage);
    await ecran.onglet(5);
    expect(ecran.tous('article.suite-card')).toHaveLength(1);
    await ecran.onglet(0);
    await ecran.chercher('I-01');
    expect(ecran.tous('article.suite-card')).toHaveLength(1);
    await ecran.appuyer('libelle.exp.v2.mco.rb-ouvrir-fiche');
    await ecran.appuyer('libelle.exp.inc.lancer-exercice');
    await ecran.remplir('exp-inc-title', 'Exercice I-01 complet');
    await ecran.remplir('exp-inc-sev', 'P2');
    await ecran.remplir('exp-inc-rb', 'I-12');
    await ecran.enregistrer();
    expect(acces.creerTicket).toHaveBeenCalledWith(expect.objectContaining({ title: 'Exercice I-01 complet', severity: 'P2', runbookCode: 'I-12', isDrill: true }));
  });
});

describe('Exploitation · la famille Supervision', () => {
  it('une alerte s’acquitte, devient un incident ou se résout', async () => {
    const { acces, ecran } = await ouvrir(ExpSupervisionPage);
    expect(ecran.tous('rjs-suite-sparkline')).toHaveLength(4);
    await ecran.appuyer('libelle.exp.v2.sup.escalader-incident');
    expect(acces.escaladerAlerteEnIncident).toHaveBeenCalledWith('esa_1', {});
    await ecran.appuyer('libelle.exp.sup.acquitter');
    expect(acces.acquitterAlerte).toHaveBeenCalledWith('esa_1', 1, { status: 'acknowledged' });
    await ecran.appuyer('libelle.exp.sup.resoudre');
    expect(acces.acquitterAlerte).toHaveBeenCalledWith('esa_1', 1, { status: 'resolved' });
    expect(ecran.geste('libelle.exp.sup.ouvrir-runbook', { code: 'I-09' }).getAttribute('href')).toBe('/mco/incidents?runbook=I-09');
  });

  it('une alerte critique se voit d’abord ; déjà rattachée, elle mène à son incident', async () => {
    const { ecran } = await ouvrir(ExpSupervisionPage, {
      avant: (store) => store.alertes.set([{ ...store.alertes()[0], severity: 'critical', linkedTicketId: 'eit_9' }]),
    });
    expect(ecran.tous('.suite-alert-error')).toHaveLength(1);
    expect(ecran.geste('libelle.exp.v2.sup.escalader-incident').disabled).toBe(true);
    expect(ecran.geste('libelle.exp.v2.sup.voir-incident-lie').getAttribute('href')).toBe('/mco/incidents');
  });

  it('les mesures se filtrent par famille, se relèvent, et leurs seuils se règlent avec un aperçu', async () => {
    const { acces, ecran } = await ouvrir(ExpSupervisionPage);
    await ecran.appuyer('libelle.exp.sup.capturer');
    expect(acces.capturerMetriques).toHaveBeenCalled();
    expect(ecran.tous('tbody tr')).toHaveLength(2);
    await ecran.ouvrir('rjs-suite-phase:last-of-type [role="tab"]', 1);
    expect(ecran.tous('tbody tr')).toHaveLength(1);
    await ecran.appuyer('libelle.exp.sup.modifier-seuils');
    const apercus = new Set<string>();
    for (const [comparateur, alerte, critique] of [['gt', '100', '200'], ['gt', '300', '900'], ['lt', '500', '400'], ['gt', '800', '900']]) {
      await ecran.remplir('exp-sup-comp', comparateur);
      await ecran.remplir('exp-sup-warn', alerte);
      await ecran.remplir('exp-sup-crit', critique);
      apercus.add(ecran.tiroir!.textContent ?? '');
    }
    expect(apercus.size).toBeGreaterThan(1);
    ecran.un('rjs-suite-check input', ecran.tiroir!).click();
    await ecran.enregistrer();
    expect(acces.modifierSeuilsMetrique).toHaveBeenCalled();
  });

  it('la configuration de surveillance s’exporte en trois fichiers', async () => {
    const { acces, ecran } = await ouvrir(ExpSupervisionPage);
    await ecran.appuyer('libelle.exp.sup.exporter-config');
    expect(acces.exporterConfigMonitoring).toHaveBeenCalled();
    const fichier = async (rang: number) => { ecran.tous('[role="tab"]', ecran.tiroir!)[rang].click(); await ecran.pret(); return ecran.un('pre', ecran.tiroir!).textContent; };
    expect(await fichier(1)).toContain('rjs-forecast-disponibilite');
    expect(await fichier(2)).toContain('RJS Forecast');
    expect(await fichier(0)).toContain('scrape_interval');
  });

  it('la disponibilité montre ses jauges, son parc et ses sondes, et règle ses cibles', async () => {
    const { acces, ecran, store } = await ouvrir(ExpDisponibilitePage);
    expect(ecran.tous('rjs-suite-gauge')).toHaveLength(2);
    expect(ecran.tous('rjs-suite-uptime-bar')).toHaveLength(1);
    expect(ecran.texte).toContain('VPS-STG');
    await ecran.appuyer('libelle.exp.dispo.lancer-sondes');
    expect(acces.executerSondes).toHaveBeenCalled();
    await ecran.appuyer('libelle.exp.dispo.modifier-slo');
    await ecran.remplir('exp-slo-avail', '9950');
    await ecran.remplir('exp-slo-night', '24');
    await ecran.enregistrer();
    expect(acces.modifierSlo).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'eci_1', availabilityPctX100: 9950, maxNightAgeH: 24 }), 1);
    store.sloData.set({ ...store.sloData()!, slo: { ...store.sloCourant()!, etatSlo: 'critical', budgetRestantMin: 0, budgetConsommePct: 100 } });
    await ecran.pret();
    expect(ecran.tous('.suite-alert').length).toBeGreaterThan(0);
  });

  it('sans sonde, la disponibilité n’affiche pas 100 %', async () => {
    const { ecran } = await ouvrir(ExpDisponibilitePage, {
      avant: (store) => {
        store.sloData.set({
          ...store.sloData()!,
          slo: { ...store.sloCourant()!, sondes1jTotal: 0, sondes7jTotal: 0, sondes30jTotal: 0, sondes90jTotal: 0 },
        });
      },
    });
    expect(ecran.textes('.suite-kpi-value')[0]).toBe('—');
  });

  it('une mesure importée, une référence corrigée, une requête retrouvée par son numéro', async () => {
    const { acces, ecran } = await ouvrir(ExpPerformancesPage);
    expect(ecran.tous('rjs-suite-gauge')).toHaveLength(1);
    await ecran.appuyer('libelle.exp.perf.importer-banc');
    await ecran.remplir('exp-bench-kind', 'volumetrie_50k');
    await ecran.remplir('exp-bench-val', '1820');
    await ecran.remplir('exp-bench-json', '{"p50Ms":18.2}');
    await ecran.enregistrer();
    expect(acces.importerBanc).toHaveBeenCalled();
    await ecran.appuyer('libelle.exp.perf.modifier-baseline');
    await ecran.remplir('exp-bl-ref', '910');
    await ecran.enregistrer();
    expect(acces.modifierBaseline).toHaveBeenCalled();
    await ecran.remplir('exp-perf-reqid-input', 'req-42');
    await ecran.appuyer('libelle.exp.perf.reqid-rechercher');
    expect(acces.rechercherReqId).toHaveBeenCalledWith('req-42', 'eci_1');
    expect(ecran.texte).toContain('rjs:req-42');
  });

  it('le simulateur propose une taille et la porte à l’outil d’installation', async () => {
    const { acces, ecran, store, naviguer } = await ouvrir(ExpPerformancesPage, {
      avant: (lu) => lu.bancs.set([{ ...lu.bancs()[0], status: 'regression' }]),
    });
    expect(ecran.tous('.suite-alert').length).toBeGreaterThan(0);
    acces.simulerCapacite.mockResolvedValueOnce({
      entree: { users: 600, opsTotal: 5500000, replicas: 8 },
      recommandation: { profil: 'T4', instancesApi: 8, soclePgPool: 32, soclePartitionCache: 256, sharedBuffersMb: 8192, workMemMb: 64, maxConnections: 400, ramTotaleGo: 32, pgBouncerRequis: true },
    });
    ecran.tous<HTMLButtonElement>('button').find((bouton) => bouton.textContent?.trim() === 'T4')?.click();
    await ecran.pret();
    await ecran.appuyer('libelle.exp.v2.sup.generer-yaml-capacite');
    expect(store.brouillonYamlCapacite()).toContain('apiVersion: forecast.rjs/v1');
    expect(naviguer).toHaveBeenCalledWith(['/maintenance/installation'], { queryParams: {} });
  });
});
