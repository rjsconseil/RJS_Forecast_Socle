import { TestBed } from '@angular/core/testing';
import { Api, ReglagesApplicationsService } from '../../../platform/grand-noyau';
import { CyclesAccueilPage } from './accueil.page';

describe('cycles · accueil de l’application autonome (squelette)', () => {
  it('montre la vision, l’entrée lue par le grand noyau et une sortie encore à définir', async () => {
    const api = {
      budgets: vi.fn().mockResolvedValue([{ id: 'bud_vie', role: 'life' }]),
      budget: vi.fn().mockResolvedValue({ operations: [{ id: 'a', direction: 'income', amountCents: 200000, status: 'realized', realizedAmountCents: 200000, realizedDate: '2026-11-01' }] }),
      metricPeriods: vi.fn().mockResolvedValue({ periods: [{ key: '2026-11', label: 'Novembre 2026', start: '2026-11-01', end: '2026-11-30', status: 'current' }] }),
    };
    // Les calculs déclarés par l'application sont évalués par le serveur (Réglages › Calculs de base) : simulés ici.
    const calculer = vi.fn(async (_app: string, calculs: unknown[]) => calculs.map(() => 100));
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }, { provide: ReglagesApplicationsService, useValue: { calculer, parametre: (_a: string, cle: string, d: number) => (cle === 'tauxVise' ? 150 : d) } }] });
    const fixture = TestBed.createComponent(CyclesAccueilPage);
    for (let i = 0; i < 6; i++) { fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r)); }
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Entrée');
    expect(text).toContain('Novembre 2026');
    expect(text).toMatch(/100 %/);
    // Paramètres réglés (aa.cycles.*) : cycles analysés et taux visé ; un cycle sous le taux visé est signalé.
    expect(text).toContain('Les 12 derniers cycles au plus');
    expect(text).toContain('taux d’épargne visé : 150 %');
    expect(text).toContain('sous le taux visé');
    expect(text).toContain('À définir selon les finalités');
  });
});
