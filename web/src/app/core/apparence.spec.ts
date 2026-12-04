import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { adresseDAccueil, appareilEnModeSombre, ApparenceService, styleApplique } from './apparence';

describe('Apparence du site (style de l’interface, page d’accueil)', () => {
  it('le style « Automatique » suit le mode clair ou sombre de l’appareil', () => {
    expect(styleApplique('auto', true)).toBe('editorial');
    expect(styleApplique('auto', false)).toBe('classic');
    expect(styleApplique('contraste', true)).toBe('contraste');
    expect(typeof appareilEnModeSombre()()).toBe('boolean');
  });

  it('mène à la page d’accueil choisie dans BPM-Astra, sinon à l’accueil par défaut', () => {
    expect(adresseDAccueil('mouvements')).toBe('/bpm-astra/mouvements');
    expect(adresseDAccueil('mouvements/echeances')).toBe('/bpm-astra/mouvements/echeances');
    expect(adresseDAccueil(null)).toBeNull();
    expect(adresseDAccueil('https://ailleurs')).toBeNull();
  });

  it('lit l’apparence du profil, garde l’origine sans réponse, et écrit le style choisi comme préférence', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ApparenceService);
    const http = TestBed.inject(HttpTestingController);

    let p = service.load();
    http.expectOne('/api/reglages/apparence').flush({ style: 'contraste', accueil: 'mouvements' });
    await p;
    expect(service.style()).toBe('contraste');
    expect(service.accueil()).toBe('mouvements');

    p = service.load();
    http.expectOne('/api/reglages/apparence').flush({ error: 'x' }, { status: 500, statusText: 'Erreur' });
    await p;
    expect(service.style()).toBeNull();

    p = service.choisirStyle('editorial');
    expect(service.style()).toBe('editorial');
    http.expectOne('/api/reglages/preferences').flush({ preferences: [{ key: 'apparence.style', revision: 2 }] });
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    const put = http.expectOne('/api/reglages/preferences/apparence.style');
    expect(put.request.body).toEqual({ value: 'editorial', expectedRevision: 2 });
    put.flush({});
    await new Promise((r) => setTimeout(r, 0));
    http.expectOne('/api/reglages/apparence').flush({ style: 'editorial', accueil: 'accueil' });
    await p;
    expect(service.style()).toBe('editorial');
    http.verify();
  });
});
