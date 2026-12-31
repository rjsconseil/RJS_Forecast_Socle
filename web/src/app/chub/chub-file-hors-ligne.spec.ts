import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../core/api-error';
import { ChubClient } from './chub-client.service';
import { ChubContextService } from './chub-context.service';
import { ChubFileHorsLigneService, type MutationHorsLigne } from './chub-file-hors-ligne.service';

describe('ChubFileHorsLigneService', () => {
  let service: ChubFileHorsLigneService;

  beforeEach(async () => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ChubFileHorsLigneService);
    await service.vider(true);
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

  it('cloisonne enfiler, lister, enAttente, rejouer et vider entre principal et un CHUB secondaire', async () => {
    const chubContext = TestBed.inject(ChubContextService);

    // Enfile 2 mutations sur 'principal'.
    const mP1 = await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'P1' }, contexte: { requestKey: 'rk-p-1' } });
    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'P2' }, contexte: { requestKey: 'rk-p-2' } });
    expect(mP1?.chubId).toBe('principal');
    expect(service.enAttente()).toBe(2);

    // Bascule sur 'sandbox' : l'effet rafraîchit enAttente à 0, la file principal reste intacte.
    chubContext.setChubId('sandbox');
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    expect(service.enAttente()).toBe(0);
    expect(await service.lister()).toEqual([]);

    // Enfile 1 mutation sur 'sandbox'.
    const mS1 = await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'S1' }, contexte: { requestKey: 'rk-s-1' } });
    expect(mS1?.chubId).toBe('sandbox');
    expect(service.enAttente()).toBe(1);

    // Le rejeu sur 'sandbox' ne rejoue que 'rk-s-1' et n'efface jamais les mutations de 'principal'.
    const rejoueesSandbox: string[] = [];
    const bilanSandbox = await service.rejouer(async (item) => {
      rejoueesSandbox.push(item.id);
    });
    expect(rejoueesSandbox).toEqual(['rk-s-1']);
    expect(bilanSandbox).toEqual({ synchronisees: 1, ecartees: 0, restantes: 0 });
    expect(service.enAttente()).toBe(0);

    // Retour sur 'principal' : l'effet retrouve immédiatement les 2 mutations intactes.
    chubContext.setChubId('principal');
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    expect(service.enAttente()).toBe(2);
    expect((await service.lister()).map((m) => m.id)).toEqual(['rk-p-1', 'rk-p-2']);

    // vider() sur 'sandbox' n'altère pas 'principal'.
    chubContext.setChubId('sandbox');
    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'S2' }, contexte: { requestKey: 'rk-s-2' } });
    await service.vider();
    expect(service.enAttente()).toBe(0);

    chubContext.setChubId('principal');
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    expect(service.enAttente()).toBe(2);
  });

  it('assure la rétro-compatibilité des anciens enregistrements sans chubId (rattachés à principal)', async () => {
    const chubContext = TestBed.inject(ChubContextService);
    const legacyEntry: MutationHorsLigne = {
      id: 'rk-legacy-1',
      demande: 'CHUB.ENTREE.CREER',
      entree: { label: 'Legacy' },
      contexte: { requestKey: 'rk-legacy-1' },
      enqueuedAt: 1,
      tentatives: 0,
    };
    (service as unknown as { memoire: Map<string, MutationHorsLigne> }).memoire.set(legacyEntry.id, legacyEntry);

    expect(await service.rafraichirCompteur()).toBe(1);
    expect((await service.lister()).map((x) => x.id)).toEqual(['rk-legacy-1']);

    // Invisible et non rejouée sur un CHUB secondaire.
    chubContext.setChubId('sandbox');
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    expect(service.enAttente()).toBe(0);
    expect(await service.lister()).toEqual([]);

    // Rejouable sur 'principal'.
    chubContext.setChubId('principal');
    const rejouees: string[] = [];
    const bilan = await service.rejouer(async (item) => {
      rejouees.push(item.id);
    });
    expect(rejouees).toEqual(['rk-legacy-1']);
    expect(bilan).toEqual({ synchronisees: 1, ecartees: 0, restantes: 0 });
  });

  it('isole également les enregistrements persistés dans IndexedDB sans altérer les autres CHUB', async () => {
    const store = new Map<string, MutationHorsLigne>([
      ['rk-idb-legacy', { id: 'rk-idb-legacy', demande: 'CHUB.ENTREE.CREER', contexte: { requestKey: 'rk-idb-legacy' }, enqueuedAt: 1, tentatives: 0 }],
    ]);
    const fakeDb = {
      objectStoreNames: { contains: () => true },
      createObjectStore: () => ({}),
      transaction: () => {
        const tx: Record<string, any> = {
          oncomplete: null,
          onerror: null,
          objectStore: () => ({
            getAll: () => {
              const req: Record<string, any> = { result: [...store.values()], onsuccess: null, onerror: null };
              queueMicrotask(() => req['onsuccess']?.());
              return req;
            },
            put: (entry: MutationHorsLigne) => {
              store.set(entry.id, entry);
              queueMicrotask(() => tx['oncomplete']?.());
            },
            delete: (id: string) => {
              store.delete(id);
              queueMicrotask(() => tx['oncomplete']?.());
            },
            clear: () => {
              store.clear();
              queueMicrotask(() => tx['oncomplete']?.());
            },
          }),
        };
        return tx;
      },
    };
    const fakeIndexedDb = {
      open: () => {
        const req: Record<string, any> = { result: fakeDb, onupgradeneeded: null, onsuccess: null, onerror: null };
        queueMicrotask(() => {
          req['onupgradeneeded']?.();
          req['onsuccess']?.();
        });
        return req;
      },
    };
    const prevIdb = (globalThis as Record<string, unknown>)['indexedDB'];
    (globalThis as Record<string, unknown>)['indexedDB'] = fakeIndexedDb;
    try {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      const idbService = TestBed.inject(ChubFileHorsLigneService);
      const chubContext = TestBed.inject(ChubContextService);

      // Enregistrement legacy sans chubId visible sur principal.
      expect(await idbService.rafraichirCompteur()).toBe(1);
      expect((await idbService.lister()).map((m) => m.id)).toEqual(['rk-idb-legacy']);

      // Bascule vers sandbox : enregistre et vide sandbox sans toucher l'entrée principal dans IndexedDB.
      chubContext.setChubId('sandbox');
      expect(await idbService.lister()).toEqual([]);
      await idbService.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'IDB Sandbox' }, contexte: { requestKey: 'rk-idb-sb' } });
      expect(idbService.enAttente()).toBe(1);
      await idbService.vider();
      expect(idbService.enAttente()).toBe(0);
      expect(store.has('rk-idb-legacy')).toBe(true);

      // Retour sur principal : l'entrée legacy est toujours intacte, puis vider(true) purge tout.
      chubContext.setChubId('principal');
      expect((await idbService.lister()).map((m) => m.id)).toEqual(['rk-idb-legacy']);
      await idbService.retirer('rk-idb-legacy');
      expect(idbService.enAttente()).toBe(0);
      await idbService.vider(true);
      expect(store.size).toBe(0);
    } finally {
      if (prevIdb === undefined) delete (globalThis as Record<string, unknown>)['indexedDB'];
      else (globalThis as Record<string, unknown>)['indexedDB'] = prevIdb;
    }
  });

  it('gère le rejeu concurrent, le changement de CHUB en cours de rejeu, les erreurs 5xx et rafraichirCompteur hors CHUB actif', async () => {
    const chubContext = TestBed.inject(ChubContextService);
    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', contexte: { requestKey: 'rk-no-entree' } });
    await service.enfiler({ demande: 'CHUB.ENTREE.CREER', entree: { label: 'Two' }, contexte: { requestKey: 'rk-two' } });

    // rafraichirCompteur pour un autre CHUB ne doit pas écraser enAttente du CHUB actif.
    expect(await service.rafraichirCompteur('sandbox')).toBe(0);
    expect(service.enAttente()).toBe(2);

    // Rejeu concurrent bloqué tant que rejeuEnCours() vaut true.
    let debloquer!: () => void;
    const attente = new Promise<void>((resolve) => {
      debloquer = resolve;
    });
    const premierRejeu = service.rejouer(async (item) => {
      if (item.id === 'rk-no-entree') {
        await attente;
        // Bascule de CHUB pendant le rejeu : la boucle doit s'interrompre avant rk-two.
        chubContext.setChubId('sandbox');
      }
    });
    const secondRejeu = await service.rejouer(async () => undefined);
    expect(secondRejeu).toEqual({ synchronisees: 0, ecartees: 0, restantes: 2 });
    debloquer();
    const bilanPremier = await premierRejeu;
    expect(bilanPremier).toEqual({ synchronisees: 1, ecartees: 0, restantes: 1 });

    // Retour sur principal : une erreur 5xx interrompt le rejeu sans écarter la mutation.
    chubContext.setChubId('principal');
    const bilan5xx = await service.rejouer(async () => {
      throw new ApiError(502, { code: 'BAD_GATEWAY', action: null, message: 'Serveur indisponible' });
    });
    expect(bilan5xx).toEqual({ synchronisees: 0, ecartees: 0, restantes: 1 });
  });

  it('bascule proprement sur la mémoire quand IndexedDB échoue ou crée son store à la volée', async () => {
    const prevIdb = (globalThis as Record<string, unknown>)['indexedDB'];
    try {
      // 1) indexedDB.open lève une exception synchrone -> repli mémoire transparent.
      (globalThis as Record<string, unknown>)['indexedDB'] = {
        open: () => {
          throw new Error('IDB bloqué');
        },
      };
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      const svcThrow = TestBed.inject(ChubFileHorsLigneService);
      await svcThrow.enfiler({ demande: 'CHUB.ENTREE.CREER', contexte: { requestKey: 'rk-mem-1' } });
      expect((await svcThrow.lister()).map((x) => x.id)).toEqual(['rk-mem-1']);

      // 2) indexedDB.open déclenche onerror -> repli mémoire transparent.
      (globalThis as Record<string, unknown>)['indexedDB'] = {
        open: () => {
          const req: Record<string, any> = { onupgradeneeded: null, onsuccess: null, onerror: null };
          queueMicrotask(() => req['onerror']?.());
          return req;
        },
      };
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      const svcErr = TestBed.inject(ChubFileHorsLigneService);
      expect(await svcErr.lister()).toEqual([]);

      // 3) IndexedDB disponible avec création initiale du store, puis erreurs de transaction (onerror et throw).
      let createdStore = false;
      let mode: 'onerror' | 'throw' | 'empty' = 'onerror';
      const flakyDb = {
        objectStoreNames: { contains: () => false },
        createObjectStore: () => {
          createdStore = true;
          return {};
        },
        transaction: () => {
          if (mode === 'throw') throw new Error('Transaction impossible');
          const tx: Record<string, any> = {
            oncomplete: null,
            onerror: null,
            objectStore: () => ({
              getAll: () => {
                const req: Record<string, any> = { result: mode === 'empty' ? null : undefined, onsuccess: null, onerror: null };
                queueMicrotask(() => {
                  if (mode === 'empty') req['onsuccess']?.();
                  else req['onerror']?.();
                });
                return req;
              },
              put: () => {
                queueMicrotask(() => tx['onerror']?.());
              },
              delete: () => {
                queueMicrotask(() => tx['onerror']?.());
              },
              clear: () => {
                queueMicrotask(() => tx['onerror']?.());
              },
            }),
          };
          return tx;
        },
      };
      (globalThis as Record<string, unknown>)['indexedDB'] = {
        open: () => {
          const req: Record<string, any> = { result: flakyDb, onupgradeneeded: null, onsuccess: null, onerror: null };
          queueMicrotask(() => {
            req['onupgradeneeded']?.();
            req['onsuccess']?.();
          });
          return req;
        },
      };
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      const svcFlaky = TestBed.inject(ChubFileHorsLigneService);
      await svcFlaky.enfiler({ demande: 'CHUB.ENTREE.CREER', contexte: { requestKey: 'rk-idb-err' } });
      expect(createdStore).toBe(true);
      expect((await svcFlaky.lister()).map((x) => x.id)).toEqual(['rk-idb-err']);
      await svcFlaky.retirer('rk-idb-err');
      await svcFlaky.vider(true);

      // Liste vide côté IDB (req.result === null) puis vider() sans items.
      mode = 'empty';
      expect(await svcFlaky.lister()).toEqual([]);
      await svcFlaky.vider();

      // Exceptions synchrones sur transaction() pour lister, enfiler, retirer, vider(false) et vider(true).
      mode = 'throw';
      await svcFlaky.enfiler({ demande: 'CHUB.ENTREE.CREER', contexte: { requestKey: 'rk-idb-throw' } });
      expect((await svcFlaky.lister()).map((x) => x.id)).toEqual(['rk-idb-throw']);
      await svcFlaky.vider();
      await svcFlaky.retirer('rk-idb-throw');
      await svcFlaky.vider(true);
    } finally {
      if (prevIdb === undefined) delete (globalThis as Record<string, unknown>)['indexedDB'];
      else (globalThis as Record<string, unknown>)['indexedDB'] = prevIdb;
    }
  });
});
