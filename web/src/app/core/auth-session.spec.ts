import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AuthSession, AuthStatus, administrateurSeulement, authRequiredInterceptor } from './auth-session';

describe('AuthSession · accès aux réglages du site', () => {
  const status = (mode: AuthStatus['mode'], role: string | null): AuthStatus => ({
    mode,
    user: { id: 'usr_1', label: 'Camille' },
    account: role ? { email: 'camille@example.org', role } : null,
  });

  function setup(s: AuthStatus | null) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const auth = TestBed.inject(AuthSession);
    auth.status.set(s);
    const guard = () => TestBed.runInInjectionContext(() => administrateurSeulement({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
    return { auth, guard };
  }

  it('connexion exigée : le compte administrateur seul', () => {
    const admin = setup(status('required', 'admin'));
    expect(admin.auth.administrateur()).toBe(true);
    expect(admin.guard()).toBe(true);
  });

  it('un compte membre est renvoyé à l’accueil du site, en connexion exigée comme en mode local', () => {
    for (const mode of ['required', 'local'] as const) {
      TestBed.resetTestingModule();
      const member = setup(status(mode, 'member'));
      expect(member.auth.administrateur()).toBe(false);
      const out = member.guard();
      expect(out instanceof UrlTree).toBe(true);
      expect(String(out)).toBe('/');
    }
  });

  it('poste de travail sans compte (mode local) et état pas encore lu : accès ouvert', () => {
    expect(setup(status('local', null)).auth.administrateur()).toBe(true);
    TestBed.resetTestingModule();
    expect(setup(null).auth.administrateur()).toBe(true);
    TestBed.resetTestingModule();
    expect(setup(status('required', null)).auth.administrateur()).toBe(false);
  });
});

describe('connexion exigée · retour à la page demandée', () => {
  afterEach(() => history.replaceState(null, '', '/'));

  it('avant la première navigation, l’adresse retenue est celle du navigateur, pas la racine du site', async () => {
    history.replaceState(null, '', '/mon-projet-de-vie/mouvements?ligne=op_1');
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([authRequiredInterceptor])), provideHttpClientTesting(), provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(AuthSession), 'refresh').mockResolvedValue(undefined as never);
    const aller = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    TestBed.inject(HttpClient).get('/api/chub/demande').subscribe({ error: () => undefined });
    http.expectOne('/api/chub/demande').flush({ error: { code: 'AUTH_REQUIRED' } }, { status: 401, statusText: 'Unauthorized' });
    await vi.waitFor(() => expect(aller).toHaveBeenCalledWith(['/connexion'], { queryParams: { retour: '/mon-projet-de-vie/mouvements?ligne=op_1' } }));
  });
});
