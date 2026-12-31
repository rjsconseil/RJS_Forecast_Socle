import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { Rjs2iamDirective, Rjs2iamStatusForDirective, type Rjs2iamActionResult } from '../suite-cadre';
import { ForgeAcces } from './tampon/forge.acces';
import { ForgeStore } from './tampon/forge.store';
import type { ForgeChubParametresResponse } from './tampon/forge.types';
import { ForgeChubPage } from './vues/forge-chub.page';

@Component({
  standalone: true,
  imports: [Rjs2iamDirective, Rjs2iamStatusForDirective],
  template: `
    <button
      id="nav-btn"
      type="button"
      attribut="NAV_NOUVELLE_APP"
      rjs2iam="5"
      rjs2iamKind="ui_navigation"
      rjs2iamTarget="2"
    >nav</button>
    <button
      id="back-btn"
      type="button"
      attribut="ACT_CREER_APP"
      rjs2iam="17"
      rjs2iamKind="back_action"
      rjs2iamTarget="1"
      rjs2iamBackend="57"
      [rjs2iamResult]="res()"
    >creer</button>
    <div id="status-slot" attribut="ZONE_INSPECTEUR_2IAM" rjs2iam="21" rjs2iamStatusFor="17" [rjs2iamResult]="res()"></div>
    <button
      id="legacy-btn"
      type="button"
      rjs2iam="N3FRG41ANDNAV_NOUVELLE_APP"
      rjs2iamKind="ui_navigation"
      rjs2iamTarget="N3FRG11END"
    >legacy</button>
  `,
})
class Host2iamTestComponent {
  readonly res = signal<Rjs2iamActionResult | null>({
    protocol: '2IAM-FORECAST-1.0',
    kind: 'back_action',
    triggerUiId: 'N3FRG162ANDACT_CREER_APP',
    triggerSeq: 17,
    targetUiId: 'N3FRG01END',
    targetSeq: 1,
    backendActionId: 'N2FAP41ANDBACK_CREER_APP',
    backendSeq: 57,
    runId: '2iam_test_001',
    status: 'ok',
    resultCode: 'APP_CREATED',
    summary: 'Création réussie',
  });
}

