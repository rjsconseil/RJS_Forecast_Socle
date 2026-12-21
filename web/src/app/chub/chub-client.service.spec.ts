import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, UrlTree } from '@angular/router';
import { ChubClient } from './chub-client.service';
import { chubInterfaceGuard, chubMiddlewareGuard } from './chub-route.guard';
import { ChubInterfaceService } from '../core/chub-interface';

describe('ChubClient et gardes de routage CHUB', () => {
  let http: HttpTestingController;
  let client: ChubClient;
  let chub: ChubInterfaceService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(ChubClient);
    chub = TestBed.inject(ChubInterfaceService);
  });

  afterEach(() => http.verify());

  it('envoie une lecture normalisée sur POST /api/chub/demande et projette donnees', async () => {
    const promise = client.lire<{ activeId: number }>('CHUB.INTERFACE.RESOUDRE');
    const req = http.expectOne('/api/chub/demande');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ demande: 'CHUB.INTERFACE.RESOUDRE' });
    req.flush({
      protocole: '1.0.0',
      demande: 'CHUB.INTERFACE.RESOUDRE',
      domaine: 'interface',
      acteur: 'administration',
      exposition: 'chub',
      vueUtilisateur: { activeId: 2 },
      pilotage: {},
      donnees: { activeId: 2 },
    });
    expect(await promise).toEqual({ activeId: 2 });
  });

  it('injecte automatiquement une clé d’idempotence requestKey (Classe 3) lors de executer()', async () => {
    const promise = client.executer('CHUB.ENTREE.CREER', { label: 'Test', amount: 12 });
    const req = http.expectOne('/api/chub/demande');
    expect(req.request.body.demande).toBe('CHUB.ENTREE.CREER');
    expect(req.request.body.entree).toEqual({ label: 'Test', amount: 12 });
    expect(typeof req.request.body.contexte.requestKey).toBe('string');
    req.flush({ protocole: '1.0.0', demande: 'CHUB.ENTREE.CREER', domaine: 'operations', acteur: 'bpm', exposition: 'mpv+astra', vueUtilisateur: {}, pilotage: {}, donnees: { ok: true } });
    const res = await promise;
    expect(res.donnees).toEqual({ ok: true });
  });

  it('consulte GET /api/chub/catalogue', async () => {
    const promise = client.catalogue();
    const req = http.expectOne('/api/chub/catalogue');
    expect(req.request.method).toBe('GET');
    req.flush({ protocole: '1.0.0', total: 85, parDomaine: {}, parExposition: {}, demandes: [] });
    expect((await promise).total).toBe(85);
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
});
