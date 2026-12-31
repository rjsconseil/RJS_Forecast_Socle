import { Router } from '@angular/router';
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

  it('attend le changement de page pour recharger quand une saisie est en cours', async () => {
    const changes = TestBed.inject(DataChanges);
    const detected: string[] = [];
    changes.onNewBuild = (id) => detected.push(id);
    changes.reconnected(10, 'build-a');
    const champ = document.body.appendChild(document.createElement('input'));
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    champ.remove();
    changes.reconnected(10, 'build-b');
    expect(detected).toEqual([]);
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: 'ailleurs', children: [] }]);
    await router.navigateByUrl('/ailleurs');
    expect(detected).toEqual(['build-b']);
  });

  it('détecte un nouveau buildId serveur à la reconnexion SSE et déclenche onNewBuild une seule fois', () => {
    const changes = TestBed.inject(DataChanges);
    const detected: string[] = [];
    changes.onNewBuild = (id) => detected.push(id);

    changes.reconnected(10, 'build-a');
    expect(changes.staleBuild()).toBe(false);
    expect(detected).toEqual([]);

    // Reconnexion sur le même build : aucune alerte.
    changes.reconnected(10, 'build-a');
    expect(changes.staleBuild()).toBe(false);
    expect(detected).toEqual([]);

    // Nouveau build annoncé par le serveur après déploiement.
    changes.reconnected(10, 'build-b');
    expect(changes.staleBuild()).toBe(true);
    expect(detected).toEqual(['build-b']);
  });
});
