import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, UrlTree } from '@angular/router';
import { vi } from 'vitest';
import { ApiError } from '../core/api-error';
import {
  CHUB_CONTRATS,
  estDemandeLectureUtilisateur,
  estDemandeSansEcritureContrat,
  resoudreDemandeDepuisRoute,
} from './chub-contrats.gen';
import {
  ChubClient,
  estDemandeSansEcriture,
  estUrlChub,
  separerEntreeContexte,
} from './chub-client.service';
import { ChubContextService } from './chub-context.service';
import { ChubFileHorsLigneService } from './chub-file-hors-ligne.service';
import { chubInterfaceGuard, chubMiddlewareGuard, espacesAutonomesGuard } from './chub-route.guard';
import { ChubInterfaceService, Jambe2InterfaceService } from '../core/chub-interface';
import { DataChanges, dataChangesInterceptor, SILENT_WRITE } from '../core/data-changes';

describe('ChubClient et gardes de routage CHUB', () => {
  let http: HttpTestingController;
  let client: ChubClient;
  let chub: ChubInterfaceService;
  let changes: DataChanges;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([dataChangesInterceptor])), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(ChubClient);
    chub = TestBed.inject(ChubInterfaceService);
    changes = TestBed.inject(DataChanges);
  });

  afterEach(() => http.verify());

  it('envoie une lecture normalisée sur POST /api/chub/demande avec SILENT_WRITE et projette donnees', async () => {
    const promise = client.lire<{ activeId: number }>('CHUB.INTERFACE.RESOUDRE');
    const req = http.expectOne('/api/chub/demande');
    expect(req.request.method).toBe('POST');
    expect(req.request.context.get(SILENT_WRITE)).toBe(true);
    expect(req.request.headers.get('x-chub-enveloppe')).toBe('compacte');
    expect(req.request.body).toEqual({ demande: 'CHUB.INTERFACE.RESOUDRE' });
    req.flush({
      protocole: '1.0.0',
      demande: 'CHUB.INTERFACE.RESOUDRE',
      domaine: 'interface',
      acteur: 'administration',
      exposition: 'chub',
      effet: 'lecture',
      vueUtilisateur: { activeId: 2 },
      pilotage: { '4d': { ecritureEffective: false } },
      donnees: { activeId: 2 },
    });
    expect(await promise).toEqual({ activeId: 2 });
    expect(changes.version()).toBe(0);
  });

  it('U1 · 100 lectures, 2 aperçus, 1 mutation effective et 1 rejeu ne produisent exactement qu’un seul incrément DataChanges', async () => {
    for (let i = 0; i < 100; i++) {
      const p = client.lire('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', { period: '2026-12' });
      const req = http.expectOne('/api/chub/demande');
      expect(req.request.context.get(SILENT_WRITE)).toBe(true);
      req.flush({
        protocole: '1.0.0', demande: 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE', domaine: 'pilotage', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
        effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: { i },
      }, { headers: { 'x-chub-effect': 'lecture', 'x-chub-written': '0' } });
      await p;
    }
    for (const d of ['CHUB.MOUVEMENTS.APERCU.SIMULER', 'CHUB.PLAFONDS.APERCU.SIMULER']) {
      const p = client.apercevoir(d, { amount: 60 });
      const req = http.expectOne('/api/chub/demande');
      expect(req.request.context.get(SILENT_WRITE)).toBe(true);
      req.flush({
        protocole: '1.0.0', demande: d, domaine: 'mouvements', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
        effet: 'apercu', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: { ok: true },
      }, { headers: { 'x-chub-effect': 'apercu', 'x-chub-written': '0' } });
      await p;
    }
    expect(changes.version()).toBe(0);

    // Même un appel direct demander() sur une lecture ne doit jamais incrémenter DataChanges.
    const pDirect = client.demander('CHUB.PILOTAGE.SYNTHESE.LIRE');
    const reqDirect = http.expectOne('/api/chub/demande');
    reqDirect.flush({
      protocole: '1.0.0', demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE', domaine: 'pilotage', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: {},
    }, { headers: { 'x-chub-effect': 'lecture', 'x-chub-written': '0' } });
    await pDirect;
    expect(changes.version()).toBe(0);

    // 1 mutation effective → incrémente DataChanges une seule fois.
    const pMut = client.executer('CHUB.ENTREE.CREER', { label: 'Colle', amount: 60 }, { requestKey: 'k-u1-1' });
    const reqMut = http.expectOne('/api/chub/demande');
    expect(reqMut.request.context.get(SILENT_WRITE)).toBe(false);
    reqMut.flush({
      protocole: '1.0.0', demande: 'CHUB.ENTREE.CREER', domaine: 'operations', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'mutation', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: true } }, donnees: { replayed: false },
    }, { headers: { 'x-chub-effect': 'mutation', 'x-chub-written': '1' } });
    await pMut;
    expect(changes.version()).toBe(1);

    // 1 rejeu idempotent (x-chub-written: 0 / ecritureEffective: false) → zéro second incrément.
    const pReplay = client.executer('CHUB.ENTREE.CREER', { label: 'Colle', amount: 60 }, { requestKey: 'k-u1-1' });
    const reqReplay = http.expectOne('/api/chub/demande');
    reqReplay.flush({
      protocole: '1.0.0', demande: 'CHUB.ENTREE.CREER', domaine: 'operations', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'mutation', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false, replayed: true } }, donnees: { replayed: true },
    }, { headers: { 'x-chub-effect': 'mutation', 'x-chub-written': '0' } });
    await pReplay;
    expect(changes.version()).toBe(1);
  });

  it('injecte automatiquement une clé d’idempotence requestKey (Classe 3) lors de executer()', async () => {
    const promise = client.executer('CHUB.ENTREE.CREER', { label: 'Test', amount: 12 });
    const req = http.expectOne('/api/chub/demande');
    expect(req.request.body.demande).toBe('CHUB.ENTREE.CREER');
    expect(req.request.body.entree).toEqual({ label: 'Test', amount: 12 });
    expect(typeof req.request.body.contexte.requestKey).toBe('string');
    req.flush({ protocole: '1.0.0', demande: 'CHUB.ENTREE.CREER', domaine: 'operations', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie', effet: 'mutation', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: true } }, donnees: { ok: true } });
    const res = await promise;
    expect(res.donnees).toEqual({ ok: true });
    expect(changes.version()).toBe(1);
  });

  it('consulte le catalogue via CHUB.CATALOGUE.LIRE', async () => {
    const promise = client.catalogue();
    const req = http.expectOne('/api/chub/demande');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ demande: 'CHUB.CATALOGUE.LIRE' });
    req.flush({
      protocole: '1.0.0', demande: 'CHUB.CATALOGUE.LIRE', domaine: 'interface', acteur: 'chub', exposition: 'chub',
      effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } },
      donnees: { protocole: '1.0.0', total: 218, parDomaine: {}, parExposition: {}, demandes: [] },
    });
    expect((await promise).total).toBe(218);
  });

  it('déduplique les lectures simultanées identiques et suit l’état d’indisponibilité sans aucun repli', async () => {
    const p1 = client.lire<{ v: number }>('CHUB.PILOTAGE.SYNTHESE.LIRE', { period: '2026-12' });
    const p2 = client.lire<{ v: number }>('CHUB.PILOTAGE.SYNTHESE.LIRE', { period: '2026-12' });
    const req = http.expectOne('/api/chub/demande');
    req.flush({
      protocole: '1.0.0', demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE', domaine: 'pilotage', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: { v: 42 },
    });
    expect(await Promise.all([p1, p2])).toEqual([{ v: 42 }, { v: 42 }]);

    // Panne CHUB : marque indisponible = true, zéro repli vers une autre URL.
    const pFail = client.lire('CHUB.PILOTAGE.SYNTHESE.LIRE', { period: '2026-11' });
    http.expectOne('/api/chub/demande').flush({}, { status: 503, statusText: 'Unavailable' });
    await expect(pFail).rejects.toBeTruthy();
    expect(client.indisponible()).toBe(true);

    // Reprise CHUB : remet indisponible à false.
    const pOk = client.lire('CHUB.PILOTAGE.SYNTHESE.LIRE', { period: '2026-11' });
    http.expectOne('/api/chub/demande').flush({
      protocole: '1.0.0', demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE', domaine: 'pilotage', acteur: 'mon-projet-de-vie', exposition: 'mon-projet-de-vie',
      effet: 'lecture', vueUtilisateur: {}, pilotage: { '4d': { ecritureEffective: false } }, donnees: { ok: true },
    });
    await pOk;
    expect(client.indisponible()).toBe(false);
  });

  it('télécharge un binaire via POST /api/chub/telecharger avec extraction du nom de fichier', async () => {
    const p = client.telecharger('CHUB.OM.EXPORT.ZIP', { scope: 'all' });
    const req = http.expectOne('/api/chub/telecharger');
    expect(req.request.method).toBe('POST');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.body).toEqual({ demande: 'CHUB.OM.EXPORT.ZIP', entree: { scope: 'all' } });
    req.flush(new Blob(['PK'], { type: 'application/zip' }), {
      headers: { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename="preuve-om-1.zip"' },
    });
    const out = await p;
    expect(out.filename).toBe('preuve-om-1.zip');
    expect(out.contentType).toBe('application/zip');
  });

  it('expose les signaux canoniques interfaceId (entier) et interfaceCode (texte) dans ChubInterfaceService', () => {
    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', interfaces: [] });
    expect(chub.interfaceId()).toBe(2);
    expect(chub.interfaceCode()).toBe('mon-projet-de-vie');
    expect(chub.defaultInterfaceId()).toBe(1);
    expect(chub.defaultInterfaceCode()).toBe('bpm-astra');
    // Alias conservés pour compatibilité ascendante.
    expect(chub.activeNumericId()).toBe(2);
    expect(chub.activeId()).toBe('mon-projet-de-vie');
  });

  it('chubInterfaceGuard redirige vers /forecast uniquement si le verrou est actif et que l’interface diffère', () => {
    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', verrouillerInterfacesInactives: false, interfaces: [] });
    expect(TestBed.runInInjectionContext(() => chubInterfaceGuard('bpm-astra')({} as any, {} as any))).toBe(true);

    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', verrouillerInterfacesInactives: true, interfaces: [] });
    expect(TestBed.runInInjectionContext(() => chubInterfaceGuard('mon-projet-de-vie')({} as any, {} as any))).toBe(true);
    const redirected = TestBed.runInInjectionContext(() => chubInterfaceGuard('bpm-astra')({} as any, {} as any));
    expect(redirected instanceof UrlTree).toBe(true);
    expect(String(redirected)).toBe('/forecast');
  });

  it('un écran de la Jambe 2 fait servir par elle les services qu’il nomme, le temps de sa vie', async () => {
    const finir = client.orienter('jambe2', ['mon-projet-de-vie', 'core']);
    const lire = async (demande: string) => {
      const reponse = client.lire(demande as never);
      const envoi = http.expectOne('/api/chub/demande');
      envoi.flush({ protocole: '1.0.0', demande, donnees: {}, pilotage: {} });
      await reponse;
      return envoi.request.headers.get('x-rjs-jambe');
    };
    const acteurs = CHUB_CONTRATS as Record<string, { acteur: string }>;
    const duCore = Object.keys(acteurs).find((d) => acteurs[d].acteur === 'core')!;
    const ailleurs = Object.keys(acteurs).find((d) => acteurs[d].acteur === 'users')!;
    expect(await lire(duCore)).toBe('jambe2');
    expect(await lire(ailleurs)).toBeNull();
    finir();
    expect(await lire(duCore)).toBeNull();
  });

  it('une application de la Jambe 2 suit le verrou de la Jambe 2, jamais celui de la Jambe 1', async () => {
    const jambe2 = TestBed.inject(Jambe2InterfaceService);
    const garde = async (code: string) => String(await TestBed.runInInjectionContext(() => chubInterfaceGuard(code)({} as any, {} as any)));
    chub.apply({ active: 'mon-projet-de-vie', default: 'mon-projet-de-vie', verrouillerInterfacesInactives: true });
    jambe2.apply({ active: 'programme', default: 'programme', verrouillerInterfacesInactives: false });
    expect([await garde('programme'), await garde('forge')]).toEqual(['true', 'true']);
    jambe2.apply({ active: 'programme', default: 'programme', verrouillerInterfacesInactives: true });
    expect([await garde('programme'), await garde('forge')]).toEqual(['true', '/forecast-jambe-2']);
  });

  it('chubMiddlewareGuard débranche les vues middleware quand chub.exposerVuesMiddleware vaut false', () => {
    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', exposerVuesMiddleware: true, interfaces: [] });
    expect(TestBed.runInInjectionContext(() => chubMiddlewareGuard({} as any, {} as any))).toBe(true);

    chub.apply({ activeId: 2, active: 'mon-projet-de-vie', defaultId: 1, default: 'bpm-astra', origin: 'base', exposerVuesMiddleware: false, interfaces: [] });
    const redirected = TestBed.runInInjectionContext(() => chubMiddlewareGuard({} as any, {} as any));
    expect(redirected instanceof UrlTree).toBe(true);
    expect(String(redirected)).toBe('/forecast');
  });

  it('applications autonomes fermées en administration : leur bande et leurs adresses disparaissent', () => {
    const garde = () => String(TestBed.runInInjectionContext(() => espacesAutonomesGuard({} as any, {} as any)));
    const bandes = () => ['autonomes', 'assembled', 'core'].map((b) => chub.bandeOuverte(b));
    expect([garde(), bandes()]).toEqual(['true', [true, true, true]]);
    chub.apply({ active: 'bpm-astra', default: 'bpm-astra', origin: 'base', exposerEspacesAutonomes: false, interfaces: [] });
    expect([garde(), bandes()]).toEqual(['/modules', [false, true, true]]);
  });

  it('synchronise ChubContextService depuis l’en-tête x-rjs-chub sur demander() et telecharger()', async () => {
    const chubContext = TestBed.inject(ChubContextService);
    expect(chubContext.chubId()).toBe('principal');

    const pDemande = client.lire<{ ok: boolean }>('CHUB.INTERFACE.RESOUDRE');
    const req1 = http.expectOne('/api/chub/demande');
    req1.flush(
      { protocole: '1.0.0', demande: 'CHUB.INTERFACE.RESOUDRE', domaine: 'interface', acteur: 'administration', exposition: 'chub', effet: 'lecture', pilotage: {}, donnees: { ok: true } },
      { headers: { 'x-rjs-chub': 'sandbox' } },
    );
    expect(await pDemande).toEqual({ ok: true });
    expect(chubContext.chubId()).toBe('sandbox');

    // En-tête invalide ignoré : le CHUB courant n'est jamais corrompu.
    const pInvalid = client.lire<{ ok: boolean }>('CHUB.INTERFACE.RESOUDRE');
    http.expectOne('/api/chub/demande').flush(
      { protocole: '1.0.0', demande: 'CHUB.INTERFACE.RESOUDRE', domaine: 'interface', acteur: 'administration', exposition: 'chub', effet: 'lecture', pilotage: {}, donnees: { ok: true } },
      { headers: { 'x-rjs-chub': 'INVALID-CHUB!' } },
    );
    await pInvalid;
    expect(chubContext.chubId()).toBe('sandbox');

    // Téléchargement binaire : synchronise également x-rjs-chub.
    const pDownload = client.telecharger('CHUB.OM.EXPORT.ZIP', { scope: 'all' });
    const req2 = http.expectOne('/api/chub/telecharger');
    req2.flush(new Blob(['PK'], { type: 'application/zip' }), {
      headers: { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename="export.zip"', 'x-rjs-chub': 'retail_1' },
    });
    const out = await pDownload;
    expect(out.filename).toBe('export.zip');
    expect(chubContext.chubId()).toBe('retail_1');
  });

  it('couvre les utilitaires estUrlChub, estDemandeSansEcriture, separerEntreeContexte et contrats CHUB', () => {
    expect(estUrlChub('/api/chub/demande')).toBe(true);
    expect(estUrlChub('/api/autre')).toBe(false);

    expect(estDemandeSansEcriture('CHUB.INTERFACE.RESOUDRE')).toBe(true);
    expect(estDemandeSansEcriture('CHUB.ENTREE.CREER')).toBe(false);
    expect(estDemandeSansEcritureContrat('CHUB.TEMPS_REEL.ABONNER')).toBe(true);
    expect(estDemandeSansEcritureContrat('CHUB.OM.EXPORT.ZIP')).toBe(true);
    expect(estDemandeSansEcritureContrat('CHUB.INCONNUE.LIRE')).toBe(true);
    expect(estDemandeSansEcritureContrat('CHUB.INCONNUE.CREER')).toBe(false);

    expect(estDemandeLectureUtilisateur(null)).toBe(false);
    expect(estDemandeLectureUtilisateur(undefined)).toBe(false);
    expect(estDemandeLectureUtilisateur('CHUB.INTERFACE.RESOUDRE')).toBe(false);
    expect(estDemandeLectureUtilisateur('CHUB.DEV.CHUB.PARAMETRES.LIRE')).toBe(true);
    expect(estDemandeLectureUtilisateur('CHUB.INCONNUE.X')).toBe(false);

    expect(separerEntreeContexte(null)).toEqual({});
    expect(separerEntreeContexte({ a: undefined, requestKey: undefined })).toEqual({});
    expect(
      separerEntreeContexte(
        { label: 'L', montant: 10, vide: undefined, requestKey: 'rk-1', expectedRevision: 3, preview: true },
        { targetUserId: 'u1', expectedResultCents: undefined },
      ),
    ).toEqual({
      entree: { label: 'L', montant: 10 },
      contexte: { requestKey: 'rk-1', expectedRevision: 3, preview: true, targetUserId: 'u1' },
    });
    expect(separerEntreeContexte({ only: 'entree' })).toEqual({ entree: { only: 'entree' } });
    expect(separerEntreeContexte(undefined, { expectedRevision: 2 })).toEqual({ contexte: { expectedRevision: 2 } });

    // Résolution dynamique depuis une route avec et sans paramètres de chemin / requête
    const contratAvecParam = Object.values(CHUB_CONTRATS).find(
      (c) => !c.parametresFixes && c.transport === 'json' && c.paramsChemin.length > 0,
    );
    expect(contratAvecParam).toBeTruthy();
    if (contratAvecParam) {
      const firstParam = contratAvecParam.paramsChemin[0];
      const concreteUrl = contratAvecParam.route.replace(/:([a-zA-Z0-9_]+)/g, 'val%201');
      const res = resoudreDemandeDepuisRoute(
        contratAvecParam.methode.toLowerCase(),
        `${concreteUrl}?${firstParam}=ignored&extra=ok`,
      );
      expect(res?.demande).toBe(contratAvecParam.demande);
      expect(res?.entree[firstParam]).toBe('val 1');
      expect(res?.entree['extra']).toBe('ok');
    }
    expect(resoudreDemandeDepuisRoute('GET', '/api/forge/chub/parametres')).toEqual({
      demande: 'CHUB.DEV.CHUB.PARAMETRES.LIRE',
      entree: {},
    });
    expect(resoudreDemandeDepuisRoute('DELETE', '/api/route-inexistante/42')).toBeNull();
  });

  it('couvre executer (idempotence false, autoKey false, silent, hors-ligne navigator, CHUB.SESSION.*) et *Donnees()', async () => {
    const fileHorsLigne = TestBed.inject(ChubFileHorsLigneService);
    await fileHorsLigne.vider(true);

    // Demande du contrat avec idempotence: false -> pas de requestKey injectée automatiquement
    const pNoIdemp = client.executer('CHUB.DEV.CHUB.PARAMETRES.APPLIQUER', { mode: 'bi-jambe', vide: undefined });
    const r1 = http.expectOne('/api/chub/demande');
    expect(r1.request.body).toEqual({ demande: 'CHUB.DEV.CHUB.PARAMETRES.APPLIQUER', entree: { mode: 'bi-jambe' } });
    r1.flush({ protocole: '1.0.0', demande: 'CHUB.DEV.CHUB.PARAMETRES.APPLIQUER', donnees: { ok: true }, pilotage: {} });
    await pNoIdemp;

    // Demande inconnue avec autoKey: false et contexte explicite + silent: true
    const pNoKey = client.executer('CHUB.CUSTOM.MUT', { a: 1 }, { expectedRevision: 5 }, { autoKey: false, silent: true });
    const r2 = http.expectOne('/api/chub/demande');
    expect(r2.request.context.get(SILENT_WRITE)).toBe(true);
    expect(r2.request.body.contexte).toEqual({ expectedRevision: 5 });
    r2.flush({ raw: true });
    expect(await pNoKey).toEqual({ raw: true } as any);

    // Demande inconnue avec autoKey: false et sans contexte
    const pNoCtx = client.executer('CHUB.CUSTOM.MUT2', { x: 1 }, undefined, { autoKey: false });
    const r3 = http.expectOne('/api/chub/demande');
    expect(r3.request.body.contexte).toBeUndefined();
    r3.flush({ protocole: '1.0.0', demande: 'CHUB.CUSTOM.MUT2', donnees: { v: 1 }, pilotage: {} });
    await pNoCtx;

    // Erreur 400 (non réseau) -> ne marque pas indisponible et n'enfile pas hors-ligne, synchronise x-rjs-chub
    const chubContext = TestBed.inject(ChubContextService);
    const p400 = client.executerDonnees('CHUB.ENTREE.CREER', { label: 'Err' }, { requestKey: 'rk-400' });
    const r4 = http.expectOne('/api/chub/demande');
    r4.flush(
      { code: 'VALIDATION', message: 'Champ requis' },
      { status: 400, statusText: 'Bad Request', headers: { 'x-rjs-chub': 'sandbox' } },
    );
    await expect(p400).rejects.toBeInstanceOf(ApiError);
    expect(client.indisponible()).toBe(false);
    expect(chubContext.chubId()).toBe('sandbox');
    expect(client.mutationsEnAttente()).toBe(0);

    // CHUB.SESSION.* ne doit jamais être enfilé hors-ligne même sur panne réseau
    const pSess = client.executer(
      'CHUB.SESSION.CONNECTER',
      { email: 'a@b.fr' },
      { requestKey: 'rk-sess' },
      { enfilerSiHorsLigne: true },
    );
    http.expectOne('/api/chub/demande').error(new ProgressEvent('error'));
    await expect(pSess).rejects.toBeTruthy();
    expect(client.mutationsEnAttente()).toBe(0);

    // navigator.onLine === false -> enfile automatiquement sans option enfilerSiHorsLigne
    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      const pOff = client.executer('CHUB.ENTREE.CREER', { label: 'NavOff' }, { requestKey: 'rk-nav-off' });
      http.expectOne('/api/chub/demande').error(new ProgressEvent('error'));
      await expect(pOff).rejects.toBeTruthy();
      expect(client.mutationsEnAttente()).toBe(1);
    } finally {
      onLineSpy.mockRestore();
      await fileHorsLigne.vider(true);
    }

    // Variantes *Donnees() : succès (avec et sans enveloppe donnees) + normalisation ApiError
    const pExecRaw = client.executerDonnees<string>('CHUB.CUSTOM.RAW', undefined, undefined, { autoKey: false });
    http.expectOne('/api/chub/demande').flush('brut');
    expect(await pExecRaw).toBe('brut');

    const pLireRaw = client.lireDonnees<string>('CHUB.CUSTOM.LIRE_RAW');
    http.expectOne('/api/chub/demande').flush('brut-lire');
    expect(await pLireRaw).toBe('brut-lire');

    const pLireErr = client.lireDonnees('CHUB.CUSTOM.LIRE_ERR');
    http.expectOne('/api/chub/demande').flush({ code: 'NOT_FOUND', message: 'Introuvable' }, { status: 404, statusText: 'Not Found' });
    await expect(pLireErr).rejects.toBeInstanceOf(ApiError);

    const pApercRaw = client.apercevoirDonnees<string>('CHUB.CUSTOM.APERC_RAW');
    http.expectOne('/api/chub/demande').flush('brut-apercu');
    expect(await pApercRaw).toBe('brut-apercu');

    const pApercErr = client.apercevoirDonnees('CHUB.CUSTOM.APERC_ERR');
    http.expectOne('/api/chub/demande').flush({ code: 'BAD', message: 'Erreur' }, { status: 400, statusText: 'Bad Request' });
    await expect(pApercErr).rejects.toBeInstanceOf(ApiError);

    // Catalogue mémorise les effets connus (lecture / apercu) pour demander() sans options.silent
    const pCat = client.catalogue();
    http.expectOne('/api/chub/demande').flush({
      protocole: '1.0.0',
      demande: 'CHUB.CATALOGUE.LIRE',
      donnees: {
        protocole: '1.0.0',
        total: 2,
        parDomaine: {},
        parExposition: {},
        demandes: [
          { demande: 'CHUB.EFFET.APERCU_CONNU', effet: 'apercu' },
          { demande: 'CHUB.EFFET.SANS_EFFET' },
        ],
      },
      pilotage: {},
    });
    await pCat;

    const pKnownApercu = client.demander('CHUB.EFFET.APERCU_CONNU');
    const rKnown = http.expectOne('/api/chub/demande');
    expect(rKnown.request.context.get(SILENT_WRITE)).toBe(true);
    rKnown.flush({ protocole: '1.0.0', demande: 'CHUB.EFFET.APERCU_CONNU', donnees: { ok: true }, pilotage: {} });
    await pKnownApercu;

    // Événement navigateur 'online' déclenche rejouerFileHorsLigne()
    const replaySpy = vi.spyOn(client, 'rejouerFileHorsLigne').mockResolvedValue({ synchronisees: 0, ecartees: 0, restantes: 0 });
    window.dispatchEvent(new Event('online'));
    expect(replaySpy).toHaveBeenCalledTimes(1);
    replaySpy.mockRestore();
  });

  it('couvre abonnerFlux (EventSource présent et absent, JSON invalide, erreurs et fermeture)', () => {
    const prevEventSource = (globalThis as Record<string, unknown>)['EventSource'];
    try {
      // Sans EventSource : renvoie une fonction de fermeture inoffensive
      delete (globalThis as Record<string, unknown>)['EventSource'];
      const noopClose = client.abonnerFlux({ onReady: vi.fn(), onChange: vi.fn() });
      expect(noopClose()).toBeUndefined();

      // Avec un EventSource simulé
      const instances: {
        url: string;
        listeners: Record<string, (e: MessageEvent) => void>;
        onerror: (() => void) | null;
        closed: boolean;
      }[] = [];
      class FakeEventSource {
        listeners: Record<string, (e: MessageEvent) => void> = {};
        onerror: (() => void) | null = null;
        closed = false;
        constructor(public url: string) {
          instances.push(this);
        }
        addEventListener(type: string, cb: (e: MessageEvent) => void): void {
          this.listeners[type] = cb;
        }
        close(): void {
          this.closed = true;
        }
      }
      (globalThis as Record<string, unknown>)['EventSource'] = FakeEventSource;

      const onReady = vi.fn();
      const onChange = vi.fn();
      const onError = vi.fn();
      const close1 = client.abonnerFlux({ userId: 'u 1', onReady, onChange, onError });
      expect(instances[0].url).toBe('/api/chub/flux?user=u%201');

      instances[0].listeners['ready']({ data: JSON.stringify({ revision: 4, buildId: 'b1' }) } as MessageEvent);
      instances[0].listeners['ready']({ data: '{invalide' } as MessageEvent);
      instances[0].listeners['change']({
        data: JSON.stringify({ revision: 5, userId: 'u 1', clientId: 'c1', module: 'budget' }),
      } as MessageEvent);
      instances[0].listeners['change']({ data: '{invalide' } as MessageEvent);
      instances[0].onerror?.();

      expect(onReady).toHaveBeenCalledWith({ revision: 4, buildId: 'b1' });
      expect(onChange).toHaveBeenCalledWith({ revision: 5, userId: 'u 1', clientId: 'c1', module: 'budget' });
      expect(onError).toHaveBeenCalledTimes(1);

      // Après fermeture, aucun callback n'est plus invoqué
      close1();
      expect(instances[0].closed).toBe(true);
      instances[0].listeners['ready']({ data: JSON.stringify({ revision: 6 }) } as MessageEvent);
      instances[0].listeners['change']({ data: JSON.stringify({ revision: 6, userId: null, clientId: null }) } as MessageEvent);
      instances[0].onerror?.();
      expect(onReady).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledTimes(1);

      // Sans userId ni onError
      const close2 = client.abonnerFlux({ onReady: vi.fn(), onChange: vi.fn() });
      expect(instances[1].url).toBe('/api/chub/flux');
      instances[1].onerror?.();
      close2();
    } finally {
      if (prevEventSource === undefined) delete (globalThis as Record<string, unknown>)['EventSource'];
      else (globalThis as Record<string, unknown>)['EventSource'] = prevEventSource;
    }
  });

  it('couvre telecharger (UTF-8, UTF-8 malformé, secours file/defaut, erreurs) et declencherTelechargement()', async () => {
    // 1) filename*=UTF-8'' décodé + contexte transmis
    const pUtf8 = client.telecharger('CHUB.EXPORT.CSV', { file: 'fallback.csv' }, { expectedRevision: 2 });
    const req1 = http.expectOne('/api/chub/telecharger');
    expect(req1.request.body).toEqual({
      demande: 'CHUB.EXPORT.CSV',
      entree: { file: 'fallback.csv' },
      contexte: { expectedRevision: 2 },
    });
    req1.flush(new Blob(['a,b'], { type: 'text/csv' }), {
      headers: { 'content-disposition': "attachment; filename*=UTF-8''rapport%20final.csv" },
    });
    expect(await pUtf8).toMatchObject({ filename: 'rapport final.csv', contentType: 'text/csv' });

    // 2) filename*=UTF-8'' invalide -> repli sur filename="secours.csv", et content-type par défaut octet-stream
    const pBadUtf8 = client.telecharger('CHUB.EXPORT.CSV');
    const req2 = http.expectOne('/api/chub/telecharger');
    req2.flush(new Blob(['x'], { type: '' }), {
      headers: { 'content-disposition': 'attachment; filename*=UTF-8\'\'%E0%A4%A; filename="secours.csv"' },
    });
    expect(await pBadUtf8).toMatchObject({ filename: 'secours.csv', contentType: 'application/octet-stream' });

    // 3) Sans Content-Disposition ni file -> export-chub.bin et body null
    const pNoDisp = client.telecharger('CHUB.EXPORT.BIN');
    http.expectOne('/api/chub/telecharger').flush(null);
    expect((await pNoDisp).filename).toBe('export-chub.bin');

    // 4) Content-Disposition sans filename exploitable -> repli sur entree.file
    const pEmptyName = client.telecharger('CHUB.EXPORT.BIN', { file: 'mon-export.txt' });
    http.expectOne('/api/chub/telecharger').flush(new Blob(['ok']), {
      headers: { 'content-disposition': 'attachment; filename="   "' },
    });
    expect((await pEmptyName).filename).toBe('mon-export.txt');

    // 5) Erreur HTTP sur telecharger -> synchronise x-rjs-chub et renvoie ApiError
    const chubContext = TestBed.inject(ChubContextService);
    const pErr = client.telecharger('CHUB.EXPORT.ERR');
    http.expectOne('/api/chub/telecharger').flush(new Blob(), {
      status: 500,
      statusText: 'Server Error',
      headers: { 'x-rjs-chub': 'audit_2' },
    });
    await expect(pErr).rejects.toBeInstanceOf(ApiError);
    expect(chubContext.chubId()).toBe('audit_2');

    // 6) declencherTelechargement crée une URL objet, clique sur le lien et révoque après 1 s
    vi.useFakeTimers();
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-1');
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    try {
      client.declencherTelechargement({
        blob: new Blob(['hello'], { type: 'text/plain' }),
        filename: 'hello.txt',
        contentType: 'text/plain',
      });
      expect(createUrl).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(1000);
      expect(revokeUrl).toHaveBeenCalledWith('blob:mock-1');
    } finally {
      vi.useRealTimers();
      createUrl.mockRestore();
      revokeUrl.mockRestore();
      clickSpy.mockRestore();
    }
  });
});
