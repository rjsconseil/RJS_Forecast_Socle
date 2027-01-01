import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import '../../platform/interfaces.gen';
import { ChubClient } from '../../chub/chub-client.service';
import type { Rjs2iamActionResult } from '../../suite-cadre';
import { ForgeAcces } from './forge.acces';
import { FORGE_SEQ } from './forge.seq-2iam';
import { ForgeStore } from './forge.store';
import type {
  ConformiteGlobale,
  ForgeApplicationItem,
  ForgeChubApplyResponse,
  ForgeChubConfigPayload,
  ForgeChubDryRunResponse,
  ForgeChubParametresResponse,
  ForgeDryRunResult,
  ForgeSpecPayload,
  ForgeVueGlobale,
  ForgeWriteResult,
} from './forge.types';

const sampleSpec = (): ForgeSpecPayload => ({
  code: 'demo-app',
  nom: 'Démo',
  description: 'Application de démonstration',
  jambe: 'jambe2',
  lignesService: [
    {
      code: 'l1',
      nom: 'Ligne 1',
      description: 'Service 1',
      moduleN2: 'ops-savoir',
      transverses: ['audit'],
    },
  ],
});

const sampleChubConfig = (): ForgeChubConfigPayload => ({
  mode: 'bi-jambe',
  multiInstancesActif: true,
  jambe1NbInstances: 1,
  jambe2NbInstances: 2,
  modeLivraison: 'demo',
  enteteCible: 'x-rjs-chub',
  ordonnanceurMcoActif: true,
  cellules: [{ cellId: 'cell-1', capaciteCible: 1000, strategie: 'chaude', port: 4100, pgUrlEnv: 'PG_CELL_1' }],
});

const sample2iam = (triggerUiId: string | null = '7', summary = 'OK 2IAM'): Rjs2iamActionResult => ({
  protocol: '2IAM-FORECAST-1.0',
  kind: 'back_action',
  triggerUiId,
  triggerSeq: triggerUiId ? Number(triggerUiId) : null,
  targetUiId: '1',
  status: 'ok',
  summary,
});

