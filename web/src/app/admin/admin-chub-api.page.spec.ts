import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ChubClient } from '../chub/chub-client.service';
import { AdminChubApiPage, type ChubSchemasBundle } from './admin-chub-api.page';

const BUNDLE: ChubSchemasBundle = {
  protocole: '1.0.0',
  dialecte: 'https://json-schema.org/draft/2020-12/schema',
  total: 2,
  schemas: {
    'CHUB.SESSION.ETAT.LIRE': {
      demande: 'CHUB.SESSION.ETAT.LIRE',
      domaine: 'session',
      acteur: 'auth',
      methode: 'GET',
      route: '/api/auth/status',
      effet: 'lecture',
      transport: 'json',
      publique: true,
      entree: { type: 'object' },
      contexte: { type: 'object' },
      sortie: { type: 'object' },
    },
    'CHUB.FINANCER.DEPASSEMENTS.ARBITRER': {
      demande: 'CHUB.FINANCER.DEPASSEMENTS.ARBITRER',
      domaine: 'financer',
      acteur: 'financer',
      methode: 'POST',
      route: '/api/financer/depassements/:id/arbitrer',
      effet: 'mutation',
      transport: 'json',
      publique: false,
      entree: { type: 'object', required: ['id', 'decision'] },
      contexte: { type: 'object' },
      sortie: { type: 'object' },
    },
  },
};

describe('AdminChubApiPage', () => {
  it('charge les schémas CHUB hors-ligne, filtre par recherche/domaine et exporte OpenAPI', async () => {
    const chub = {
      lireDonnees: vi.fn(async (demande: string) =>
        demande === 'CHUB.CATALOGUE.OPENAPI.LIRE' ? { openapi: '3.1.0', paths: {} } : BUNDLE,
      ),
    };
    TestBed.configureTestingModule({
      imports: [AdminChubApiPage],
      providers: [provideRouter([]), { provide: ChubClient, useValue: chub }],
    });
    const fixture = TestBed.createComponent(AdminChubApiPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelectorAll('[data-chub-demande]').length).toBe(2);

    fixture.componentInstance.domaine.set('financer');
    fixture.detectChanges();
    expect(html.querySelectorAll('[data-chub-demande]').length).toBe(1);
    expect(html.textContent).toContain('CHUB.FINANCER.DEPASSEMENTS.ARBITRER');

    fixture.componentInstance.domaine.set('');
    fixture.componentInstance.recherche.set('status');
    fixture.detectChanges();
    expect(html.querySelectorAll('[data-chub-demande]').length).toBe(1);
    expect(html.textContent).toContain('CHUB.SESSION.ETAT.LIRE');

    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    try {
      await fixture.componentInstance.telechargerOpenApi();
      expect(chub.lireDonnees).toHaveBeenCalledWith('CHUB.CATALOGUE.OPENAPI.LIRE');
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });
});
