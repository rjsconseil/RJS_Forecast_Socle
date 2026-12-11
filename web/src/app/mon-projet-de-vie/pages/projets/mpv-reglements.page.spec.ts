import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api, RecetteContext } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/data/bpm-api.service';
import type { BpmReglementsParCycle } from '../../../bpm/data/bpm-flow.models';
import { MpvReglementsPage } from './mpv-reglements.page';

const cycle = (key: string, idCycle: string, etat: 'clos' | 'a-cloturer' | 'en-cours' | 'prevu') => ({ key, idCycle, label: key, start: key + '-01', end: key + '-28', status: etat, etat });
const colonnes = (a: number, b: number, prevu: number) => [
  { key: '2026-11', etat: 'clos' as const, paidCents: a }, { key: '2026-12', etat: 'en-cours' as const, paidCents: b },
  { key: '2027-01', etat: 'prevu' as const, pendingPaidCents: prevu },
];
const lecture = (): BpmReglementsParCycle => ({
  context: {} as never,
  cycles: [cycle('2026-11', 'NOV26_00001', 'clos'), cycle('2026-12', 'DEC26_00002', 'en-cours')],
  prochain: cycle('2027-01', 'JAN27_00003', 'prevu'),
  sources: [
    { source: 'cycle', projets: [{ budgetId: 'b1', coreProjectId: 'p1', name: 'Vélo électrique', fundingSource: 'cycle', allocationCents: 60000, paidCents: 66000, remainingCents: -6000, depassement: true, colonnes: colonnes(35000, 31000, 0) }],
      totaux: { allocationCents: 60000, paidCents: 66000, remainingCents: -6000, colonnes: colonnes(35000, 31000, 0) } },
    { source: 'patrimoine', projets: [], totaux: { allocationCents: 0, paidCents: 0, remainingCents: 0, colonnes: colonnes(0, 0, 0) } },
  ],
  totaux: { projectCount: 1, allocationCents: 60000, remainingCents: -6000, periodPaidCents: 31000, wealthChargeCents: 0, depassementCents: 6000 },
  reason: null,
});

describe('Mon projet de vie · Règlements par cycle', () => {
  let harness: RouterTestingHarness;
  let reglementsParCycle: ReturnType<typeof vi.fn>;
  const dom = () => harness.routeNativeElement!;
  async function settle() { harness.detectChanges(); await harness.fixture.whenStable(); harness.detectChanges(); }
  beforeEach(async () => {
    sessionStorage.clear();
    reglementsParCycle = vi.fn(async () => lecture());
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'mon-projet-de-vie/reglements', component: MpvReglementsPage }]),
      { provide: Api, useValue: {} }, { provide: BpmApi, useValue: { reglementsParCycle } },
    ] });
    TestBed.inject(RecetteContext).select('reglements-test', { remember: false });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mon-projet-de-vie/reglements');
    await settle();
  });

  it('montre les chiffres du serveur et un tableau par source, cycles par ID', () => {
    expect(reglementsParCycle).toHaveBeenCalledWith(3);
    expect(dom().querySelectorAll('.astra-reglements-kpi').length).toBe(4);
    const tables = dom().querySelectorAll('.astra-reglements-source');
    expect(tables.length).toBe(2);
    const heads = [...tables[0].querySelectorAll('thead th span')].map(x => x.textContent?.trim());
    expect(heads).toEqual(['NOV26_00001', 'DEC26_00002', 'JAN27_00003']);
    expect(tables[0].querySelector('tbody tr[data-depassement] .astra-reglements-alerte')).toBeTruthy();
    expect(tables[0].querySelector('tbody td[data-negatif]')).toBeTruthy();
    expect(tables[1].querySelector('table')).toBeNull();
    expect(tables[1].querySelector('.astra-reglements-vide')).toBeTruthy();
  });

  it('relit le serveur quand on change le nombre de cycles', async () => {
    const select = dom().querySelector<HTMLSelectElement>('.astra-reglements-nombre select')!;
    select.value = '6';
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(reglementsParCycle).toHaveBeenLastCalledWith(6);
  });
});
