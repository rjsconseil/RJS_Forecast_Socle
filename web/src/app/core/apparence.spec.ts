import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { expectChub, flushChub } from '../chub/chub-testing';
import { adresseDAccueil, appareilEnModeSombre, ApparenceService, styleApplique } from './apparence';

describe('Apparence du site (style de l’interface, page d’accueil)', () => {
  it('le style « Automatique » suit le mode clair ou sombre de l’appareil', () => {
    expect(styleApplique('auto', true)).toBe('editorial');
    expect(styleApplique('auto', false)).toBe('classic');
    expect(styleApplique('contraste', true)).toBe('contraste');
    expect(typeof appareilEnModeSombre()()).toBe('boolean');
  });

  it('mène à la page d’accueil choisie dans l’interface standard, sinon à l’accueil par défaut', () => {
    expect(adresseDAccueil('mouvements')).toBe('/mon-projet-de-vie/mouvements');
    expect(adresseDAccueil('plafonds/postes')).toBe('/mon-projet-de-vie/plafonds/postes');
    expect(adresseDAccueil('accueil')).toBeNull();
    expect(adresseDAccueil(null)).toBeNull();
    expect(adresseDAccueil('https://ailleurs')).toBeNull();
  });

  it('lit l’apparence du profil, garde l’origine sans réponse, et écrit le style choisi comme préférence', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ApparenceService);
    const http = TestBed.inject(HttpTestingController);

    let p = service.load();
    flushChub(expectChub(http, 'CHUB.REGLAGES.APPARENCE.LIRE'), { style: 'contraste', accueil: 'mouvements' });
    await p;
    expect(service.style()).toBe('contraste');
    expect(service.accueil()).toBe('mouvements');

    p = service.load();
    expectChub(http, 'CHUB.REGLAGES.APPARENCE.LIRE').flush({ error: 'x' }, { status: 500, statusText: 'Erreur' });
    await p;
    expect(service.style()).toBeNull();

    p = service.choisirStyle('editorial');
    expect(service.style()).toBe('editorial');
    flushChub(expectChub(http, 'CHUB.REGLAGES.PREFERENCES.LIRE'), { preferences: [{ key: 'apparence.style', revision: 2 }] });
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    const put = expectChub(http, 'CHUB.REGLAGES.PREFERENCES.MODIFIER');
    expect(put.request.body.entree).toEqual({ key: 'apparence.style', value: 'editorial' });
    expect(put.request.body.contexte).toEqual({ expectedRevision: 2 });
    flushChub(put, {});
    await new Promise((r) => setTimeout(r, 0));
    flushChub(expectChub(http, 'CHUB.REGLAGES.APPARENCE.LIRE'), { style: 'editorial', accueil: 'accueil' });
    await p;
    expect(service.style()).toBe('editorial');
    http.verify();
  });
});
