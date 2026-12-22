import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import type { FigureEvaluation } from '../../../core/models';
import { BpmApi } from '../../../platform/connexion';
import { BpmFigureTrace } from './figure-trace';

const sampleFigure = (over: Partial<FigureEvaluation> = {}): FigureEvaluation => ({
  key: 'bpm.soldeAttendu',
  label: 'Solde prévu du cycle',
  unit: 'EUR',
  decimals: 2,
  description: 'Résultat attendu en fin de cycle',
  module: 'bpm',
  value: 4940,
  status: 'ok',
  unavailableReason: null,
  formula: 'revenus - charges',
  parameter: { key: 'metric.bpm.soldeAttendu', origin: 'defaut', isDefault: true, revision: 1 },
  explanation: '5 000 € - 60 € = 4 940 €',
  inputs: [],
  period: { key: '2027-01', label: 'Janvier 2027', start: '2027-01-01', end: '2027-01-31', status: 'current' },
  ...over,
});

describe('BpmFigureTrace · traçabilité du chiffre au fait (CHUB.PILOTAGE.CHIFFRE.LIRE)', () => {
  async function mount(evaluation: FigureEvaluation, period?: string) {
    const figure = vi.fn(async () => evaluation);
    TestBed.configureTestingModule({
      imports: [BpmFigureTrace],
      providers: [provideRouter([]), { provide: BpmApi, useValue: { figure } }],
    });
    const fixture = TestBed.createComponent(BpmFigureTrace);
    fixture.componentRef.setInput('figureKey', evaluation.key);
    if (period) fixture.componentRef.setInput('period', period);
    fixture.componentRef.setInput('sourceLink', '/mon-projet-de-vie/mouvements');
    fixture.componentRef.setInput('sourceQuery', { period: period ?? null });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, figure };
  }

  it('charge le chiffre via BpmApi.figure (CHUB) et affiche le mode vivant et le lien vers les faits', async () => {
    const { fixture, figure } = await mount(sampleFigure(), '2027-01');
    expect(figure).toHaveBeenCalledExactlyOnceWith('bpm.soldeAttendu', '2027-01');
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Calcul vivant depuis les faits enregistrés.');
    expect(root.querySelector('.figure-trace-status')?.getAttribute('data-state')).toBe('ok');
    expect(root.querySelector('a.btn-primary')?.getAttribute('href')).toContain('/mon-projet-de-vie/mouvements');
  });

  it('distingue explicitement une valeur figée à la clôture et un calcul impossible', async () => {
    const { fixture } = await mount(
      sampleFigure({
        key: 'bpm.resultatPeriode',
        value: null,
        status: 'unavailable',
        unavailableReason: 'Cycle à configurer',
        recorded: true,
        recordedAt: '2027-01-31',
      }),
    );
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.figure-trace-status')?.getAttribute('data-recorded')).toBe('true');
    expect(root.querySelector('.figure-trace-status')?.getAttribute('data-state')).toBe('unavailable');
    expect(root.textContent).toContain('Valeur figée à la clôture');
    expect(root.textContent).toContain('Calcul impossible pour ce contexte');
  });

  it('distingue explicitement une valeur constatée égale à zéro d’une donnée inconnue', async () => {
    const { fixture } = await mount(sampleFigure({ value: 0, status: 'ok' }));
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.figure-trace-status')?.getAttribute('data-state')).toBe('zero');
    expect(root.textContent).toContain('Valeur constatée égale à zéro');
  });
});
