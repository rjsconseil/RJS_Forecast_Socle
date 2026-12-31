import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../core/api-error';
import { ChubClient } from './chub-client.service';
import { ChubFileHorsLigneService } from './chub-file-hors-ligne.service';

describe('ChubFileHorsLigneService', () => {
  let service: ChubFileHorsLigneService;

  beforeEach(async () => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ChubFileHorsLigneService);
    await service.vider();
  });

  it('enfile les mutations idempotentes en FIFO et les rejoue au retour réseau', async () => {
    expect(service.enAttente()).toBe(0);
    // Sans requestKey : ignorée (non idempotente)
    expect(await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'X' } })).toBeNull();

    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'A' }, contexte: { requestKey: 'rk-1' } });
    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'B' }, contexte: { requestKey: 'rk-2' } });
    expect(service.enAttente()).toBe(2);

    const ordre: string[] = [];
    const bilan = await service.rejouer(async (item) => {
      ordre.push(item.id);
    });
    expect(ordre).toEqual(['rk-1', 'rk-2']);
    expect(bilan).toEqual({ synchronisees: 2, ecartees: 0, restantes: 0 });
    expect(service.enAttente()).toBe(0);
  });

  it('ne montre et ne rejoue que les saisies du profil ouvert', async () => {
    const profil = signal('usr_a');
    service.suivreProfil(profil);
    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'A' }, contexte: { requestKey: 'rk-a' } });
    profil.set('usr_b');
    expect(service.enAttente()).toBe(0);
    const rejouees: string[] = [];
    await service.rejouer(async (item) => { rejouees.push(item.id); });
    expect(rejouees).toEqual([]);
    profil.set('usr_a');
    expect(service.enAttente()).toBe(1);
    await service.rejouer(async (item) => { rejouees.push(item.id); });
    expect(rejouees).toEqual(['rk-a']);
  });

  it('garde la saisie quand la session a expiré ou que le serveur est saturé', async () => {
    for (const statut of [401, 429]) {
      await service.vider();
      await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: {}, contexte: { requestKey: `rk-${statut}` } });
      const bilan = await service.rejouer(async () => { throw new ApiError(statut, { code: 'X', action: null, message: 'x' }); });
      expect(bilan).toEqual({ synchronisees: 0, ecartees: 0, restantes: 1 });
    }
  });

  it('écarte les erreurs métier 4xx permanentes et stoppe le rejeu sur coupure réseau', async () => {
    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'Bad' }, contexte: { requestKey: 'rk-4xx' } });
    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'Net' }, contexte: { requestKey: 'rk-net' } });
    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'Later' }, contexte: { requestKey: 'rk-later' } });

    const bilan = await service.rejouer(async (item) => {
      if (item.id === 'rk-4xx') throw new ApiError(400, { code: 'VALIDATION', action: null, message: 'Invalide' });
      if (item.id === 'rk-net') throw new ApiError(0, { code: 'NETWORK', action: null, message: 'Hors ligne' });
    });
    expect(bilan).toEqual({ synchronisees: 0, ecartees: 1, restantes: 2 });
    expect((await service.lister()).map((x) => x.id)).toEqual(['rk-net', 'rk-later']);
  });

  it('met en file une mutation CHUB lors d’une coupure réseau puis la rejoue via ChubClient', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const chub = TestBed.inject(ChubClient);
    const httpMock = TestBed.inject(HttpTestingController);
    await TestBed.inject(ChubFileHorsLigneService).vider();

    const p = chub.executer(
      'CHUB.ENTREE.CREER',
      { label: 'Offline' },
      { requestKey: 'rk-offline-1' },
      { enfilerSiHorsLigne: true },
    );
    const req1 = httpMock.expectOne('/api/chub/demande');
    req1.error(new ProgressEvent('error'));
    await expect(p).rejects.toBeTruthy();
    expect(chub.mutationsEnAttente()).toBe(1);

    const replayPromise = chub.rejouerFileHorsLigne();
    await new Promise((r) => setTimeout(r, 0));
    const req2 = httpMock.expectOne('/api/chub/demande');
    expect(req2.request.body.contexte.requestKey).toBe('rk-offline-1');
    req2.flush({ protocole: '1.0.0', demande: 'CHUB.ENTREE.CREER', donnees: { ok: true }, pilotage: {} });
    const bilan = await replayPromise;
    expect(bilan.synchronisees).toBe(1);
    expect(chub.mutationsEnAttente()).toBe(0);
    httpMock.verify();
  });
});
