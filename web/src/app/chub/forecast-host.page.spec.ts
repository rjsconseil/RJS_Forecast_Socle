import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ForecastHostPage } from './forecast-host.page';
import { forecastMatcher } from './chub-route.guard';
import { expectChub, flushChub } from './chub-testing';
import { ChubInterfaceService, Jambe2InterfaceService } from '../core/chub-interface';

@Component({ template: '' })
class BlankTarget {}

const INTERFACES = [
  { id: 2, code: 'mon-projet-de-vie', label: 'Mon projet de vie', role: 'standard' as const, basePath: '/mon-projet-de-vie', description: '', actif: false },
  { id: 3, code: 'famille', label: 'Budget Famille', role: 'specifique' as const, basePath: '/famille', description: '', actif: false },
];

describe('Coquille neutre CHUB (ForecastHostPage /forecast et /forecast/**)', () => {
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { matcher: forecastMatcher, component: ForecastHostPage },
          { path: 'mon-projet-de-vie', component: BlankTarget },
          { path: 'mon-projet-de-vie/bilans', component: BlankTarget },
          { path: 'mon-projet-de-vie/projets/:id', component: BlankTarget },
          { path: 'famille', component: BlankTarget },
          { path: 'programme', component: BlankTarget },
          { path: 'forge', component: BlankTarget },
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  it('interroge le back-office et charge l’interface standard (id=2, mon-projet-de-vie) par défaut en gardant la lecture', async () => {
    await router.navigateByUrl('/forecast?period=2026-11#haut');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-chub-host="neutral"]')).toBeTruthy();

    flushChub(expectChub(http, 'CHUB.INTERFACE.RESOUDRE'), {
      activeId: 2,
      active: 'mon-projet-de-vie',
      defaultId: 2,
      default: 'mon-projet-de-vie',
      origin: 'défaut du code',
      verrouillerInterfacesInactives: false,
      exposerVuesMiddleware: true,
      interfaces: INTERFACES,
    });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/mon-projet-de-vie?period=2026-11#haut');
    expect(TestBed.inject(ChubInterfaceService).activeNumericId()).toBe(2);
  });

  it('charge l’interface configurée (id=3, famille) depuis la table M_interfaces', async () => {
    await router.navigateByUrl('/forecast?period=2026-12');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();

    flushChub(expectChub(http, 'CHUB.INTERFACE.RESOUDRE'), {
      activeId: 3,
      active: 'famille',
      defaultId: 2,
      default: 'mon-projet-de-vie',
      origin: 'base',
      interfaces: INTERFACES.map((i) => ({ ...i, actif: i.id === 3 })),
    });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/famille?period=2026-12');
    expect(TestBed.inject(ChubInterfaceService).activeId()).toBe('famille');
    expect(TestBed.inject(ChubInterfaceService).activeNumericId()).toBe(3);
  });

  it('résout un sous-chemin neutre /forecast/bilans et /forecast/projets/:id vers l’interface active', async () => {
    await router.navigateByUrl('/forecast/bilans?period=2026-11');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();

    flushChub(expectChub(http, 'CHUB.INTERFACE.RESOUDRE'), {
      activeId: 2,
      active: 'mon-projet-de-vie',
      defaultId: 2,
      default: 'mon-projet-de-vie',
      origin: 'base',
      interfaces: INTERFACES.map((i) => ({ ...i, actif: i.id === 2 })),
    });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/mon-projet-de-vie/bilans?period=2026-11');

    // Sous-chemin paramétré /forecast/projets/:id
    await router.navigateByUrl('/forecast/projets/prj_42');
    const fixture2 = TestBed.createComponent(ForecastHostPage);
    fixture2.detectChanges();
    flushChub(expectChub(http, 'CHUB.INTERFACE.RESOUDRE'), {
      activeId: 2,
      active: 'mon-projet-de-vie',
      defaultId: 2,
      default: 'mon-projet-de-vie',
      origin: 'base',
      interfaces: INTERFACES.map((i) => ({ ...i, actif: i.id === 2 })),
    });
    await fixture2.whenStable();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/mon-projet-de-vie/projets/prj_42');
  });

  it('/forecast-jambe-2 ouvre l’application choisie sur la Jambe 2, sans toucher au choix de la Jambe 1', async () => {
    const ouvrir = async (active: string, parDefaut = 'programme') => {
      await router.navigateByUrl('/forecast-jambe-2');
      const fixture = TestBed.createComponent(ForecastHostPage);
      fixture.detectChanges();
      const requete = expectChub(http, 'CHUB.INTERFACE.RESOUDRE');
      expect(requete.request.headers.get('x-rjs-jambe')).toBe('jambe2');
      flushChub(requete, { activeId: 7, active, defaultId: 5, default: parDefaut, origin: 'administration', interfaces: [] });
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r, 0));
      return router.url;
    };
    expect(await ouvrir('forge')).toBe('/forge');
    expect(TestBed.inject(Jambe2InterfaceService).interfaceCode()).toBe('forge');
    expect(TestBed.inject(ChubInterfaceService).interfaceCode()).toBeNull();
    // Une réponse de la Jambe 1 (site à un seul serveur) est écartée : la première application de la Jambe 2 s'ouvre.
    expect(await ouvrir('mon-projet-de-vie', 'mon-projet-de-vie')).toBe('/programme');
    expect(TestBed.inject(Jambe2InterfaceService).loaded()).toBe(false);
  });

  it('se replie sur l’interface standard si le back-office est injoignable', async () => {
    await router.navigateByUrl('/forecast');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();

    expectChub(http, 'CHUB.INTERFACE.RESOUDRE').flush('err', { status: 503, statusText: 'Down' });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/mon-projet-de-vie');
  });
});
