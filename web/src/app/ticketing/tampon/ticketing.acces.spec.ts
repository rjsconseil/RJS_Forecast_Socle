import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChubClient } from '../../chub/chub-client.service';
import { TicketingAcces } from './ticketing.acces';

describe('Ticketing · chaque geste a sa demande CHUB', () => {
  const chub = { lireDonnees: vi.fn().mockResolvedValue({}), executerDonnees: vi.fn().mockResolvedValue({}) };
  let acces: TicketingAcces;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({ providers: [TicketingAcces, { provide: ChubClient, useValue: chub }] });
    acces = TestBed.inject(TicketingAcces);
  });

  it('une lecture n’envoie que les filtres choisis', async () => {
    await acces.listerTickets();
    await acces.listerTickets({ status: 'nouveau', severity: 'P1', ticketType: 'incident' });
    await acces.listerUnifies();
    await acces.listerUnifies({ sourceTable: 'EP_INC_tickets', onlyUnsynced: 'true' });
    await acces.suggererKb('verrou');
    expect(chub.lireDonnees.mock.calls).toEqual([
      ['CHUB.TCK.TICKETS.LISTER', {}],
      ['CHUB.TCK.TICKETS.LISTER', { status: 'nouveau', severity: 'P1', ticketType: 'incident' }],
      ['CHUB.TCK.UNIFIES.LIRE', {}],
      ['CHUB.TCK.UNIFIES.LIRE', { sourceTable: 'EP_INC_tickets', onlyUnsynced: 'true' }],
      ['CHUB.TCK.KB.SUGGERER', { q: 'verrou', limite: '4' }],
    ]);
  });

  it('une modification porte la révision lue, pour refuser d’écraser le travail d’un autre', async () => {
    await acces.transitionnerTicket('tck_1', 2, 'clos');
    await acces.planifierTache('tck_1', 3, { dueDate: '2027-01-10' });
    await acces.commenterTicket('tck_1', 'Vu');
    expect(chub.executerDonnees.mock.calls).toEqual([
      ['CHUB.TCK.TICKETS.TRANSITIONNER', { id: 'tck_1', status: 'clos' }, { expectedRevision: 2 }],
      ['CHUB.TCK.TICKETS.PLANIFIER_TACHE', { id: 'tck_1', dueDate: '2027-01-10' }, { expectedRevision: 3 }],
      ['CHUB.TCK.TICKETS.COMMENTER', { id: 'tck_1', message: 'Vu', eventType: 'commentaire' }],
    ]);
  });
});
