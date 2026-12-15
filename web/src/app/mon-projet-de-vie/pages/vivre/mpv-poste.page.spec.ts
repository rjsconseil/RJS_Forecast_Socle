import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/data/bpm-api.service';
import { RegisterLine } from '../../../bpm/data/bpm-models';
import { BPM_PAGE_PATH } from '../../../bpm/ui/bpm-page-path';
import { mpvPagePath } from '../../mpv-parcours';
import { MpvPostePage } from './mpv-poste.page';

const context = {
  user: { id: 'usr_review', label: 'Recette dates', userType: 'individual' },
  scope: 'principal',
  scopeLabel: 'Budget du projet de vie',
  budgets: [],
  period: { key: '2026-11', label: 'Novembre 2026', start: '2026-11-01', end: '2026-11-30', endExclusive: '2026-12-01' },
  periods: { firstKey: '2026-10', currentKey: '2026-11' },
  calculationDate: '2026-11-06',
  revision: 1,
  unit: 'EUR',
};
const line = (id: string, plannedDate: string, realizedDate: string | null, status = realizedDate ? 'settled' : 'pending', extra: Partial<RegisterLine> = {}) =>
  ({
    id, operationId: id, occurrenceKey: null, recurrenceId: null, label: id, kind: 'operation', plannedDate, realizedDate,
    settled: !!realizedDate, status, statusLabel: status === 'settled' ? 'Réglé' : status === 'unrealized' ? 'Non réalisé' : 'À venir',
    plannedCents: 15000, realizedCents: realizedDate ? 12000 : null, direction: 'charge', costCenterRef: 'std:loisirs', costCenterLabel: 'Loisirs',
    centerKnown: true, cadence: 'once', cadenceLabel: 'Ponctuelle', budgetRole: 'life', budgetId: 'bud_life', budgetName: 'Projet de vie',
    special: false, note: null, taskId: null, taskTitle: null, ...extra,
  }) as RegisterLine;
const paid = line('Cinéma', '2026-11-02', '2026-11-03');
const monthly = line('Abonnement sport', '2026-11-04', '2026-11-04', 'settled', { cadence: 'monthly', cadenceLabel: 'Mensuelle', budgetRole: 'standard', budgetName: 'Budget loisirs' } as Partial<RegisterLine>);
const pending = line('Concert', '2026-11-20', null);
const missed = line('Échéance non réalisée', '2026-10-20', null, 'unrealized');

