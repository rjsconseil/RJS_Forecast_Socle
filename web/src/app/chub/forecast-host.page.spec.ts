import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ForecastHostPage } from './forecast-host.page';
import { forecastMatcher } from './chub-route.guard';
import { expectChub, flushChub } from './chub-testing';
import { ChubInterfaceService } from '../core/chub-interface';

@Component({ template: '' })
class BlankTarget {}

const INTERFACES = [
  { id: 1, code: 'bpm-astra', label: 'BPM-Astra', role: 'standard' as const, basePath: '/bpm-astra', description: '', actif: false },
  { id: 2, code: 'mon-projet-de-vie', label: 'Mon projet de vie', role: 'specifique' as const, basePath: '/mon-projet-de-vie', description: '', actif: false },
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
          { path: 'bpm-astra', component: BlankTarget },
          { path: 'bpm-astra/bilans', component: BlankTarget },
          { path: 'bpm-astra/projets/:id', component: BlankTarget },
          { path: 'mon-projet-de-vie', component: BlankTarget },
          { path: 'mon-projet-de-vie/bilans', component: BlankTarget },
          { path: 'mon-projet-de-vie/projets/:id', component: BlankTarget },
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  it('interroge le back-office et charge l’interface standard (id=1, bpm-astra) par défaut en gardant la lecture', async () => {
    await router.navigateByUrl('/forecast?period=2026-11#haut');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-chub-host="neutral"]')).toBeTruthy();

    flushChub(expectChub(http, 'CHUB.INTERFACE.RESOUDRE'), {
      activeId: 1,
      active: 'bpm-astra',
      defaultId: 1,
      default: 'bpm-astra',
      origin: 'défaut du code',
      verrouillerInterfacesInactives: false,
      exposerVuesMiddleware: true,
      interfaces: INTERFACES,
    });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/bpm-astra?period=2026-11#haut');
    expect(TestBed.inject(ChubInterfaceService).activeNumericId()).toBe(1);
  });

  it('charge l’interface configurée (id=2, mon-projet-de-vie) depuis la table M_interfaces', async () => {
    await router.navigateByUrl('/forecast?period=2026-12');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();

    flushChub(expectChub(http, 'CHUB.INTERFACE.RESOUDRE'), {
      activeId: 2,
      active: 'mon-projet-de-vie',
      defaultId: 1,
      default: 'bpm-astra',
      origin: 'base',
      interfaces: INTERFACES.map((i) => ({ ...i, actif: i.id === 2 })),
    });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/mon-projet-de-vie?period=2026-12');
    expect(TestBed.inject(ChubInterfaceService).activeId()).toBe('mon-projet-de-vie');
    expect(TestBed.inject(ChubInterfaceService).activeNumericId()).toBe(2);
  });

  it('résout un sous-chemin neutre /forecast/bilans et /forecast/projets/:id vers l’interface active', async () => {
    await router.navigateByUrl('/forecast/bilans?period=2026-11');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();

    flushChub(expectChub(http, 'CHUB.INTERFACE.RESOUDRE'), {
      activeId: 2,
      active: 'mon-projet-de-vie',
      defaultId: 1,
      default: 'bpm-astra',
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
      defaultId: 1,
      default: 'bpm-astra',
      origin: 'base',
      interfaces: INTERFACES.map((i) => ({ ...i, actif: i.id === 2 })),
    });
    await fixture2.whenStable();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.url).toBe('/mon-projet-de-vie/projets/prj_42');
  });

  it('se replie sur l’interface standard si le back-office est injoignable', async () => {
    await router.navigateByUrl('/forecast');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();

    expectChub(http, 'CHUB.INTERFACE.RESOUDRE').flush('err', { status: 503, statusText: 'Down' });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/bpm-astra');
  });
});