describe('ForgeAcces (passerelle CHUB.DEV.*)', () => {
  const creerAcces = () => {
    const chub = {
      lireDonnees: vi.fn().mockResolvedValue({ ok: true, items: [] }),
      executerDonnees: vi.fn().mockResolvedValue({ ok: true }),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [ForgeAcces, { provide: ChubClient, useValue: chub }],
    });
    return { acces: TestBed.inject(ForgeAcces), chub };
  };

  it('route toutes les lectures CHUB.DEV.* avec et sans filtres optionnels', async () => {
    const { acces, chub } = creerAcces();

    await acces.vueGlobale();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.VUE.LIRE', {});

    await acces.vueGlobale({ forcer: true, triggerUiId: '7' });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.VUE.LIRE', { forcer: '1', triggerUiId: '7' });

    await acces.detailApplication('forge');
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.APPS.DETAIL', { code: 'forge' });

    await acces.listerTransverses();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.TRANSVERSES.LISTER');

    await acces.lireManuel2iam();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.MANUEL_2IAM.LIRE', { appCode: 'forge' });
    await acces.lireManuel2iam('exp');
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.MANUEL_2IAM.LIRE', { appCode: 'exp' });

    await acces.listerIds2iam();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.IDS.LISTER');

    await acces.lireLogs2iam();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.LOGS_2IAM.LIRE', {});
    await acces.lireLogs2iam({
      backendActionId: '53',
      triggerUiId: '7',
      runId: 'run-1',
      appCode: 'forge',
      limite: 50,
    });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.LOGS_2IAM.LIRE', {
      backendActionId: '53',
      triggerUiId: '7',
      runId: 'run-1',
      appCode: 'forge',
      limite: '50',
    });

    await acces.lireParametresChub();
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.CHUB.PARAMETRES.LIRE', {});
    await acces.lireParametresChub({
      categorie: 'routage',
      origine: 'json',
      amont: 'facade',
      aval: 'jambe2',
      q: 'port',
    });
    expect(chub.lireDonnees).toHaveBeenLastCalledWith('CHUB.DEV.CHUB.PARAMETRES.LIRE', {
      categorie: 'routage',
      origine: 'json',
      amont: 'facade',
      aval: 'jambe2',
      q: 'port',
    });
  });

  it('route toutes les mutations CHUB.DEV.* avec leurs séquences 2IAM par défaut ou surchargées', async () => {
    const { acces, chub } = creerAcces();
    const spec = sampleSpec();
    const chubCfg = sampleChubConfig();

    await acces.simulerApplication(spec);
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.APPS.SIMULER', spec);

    await acces.creerApplication(spec);
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.APPS.CREER', spec);

    await acces.modifierApplication('demo-app', spec);
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.APPS.MODIFIER', { ...spec, code: 'demo-app' });

    await acces.verifierConformite();
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.CONFORMITE.VERIFIER', {
      _2iam: { triggerUiId: FORGE_SEQ.ACT_VERIFIER_CONFORMITE, targetUiId: FORGE_SEQ.ECRAN_CATALOGUE, actorType: 'humain' },
    });
    await acces.verifierConformite('demo-app', '99');
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.CONFORMITE.VERIFIER', {
      code: 'demo-app',
      _2iam: { triggerUiId: '99', targetUiId: FORGE_SEQ.ECRAN_CATALOGUE, actorType: 'humain' },
    });

    await acces.synchroniserIdsJson();
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.IDS.SYNCHRONISER_JSON', {
      _2iam: { triggerUiId: FORGE_SEQ.ACT_SYNCHRO_IDS_JSON, targetUiId: FORGE_SEQ.ECRAN_MANUEL, actorType: 'humain' },
    });
    await acces.synchroniserIdsJson('88');
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.IDS.SYNCHRONISER_JSON', {
      _2iam: { triggerUiId: '88', targetUiId: FORGE_SEQ.ECRAN_MANUEL, actorType: 'humain' },
    });

    await acces.appliquerMajCodeIds();
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.MAJ_IDS.APPLIQUER', {
      _2iam: { triggerUiId: FORGE_SEQ.ACT_MAJ_CODE_IDS, targetUiId: FORGE_SEQ.ECRAN_MANUEL, actorType: 'humain' },
    });
    await acces.appliquerMajCodeIds('89');
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.MAJ_IDS.APPLIQUER', {
      _2iam: { triggerUiId: '89', targetUiId: FORGE_SEQ.ECRAN_MANUEL, actorType: 'humain' },
    });

    await acces.verifierCoherenceIds();
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE', {
      _2iam: { triggerUiId: FORGE_SEQ.ACT_VERIFIER_COHERENCE_IDS, targetUiId: FORGE_SEQ.ECRAN_MANUEL, actorType: 'humain' },
    });
    await acces.verifierCoherenceIds('90');
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE', {
      _2iam: { triggerUiId: '90', targetUiId: FORGE_SEQ.ECRAN_MANUEL, actorType: 'humain' },
    });

    await acces.simulerParametresChub(chubCfg);
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.CHUB.PARAMETRES.SIMULER', chubCfg);

    await acces.appliquerParametresChub(chubCfg);
    expect(chub.executerDonnees).toHaveBeenLastCalledWith('CHUB.DEV.CHUB.PARAMETRES.APPLIQUER', chubCfg);
  });
});

