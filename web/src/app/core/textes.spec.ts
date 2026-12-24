import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { expectChub, flushChub } from '../chub/chub-testing';
import { appliquerForks, appliquerNoms, appliquerTextes, composerEnVigueur, type ContenuDuSite, TEXTES_D_ORIGINE, texteDuSite, TextePipe, TextesDuSiteService } from './textes';
import { applyFormats } from './format';

describe('textes de l’interface', () => {
  afterEach(() => { appliquerTextes(null); appliquerForks(null); });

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

  it('reçoit les textes par paquets : ceux d’une autre interface s’ajoutent, tout le contenu ne se lit qu’une fois', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(TextesDuSiteService);
    const http = TestBed.inject(HttpTestingController);
    const paquet = (id: string | null, textes: Record<string, string>, famille: Record<string, string> = {}): ContenuDuSite =>
      ({ textes, interfaces: { famille: { textes: famille, mots: {} } }, paquet: id, nombre: Object.keys(TEXTES_D_ORIGINE).length });

    // Démarrage dans BPM-Astra : ses textes, et de Budget Famille ce que le menu nomme. Rien d'autre à demander pour lui.
    await service.apply(paquet('bpm-astra', { 'aide.lectureEnCours': 'Un instant…' }, { 'libelle.essai.menu': 'Foyer' }));
    await service.charger('bpm-astra');
    await service.charger(null);
    http.verify();

    // Budget Famille s'ouvre : seulement ce qui manque, sans perdre ce qui est là.
    const famille = service.charger('famille');
    const manque = expectChub(http, 'CHUB.REGLAGES.TEXTES.LIRE');
    expect(manque.request.body.entree).toEqual({ interface: 'famille', deja: 'bpm-astra' });
    flushChub(manque, paquet('famille', { 'aide.reglageOuvert': 'À droite.' }, { 'libelle.essai.page': 'Le mois' }));
    await famille;
    expect(['aide.lectureEnCours', 'libelle.essai.menu', 'aide.reglageOuvert', 'libelle.essai.page'].map((cle) => texteDuSite(cle)))
      .toEqual(['Un instant…', 'Foyer', 'À droite.', 'Le mois']);

    // Réglages montre les textes de toutes les interfaces : tout le contenu, puis plus rien à demander.
    const tout = service.chargerTout();
    const entier = expectChub(http, 'CHUB.REGLAGES.TEXTES.LIRE');
    expect(entier.request.body.entree).toBeUndefined();
    flushChub(entier, paquet(null, { 'aide.lectureEnCours': 'Lecture…' }));
    await tout;
    expect(texteDuSite('aide.lectureEnCours')).toBe('Lecture…');
    await service.chargerTout();
    await service.charger('mon-projet-de-vie');
    http.verify();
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
