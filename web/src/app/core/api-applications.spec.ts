import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { expectChub, flushChub } from '../chub/chub-testing';
import { Api } from './api.service';

describe('Api · données des applications autonomes (100 % CHUB)', () => {
  it('lit, crée, modifie et instancie via CHUB.AA.*', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const api = TestBed.inject(Api);
    const http = TestBed.inject(HttpTestingController);

    const list = api.aaList('projets', 'livrables', { projectId: 'prj_1' });
    const reqList = expectChub(http, 'CHUB.AA.COLLECTION.LISTER');
    expect(reqList.request.body.entree).toEqual({ app: 'projets', collection: 'livrables', projectId: 'prj_1' });
    flushChub(reqList, { collection: 'livrables', items: [] });
    expect((await list).items).toEqual([]);

    const create = api.aaCreate('projets', 'dossiers', { projectId: 'prj_1' });
    const reqCreate = expectChub(http, 'CHUB.AA.COLLECTION.CREER');
    expect(reqCreate.request.body.entree).toEqual({ app: 'projets', collection: 'dossiers', projectId: 'prj_1' });
    expect(reqCreate.request.body.contexte.requestKey).toMatch(/^web-/);
    flushChub(reqCreate, { replayed: false, item: { id: 'aampdos_1' } });
    expect((await create).item.id).toBe('aampdos_1');

    const update = api.aaUpdate('projets', 'dossiers', 'aampdos_1', { processusCourant: 'IP', expectedRevision: 1 });
    const reqUpd = expectChub(http, 'CHUB.AA.COLLECTION.MODIFIER');
    expect(reqUpd.request.body.entree).toEqual({ app: 'projets', collection: 'dossiers', id: 'aampdos_1', processusCourant: 'IP' });
    expect(reqUpd.request.body.contexte).toEqual({ expectedRevision: 1 });
    flushChub(reqUpd, { item: { id: 'aampdos_1', revision: 2 } });
    expect((await update).item.revision).toBe(2);

    const inst = api.aaInstancier('projets', { declencheur: 'creation-dossier', projectId: 'prj_1' });
    const reqInst = expectChub(http, 'CHUB.AA.INSTANCIER');
    expect(reqInst.request.body.entree).toEqual({ app: 'projets', declencheur: 'creation-dossier', projectId: 'prj_1' });
    flushChub(reqInst, { declencheur: 'creation-dossier', created: [] });
    expect((await inst).created).toEqual([]);
    http.verify();
  });
});
