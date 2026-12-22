import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { expectChub, flushChub } from '../chub/chub-testing';
import { appliquerNoms, appliquerTextes, composerEnVigueur, TEXTES_D_ORIGINE, texteDuSite, TextePipe, TextesDuSiteService } from './textes';
import { applyFormats } from './format';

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
    flushChub(expectChub(http, 'CHUB.REGLAGES.TEXTES.LIRE'), { textes: { 'aide.reglageOuvert': 'Ouvert à droite.' } });
    await lu;
    expect(texteDuSite('aide.reglageOuvert')).toBe('Ouvert à droite.');
    const rate = service.load();
    expectChub(http, 'CHUB.REGLAGES.TEXTES.LIRE').flush('non', { status: 500, statusText: 'Erreur' });
    await rate;
    expect(texteDuSite('aide.reglageOuvert')).toBe('Ouvert à droite.');
  });

  it('branche les trous sur les réglages : formats, noms des calculs et libellés des listes', () => {
    const t = '{a|montant} · {p|pourcentage} · {d|date} · {Nom:champ.paidCents} · {liste:recurrences.cadence|c} · {x|montant}';
    const ecrit = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');
    expect(ecrit(composerEnVigueur(t, { a: 123456, p: 20.5, d: '2026-11-03', c: 'monthly', x: 'Inconnu' })))
      .toBe('1 234,56 € · 20,5 % · 3 nov. 2026 · Payé · Mensuelle · Inconnu');
    appliquerNoms({ 'champ.paidCents': 'Déjà payé' });
    applyFormats({ pourcentageDecimales: 0 });
    try {
      expect(ecrit(composerEnVigueur('{p|pourcentage} · {nom:champ.paidCents}', { p: 20.5 }))).toBe('21 % · déjà payé');
    } finally {
      appliquerNoms(null);
      applyFormats(null);
    }
  });
});
