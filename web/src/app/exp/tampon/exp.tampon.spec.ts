import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ChubClient } from '../../chub/chub-client.service';
import { ExpAcces } from './exp.acces';
import { ExpStore } from './exp.store';

describe('Zone Tampon CHUB de Suite Exploitation (ExpAcces + ExpStore)', () => {
  it('ExpAcces route les 44 opérations CHUB.EXP.* (P1 + P2) via ChubClient avec séparation Classe 2 / Classe 3', async () => {
    const chub = {
      lireDonnees: vi.fn().mockResolvedValue({ items: [], nuits: [], etat: {}, stats: {} }),
      executerDonnees: vi.fn().mockResolvedValue({ ok: true, instanceId: 'eci_1', importees: 1 }),
      apercevoirDonnees: vi.fn().mockResolvedValue({ entree: {}, recommandation: { profil: 'T2' } }),
    };
    TestBed.configureTestingModule({
      providers: [ExpAcces, { provide: ChubClient, useValue: chub }],
    });
    const acces = TestBed.inject(ExpAcces);

    await acces.initialiser();
    await acces.listerInstances();
    await acces.listerInstances('local');
    await acces.creerInstance({ code: 'STG-1', label: 'Staging', environment: 'staging', installMode: 'M4' });
    await acces.modifierInstance('eci_1', 2, { status: 'maintenance' });
    await acces.lireSynthese();
    await acces.lireSynthese('eci_1');
    await acces.listerManifestes('eci_1');
    await acces.enregistrerManifeste({ instanceId: 'eci_1', versionLabel: 'v1', yamlContent: 'apiVersion: forecast.rjs/v1' });
    await acces.validerManifeste('ecm_1', 3, 'apiVersion: forecast.rjs/v1');
    await acces.validerManifeste('ecm_1', 3);
    await acces.listerDeploiements('eci_1');
    await acces.enregistrerDeploiement({ instanceId: 'eci_1', source: 'github', targetRef: 'v1.3.0' });
    await acces.listerControles('eci_1');
    await acces.executerControleLocal('eci_1', 'controle_local');
    await acces.executerControleLocal();
    await acces.lireEtatMco('eci_1');
    await acces.synchroniserNuits('eci_1');
    await acces.synchroniserNuits();
    await acces.listerSauvegardes('eci_1');
    await acces.enregistrerSauvegarde({ instanceId: 'eci_1', location: 's3', encrypted: true, fileName: 'bkp.dump' });
    await acces.listerRituels('eci_1');
    await acces.acquitterRituel('emr_1', 4, 'OK');
    await acces.acquitterRituel('emr_1', 4);
    await acces.listerSecrets('eci_1');
    await acces.noterRotationSecret({ instanceId: 'eci_1', secretCategory: 'SOCLE_AUTH_SECRET' });
    await acces.listerRunbooks();
    await acces.listerRunbooks('I-01');
    await acces.listerTickets('eci_1');
    await acces.creerTicket({ instanceId: 'eci_1', runbookCode: 'I-01', title: 'Test' });
    await acces.avancerEtape('eit_1', 5, { stepIndex: 1, label: 'Étape 1' });
    await acces.cloturerTicket('eit_1', 6, { status: 'resolu', postmortem: 'OK' });
    await acces.exporterPostmortem('eit_1');

    // EXP-P2 : Supervision, Disponibilité SLO & Performances
    await acces.lireCatalogueMetriques('eci_1', 'http_chub');
    await acces.lireCatalogueMetriques();
    await acces.modifierSeuilsMetrique('esm_1', 7, { warnThreshold: 200, critThreshold: 900, enabled: true });
    await acces.capturerMetriques({ instanceId: 'eci_1', p95Ms: 42 });
    await acces.capturerMetriques();
    await acces.listerSnapshots('eci_1');
    await acces.listerSnapshots();
    await acces.listerAlertes('eci_1', 'active');
    await acces.listerAlertes();
    await acces.acquitterAlerte('esa_1', 8, { status: 'acknowledged' });
    await acces.acquitterAlerte('esa_1', 8);
    await acces.exporterConfigMonitoring('eci_1');
    await acces.exporterConfigMonitoring();
    await acces.executerSondes({ instanceId: 'eci_1', mode: 'simule' });
    await acces.executerSondes();
    await acces.listerSondes('eci_1');
    await acces.listerSondes();
    await acces.lireSlo('eci_1');
    await acces.lireSlo();
    await acces.modifierSlo({ instanceId: 'eci_1', availabilityPctX100: 9990 }, 9);
    await acces.modifierSlo({ instanceId: 'eci_1', availabilityPctX100: 9990 });
    await acces.listerBaselines();
    await acces.modifierBaseline('epb_1', 10, { referenceVal: 903, regressionPctLimit: 20 });
    await acces.listerBancs('eci_1');
    await acces.listerBancs();
    await acces.importerBanc({ instanceId: 'eci_1', benchKind: 'volumetrie_10k', measuredVal: 920 });
    await acces.lireSqlSante('eci_1');
    await acces.lireSqlSante();
    await acces.rechercherReqId('req-1', 'eci_1');
    await acces.rechercherReqId('req-1');
    await acces.simulerCapacite({ users: 20, opsTotal: 150000, replicas: 2 });
    await acces.simulerCapacite({ users: 3, opsTotal: 20000 });

    // Extensions V2 : Topologie 4 schémas, Double-secret, KB, Preuve Programme, Escalade & SLO Parc
    await acces.lireTopologie();
    await acces.cloreRotationSecret('ems_1', 11, 'Retiré');
    await acces.cloreRotationSecret('ems_1', 11);
    await acces.capitaliserIncidentEnKb('eit_1', { category: 'postmortem', title: 'PM' });
    await acces.capitaliserIncidentEnKb('eit_1');
    await acces.enregistrerPreuveProgramme('eit_1', { deliverableCode: 'RJSF-ME-02', summary: 'Preuve' });
    await acces.enregistrerPreuveProgramme('eit_1');
    await acces.escaladerAlerteEnIncident('esa_1', { severity: 'P1', title: 'Escalade' });
    await acces.escaladerAlerteEnIncident('esa_1');
    await acces.lireSloParc('eci_1');
    await acces.lireSloParc();

    expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.EXP.CORE.TOPOLOGIE.LIRE', {});
    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.MCO.SECRETS.CLORE_ROTATION',
      { id: 'ems_1', notes: 'Retiré' },
      { expectedRevision: 11 },
    );
    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.INCIDENTS.CAPITALISER_KB',
      { id: 'eit_1', category: 'postmortem', title: 'PM' },
    );
    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME',
      { id: 'eit_1', deliverableCode: 'RJSF-ME-02', summary: 'Preuve' },
    );
    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.SUPERVISION.ALERTES.ESCALADER',
      { id: 'esa_1', severity: 'P1', title: 'Escalade' },
    );
    expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.EXP.SUPERVISION.SLO.PARC', { instanceId: 'eci_1' });

    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.SUPERVISION.SEUILS.MODIFIER',
      { id: 'esm_1', warnThreshold: 200, critThreshold: 900, enabled: true },
      { expectedRevision: 7 },
    );
    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER',
      { id: 'esa_1', status: 'acknowledged' },
      { expectedRevision: 8 },
    );
    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.PERF.BASELINES.MODIFIER',
      { id: 'epb_1', referenceVal: 903, regressionPctLimit: 20 },
      { expectedRevision: 10 },
    );
    expect(chub.apercevoirDonnees).toHaveBeenCalledWith('CHUB.EXP.PERF.SIMULER_CAPACITE', {
      users: 20,
      opsTotal: 150000,
      replicas: 2,
    });

    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.CORE.INSTANCES.MODIFIER',
      { id: 'eci_1', status: 'maintenance' },
      { expectedRevision: 2 },
    );
    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.MCO.RITUELS.ACQUITTER',
      { id: 'emr_1', note: 'OK' },
      { expectedRevision: 4 },
    );
    expect(chub.executerDonnees).toHaveBeenCalledWith(
      'CHUB.EXP.INCIDENTS.TICKETS.CLOTURER',
      { id: 'eit_1', status: 'resolu', postmortem: 'OK' },
      { expectedRevision: 6 },
    );
    expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.EXP.INCIDENTS.TICKETS.EXPORTER_POSTMORTEM', { id: 'eit_1' });
  });

  it('ExpStore orchestre lectures, mutations et chemins d’erreur sans crash', async () => {
    const mockAcces: Record<string, ReturnType<typeof vi.fn>> = {
      initialiser: vi.fn().mockResolvedValue({ instanceId: 'eci_1', dejaInitialise: false }),
      lireSynthese: vi.fn().mockResolvedValue({
        initialise: true,
        instanceId: 'eci_1',
        instances: [{ id: 'eci_1', code: 'MAC-LOCAL', label: 'Mac', environment: 'local', installMode: 'M2', baseUrl: '', pgVersion: '17', nodeVersion: 'v26', appVersion: '1.3.0', status: 'actif', isLocal: true, notes: '', revision: 1 }],
        synthese: { id: 'eci_1', code: 'MAC-LOCAL', label: 'Mac', environment: 'local', installMode: 'M2', status: 'actif', isLocal: true, nuitsTotal: 1, ageDerniereNuitHeures: 4, dernierEtatNuit: 'ok', sauvegardesLocales: 1, sauvegardesExternesChiffrees: 1, sauvegardesVerifiees: 1, regle321Conforme: true, rituelsActifs: 6, rituelsEnRetard: 0, incidentsOuverts: 0, incidentsP1P2Ouverts: 0, dernierDeploiementStatut: 'reussi', dernierControleStatut: 'ok', manifestesValides: 1, scoreSante: 100, niveauSante: 'en_ordre' },
        syntheses: [],
        etatMco: null,
        incStats: null,
      }),
      listerManifestes: vi.fn().mockResolvedValue({ items: [] }),
      enregistrerManifeste: vi.fn().mockResolvedValue({ manifestId: 'ecm_1', manifest: { id: 'ecm_1' }, validation: { valid: true, errors: [] } }),
      validerManifeste: vi.fn().mockResolvedValue({ manifest: { id: 'ecm_1' }, validation: { valid: true, errors: [] } }),
      listerDeploiements: vi.fn().mockResolvedValue({ items: [] }),
      enregistrerDeploiement: vi.fn().mockResolvedValue({ deploymentId: 'eid_1', deployment: { id: 'eid_1' } }),
      listerControles: vi.fn().mockResolvedValue({ items: [] }),
      executerControleLocal: vi.fn().mockResolvedValue({ checkId: 'eic_1', check: { id: 'eic_1' } }),
      lireEtatMco: vi.fn().mockResolvedValue({ instanceId: 'eci_1', etat: { id: 'eci_1', rpoEffectifHeures: 2, nuitsTotal30j: 1, nuitsOk30j: 1, tauxReussiteNuits30jPct: 100, sauvegardesTotal: 2, sauvegardesRestaurationVerifiee: 2, regle321Conforme: true, rituelsTotal: 6, rituelsEnRetard: 0, rotationsTotal: 1, rotationsDues: 0, secretsEnAttenteRetrait: 0 }, nuits: [] }),
      synchroniserNuits: vi.fn().mockResolvedValue({ importees: 1, fichierPresent: true }),
      listerSauvegardes: vi.fn().mockResolvedValue({ items: [] }),
      enregistrerSauvegarde: vi.fn().mockResolvedValue({ backupId: 'emb_1', backup: { id: 'emb_1' } }),
      listerRituels: vi.fn().mockResolvedValue({ items: [] }),
      acquitterRituel: vi.fn().mockResolvedValue({ ritual: { id: 'emr_1' } }),
      listerSecrets: vi.fn().mockResolvedValue({ items: [] }),
      noterRotationSecret: vi.fn().mockResolvedValue({ rotationId: 'ems_1', rotation: { id: 'ems_1' } }),
      listerRunbooks: vi.fn().mockResolvedValue({ items: [] }),
      listerTickets: vi.fn().mockResolvedValue({ items: [], stats: { id: 'eci_1', ticketsTotal: 0, incidentsOuverts: 0, incidentsP1Ouverts: 0, incidentsP2Ouverts: 0, incidentsP3Ouverts: 0, incidentsResolus: 0, incidentsClos: 0, exercicesTotal: 0, mttrMinutes: 0, runbooksTotal: 12, runbooksEprouves: 0, couvertureRunbooksPct: 0 } }),
      creerTicket: vi.fn().mockResolvedValue({ incidentId: 'eit_1', incident: { id: 'eit_1' } }),
      avancerEtape: vi.fn().mockResolvedValue({ incident: { id: 'eit_1' } }),
      cloturerTicket: vi.fn().mockResolvedValue({ incident: { id: 'eit_1' } }),
      exporterPostmortem: vi.fn().mockResolvedValue({ schema: 'rjs-forecast-postmortem/1.0', exportedAt: '2026-12-27', ticket: {}, runbook: null, instance: null, markdown: '# PM' }),
      creerInstance: vi.fn().mockResolvedValue({ instanceId: 'eci_2', instance: { id: 'eci_2' } }),
      modifierInstance: vi.fn().mockResolvedValue({ instance: { id: 'eci_1' } }),
      lireCatalogueMetriques: vi.fn().mockResolvedValue({ instanceId: 'eci_1', items: [], evaluations: [] }),
      modifierSeuilsMetrique: vi.fn().mockResolvedValue({ metricDef: { id: 'esm_1' } }),
      capturerMetriques: vi.fn().mockResolvedValue({ snapshotId: 'ess_1', snapshot: { id: 'ess_1' }, alertesDeclenchees: [], alertesResolues: [], evaluations: [] }),
      listerSnapshots: vi.fn().mockResolvedValue({ instanceId: 'eci_1', items: [], evaluations: [] }),
      listerAlertes: vi.fn().mockResolvedValue({ instanceId: 'eci_1', items: [], evaluations: [] }),
      acquitterAlerte: vi.fn().mockResolvedValue({ alert: { id: 'esa_1', status: 'acknowledged' } }),
      exporterConfigMonitoring: vi.fn().mockResolvedValue({ schema: 'rjs-forecast-monitoring-config/1.0', exportedAt: '2026-12-27', instance: { id: 'eci_1', code: 'MAC-LOCAL', label: 'Mac', environment: 'local', baseUrl: '' }, prometheusYml: 'global:', alertsForecastYml: 'groups:', grafanaDashboardJson: '{}' }),
      executerSondes: vi.fn().mockResolvedValue({ instanceId: 'eci_1', probedAt: '2026-12-27', ok: true, reussies: 5, total: 5, probes: [] }),
      listerSondes: vi.fn().mockResolvedValue({ instanceId: 'eci_1', items: [], dernierLot: [] }),
      lireSlo: vi.fn().mockResolvedValue({ instanceId: 'eci_1', target: { id: 'est_1', instanceId: 'eci_1', availabilityPctX100: 9990, readP95Ms: 100, writeP95Ms: 250, maxNightAgeH: 26, revision: 1 }, slo: { id: 'eci_1', availabilityPctX100: 9990, objectifDispoPct: 99.9, readP95Ms: 100, writeP95Ms: 250, maxNightAgeH: 26, sondes1jTotal: 5, sondes1jOk: 5, disponibilite1jPct: 100, sondes7jTotal: 5, sondes7jOk: 5, disponibilite7jPct: 100, sondes30jTotal: 5, sondes30jOk: 5, disponibilite30jPct: 100, sondes90jTotal: 5, sondes90jOk: 5, disponibilite90jPct: 100, budgetTotalMin: 43.2, budgetConsommeMin: 0, budgetRestantMin: 43.2, budgetConsommePct: 0, snapshots30jTotal: 1, snapshotsP95Conformes: 1, tauxConformiteLatencePct: 100, derniereLatenceP95Ms: 15, etatSlo: 'ok' } }),
      modifierSlo: vi.fn().mockResolvedValue({ target: { id: 'est_1', revision: 2 } }),
      listerBaselines: vi.fn().mockResolvedValue({ items: [] }),
      modifierBaseline: vi.fn().mockResolvedValue({ baseline: { id: 'epb_1' } }),
      listerBancs: vi.fn().mockResolvedValue({ instanceId: 'eci_1', items: [], comparaisons: [] }),
      importerBanc: vi.fn().mockResolvedValue({ benchmarkId: 'epc_1', benchmark: { id: 'epc_1', status: 'ok' }, comparaison: null }),
      lireSqlSante: vi.fn().mockResolvedValue({ instanceId: 'eci_1', live: { cacheHitPctX100: 9990, cacheHitPct: 99.9, dbSizeMb: 42, activeConns: 2, maxConns: 100, deadTuplesTotal: 5, topBloat: [], topQueries: [] }, historique: [] }),
      rechercherReqId: vi.fn().mockResolvedValue({ reqId: 'r1', applicationNamePattern: 'rjs:r1', activitesPg: [], snapshotsCorrespondants: [] }),
      simulerCapacite: vi.fn().mockResolvedValue({ entree: { users: 20, opsTotal: 150000, replicas: 2 }, recommandation: { profil: 'T2', instancesApi: 2, soclePgPool: 10, soclePartitionCache: 64, sharedBuffersMb: 1024, workMemMb: 16, maxConnections: 100, ramTotaleGo: 4, pgBouncerRequis: false } }),
      lireTopologie: vi.fn().mockResolvedValue({ pgVersion: 'PostgreSQL 17', nodeVersion: 'v26', moteurPrincipalOk: true, moteurExploitationOk: true, sbomPresent: false, sbomPath: '.livraison/sbom-cyclonedx-1.5.json', schemas: [], liensAdmin: [] }),
      cloreRotationSecret: vi.fn().mockResolvedValue({ rotation: { id: 'ems_1', previousRemovedAt: '2026-12-27T12:00:00Z' } }),
      capitaliserIncidentEnKb: vi.fn().mockResolvedValue({ kbArticleId: 'kba_1', articleCode: 'KB-001', title: 'INC-001', incidentId: 'eit_1' }),
      enregistrerPreuveProgramme: vi.fn().mockResolvedValue({ evidenceId: 'evd_1', deliverableCode: 'RJSF-ME-02', summary: 'Preuve OK', incidentId: 'eit_1' }),
      escaladerAlerteEnIncident: vi.fn().mockResolvedValue({ alert: { id: 'esa_1' }, incidentId: 'eit_9', incident: { id: 'eit_9', code: 'INC-009' } }),
      lireSloParc: vi.fn().mockResolvedValue({ instanceId: 'eci_1', items: [], jours30: [] }),
    };

    TestBed.configureTestingModule({
      providers: [ExpStore, { provide: ExpAcces, useValue: mockAcces }],
    });
    const store = TestBed.inject(ExpStore);

    expect(await store.initialiserSuite()).toBe(true);
    expect(store.initialise()).toBe(true);
    await store.selectionnerInstance('eci_1');
    expect(await store.creerInstance({ code: 'S', label: 'S', environment: 'staging', installMode: 'M4' })).not.toBeNull();
    expect(await store.modifierInstance('eci_1', 1, { status: 'maintenance' })).toBe(true);
    expect(await store.enregistrerManifeste({ instanceId: 'eci_1', versionLabel: 'v1', yamlContent: 'x' })).not.toBeNull();
    expect(await store.validerManifeste('ecm_1', 1, 'x')).not.toBeNull();
    expect(await store.enregistrerDeploiement({ instanceId: 'eci_1', source: 'github', targetRef: 'v1' })).toBe(true);
    expect(await store.executerControleLocal()).not.toBeNull();
    expect(await store.synchroniserNuits()).toBe(1);
    expect(await store.enregistrerSauvegarde({ instanceId: 'eci_1', location: 'local', encrypted: false, fileName: 'a.dump' })).toBe(true);
    expect(await store.acquitterRituel('emr_1', 1, 'OK')).toBe(true);
    expect(await store.noterRotationSecret({ instanceId: 'eci_1', secretCategory: 'TLS_CERT' })).toBe(true);
    expect(await store.creerIncident({ instanceId: 'eci_1', title: 'Inc' })).not.toBeNull();
    expect(await store.avancerEtape('eit_1', 1, { label: 'Step 1' })).not.toBeNull();
    expect(await store.cloturerIncident('eit_1', 2, { status: 'resolu' })).not.toBeNull();
    expect(await store.exporterPostmortem('eit_1')).not.toBeNull();

    // Actions EXP-P2
    expect(await store.modifierSeuilsMetrique('esm_1', 1, { warnThreshold: 200 })).toBe(true);
    expect(await store.capturerMetriques({ p95Ms: 42 })).not.toBeNull();
    expect(await store.acquitterAlerte('esa_1', 1, 'acknowledged', 'eit_1')).toBe(true);
    expect(await store.exporterConfigMonitoring()).not.toBeNull();
    expect(await store.executerSondes({ mode: 'simule' })).toBe(true);
    expect(await store.modifierSlo({ availabilityPctX100: 9950 })).toBe(true);
    expect(await store.modifierBaseline('epb_1', 1, { referenceVal: 903 })).toBe(true);
    expect(await store.importerBanc({ benchKind: 'volumetrie_10k', measuredVal: 920 })).not.toBeNull();
    expect(await store.rechercherReqId('r1')).not.toBeNull();
    expect(await store.simulerCapacite({ users: 20, opsTotal: 150000, replicas: 2 })).not.toBeNull();

    // Actions V2 : Topologie, SLO Parc, Double-secret, KB, Preuve, Escalade, Toast & Brouillon YAML
    await store.chargerTopologie();
    expect(store.topologie()?.pgVersion).toBe('PostgreSQL 17');
    await store.chargerSloParc();
    expect(store.sloParc()?.instanceId).toBe('eci_1');
    expect(await store.cloreRotationSecret('ems_1', 1, 'Retiré')).toBe(true);
    expect(await store.capitaliserIncidentEnKb('eit_1', { category: 'postmortem' })).not.toBeNull();
    expect(await store.enregistrerPreuveProgramme('eit_1', { deliverableCode: 'RJSF-ME-02' })).not.toBeNull();
    expect(await store.escaladerAlerteEnIncident('esa_1', { severity: 'P1' })).not.toBeNull();
    store.notifier({ text: 'Action OK' });
    expect(store.toast()?.text).toBe('Action OK');
    store.effacerToast();
    expect(store.toast()).toBeNull();
    store.definirBrouillonYamlCapacite('apiVersion: forecast.rjs/v1');
    expect(store.brouillonYamlCapacite()).toBe('apiVersion: forecast.rjs/v1');
    store.definirBrouillonYamlCapacite(null);
    expect(store.brouillonYamlCapacite()).toBeNull();

    // Chemins d'erreur V2
    mockAcces['lireTopologie'].mockRejectedValueOnce(new Error('panne topo'));
    await store.chargerTopologie();
    mockAcces['lireSloParc'].mockRejectedValueOnce(new Error('panne slo parc'));
    await store.chargerSloParc();
    mockAcces['cloreRotationSecret'].mockRejectedValueOnce(new Error('panne secret'));
    expect(await store.cloreRotationSecret('ems_1', 1)).toBe(false);
    mockAcces['capitaliserIncidentEnKb'].mockRejectedValueOnce(new Error('panne kb'));
    expect(await store.capitaliserIncidentEnKb('eit_1')).toBeNull();
    mockAcces['enregistrerPreuveProgramme'].mockRejectedValueOnce(new Error('panne preuve'));
    expect(await store.enregistrerPreuveProgramme('eit_1')).toBeNull();
    mockAcces['escaladerAlerteEnIncident'].mockRejectedValueOnce(new Error('panne escalade'));
    expect(await store.escaladerAlerteEnIncident('esa_1')).toBeNull();

    // Chemins d'erreur
    mockAcces['lireSynthese'].mockRejectedValueOnce(new Error('panne synthese'));
    await store.chargerSynthese();
    expect(store.erreur()).toBeTruthy();

    mockAcces['listerManifestes'].mockRejectedValueOnce(new Error('panne install'));
    await store.chargerInstallation();
    mockAcces['lireEtatMco'].mockRejectedValueOnce(new Error('panne mco'));
    await store.chargerMco();
    mockAcces['listerRunbooks'].mockRejectedValueOnce(new Error('panne incidents'));
    await store.chargerIncidents();
    mockAcces['lireCatalogueMetriques'].mockRejectedValueOnce(new Error('panne supervision'));
    await store.chargerSupervision();
    mockAcces['lireSlo'].mockRejectedValueOnce(new Error('panne dispo'));
    await store.chargerDisponibilite();
    mockAcces['listerBaselines'].mockRejectedValueOnce(new Error('panne perf'));
    await store.chargerPerformances();
    mockAcces['initialiser'].mockRejectedValueOnce(new Error('panne init'));
    expect(await store.initialiserSuite()).toBe(false);
  });
});
