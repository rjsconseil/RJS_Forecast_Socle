import { TestBed } from '@angular/core/testing';
import { Api, ReglagesApplicationsService } from '../../../platform/grand-noyau';
import { QuotidienAccueilPage } from './accueil.page';

describe('quotidien · accueil de l’application autonome (squelette)', () => {
  it('montre la vision, l’entrée lue par le grand noyau et une sortie encore à définir', async () => {
    const api = {
      budgets: vi.fn().mockResolvedValue([{ id: 'bud_vie', role: 'life' }]),
      budget: vi.fn().mockResolvedValue({ operations: [{ id: 'a', label: 'Salaire', direction: 'income', amountCents: 200000, date: '2026-11-01', status: 'realized', realizedAmountCents: 200000, realizedDate: '2026-11-01', costCenterRef: 'std:salaires', costCenterLabel: 'Salaires' }] }),
      metricPeriods: vi.fn().mockResolvedValue({ periods: [{ key: '2026-11', label: 'Novembre 2026', start: '2026-11-01', end: '2026-11-30', status: 'current' }] }),
    };
    // Le reste à vivre est évalué par le serveur (Réglages › Calculs de base) : simulé ici.
    const calculer = vi.fn(async () => [1850]);
    const parametre = vi.fn((_app: string, _cle: string, origine: unknown) => origine);
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }, { provide: ReglagesApplicationsService, useValue: { calculer, parametre } }] });
    const fixture = TestBed.createComponent(QuotidienAccueilPage);
    for (let i = 0; i < 6; i++) { fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r)); }
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Entrée');
    expect(text).toContain('Reçu');
    expect(text).toMatch(/2\s000,00/);
    expect(text).toMatch(/1\s850,00/);
    expect(calculer).toHaveBeenCalledWith('quotidien', [{ cle: 'resteAVivre', entrees: { recu: 2000, aRecevoir: 0, paye: 0, aPayer: 0 } }]);
    expect(text).toContain('D’ici 7 jours');
    expect(text).toContain('À définir selon les finalités');
  });
});