// Mon projet de vie › Détail du poste : la copie de l'écran BPM du poste, ses liens restent dans l'interface.
describe('Mon projet de vie › Détail du poste', () => {
  let harness: RouterTestingHarness;
  let api: Record<string, ReturnType<typeof vi.fn<(...args: unknown[]) => Promise<any>>>>;
  const dom = () => harness.routeNativeElement!;
  const text = () => dom().textContent!.replace(/\s+/g, ' ');
  const section = (id: string) => dom().querySelector(`#${id}`)!.closest('section')!;
  async function settle() { harness.detectChanges(); await harness.fixture.whenStable(); harness.detectChanges(); }
  const reading = (over: Record<string, unknown> = {}) => ({
    context,
    center: { ref: 'std:loisirs', label: 'Loisirs', standard: true, direction: 'charge', directionLabel: 'Charges', paidCents: 24000, remainingCents: 15000, sharePct: 12.5, capCents: null, marginCents: null },
    basis: { kind: 'spent', label: 'Paiements de la période', spentCents: 24000, receivedCents: 0, baseCents: 24000 },
    lines: [paid, monthly, pending], settledLines: [paid, monthly], pendingLines: [pending], unrealizedLines: [],
    selection: 'Paiements selon leur date réelle.', totals: {}, cap: null, levels: { mid: 50, high: 75, near: 90 }, lifeBudget: { budgetId: 'bud_life', revision: 1 },
    ...over,
  });

  beforeEach(async () => {
    api = { center: vi.fn().mockResolvedValue(reading()), costCenters: vi.fn().mockResolvedValue([]) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'mon-projet-de-vie/mouvements', component: MpvPostePage }]),
        { provide: BPM_PAGE_PATH, useValue: mpvPagePath },
        { provide: BpmApi, useValue: api },
        { provide: Api, useValue: { tasks: vi.fn().mockResolvedValue([]) } },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  it('lit le poste, ses règlements et son prévu, chaque ligne dans une phrase entière', async () => {
    await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=poste&poste=std:loisirs&period=2026-11', MpvPostePage);
    await settle();
    expect(api['center']).toHaveBeenCalledWith('std:loisirs', '2026-11');
    const payments = section('bmd-entries-title').textContent!.replace(/\s+/g, ' ');
    expect(payments).toContain('Cinéma');
    expect(payments).toContain('Budget du projet de vie · prévue le');
    expect(payments).toContain('Budget loisirs · prévue le');
    expect(payments).toContain('· Mensuelle · prévu');
    expect(section('bmd-pending-title').textContent).toContain('Encore prévu d’ici la fin');
    expect(text()).toContain('Vérifier le règlement · Concert');
    expect(text()).toContain('en 2 montants');
  });

  it('une source de revenus parle de réception et d’attendu', async () => {
    const base = reading();
    api['center'].mockResolvedValue({ ...base, center: { ...base.center, direction: 'income', directionLabel: 'Revenus' } });
    await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=poste&poste=std:loisirs', MpvPostePage);
    await settle();
    expect(text()).toContain('Vérifier la réception · Concert');
    expect(section('bmd-pending-title').textContent).toContain('Encore attendu d’ici la fin');
    expect(dom().querySelector('#bmd-cap-title')).toBeNull();
  });

  it('sépare les non-réalisées des échéances encore à payer', async () => {
    api['center'].mockResolvedValue(reading({ lines: [missed], settledLines: [], pendingLines: [], unrealizedLines: [missed] }));
    await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=poste&poste=std:loisirs&period=2026-10', MpvPostePage);
    await settle();
    expect(section('bmd-unrealized-title').textContent).toContain(missed.label);
    expect(dom().querySelector('#bmd-pending-title')).toBeNull();
  });

  it('remonte aux Plafonds de Mon projet de vie, avec la période, et ne mène jamais vers BPM', async () => {
    await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=poste&poste=std:loisirs&period=2026-10&origine=plafonds', MpvPostePage);
    await settle();
    const back = dom().querySelector<HTMLAnchorElement>('.bpm-banner-back')!;
    expect(back.getAttribute('href')).toBe('/mon-projet-de-vie/mouvements?period=2026-10&volet=plafonds');
    const hrefs = [...dom().querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.filter((h) => h.startsWith('/') && !h.startsWith('/mon-projet-de-vie') && !h.startsWith('/admin'))).toEqual([]);
    expect(hrefs).toContain('/mon-projet-de-vie/mouvements?volet=plafonds&period=2026-10');
  });

  it('venu des mouvements, le retour mène aux Mouvements', async () => {
    await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=poste&poste=std:loisirs&origine=registre', MpvPostePage);
    await settle();
    expect(dom().querySelector('.bpm-banner-back')!.getAttribute('href')).toBe('/mon-projet-de-vie/mouvements');
  });

  it('ouvre la fenêtre du plafond du poste et n’écrit que ce poste', async () => {
    const cap = { ref: 'std:loisirs', label: 'Loisirs', standard: true, paidCents: 24000, toPayCents: 15000, engagedCents: 39000, capCents: null, marginCents: null, usedPct: null, over: false, near: false, level: 'none', lineCount: 3 };
    api['center'].mockResolvedValue(reading({ cap }));
    api['setCaps'] = vi.fn().mockResolvedValue({});
    await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=poste&poste=std:loisirs', MpvPostePage);
    await settle();
    [...dom().querySelectorAll<HTMLButtonElement>('rjs-page-banner button')].find((x) => x.textContent!.trim() === 'Fixer un plafond')!.click();
    await settle();
    const dialog = dom().querySelector<HTMLElement>('bpm-cap-dialog')!;
    const input = dialog.querySelector<HTMLInputElement>('input[name="capAmount"]')!;
    input.value = '500';
    input.dispatchEvent(new Event('input'));
    await settle();
    [...dialog.querySelectorAll<HTMLButtonElement>('button')].find((x) => x.textContent!.trim() === 'Enregistrer le plafond')!.click();
    await settle();
    expect(api['setCaps']).toHaveBeenCalledExactlyOnceWith({ expectedRevision: 1, caps: { 'std:loisirs': 500 }, merge: true });
    expect(dom().querySelector('bpm-cap-dialog')).toBeNull();
  });
});
