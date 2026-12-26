import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MetricTilesComponent, type MetricTile } from './metric-tiles.component';
import { projectBudgetTiles } from '../mon-projet-de-vie/projets/project-budget-tiles';
import type { BpmProjectDetail } from '../mon-projet-de-vie/tampon';

describe('MetricTilesComponent & projectBudgetTiles · 3 soldes et 3 états (Tome 10 §14.2 & §17)', () => {
  it('distingue visuellement les états inconnu, zéro et calcul impossible et émet figureSelected au clic', () => {
    const tiles: MetricTile[] = [
      { id: 'u', label: 'Stock initial', value: '—', amountCents: null, valueState: 'unknown', figureKey: 'bpm.patrimoineDisponible' },
      { id: 'z', label: 'Reste à payer', value: '0,00 €', amountCents: 0, valueState: 'zero' },
      { id: 'e', label: 'Solde', value: 'Indisponible', amountCents: null, valueState: 'unavailable' },
    ];
    TestBed.configureTestingModule({ imports: [MetricTilesComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(MetricTilesComponent);
    fixture.componentRef.setInput('label', 'Indicateurs');
    fixture.componentRef.setInput('tiles', tiles);
    const picked: string[] = [];
    fixture.componentInstance.figureSelected.subscribe((k) => picked.push(k));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const states = [...root.querySelectorAll('.metric-value')].map((el) => el.getAttribute('data-value-state'));
    expect(states).toEqual(['unknown', 'zero', 'unavailable']);
    const btn = root.querySelector<HTMLButtonElement>('.metric-trace-btn');
    expect(btn).toBeTruthy();
    btn!.click();
    expect(picked).toEqual(['bpm.patrimoineDisponible']);
  });

  it('projectBudgetTiles sépare le non réglé de l’enveloppe (remaining) du disponible à répartir sur les tâches (available)', () => {
    const budget = {
      kind: 'standard',
      regime: true,
      allocationCents: 120000,
      allocationDate: '2026-11-01',
      paidCents: 6000,
      remainingCents: 114000,
      availableCents: 90000,
      toPayCents: 0,
      approvedOverrunCents: 0,
      paidBeforeAllocationCents: 0,
    } as unknown as NonNullable<BpmProjectDetail['budget']>;

    const tiles = projectBudgetTiles(budget);
    expect(tiles.map((t) => t.id)).toEqual(['envelope', 'paid', 'remaining', 'available', 'toPay']);
    expect(tiles.find((t) => t.id === 'remaining')?.amountCents).toBe(114000);
    expect(tiles.find((t) => t.id === 'available')?.amountCents).toBe(90000);
    expect(tiles.find((t) => t.id === 'available')?.note).toContain('libre à répartir sur les tâches');
  });
});
