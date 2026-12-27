import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ChubClient } from '../../chub/chub-client.service';
import { ExpAcces } from './exp.acces';
import { ExpStore } from './exp.store';

describe('Zone Tampon CHUB de Suite Exploitation (ExpAcces + ExpStore)', () => {
  it('ExpAcces route les 26 opérations CHUB.EXP.* via ChubClient avec séparation Classe 2 / Classe 3', async () => {
    const chub = {
      lireDonnees: vi.fn().mockResolvedValue({ items: [], nuits: [], etat: {}, stats: {} }),
      executerDonnees: vi.fn().mockResolvedValue({ ok: true, instanceId: 'eci_1', importees: 1 }),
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
    mockAcces['initialiser'].mockRejectedValueOnce(new Error('panne init'));
    expect(await store.initialiserSuite()).toBe(false);
  });
});
