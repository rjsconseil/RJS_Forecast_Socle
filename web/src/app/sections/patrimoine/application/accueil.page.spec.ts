import { TestBed } from '@angular/core/testing';
import { Api, ReglagesApplicationsService } from '../../../platform/grand-noyau';
import { PatrimoineAccueilPage } from './accueil.page';

describe('patrimoine · accueil de l’application autonome (squelette)', () => {
  it('montre la vision, l’entrée lue par le grand noyau et une sortie encore à définir', async () => {
    const api = {
      patrimoine: vi.fn().mockResolvedValue({ patrimoine: { openingStockCents: 1000000, openingDate: '2026-11-01', objectiveCents: 5000000, coreProjectId: 'prj_vie' }, capitalizations: [] }),
      projects: vi.fn().mockResolvedValue([{ project: { id: 'p1', title: 'Apport immobilier', dueDate: '2028-06-30' } }]),
    };
    // Les calculs déclarés par l'application sont évalués par le serveur (Réglages › Calculs de base) : simulés ici.
    const calculer = vi.fn(async () => [40000]);
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }, { provide: ReglagesApplicationsService, useValue: { calculer, parametre: (_a: string, _k: string, d: number) => d } }] });
    const fixture = TestBed.createComponent(PatrimoineAccueilPage);
    for (let i = 0; i < 6; i++) { fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r)); }
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Entrée');
    expect(text).toContain('Apport immobilier');
    expect(text).toMatch(/40\s000,00/);
    expect(text).toContain('À définir selon les finalités');
  });
});
