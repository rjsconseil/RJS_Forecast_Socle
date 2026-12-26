import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, UrlTree } from '@angular/router';
import { ChubClient } from './chub-client.service';
import { chubInterfaceGuard, chubMiddlewareGuard, espacesAutonomesGuard } from './chub-route.guard';
import { ChubInterfaceService } from '../core/chub-interface';
import { DataChanges, dataChangesInterceptor, SILENT_WRITE } from '../core/data-changes';

describe('ChubClient et gardes de routage CHUB', () => {
  let http: HttpTestingController;
  let client: ChubClient;
  let chub: ChubInterfaceService;
  let changes: DataChanges;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([dataChangesInterceptor])), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(ChubClient);
    chub = TestBed.inject(ChubInterfaceService);
    changes = TestBed.inject(DataChanges);
  });

  afterEach(() => http.verify());

  it('envoie une lecture normalisée sur POST /api/chub/demande avec SILENT_WRITE et projette donnees', async () => {
    const promise = client.lire<{ activeId: number }>('CHUB.INTERFACE.RESOUDRE');
    const req = http.expectOne('/api/chub/demande');
    expect(req.request.method).toBe('POST');
    expect(req.request.context.get(SILENT_WRITE)).toBe(true);
    expect(req.request.headers.get('x-chub-enveloppe')).toBe('compacte');
    expect(req.request.body).toEqual({ demande: 'CHUB.INTERFACE.RESOUDRE' });
    req.flush({
      protocole: '1.0.0',
      demande: 'CHUB.INTERFACE.RESOUDRE',
      domaine: 'interface',
      acteur: 'administration',
      exposition: 'chub',
      effet: 'lecture',
      vueUtilisateur: { activeId: 2 },
      pilotage: { '4d': { ecritureEffective: false } },
      donnees: { activeId: 2 },
    });
    expect(await promise).toEqual({ activeId: 2 });
    expect(changes.version()).toBe(0);
  });

  it('U1 · 100 lectures, 2 aperçus, 1 mutation effective et 1 rejeu ne produisent exactement qu’un seul incrément DataChanges', async () => {
    for (let i = 0; i < 100; i++) {
      const p = client.lire('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', { period: '2026-12' });
      const req = http.expectOne('/api/chub/demande');
      expect(req.request.context.get(SILENT_WRITE)).toBe(true);
      req.flush({
        protocole: '1.0.0', demande: 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE', domaine: 'pilotage', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
        effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: { i },
      }, { headers: { 'x-chub-effect': 'lecture', 'x-chub-written': '0' } });
      await p;
    }
    for (const d of ['CHUB.MOUVEMENTS.APERCU.SIMULER', 'CHUB.PLAFONDS.APERCU.SIMULER']) {
      const p = client.apercevoir(d, { amount: 60 });
      const req = http.expectOne('/api/chub/demande');
      expect(req.request.context.get(SILENT_WRITE)).toBe(true);
      req.flush({
        protocole: '1.0.0', demande: d, domaine: 'mouvements', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
        effet: 'apercu', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: { ok: true },
      }, { headers: { 'x-chub-effect': 'apercu', 'x-chub-written': '0' } });
      await p;
    }
    expect(changes.version()).toBe(0);

    // Même un appel direct demander() sur une lecture ne doit jamais incrémenter DataChanges.
    const pDirect = client.demander('CHUB.PILOTAGE.SYNTHESE.LIRE');
    const reqDirect = http.expectOne('/api/chub/demande');
    reqDirect.flush({
      protocole: '1.0.0', demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE', domaine: 'pilotage', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: {},
    }, { headers: { 'x-chub-effect': 'lecture', 'x-chub-written': '0' } });
    await pDirect;
    expect(changes.version()).toBe(0);

    // 1 mutation effective → incrémente DataChanges une seule fois.
    const pMut = client.executer('CHUB.ENTREE.CREER', { label: 'Colle', amount: 60 }, { requestKey: 'k-u1-1' });
    const reqMut = http.expectOne('/api/chub/demande');
    expect(reqMut.request.context.get(SILENT_WRITE)).toBe(false);
    reqMut.flush({
      protocole: '1.0.0', demande: 'CHUB.ENTREE.CREER', domaine: 'operations', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'mutation', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: true } }, donnees: { replayed: false },
    }, { headers: { 'x-chub-effect': 'mutation', 'x-chub-written': '1' } });
    await pMut;
    expect(changes.version()).toBe(1);

    // 1 rejeu idempotent (x-chub-written: 0 / ecritureEffective: false) → zéro second incrément.
    const pReplay = client.executer('CHUB.ENTREE.CREER', { label: 'Colle', amount: 60 }, { requestKey: 'k-u1-1' });
    const reqReplay = http.expectOne('/api/chub/demande');
    reqReplay.flush({
      protocole: '1.0.0', demande: 'CHUB.ENTREE.CREER', domaine: 'operations', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'mutation', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false, replayed: true } }, donnees: { replayed: true },
    }, { headers: { 'x-chub-effect': 'mutation', 'x-chub-written': '0' } });
    await pReplay;
    expect(changes.version()).toBe(1);
  });

  it('injecte automatiquement une clé d’idempotence requestKey (Classe 3) lors de executer()', async () => {
    const promise = client.executer('CHUB.ENTREE.CREER', { label: 'Test', amount: 12 });
    const req = http.expectOne('/api/chub/demande');
    expect(req.request.body.demande).toBe('CHUB.ENTREE.CREER');
    expect(req.request.body.entree).toEqual({ label: 'Test', amount: 12 });
    expect(typeof req.request.body.contexte.requestKey).toBe('string');
    req.flush({ protocole: '1.0.0', demande: 'CHUB.ENTREE.CREER', domaine: 'operations', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie', effet: 'mutation', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: true } }, donnees: { ok: true } });
    const res = await promise;
    expect(res.donnees).toEqual({ ok: true });
    expect(changes.version()).toBe(1);
  });

  it('consulte le catalogue via CHUB.CATALOGUE.LIRE', async () => {
    const promise = client.catalogue();
    const req = http.expectOne('/api/chub/demande');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ demande: 'CHUB.CATALOGUE.LIRE' });
    req.flush({
      protocole: '1.0.0', demande: 'CHUB.CATALOGUE.LIRE', domaine: 'interface', acteur: 'chub', exposition: 'chub',
      effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } },
      donnees: { protocole: '1.0.0', total: 218, parDomaine: {}, parExposition: {}, demandes: [] },
    });
    expect((await promise).total).toBe(218);
  });

  it('déduplique les lectures simultanées identiques et suit l’état d’indisponibilité sans aucun repli', async () => {
    const p1 = client.lire<{ v: number }>('CHUB.PILOTAGE.SYNTHESE.LIRE', { period: '2026-12' });
    const p2 = client.lire<{ v: number }>('CHUB.PILOTAGE.SYNTHESE.LIRE', { period: '2026-12' });
    const req = http.expectOne('/api/chub/demande');
    req.flush({
      protocole: '1.0.0', demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE', domaine: 'pilotage', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: { v: 42 },
    });
    expect(await Promise.all([p1, p2])).toEqual([{ v: 42 }, { v: 42 }]);

    // Panne CHUB : marque indisponible = true, zéro repli vers une autre URL.
    const pFail = client.lire('CHUB.PILOTAGE.SYNTHESE.LIRE', { period: '2026-11' });
    http.expectOne('/api/chub/demande').flush({}, { status: 503, statusText: 'Unavailable' });
    await expect(pFail).rejects.toBeTruthy();
    expect(client.indisponible()).toBe(true);

    // Reprise CHUB : remet indisponible à false.
    const pOk = client.lire('CHUB.PILOTAGE.SYNTHESE.LIRE', { period: '2026-11' });
    http.expectOne('/api/chub/demande').flush({
      protocole: '1.0.0', demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE', domaine: 'pilotage', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: { ok: true },
    });
    await pOk;
    expect(client.indisponible()).toBe(false);
  });

  it('télécharge un binaire via POST /api/chub/telecharger avec extraction du nom de fichier', async () => {
    const p = client.telecharger('CHUB.OM.EXPORT.ZIP', { scope: 'all' });
    const req = http.expectOne('/api/chub/telecharger');
    expect(req.request.method).toBe('POST');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.body).toEqual({ demande: 'CHUB.OM.EXPORT.ZIP', entree: { scope: 'all' } });
    req.flush(new Blob(['PK'], { type: 'application/zip' }), {
      headers: { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename="preuve-om-1.zip"' },
    });
    const out = await p;
    expect(out.filename).toBe('preuve-om-1.zip');
    expect(out.contentType).toBe('application/zip');
  });

  it('expose les signaux canoniques interfaceId (entier) et interfaceCode (texte) dans ChubInterfaceService', () => {
    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', interfaces: [] });
    expect(chub.interfaceId()).toBe(2);
    expect(chub.interfaceCode()).toBe('mon-projet-de-vie');
    expect(chub.defaultInterfaceId()).toBe(1);
    expect(chub.defaultInterfaceCode()).toBe('bpm-astra');
    // Alias conservés pour compatibilité ascendante.
    expect(chub.activeNumericId()).toBe(2);
    expect(chub.activeId()).toBe('mon-projet-de-vie');
  });

  it('chubInterfaceGuard redirige vers /forecast uniquement si le verrou est actif et que l’interface diffère', () => {
    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', verrouillerInterfacesInactives: false, interfaces: [] });
    expect(TestBed.runInInjectionContext(() => chubInterfaceGuard('bpm-astra')({} as any, {} as any))).toBe(true);

    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', verrouillerInterfacesInactives: true, interfaces: [] });
    expect(TestBed.runInInjectionContext(() => chubInterfaceGuard('mon-projet-de-vie')({} as any, {} as any))).toBe(true);
    const redirected = TestBed.runInInjectionContext(() => chubInterfaceGuard('bpm-astra')({} as any, {} as any));
    expect(redirected instanceof UrlTree).toBe(true);
    expect(String(redirected)).toBe('/forecast');
  });

  it('chubMiddlewareGuard débranche les vues middleware quand chub.exposerVuesMiddleware vaut false', () => {
    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', exposerVuesMiddleware: true, interfaces: [] });
    expect(TestBed.runInInjectionContext(() => chubMiddlewareGuard({} as any, {} as any))).toBe(true);

    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', exposerVuesMiddleware: false, interfaces: [] });
    const redirected = TestBed.runInInjectionContext(() => chubMiddlewareGuard({} as any, {} as any));
    expect(redirected instanceof UrlTree).toBe(true);
    expect(String(redirected)).toBe('/forecast');
  });

  it('applications autonomes fermées en administration : leur bande et leurs adresses disparaissent', () => {
    const garde = () => String(TestBed.runInInjectionContext(() => espacesAutonomesGuard({} as any, {} as any)));
    const bandes = () => ['autonomes', 'assembled', 'core'].map((b) => chub.bandeOuverte(b));
    expect([garde(), bandes()]).toEqual(['true', [true, true, true]]);
    chub.apply({ active: 'bpm-astra', default: 'bpm-astra', origin: 'base', exposerEspacesAutonomes: false, interfaces: [] });
    expect([garde(), bandes()]).toEqual(['/modules', [false, true, true]]);
  });
});
