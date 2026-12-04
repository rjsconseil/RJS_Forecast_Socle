import { describe, expect, it, vi } from 'vitest';
import type { Operation, Period } from '../../../platform/grand-noyau';
import { avecTauxDEpargne, entreeCycles, type Calculer } from './entree';

const op = (o: Partial<Operation>): Operation => ({ id: 'op', direction: 'charge', amountCents: 0, status: 'realized', realizedAmountCents: null, realizedDate: null, ...o }) as Operation;
const periodes: Period[] = [
  { key: '2026-11', label: 'Novembre 2026', start: '2026-11-01', end: '2026-11-30', status: 'current' },
  { key: '2026-10', label: 'Octobre 2026', start: '2026-10-01', end: '2026-10-31', status: 'closed' },
  { key: '2026-12', label: 'Décembre 2026', start: '2026-12-01', end: '2026-12-31', status: 'future' },
];

const ops = [
  op({ direction: 'income', amountCents: 200000, realizedAmountCents: 200000, realizedDate: '2026-10-01' }),
  op({ amountCents: 150000, realizedAmountCents: 150000, realizedDate: '2026-10-10' }),
  op({ direction: 'income', amountCents: 200000, realizedAmountCents: 200000, realizedDate: '2026-11-01' }),
  op({ amountCents: 100000, realizedAmountCents: 120000, realizedDate: '2026-11-03' }),
  op({ amountCents: 5000, status: 'planned', date: '2026-11-20' } as Partial<Operation>),
];

describe('Mes cycles · entrée', () => {
  it('reçu, dépensé, épargne et taux d’épargne de chaque cycle, du plus ancien au plus récent', () => {
    const c = entreeCycles(periodes, ops);
    expect(c.map((x) => [x.cle, x.recuCents, x.depenseCents, x.epargneCents, x.tauxEpargnePct])).toEqual([
      ['2026-10', 200000, 150000, 50000, null],
      ['2026-11', 200000, 120000, 80000, null],
    ]);
  });

  it('garde les derniers cycles analysés (paramètre aa.cycles.cyclesAnalyses)', () => {
    expect(entreeCycles(periodes, ops, 1).map((x) => x.cle)).toEqual(['2026-11']);
    expect(entreeCycles(periodes, ops, 0).map((x) => x.cle)).toEqual(['2026-11']);
  });

  it('l’épargne puis le taux viennent des calculs aa.cycles.epargne et aa.cycles.tauxEpargne, et chaque cycle sous le taux visé est signalé', async () => {
    const calculer = vi.fn<Calculer>(async (_app, calculs) => (calculs[0].cle === 'epargne' ? [600, 800] : [30, 40]));
    const c = await avecTauxDEpargne(entreeCycles(periodes, ops), calculer, 35);
    expect(c.map((x) => [x.epargneCents, x.tauxEpargnePct, x.sousLeTauxVise])).toEqual([[60000, 30, true], [80000, 40, false]]);
    expect(calculer).toHaveBeenNthCalledWith(1, 'cycles', [
      { cle: 'epargne', entrees: { recu: 2000, depense: 1500 } },
      { cle: 'epargne', entrees: { recu: 2000, depense: 1200 } },
    ]);
    expect(calculer).toHaveBeenNthCalledWith(2, 'cycles', [
      { cle: 'tauxEpargne', entrees: { epargne: 600, recu: 2000 } },
      { cle: 'tauxEpargne', entrees: { epargne: 800, recu: 2000 } },
    ]);
    expect((await avecTauxDEpargne(entreeCycles(periodes, ops), async () => { throw new Error('hors ligne'); })).map((x) => x.tauxEpargnePct)).toEqual([null, null]);
  });
});
