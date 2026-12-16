import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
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

  it('interroge les routes noyau (users, projects, tasks, health)', async () => {
    const pUsers = api.users();
    http.expectOne('/api/users').flush([]);
    expect(await pUsers).toEqual([]);

    const pTypes = api.userTypes();
    http.expectOne('/api/users/types').flush({ types: [] });
    expect(await pTypes).toEqual({ types: [] });

    const pProjects = api.projects();
    http.expectOne('/api/projects').flush([]);
    expect(await pProjects).toEqual([]);

    const pTasks = api.tasks();
    http.expectOne('/api/tasks').flush([]);
    expect(await pTasks).toEqual([]);
  });
});