describe('ForgeStore (zone tampon réactive et statuts 2IAM)', () => {
  const creerStore = () => {
    const acces = {
      vueGlobale: vi.fn(),
      lireManuel2iam: vi.fn(),
      listerIds2iam: vi.fn(),
      synchroniserIdsJson: vi.fn(),
      appliquerMajCodeIds: vi.fn(),
      verifierCoherenceIds: vi.fn(),
      lireLogs2iam: vi.fn(),
      lireParametresChub: vi.fn(),
      simulerParametresChub: vi.fn(),
      appliquerParametresChub: vi.fn(),
      verifierConformite: vi.fn(),
      simulerApplication: vi.fn(),
      creerApplication: vi.fn(),
      modifierApplication: vi.fn(),
    };
    const router = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      navigate: vi.fn().mockResolvedValue(true),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        ForgeStore,
        { provide: ForgeAcces, useValue: acces },
        { provide: Router, useValue: router },
      ],
    });
    return { store: TestBed.inject(ForgeStore), acces, router };
  };

  it('gère les sélecteurs initiaux, naviguer2iam, trouverApplication, ouvrirLogAction et effacerToast', () => {
    const { store, router } = creerStore();

    expect(store.applications()).toEqual([]);
    expect(store.transverses()).toEqual([]);
    expect(store.conformite()).toBeNull();
    expect(store.statutDe('46')).toBeNull();
    expect(store.trouverApplication(null)).toBeNull();
    expect(store.trouverApplication('inconnue')).toBeNull();

    // Navigation Classe A avec séquences numériques et non numériques
    const nav1 = store.naviguer2iam('41', '40', 'forge-chub');
    expect(nav1.triggerSeq).toBe(41);
    expect(nav1.targetSeq).toBe(40);
    expect(store.statutDe('41')).toEqual(nav1);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/forge/chub');

    const nav2 = store.naviguer2iam('invalid-seq', '0', 'forge-manuel');
    expect(nav2.triggerSeq).toBeNull();
    expect(nav2.targetSeq).toBeNull();
    expect(store.statutDe('invalid-seq')).toEqual(nav2);

    // Ouverture du journal 2IAM avec 0, 1 ou 2 paramètres
    store.ouvrirLogAction();
    expect(router.navigate).toHaveBeenLastCalledWith(['/forge/journal-2iam'], { queryParams: {} });
    store.ouvrirLogAction('53');
    expect(router.navigate).toHaveBeenLastCalledWith(['/forge/journal-2iam'], { queryParams: { backendActionId: '53' } });
    store.ouvrirLogAction(null, 'run-42');
    expect(router.navigate).toHaveBeenLastCalledWith(['/forge/journal-2iam'], { queryParams: { runId: 'run-42' } });
    store.ouvrirLogAction('53', 'run-42');
    expect(router.navigate).toHaveBeenLastCalledWith(['/forge/journal-2iam'], {
      queryParams: { backendActionId: '53', runId: 'run-42' },
    });

    store.toast.set({ text: 'Notice' });
    store.effacerToast();
    expect(store.toast()).toBeNull();
  });

  it('couvre chargerVue, chargerManuel, chargerLogs et les erreurs avec ou sans _2iamResult embarqué', async () => {
    const { store, acces } = creerStore();
    const app: ForgeApplicationItem = {
      code: 'demo-app',
      nom: 'Démo',
      description: 'Desc',
      jambe: 'jambe2',
      gelee: false,
      inscritePlateforme: true,
      gereParForge: true,
      basePath: '/demo',
      groupe: 'exploitation',
      dependsOnLive: [],
      lignesService: [],
      nombreLignes: 0,
      sourceStockage: 'json',
    };
    const conf: ConformiteGlobale = {
      conformeGlobal: true,
      applicationsAuditees: 1,
      totalViolations: 0,
      totalAvertissements: 0,
      rapports: [],
    };
    const vue: ForgeVueGlobale = {
      captureLe: '2026-12-31T00:00:00Z',
      sourceCache: 'live',
      applications: [app],
      transverses: [],
      conformite: conf,
      manuel2iam: { appCode: 'forge', source: 'json', validation: { ok: true, totalEcrans: 1, totalElements: 1, totalParcours: 1 } },
      _2iamResult: sample2iam('7', 'Vue chargée'),
    };
    acces.vueGlobale.mockResolvedValueOnce(vue);
    await store.chargerVue();
    expect(store.applications()).toEqual([app]);
    expect(store.conformite()).toEqual(conf);
    expect(store.trouverApplication('demo-app')).toEqual(app);
    expect(store.trouverApplication('absente')).toBeNull();
    expect(store.statutDe('7')?.summary).toBe('Vue chargée');

    // Vue sans _2iamResult
    acces.vueGlobale.mockResolvedValueOnce({ ...vue, _2iamResult: undefined });
    await store.chargerVue({ forcer: true, triggerUiId: '7' });
    expect(store.chargement()).toBe(false);

    // Erreur chargerVue avec _2iamResult dans details et triggerUiId nul (cles.size === 0 si result sans trigger)
    acces.vueGlobale.mockRejectedValueOnce({
      details: {
        _2iamResult: {
          protocol: '2IAM-FORECAST-1.0',
          kind: 'back_action',
          triggerUiId: null,
          triggerSeq: null,
          targetUiId: null,
          status: 'error',
          summary: 'Err 2IAM',
        },
      },
    });
    await store.chargerVue();
    expect(store.dernierResultat2iam()?.summary).toBe('Err 2IAM');

    // Erreur chargerVue avec Error classique + triggerUiId fourni et sans details, puis erreur null
    acces.vueGlobale.mockRejectedValueOnce(new Error('Boom vue'));
    await store.chargerVue({ triggerUiId: '7' });
    expect(store.toast()).toEqual({ text: 'Boom vue' });
    expect(store.statutDe('7')?.status).toBe('error');

    acces.vueGlobale.mockRejectedValueOnce(null);
    await store.chargerVue();
    expect(store.toast()).toEqual({ text: 'Erreur inattendue' });

    // chargerManuel succès et échec
    acces.lireManuel2iam.mockResolvedValueOnce({ appCode: 'forge' });
    acces.listerIds2iam.mockResolvedValueOnce({ total: 1, items: [] });
    await store.chargerManuel();
    expect(store.manuel()).toEqual({ appCode: 'forge' });
    expect(store.idsBase()).toEqual({ total: 1, items: [] });

    acces.lireManuel2iam.mockRejectedValueOnce('Erreur texte');
    await store.chargerManuel('exp');
    expect(store.toast()).toEqual({ text: 'Erreur texte' });

    // chargerLogs succès et échec
    acces.lireLogs2iam.mockResolvedValueOnce({ source: 'pg', total: 1, items: [{ id: 'l1' }] });
    await store.chargerLogs();
    expect(store.logs().length).toBe(1);

    acces.lireLogs2iam.mockRejectedValueOnce(new Error('Logs KO'));
    await store.chargerLogs({ runId: 'r1' });
    expect(store.toast()).toEqual({ text: 'Logs KO' });
  });

  it('couvre les actions IDs 2IAM, conformité, simulation et sauvegarde application (succès et erreurs)', async () => {
    const { store, acces } = creerStore();
    acces.lireManuel2iam.mockResolvedValue({ appCode: 'forge' });
    acces.listerIds2iam.mockResolvedValue({ total: 0, items: [] });

    // synchroniserIdsJson : avec summary, sans _2iamResult, puis erreur
    acces.synchroniserIdsJson.mockResolvedValueOnce({ _2iamResult: sample2iam(FORGE_SEQ.ACT_SYNCHRO_IDS_JSON, 'Sync OK') });
    await store.synchroniserIdsJson();
    expect(store.toast()).toEqual({ text: 'Sync OK' });

    acces.synchroniserIdsJson.mockResolvedValueOnce({});
    await store.synchroniserIdsJson();
    expect(store.toast()).toEqual({ text: '' });

    acces.synchroniserIdsJson.mockRejectedValueOnce(new Error('Sync KO'));
    await store.synchroniserIdsJson();
    expect(store.toast()).toEqual({ text: 'Sync KO' });

    // appliquerMajCodeIds : avec summary, sans _2iamResult, puis erreur
    acces.appliquerMajCodeIds.mockResolvedValueOnce({ _2iamResult: sample2iam(FORGE_SEQ.ACT_MAJ_CODE_IDS, 'Maj OK') });
    await store.appliquerMajCodeIds();
    expect(store.toast()).toEqual({ text: 'Maj OK' });

    acces.appliquerMajCodeIds.mockResolvedValueOnce({});
    await store.appliquerMajCodeIds();
    expect(store.toast()).toEqual({ text: '' });

    acces.appliquerMajCodeIds.mockRejectedValueOnce(new Error('Maj KO'));
    await store.appliquerMajCodeIds();
    expect(store.toast()).toEqual({ text: 'Maj KO' });

    // verifierCoherenceIds : avec summary, repli sur resume, puis erreur
    acces.verifierCoherenceIds.mockResolvedValueOnce({
      resume: 'Fallback',
      _2iamResult: sample2iam(FORGE_SEQ.ACT_VERIFIER_COHERENCE_IDS, 'Cohérence OK'),
    });
    await store.verifierCoherenceIds();
    expect(store.toast()).toEqual({ text: 'Cohérence OK' });

    acces.verifierCoherenceIds.mockResolvedValueOnce({ resume: 'Résumé brut' });
    await store.verifierCoherenceIds();
    expect(store.toast()).toEqual({ text: 'Résumé brut' });

    acces.verifierCoherenceIds.mockRejectedValueOnce(new Error('Cohérence KO'));
    await store.verifierCoherenceIds();
    expect(store.toast()).toEqual({ text: 'Cohérence KO' });

    // verifierConformite : avec summary, sans _2iamResult, puis erreur
    const conf: ConformiteGlobale = {
      conformeGlobal: true,
      applicationsAuditees: 1,
      totalViolations: 0,
      totalAvertissements: 0,
      rapports: [],
      _2iamResult: sample2iam(FORGE_SEQ.ACT_VERIFIER_CONFORMITE, 'Conforme'),
    };
    acces.verifierConformite.mockResolvedValueOnce(conf);
    await store.verifierConformite('demo-app');
    expect(store.conformite()).toEqual(conf);
    expect(store.toast()).toEqual({ text: 'Conforme' });

    acces.verifierConformite.mockResolvedValueOnce({ ...conf, _2iamResult: undefined });
    await store.verifierConformite();
    expect(store.toast()).toEqual({ text: '' });

    acces.verifierConformite.mockRejectedValueOnce(new Error('Audit KO'));
    await store.verifierConformite();
    expect(store.toast()).toEqual({ text: 'Audit KO' });

    // simulerApplication : avec summary, sans summary, puis erreur
    const dryRun: ForgeDryRunResult = {
      ok: true,
      mode: 'creer',
      erreurs: [],
      avertissements: [],
      fichiersPrevus: [],
      _2iamResult: sample2iam(FORGE_SEQ.ACT_SIMULER_APP, 'Simul OK'),
    };
    acces.simulerApplication.mockResolvedValueOnce(dryRun);
    expect(await store.simulerApplication(sampleSpec())).toEqual(dryRun);
    expect(store.dernierDryRun()).toEqual(dryRun);

    acces.simulerApplication.mockResolvedValueOnce({ ...dryRun, _2iamResult: undefined });
    await store.simulerApplication(sampleSpec());
    expect(store.toast()).toEqual({ text: '' });

    acces.simulerApplication.mockRejectedValueOnce(new Error('Simul KO'));
    expect(await store.simulerApplication(sampleSpec())).toBeNull();

    // sauvegarderApplication : creer succès/erreur + modifier succès/erreur
    const writeRes: ForgeWriteResult = {
      ok: true,
      mode: 'creer',
      avertissements: [],
      fichiersEcrits: [],
      _2iamResult: sample2iam(FORGE_SEQ.ACT_CREER_APP, 'Créée'),
    };
    acces.vueGlobale.mockResolvedValue({ applications: [], transverses: [], conformite: conf });
    acces.creerApplication.mockResolvedValueOnce(writeRes);
    expect(await store.sauvegarderApplication('creer', sampleSpec())).toBe(true);
    expect(store.toast()).toEqual({ text: 'Créée' });

    acces.modifierApplication.mockResolvedValueOnce({ ...writeRes, mode: 'modifier', _2iamResult: undefined });
    expect(await store.sauvegarderApplication('modifier', sampleSpec())).toBe(true);
    expect(store.toast()).toEqual({ text: '' });

    acces.creerApplication.mockRejectedValueOnce(new Error('Création KO'));
    expect(await store.sauvegarderApplication('creer', sampleSpec())).toBe(false);

    acces.modifierApplication.mockRejectedValueOnce(new Error('Modif KO'));
    expect(await store.sauvegarderApplication('modifier', sampleSpec())).toBe(false);
  });

  it('couvre chargerParametresChub, simulerParametresChub et appliquerParametresChub (succès et erreurs)', async () => {
    const { store, acces } = creerStore();
    const cfg = sampleChubConfig();
    const params = { sourceFichier: 'plateforme-topologie.json' } as unknown as ForgeChubParametresResponse;
    const dryRes = {
      ok: true,
      dryRun: true,
      _2iamResult: sample2iam(FORGE_SEQ.ACT_CHUB_SIMULER, 'Simul CHUB OK'),
    } as unknown as ForgeChubDryRunResponse;
    const applyRes = {
      ok: true,
      dryRun: false,
      _2iamResult: sample2iam(FORGE_SEQ.ACT_CHUB_APPLIQUER, 'Apply CHUB OK'),
    } as unknown as ForgeChubApplyResponse;

    acces.lireParametresChub.mockResolvedValueOnce(params);
    await store.chargerParametresChub();
    expect(store.chubParams()).toEqual(params);

    acces.lireParametresChub.mockRejectedValueOnce(new Error('CHUB params KO'));
    await store.chargerParametresChub({ q: 'port' });
    expect(store.toast()).toEqual({ text: 'CHUB params KO' });

    acces.simulerParametresChub.mockResolvedValueOnce(dryRes);
    expect(await store.simulerParametresChub(cfg)).toEqual(dryRes);
    expect(store.dernierDryRunChub()).toEqual(dryRes);
    expect(store.dernierApplyChub()).toBeNull();

    acces.simulerParametresChub.mockResolvedValueOnce({ ...dryRes, _2iamResult: undefined });
    await store.simulerParametresChub(cfg);
    expect(store.toast()).toEqual({ text: '' });

    acces.simulerParametresChub.mockRejectedValueOnce(new Error('Simul CHUB KO'));
    expect(await store.simulerParametresChub(cfg)).toBeNull();

    acces.lireParametresChub.mockResolvedValue(params);
    acces.appliquerParametresChub.mockResolvedValueOnce(applyRes);
    expect(await store.appliquerParametresChub(cfg)).toEqual(applyRes);
    expect(store.dernierApplyChub()).toEqual(applyRes);
    expect(store.dernierDryRunChub()).toBeNull();

    acces.appliquerParametresChub.mockResolvedValueOnce({ ...applyRes, _2iamResult: undefined });
    await store.appliquerParametresChub(cfg);
    expect(store.toast()).toEqual({ text: '' });

    acces.appliquerParametresChub.mockRejectedValueOnce(new Error('Apply CHUB KO'));
    expect(await store.appliquerParametresChub(cfg)).toBeNull();
  });
});
