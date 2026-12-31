import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { MpvAcces, RegisterLine } from '../tampon';
import { isSettleable } from './quick-settle';
import { BpmQuickSettleRelais } from './quick-settle.relais';
import { localDay } from './local-day';

const line = (patch: Partial<RegisterLine>): RegisterLine => ({ kind: 'operation', settled: false, status: 'due', ...patch }) as RegisterLine;

describe('règlement en un geste', () => {
  it('se propose pour une échéance prévue, du jour ou en retard', () => {
    for (const status of ['pending', 'due', 'late'] as const) expect(isSettleable(line({ status }))).toBe(true);
    expect(isSettleable(line({ kind: 'occurrence', status: 'late' }))).toBe(true);
  });
  it('se propose aussi pour une échéance allégée, sans nature de ligne', () => {
    expect(isSettleable({ id: 'x', label: 'Loyer', direction: 'charge', settled: false, status: 'late' })).toBe(true);
  });
  it('ne se propose ni pour une ligne réglée, ni hors période ouverte, ni pour une charge spéciale de projet', () => {
    expect(isSettleable(line({ settled: true, status: 'settled' }))).toBe(false);
    expect(isSettleable(line({ status: 'unrealized' }))).toBe(false);
    expect(isSettleable(line({ kind: 'projectAllocation', status: 'project' }))).toBe(false);
    expect(isSettleable(line({ kind: 'projectOverrun', status: 'due' }))).toBe(false);
  });
  it('relit la ligne à chaque geste : un montant changé entre deux clics est celui qui part', async () => {
    let plannedCents = 1000;
    const settle = vi.fn().mockRejectedValue(new Error('refus'));
    const bpm = {
      line: vi.fn(async () => ({ line: line({ id: 'x', label: 'Loyer', direction: 'charge', plannedCents, plannedDate: '2020-01-01' }) })),
      previewCaps: vi.fn(async (_input: { amount: number }) => ({ alerts: [], period: { label: '' } })),
      settleOperation: settle, settleOccurrence: settle, settle,
    };
    TestBed.configureTestingModule({ providers: [BpmQuickSettleRelais, { provide: MpvAcces, useValue: bpm }] });
    const relais = TestBed.inject(BpmQuickSettleRelais);
    relais.attacher(() => 'x');
    const allegee = { id: 'x', label: 'Loyer', direction: 'charge' as const, settled: false, status: 'late' };
    await relais.settle(allegee);
    plannedCents = 2500;
    await relais.settle(allegee);
    expect(bpm.line).toHaveBeenCalledTimes(2);
    expect(bpm.previewCaps.mock.lastCall![0].amount).toBe(25);
  });
  it('date une clôture au jour local, sans toucher une date seule', () => {
    expect(localDay('2026-12-01')).toBe('2026-12-01');
    const minuit = new Date(2026, 11, 2, 0, 15);
    expect(localDay(minuit.toISOString())).toBe('2026-12-02');
  });
});