describe('Forge Forecast V1 + Directives 2IAM (Anneau 1 séquences 1..94 + rétrocompatibilité)', () => {
  it('pose data-2iam-seq (Anneau 1 pur), data-2iam-attribut, data-2iam-id (rétrocompat) et le statut taggué', () => {
    TestBed.configureTestingModule({ imports: [Host2iamTestComponent] });
    const fixture = TestBed.createComponent(Host2iamTestComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    const navBtn = el.querySelector('#nav-btn')!;
    expect(navBtn.getAttribute('attribut')).toBe('NAV_NOUVELLE_APP');
    expect(navBtn.getAttribute('data-2iam-seq')).toBe('5');
    expect(navBtn.getAttribute('data-2iam-id')).toBe('5');
    expect(navBtn.getAttribute('data-2iam-attribut')).toBe('NAV_NOUVELLE_APP');
    expect(navBtn.getAttribute('data-2iam-kind')).toBe('ui_navigation');
    expect(navBtn.getAttribute('data-2iam-target')).toBe('2');
    expect(navBtn.getAttribute('data-2iam-target-seq')).toBe('2');
    expect(navBtn.getAttribute('data-2iam-backend')).toBeNull();
    expect(navBtn.getAttribute('data-2iam-backend-seq')).toBeNull();

    const backBtn = el.querySelector('#back-btn')!;
    expect(backBtn.getAttribute('attribut')).toBe('ACT_CREER_APP');
    expect(backBtn.getAttribute('data-2iam-seq')).toBe('17');
    expect(backBtn.getAttribute('data-2iam-id')).toBe('17');
    expect(backBtn.getAttribute('data-2iam-attribut')).toBe('ACT_CREER_APP');
    expect(backBtn.getAttribute('data-2iam-backend')).toBe('57');
    expect(backBtn.getAttribute('data-2iam-backend-seq')).toBe('57');
    expect(backBtn.getAttribute('data-2iam-run-id')).toBe('2iam_test_001');

    const slot = el.querySelector('#status-slot')!;
    expect(slot.getAttribute('data-2iam-seq')).toBe('21');
    expect(slot.getAttribute('data-2iam-status-seq')).toBe('17');
    expect(slot.getAttribute('data-2iam-status-for')).toBe('17');
    expect(slot.getAttribute('data-2iam-backend')).toBe('N2FAP41ANDBACK_CREER_APP');
    expect(slot.getAttribute('data-2iam-status')).toBe('ok');

    // Rétrocompatibilité ID long hérité : data-2iam-seq reste null, data-2iam-id & data-2iam-attribut restent renseignés
    const legacyBtn = el.querySelector('#legacy-btn')!;
    expect(legacyBtn.getAttribute('data-2iam-seq')).toBeNull();
    expect(legacyBtn.getAttribute('data-2iam-id')).toBe('N3FRG41ANDNAV_NOUVELLE_APP');
    expect(legacyBtn.getAttribute('data-2iam-attribut')).toBe('NAV_NOUVELLE_APP');
  });

  it('ForgeStore retourne targetUiId sur Classe A et enregistre le statut taggué par triggerUiId sur Classe B', async () => {
    const accesMock = {
      simulerApplication: vi.fn().mockResolvedValue({
        ok: true,
        mode: 'creer',
        erreurs: [],
        avertissements: [],
        fichiersPrevus: [],
        _2iamResult: {
          protocol: '2IAM-FORECAST-1.0',
          kind: 'back_action',
          triggerUiId: 'N3FRG152ANDACT_SIMULER_APP',
          targetUiId: 'N3FRG11END',
          backendActionId: 'N2FAP31ANDBACK_SIMULER_APP',
          runId: '2iam_sim_42',
          status: 'ok',
          resultCode: 'DRY_RUN_OK',
          summary: 'Simulation OK',
        },
      }),
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Host2iamTestComponent }]),
        ForgeStore,
        { provide: ForgeAcces, useValue: accesMock },
      ],
    });

    const store = TestBed.inject(ForgeStore);
    const nav = store.naviguer2iam('5', '2', '/forge/creer');
    expect(nav.kind).toBe('ui_navigation');
    expect(nav.triggerSeq).toBe(5);
    expect(nav.targetSeq).toBe(2);
    expect(nav.backendActionId).toBeUndefined();

    await store.simulerApplication({
      code: 'demo',
      nom: 'Demo',
      description: 'Test',
      jambe: 'jambe2',
      lignesService: [{ code: 'l1', nom: 'L1', description: '', moduleN2: 'demo-l1', transverses: ['ops-2iam'] }],
    });

    const statut = store.statutDe('16');
    expect(statut?.runId).toBe('2iam_sim_42');
    expect(statut?.backendActionId).toBe('N2FAP31ANDBACK_SIMULER_APP');
    expect(statut?.status).toBe('ok');
    expect(store.statutDe('N3FRG152ANDACT_SIMULER_APP')?.runId).toBe('2iam_sim_42');
  });

  it('ForgeChubPage affiche les 4 colonnes Amont/Aval/Nom/Valeur, garde Appliquer verrouillé avant Dry-Run puis déverrouille', async () => {
    const chubMock: ForgeChubParametresResponse = {
      id2iamService: 'N2FCH392ANDBACK_LIRE_PARAMS_CHUB',
      sourceFichier: 'api/data/plateforme-topologie.json',
      topologie: {
        schema: 'rjs-plateforme-topologie-v2',
        versionPlateforme: '3.0.0',
        mode: 'bi-jambe',
        facade: { host: '127.0.0.1', portSite: 4300, portDevDispatcheur: 3400 },
        jambe1: { actif: true, nom: 'Jambe 1', host: '127.0.0.1', port: 3410, url: 'http://127.0.0.1:3410', schema: 'public', modeLivraison: 'demo', chubId: 'chub-jambe1' },
        jambe2: { actif: true, nom: 'Jambe 2', host: '127.0.0.1', port: 3420, url: 'http://127.0.0.1:3420', schemaProgram: 'Program', schemaOperations: 'Operations', pgUrlEnv: 'SOCLE_PG_URL_EXP', chubId: 'chub-jambe2', ordonnanceurMcoActif: true },
        financement: { schema: 'Financement', partage: true, symetrique: true, prefixeJambe2: 'j2::' },
        sso: { actif: true, sourceIdentite: 'jambe1', projectionZeroSecret: true, ttlSyncSecondes: 30 },
        routageChub: { enteteCible: 'x-rjs-jambe', prefixesDemandesJambe2: ['CHUB.DEV.'], prefixesRoutesJambe2: ['/api/forge'], jambeParDefaut: 'jambe1' },
        multiInstances: { actif: true, jambe1NbInstances: 1, jambe2NbInstances: 1, cellules: [] },
      },
      modesPossibles: ['bi-jambe', 'jambe2-seule', 'jambe1-seule', 'federe'],
      modesLivraisonPossibles: ['demo', 'nue'],
      capacitesCellulesPossibles: [1000, 10000, 100000],
      strategiesCellulesPossibles: ['chaude', 'tiede', 'reveil_demande'],
      synthese: {
        modeActif: 'bi-jambe',
        biChubActif: true,
        multiInstancesActif: true,
        jambe1NbInstances: 1,
        jambe2NbInstances: 1,
        nbCellules: 0,
        nbInstancesTotal: 2,
        totalParametres: 2,
        totalFiltres: 2,
        totalModifiables: 1,
        totalMasques: 1,
        totalRegParamsTotal: 10,
      },
      facettes: {
        categories: ['Multi-Instances & Topologie', 'Sécurité & SSO'],
        origines: ['json', 'env'],
        amonts: ['plateforme-topologie.json / UI Forge', 'Env serveur (m_auth.mjs)'],
        avals: ['Dispatcheur Bi-CHUB → CHUB #1 & #2', 'Signature cookies HMAC HttpOnly'],
      },
      parametres: [
        {
          id: 'topologie.mode',
          categorie: 'Multi-Instances & Topologie',
          origine: 'json',
          modifiableUi: true,
          masqueSecret: false,
          amont: 'plateforme-topologie.json / UI Forge',
          aval: 'Dispatcheur Bi-CHUB → CHUB #1 & #2',
          nom: 'topologie.mode',
          valeur: 'bi-jambe',
          valeursPossibles: 'bi-jambe | jambe2-seule',
          description: 'Mode global',
        },
        {
          id: 'SOCLE_AUTH_SECRET',
          categorie: 'Sécurité & SSO',
          origine: 'env',
          modifiableUi: false,
          masqueSecret: true,
          amont: 'Env serveur (m_auth.mjs)',
          aval: 'Signature cookies HMAC HttpOnly',
          nom: 'SOCLE_AUTH_SECRET',
          valeur: '*** (défini · masqué)',
          valeursPossibles: 'secret',
          description: 'Clé HMAC',
        },
      ],
    };

    const accesMock = {
      lireParametresChub: vi.fn().mockResolvedValue(chubMock),
      simulerParametresChub: vi.fn().mockResolvedValue({
        ok: true,
        dryRun: true,
        erreurs: [],
        avertissements: [],
        modifications: [{ champ: 'multiInstances.jambe1NbInstances', avant: '1', apres: '2' }],
        nbInstancesTotal: 3,
        topologieProposee: chubMock.topologie,
        _2iamResult: {
          protocol: '2IAM-FORECAST-1.0',
          kind: 'back_action',
          triggerUiId: 'N3FRG452ANDACT_CHUB_SIMULER',
          targetUiId: 'N3FRG392END',
          backendActionId: 'N2FCH402ANDBACK_SIMULER_PARAMS_CHUB',
          runId: '2iam_chub_sim_1',
          status: 'ok',
          resultCode: 'CHUB_TOPOLOGY_DRY_RUN_OK',
          summary: 'Simulation CHUB valide',
        },
      }),
      appliquerParametresChub: vi.fn().mockResolvedValue({
        ok: true,
        dryRun: false,
        fichierEcrit: 'api/data/plateforme-topologie.json',
        modifications: [],
        avertissements: [],
        nbInstancesTotal: 3,
        topologie: chubMock.topologie,
        _2iamResult: {
          protocol: '2IAM-FORECAST-1.0',
          kind: 'back_action',
          triggerUiId: 'N3FRG462ANDACT_CHUB_APPLIQUER',
          targetUiId: 'N3FRG392END',
          backendActionId: 'N2FCH412ANDBACK_APPLIQUER_PARAMS_CHUB',
          runId: '2iam_chub_app_1',
          status: 'ok',
          resultCode: 'CHUB_TOPOLOGY_APPLIED',
          summary: 'Topologie appliquée',
        },
      }),
    };

    TestBed.configureTestingModule({
      imports: [ForgeChubPage],
      providers: [
        provideRouter([]),
        ForgeStore,
        { provide: ForgeAcces, useValue: accesMock },
      ],
    });

    const fixture = TestBed.createComponent(ForgeChubPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    // Vérifie la présence de tous les attributs 2IAM clés sur /forge/chub (Anneau 1 : data-2iam-seq 1..94 & zone 49 factorisée unique)
    expect(el.querySelector('[attribut="CHAMP_CHUB_MODE"]')?.getAttribute('data-2iam-seq')).toBe('42');
    expect(el.querySelector('[attribut="CHAMP_CHUB_MODE"]')?.getAttribute('data-2iam-attribut')).toBe('CHAMP_CHUB_MODE');
    expect(el.querySelector('[attribut="CHAMP_CHUB_MULTI_ACTIF"]')?.getAttribute('data-2iam-seq')).toBe('43');
    expect(el.querySelector('[attribut="CHAMP_CHUB_NB_INSTANCES"]')?.getAttribute('data-2iam-seq')).toBe('44');
    expect(el.querySelector('[attribut="CHAMP_CHUB_FILTRE"]')?.getAttribute('data-2iam-seq')).toBe('45');
    expect(el.querySelector('[attribut="ZONE_TABLE_CHUB"]')?.getAttribute('data-2iam-seq')).toBe('48');
    const zones49 = el.querySelectorAll('[attribut="ZONE_RESULTAT_CHUB"]');
    expect(zones49.length).toBe(1);
    expect(zones49[0]?.getAttribute('data-2iam-seq')).toBe('49');

    // Vérifie les 4 colonnes obligatoires et les 2 lignes affichées (dont secret masqué ***)
    const headers = [...el.querySelectorAll('[attribut="ZONE_TABLE_CHUB"] thead th')].map((th) => th.textContent?.trim());
    expect(headers).toEqual(['Amont', 'Aval', 'Nom du paramètre', 'Valeur']);
    const rows = el.querySelectorAll('[attribut="ZONE_TABLE_CHUB"] tbody tr');
    expect(rows.length).toBe(2);
    expect(el.textContent).toContain('*** (défini · masqué)');

    // Appliquer est verrouillé avant Dry-Run
    const btnSim = el.querySelector<HTMLButtonElement>('[attribut="ACT_CHUB_SIMULER"]')!;
    const btnApp = el.querySelector<HTMLButtonElement>('[attribut="ACT_CHUB_APPLIQUER"]')!;
    expect(btnApp.disabled).toBe(true);

    // Exécuter Dry-Run déverrouille Appliquer et taggue le statut 2IAM
    btnSim.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(accesMock.simulerParametresChub).toHaveBeenCalledTimes(1);
    expect(btnApp.disabled).toBe(false);

    const store = TestBed.inject(ForgeStore);
    expect(store.statutDe('46')?.backendActionId).toBe('N2FCH402ANDBACK_SIMULER_PARAMS_CHUB');

    // Appliquer exécute la persistance et re-verrouille ensuite
    btnApp.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(accesMock.appliquerParametresChub).toHaveBeenCalledTimes(1);
    expect(store.statutDe('47')?.backendActionId).toBe('N2FCH412ANDBACK_APPLIQUER_PARAMS_CHUB');
  });
});
