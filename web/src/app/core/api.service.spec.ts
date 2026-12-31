import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ChubContextService } from '../chub/chub-context.service';
import { expectChub, flushChub } from '../chub/chub-testing';
import { Api, RecetteContext, newRequestKey, toApiError } from './api.service';

describe('Api & helpers', () => {
  let api: Api;
  let http: HttpTestingController;
  let ctx: RecetteContext;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(Api);
    http = TestBed.inject(HttpTestingController);
    ctx = TestBed.inject(RecetteContext);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('génère des clés d’idempotence uniques', () => {
    const a = newRequestKey();
    const b = newRequestKey();
    expect(a.length).toBeGreaterThan(8);
    expect(a).not.toBe(b);
  });

  it('normalise les erreurs HTTP API et réseau dans toApiError', () => {
    const apiErr = toApiError(new HttpErrorResponse({ status: 409, error: { error: { code: 'STALE_VERSION', message: 'Obsolète' } } }));
    expect(apiErr.body.code).toBe('STALE_VERSION');
    expect(apiErr.isConflict).toBe(true);
    expect(apiErr.message).toBe('Obsolète');
    expect(apiErr.status).toBe(409);

    const netErr = toApiError(new HttpErrorResponse({ status: 0 }));
    expect(netErr.isNetwork).toBe(true);
  });

  it('sélectionne et mémorise le user actif dans RecetteContext', () => {
    expect(ctx.connected()).toBe(false);
    ctx.select('usr_test_1');
    expect(ctx.userId()).toBe('usr_test_1');
    expect(ctx.connected()).toBe(true);
    ctx.select(null);
    expect(ctx.userId()).toBeNull();
  });

  it('interroge les demandes CHUB noyau (profils, types, projets, tâches)', async () => {
    const pUsers = api.users();
    flushChub(expectChub(http, 'CHUB.PROFILS.LISTER'), []);
    expect(await pUsers).toEqual([]);

    const pTypes = api.userTypes();
    flushChub(expectChub(http, 'CHUB.PROFILS.TYPES.LIRE'), { types: [] });
    expect(await pTypes).toEqual({ types: [] });

    const pProjects = api.projects();
    flushChub(expectChub(http, 'CHUB.NOYAU.PROJETS.LISTER'), []);
    expect(await pProjects).toEqual([]);

    const pTasks = api.tasks();
    flushChub(expectChub(http, 'CHUB.NOYAU.TACHES.LISTER'), []);
    expect(await pTasks).toEqual([]);
  });

  it('cloisonne rjs.activeUserId dans localStorage par CHUB tout en conservant la clé historique sur principal', () => {
    const chub = TestBed.inject(ChubContextService);

    // Sur principal : clé historique non préfixée.
    ctx.select('usr_principal');
    expect(localStorage.getItem('rjs.activeUserId')).toBe('usr_principal');
    expect(localStorage.getItem('chub:sandbox:rjs.activeUserId')).toBeNull();

    // Bascule vers sandbox : le userId de principal ne fuit pas vers sandbox.
    chub.setChubId('sandbox');
    TestBed.tick();
    expect(ctx.userId()).toBeNull();
    expect(ctx.connected()).toBe(false);

    ctx.select('usr_sandbox');
    expect(localStorage.getItem('chub:sandbox:rjs.activeUserId')).toBe('usr_sandbox');
    expect(localStorage.getItem('rjs.activeUserId')).toBe('usr_principal');

    // Retour sur principal : retrouve usr_principal sans toucher sandbox.
    chub.setChubId('principal');
    TestBed.tick();
    expect(ctx.userId()).toBe('usr_principal');
    expect(localStorage.getItem('chub:sandbox:rjs.activeUserId')).toBe('usr_sandbox');

    // Choix non mémorisé (mode connexion exigée) juste après bascule CHUB : jamais écrasé par l'effet.
    chub.setChubId('retail');
    ctx.select('usr_retail_session', { remember: false });
    TestBed.tick();
    expect(ctx.userId()).toBe('usr_retail_session');
    expect(localStorage.getItem('chub:retail:rjs.activeUserId')).toBeNull();
  });
});
