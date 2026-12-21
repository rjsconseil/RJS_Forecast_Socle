import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ForecastHostPage } from './forecast-host.page';
import { ChubInterfaceService } from '../core/chub-interface';

@Component({ template: '' })
class BlankTarget {}

describe('Coquille neutre CHUB (ForecastHostPage /forecast)', () => {
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'forecast', component: ForecastHostPage },
          { path: 'bpm-astra', component: BlankTarget },
          { path: 'mon-projet-de-vie', component: BlankTarget },
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => http.verify());

  it('interroge le back-office et charge l’interface standard (bpm-astra) par défaut en gardant la lecture', async () => {
    await router.navigateByUrl('/forecast?period=2026-11#haut');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-chub-host="neutral"]')).toBeTruthy();

    http.expectOne('/api/chub/interface').flush({
      active: 'bpm-astra',
      default: 'bpm-astra',
      origin: 'défaut du code',
      interfaces: [
        { id: 'bpm-astra', label: 'BPM-Astra', role: 'standard', basePath: '/bpm-astra', description: '' },
        { id: 'mon-projet-de-vie', label: 'Mon projet de vie', role: 'specifique', basePath: '/mon-projet-de-vie', description: '' },
      ],
    });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/bpm-astra?period=2026-11#haut');
  });

  it('charge l’interface configurée en administration (mon-projet-de-vie) depuis le paramètre back-office', async () => {
    await router.navigateByUrl('/forecast?period=2026-12');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();

    http.expectOne('/api/chub/interface').flush({
      active: 'mon-projet-de-vie',
      default: 'bpm-astra',
      origin: 'administration',
      interfaces: [
        { id: 'bpm-astra', label: 'BPM-Astra', role: 'standard', basePath: '/bpm-astra', description: '' },
        { id: 'mon-projet-de-vie', label: 'Mon projet de vie', role: 'specifique', basePath: '/mon-projet-de-vie', description: '' },
      ],
    });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/mon-projet-de-vie?period=2026-12');
    expect(TestBed.inject(ChubInterfaceService).activeId()).toBe('mon-projet-de-vie');
  });

  it('se replie sur l’interface standard si le back-office est injoignable', async () => {
    await router.navigateByUrl('/forecast');
    const fixture = TestBed.createComponent(ForecastHostPage);
    fixture.detectChanges();

    http.expectOne('/api/chub/interface').flush('err', { status: 503, statusText: 'Down' });
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));

    expect(router.url).toBe('/bpm-astra');
  });
});
