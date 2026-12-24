import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { type ActivatedRouteSnapshot, provideRouter, type RouterStateSnapshot } from '@angular/router';
import { expectChub, flushChub } from '../chub/chub-testing';
import { AuthSession, type AuthStatus } from '../core/auth-session';
import { APPLICATIONS } from '../platform/applications';
import { interfaceDeLAdresse, textesDeLaPage } from './interface-du-contenu';

describe('textes de la page qu’on ouvre', () => {
  const contenu = (paquet: string) => ({ textes: {}, interfaces: {}, paquet, nombre: Number.MAX_SAFE_INTEGER });
  let http: HttpTestingController;
  const ouvrir = (url: string, application?: string) =>
    TestBed.runInInjectionContext(() => textesDeLaPage(application)({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot)) as Promise<boolean>;
  const session = (mode: AuthStatus['mode'], connecte: boolean) =>
    TestBed.inject(AuthSession).status.set({ mode, user: null, account: connecte ? { email: 'camille@example.org', role: 'member' } : null });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('reconnaît chaque application à son adresse et à l’accueil générique de sa zone', () => {
    for (const { id, zone } of APPLICATIONS) for (const url of [`/${id}?period=2026-11`, `/zones/${zone.id}`]) expect(interfaceDeLAdresse(url), url).toBe(id);
    for (const url of ['/', '/modules', '/admin', '/reglages/ensemble', '/connexion']) expect(interfaceDeLAdresse(url), url).toBeNull();
  });

  it('attend les textes de l’application de l’adresse, ou de celle qui déclare la page, une seule fois', async () => {
    let ouverte = false;
    const page = ouvrir('/famille/budget').then((oui) => { ouverte = oui; });
    const premiere = expectChub(http, 'CHUB.REGLAGES.TEXTES.LIRE');
    expect(premiere.request.body.entree).toEqual({ interface: 'famille' });
    expect(ouverte).toBe(false);
    flushChub(premiere, contenu('famille'));
    await page;
    expect(ouverte).toBe(true);
    // « /creer » est une page de BPM-Astra, hors de son adresse.
    const creer = ouvrir('/creer', 'bpm-astra');
    const seconde = expectChub(http, 'CHUB.REGLAGES.TEXTES.LIRE');
    expect(seconde.request.body.entree).toEqual({ interface: 'bpm-astra', deja: 'famille' });
    flushChub(seconde, contenu('bpm-astra'));
    expect(await creer).toBe(true);
    // Textes déjà là, page commune : rien à demander.
    for (const url of ['/famille', '/bpm-astra/projets', '/modules', '/reglages/formats']) expect(await ouvrir(url), url).toBe(true);
  });

  it('connexion exigée : ne demande rien avant la connexion, puis les textes de la page demandée', async () => {
    session('required', false);
    expect(await ouvrir('/connexion?retour=%2Ffamille')).toBe(true);
    expect(await ouvrir('/famille')).toBe(true);
    session('required', true);
    const page = ouvrir('/famille');
    flushChub(expectChub(http, 'CHUB.REGLAGES.TEXTES.LIRE'), contenu('famille'));
    expect(await page).toBe(true);
  });

  it('sans réponse, la page s’ouvre avec les textes d’origine et la demande repart à l’ouverture suivante', async () => {
    const page = ouvrir('/famille');
    expectChub(http, 'CHUB.REGLAGES.TEXTES.LIRE').flush('non', { status: 503, statusText: 'Indisponible' });
    expect(await page).toBe(true);
    const suivante = ouvrir('/famille/budget');
    flushChub(expectChub(http, 'CHUB.REGLAGES.TEXTES.LIRE'), contenu('famille'));
    expect(await suivante).toBe(true);
  });
});
