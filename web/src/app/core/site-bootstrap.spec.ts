import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { expectChub, flushChub } from '../chub/chub-testing';
import { SiteBootstrapService } from './site-bootstrap';
import { ApparenceService } from './apparence';
import { ChubInterfaceService } from './chub-interface';
import { FigureLabels } from './figure-labels';
import { NumberFormatsService } from './number-formats';
import { SeuilsService } from './seuils';
import { ListesSystemeService } from './listes';
import { CalculsDuSiteService } from './calculs-du-site';
import { TextesDuSiteService } from './rjsf-texte/textes';

describe('SiteBootstrapService', () => {
  let service: SiteBootstrapService;
  let http: HttpTestingController;
  let apparence: ApparenceService;
  let labels: FigureLabels;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SiteBootstrapService);
    http = TestBed.inject(HttpTestingController);
    apparence = TestBed.inject(ApparenceService);
    labels = TestBed.inject(FigureLabels);
  });

  afterEach(() => http.verify());

  it('applique les 7 blocs reçus de GET /api/reglages/bootstrap en un seul appel', async () => {
    const apparenceSpy = vi.spyOn(apparence, 'apply').mockImplementation(() => {});
    const chubSpy = vi.spyOn(TestBed.inject(ChubInterfaceService), 'apply').mockImplementation(() => {});
    const labelsSpy = vi.spyOn(labels, 'apply').mockImplementation(() => {});
    const textesSpy = vi.spyOn(TestBed.inject(TextesDuSiteService), 'apply').mockResolvedValue();

    const p = service.load();
    const demande = expectChub(http, 'CHUB.REGLAGES.BOOTSTRAP.LIRE');
    expect(demande.request.body.entree).toBeUndefined();
    flushChub(demande, {
      apparence: { style: 'clair' },
      chub: { active: 'mon-projet-de-vie', default: 'bpm-astra' },
      nomsDesChiffres: { 'bpm.solde': 'Solde test' },
      textes: { textes: {} },
    });
    await p;

    expect(apparenceSpy).toHaveBeenCalledWith({ style: 'clair' });
    expect(chubSpy).toHaveBeenCalledWith({ active: 'mon-projet-de-vie', default: 'bpm-astra' });
    expect(labelsSpy).toHaveBeenCalledWith({ 'bpm.solde': 'Solde test' });
    expect(textesSpy).toHaveBeenCalled();
  });

  it('demande les textes de l’interface de l’adresse ouverte', async () => {
    vi.spyOn(TestBed.inject(TextesDuSiteService), 'apply').mockResolvedValue();
    const p = service.load('famille');
    const demande = expectChub(http, 'CHUB.REGLAGES.BOOTSTRAP.LIRE');
    expect(demande.request.body.entree).toEqual({ interface: 'famille' });
    flushChub(demande, {});
    await p;
  });

  it('bascule vers les 7 appels individuels si /api/reglages/bootstrap échoue', async () => {
    const f = vi.spyOn(TestBed.inject(NumberFormatsService), 'load').mockResolvedValue(undefined as never);
    const a = vi.spyOn(apparence, 'load').mockResolvedValue(undefined as never);
    const ch = vi.spyOn(TestBed.inject(ChubInterfaceService), 'load').mockResolvedValue(undefined as never);
    const s = vi.spyOn(TestBed.inject(SeuilsService), 'load').mockResolvedValue(undefined as never);
    const l = vi.spyOn(TestBed.inject(ListesSystemeService), 'load').mockResolvedValue(undefined as never);
    const n = vi.spyOn(labels, 'load').mockResolvedValue(undefined as never);
    const c = vi.spyOn(TestBed.inject(CalculsDuSiteService), 'load').mockResolvedValue(undefined as never);
    const t = vi.spyOn(TestBed.inject(TextesDuSiteService), 'charger').mockResolvedValue(undefined as never);

    const p = service.load('famille');
    expectChub(http, 'CHUB.REGLAGES.BOOTSTRAP.LIRE').flush('err', { status: 500, statusText: 'Err' });
    await p;

    expect(f).toHaveBeenCalled();
    expect(a).toHaveBeenCalled();
    expect(ch).toHaveBeenCalled();
    expect(s).toHaveBeenCalled();
    expect(l).toHaveBeenCalled();
    expect(n).toHaveBeenCalled();
    expect(c).toHaveBeenCalled();
    expect(t).toHaveBeenCalledWith('famille');
  });
});
