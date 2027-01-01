import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChubClient } from '../../chub/chub-client.service';
import { ConnaissanceAcces } from './connaissance.acces';

describe('Connaissance · chaque geste a sa demande CHUB', () => {
  const chub = { lireDonnees: vi.fn().mockResolvedValue({}), executerDonnees: vi.fn().mockResolvedValue({}) };
  let acces: ConnaissanceAcces;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({ providers: [ConnaissanceAcces, { provide: ChubClient, useValue: chub }] });
    acces = TestBed.inject(ConnaissanceAcces);
  });

  it('une lecture n’envoie que les filtres choisis', async () => {
    await acces.listerEspaces();
    await acces.listerEspaces({ status: 'actif', q: 'run' });
    await acces.listerArticles();
    await acces.listerArticles({ spaceId: 'kbs_1', category: 'runbook', status: 'publie', q: 'pg' });
    await acces.rechercherArticles({ q: 'pg' });
    await acces.rechercherArticles({ q: 'pg', spaceId: 'kbs_1', category: 'runbook', status: 'publie' });
    await acces.exporterArticles();
    await acces.exporterArticles('kbs_1');
    await acces.comparerRevisions('kba_1');
    await acces.comparerRevisions('kba_1', 'kbr_1', 'kbr_2');
    expect(chub.lireDonnees.mock.calls).toEqual([
      ['CHUB.CON.ESPACES.LISTER', {}],
      ['CHUB.CON.ESPACES.LISTER', { status: 'actif', q: 'run' }],
      ['CHUB.CON.ARTICLES.LISTER', {}],
      ['CHUB.CON.ARTICLES.LISTER', { spaceId: 'kbs_1', category: 'runbook', status: 'publie', q: 'pg' }],
      ['CHUB.CON.ARTICLES.RECHERCHER', { q: 'pg' }],
      ['CHUB.CON.ARTICLES.RECHERCHER', { q: 'pg', spaceId: 'kbs_1', category: 'runbook', status: 'publie' }],
      ['CHUB.CON.ARTICLES.EXPORTER', {}],
      ['CHUB.CON.ARTICLES.EXPORTER', { spaceId: 'kbs_1' }],
      ['CHUB.CON.ARTICLES.DIFF.LIRE', { id: 'kba_1', to: 'current' }],
      ['CHUB.CON.ARTICLES.DIFF.LIRE', { id: 'kba_1', from: 'kbr_1', to: 'kbr_2' }],
    ]);
  });

  it('une modification porte la révision lue, pour refuser d’écraser le travail d’un autre', async () => {
    await acces.modifierEspace('kbs_1', 3, { title: 'E' });
    await acces.modifierArticle('kba_1', 4, { title: 'A' });
    await acces.restaurerRevision('kba_1', 5, 'kbr_1');
    expect(chub.executerDonnees.mock.calls).toEqual([
      ['CHUB.CON.ESPACES.MODIFIER', { id: 'kbs_1', title: 'E' }, { expectedRevision: 3 }],
      ['CHUB.CON.ARTICLES.MODIFIER', { id: 'kba_1', title: 'A' }, { expectedRevision: 4 }],
      ['CHUB.CON.ARTICLES.RESTAURER', { id: 'kba_1', revisionId: 'kbr_1' }, { expectedRevision: 5 }],
    ]);
  });
});
