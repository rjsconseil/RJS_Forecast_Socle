import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { appliquerTextes, TEXTES_D_ORIGINE, texteDuSite, TextePipe, TextesDuSiteService } from './textes';

describe('textes de l’interface', () => {
  afterEach(() => appliquerTextes(null));

  it('sert le texte d’origine, puis le texte réglé ; remplit les valeurs ; une clé inconnue reste telle quelle', () => {
    expect(texteDuSite('aide.lectureEnCours')).toBe(TEXTES_D_ORIGINE['aide.lectureEnCours']);
    appliquerTextes({ 'aide.lectureEnCours': 'Un instant…', 'inconnue.cle': 'x', 'aide.brouillonRepris': '  ' });
    expect(new TextePipe().transform('aide.lectureEnCours')).toBe('Un instant…');
    expect(texteDuSite('aide.brouillonRepris')).toBe(TEXTES_D_ORIGINE['aide.brouillonRepris']);
    expect(texteDuSite('meteo.cap.reste', { reste: '120 €' })).toContain('120 € restent');
    expect(texteDuSite('pas.declaree')).toBe('pas.declaree');
  });

  it('lit les textes en vigueur au démarrage ; sans réponse, garde ceux d’origine', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(TextesDuSiteService);
    const http = TestBed.inject(HttpTestingController);
    const lu = service.load();
    http.expectOne('/api/reglages/textes').flush({ textes: { 'aide.reglageOuvert': 'Ouvert à droite.' } });
    await lu;
    expect(texteDuSite('aide.reglageOuvert')).toBe('Ouvert à droite.');
    const rate = service.load();
    http.expectOne('/api/reglages/textes').flush('non', { status: 500, statusText: 'Erreur' });
    await rate;
    expect(texteDuSite('aide.reglageOuvert')).toBe('Ouvert à droite.');
  });
});
