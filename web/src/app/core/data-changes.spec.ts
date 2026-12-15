import { TestBed } from '@angular/core/testing';
import { CLIENT_ID, DataChanges } from './data-changes';

describe('DataChanges', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [DataChanges] });
  });

  it('n’incrémente pas remoteVersion sur une écriture locale (pas de double rechargement)', () => {
    const changes = TestBed.inject(DataChanges);
    changes.bump('/api/bpm/expense');
    expect(changes.version()).toBe(1);
    expect(changes.remoteVersion()).toBe(0);

    changes.receive({ revision: 2, userId: 'u1', clientId: CLIENT_ID, module: 'bpm' });
    expect(changes.version()).toBe(1);
    expect(changes.remoteVersion()).toBe(0);
  });

  it('incrémente version et remoteVersion sur une annonce SSE venue d’un autre onglet', () => {
    const changes = TestBed.inject(DataChanges);
    changes.receive({ revision: 3, userId: 'u1', clientId: 'autre-onglet', module: 'bpm' });
    expect(changes.version()).toBe(1);
    expect(changes.remoteVersion()).toBe(1);
    expect(changes.lastWrite()).toBe('flux:bpm');
  });

  it('incrémente remoteVersion à la reconnexion si la révision a avancé pendant la coupure', () => {
    const changes = TestBed.inject(DataChanges);
    changes.reconnected(10);
    expect(changes.remoteVersion()).toBe(0);
    changes.reconnected(10);
    expect(changes.remoteVersion()).toBe(0);
    changes.reconnected(12);
    expect(changes.remoteVersion()).toBe(1);
    expect(changes.lastWrite()).toBe('flux:reprise');
  });
});
