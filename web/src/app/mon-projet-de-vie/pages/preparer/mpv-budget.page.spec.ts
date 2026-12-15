import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api, RecetteContext } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/data/bpm-api.service';
import { BPM_PAGE_PATH } from '../../../bpm/ui/bpm-page-path';
import { mpvPagePath } from '../../mpv-parcours';
import { MpvBudgetPage } from './mpv-budget.page';

const context = {
  user: { id: 'mpv-budget-test', label: 'Profil test' },
  budgets: [{ id: 'budget-life', role: 'life', name: 'Budget de vie' }],
  period: { key: '2026-11', label: 'Novembre', start: '2026-11-01', end: '2026-11-30', endExclusive: '2026-12-01' },
  scope: 'principal', calculationDate: '2026-11-07',
};
const life = (reading = 'current') => ({
  context,
  lifeProject: { title: 'Projet de vie', coreProjectId: 'life' },
  pilot: { volets: [], counts: { ok: 0, alert: 0, watch: 0, unknown: 0 } },
  cycle: { status: 'active', period: context.period, reading, flows: { netCents: 25000, expectedCents: 25000 } },
  patrimoine: { stockCents: 100000 },
  results: { toCloseCount: 0, closing: { possible: false } },
  projects: { projects: [], pendingRequests: [], taskRequestCount: 0, billable: [] },
  dueSoon: { lines: [], lateCount: 0 },
  natures: { indispensable: { overCount: 0 }, courante: { overCount: 0 } },
});

// Mon projet de vie › Budget récurrent : la vue « Budget type » de BPM, seule sur sa page.
describe('Mon projet de vie › Budget récurrent', () => {
  let harness: RouterTestingHarness;
  let bpm: Record<string, ReturnType<typeof vi.fn>>;
  const dom = () => harness.routeNativeElement!;
  const text = () => dom().textContent!.replace(/\s+/g, ' ');
  async function settle() { for (let i = 0; i < 2; i++) { harness.detectChanges(); await harness.fixture.whenStable(); } harness.detectChanges(); }
  async function click(label: string) {
    [...dom().querySelectorAll<HTMLButtonElement>('rjs-page-banner button')].find((b) => b.textContent?.trim().startsWith(label))!.click();
    await settle();
  }
  beforeEach(async () => {
    sessionStorage.clear();
    bpm = {
      lifeManagement: vi.fn().mockResolvedValue(life()),
      budgetType: vi.fn().mockResolvedValue({ context, label: 'Mensuel', lines: [], averageIncomeCents: 0, averageChargeCents: 0, averageNetCents: 0 }),
      costCenters: vi.fn().mockResolvedValue([{ ref: 'std:salaire', direction: 'income', label: 'Salaire' }, { ref: 'std:logement', direction: 'charge', label: 'Logement' }]),
    };
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'mon-projet-de-vie/budget', component: MpvBudgetPage }]),
      { provide: BPM_PAGE_PATH, useValue: mpvPagePath },
      { provide: BpmApi, useValue: { projectFlows: async () => null, financialOutlook: async () => null, ...bpm } }, { provide: Api, useValue: {} },
    ] });
    TestBed.inject(RecetteContext).select('mpv-budget-test', { remember: false });
    harness = await RouterTestingHarness.create();
  });

  it('montre seulement le budget type, commandé depuis le bandeau', async () => {
    await harness.navigateByUrl('/mon-projet-de-vie/budget?period=2026-11');
    await settle();
    expect(bpm['lifeManagement']).toHaveBeenCalledWith('2026-11');
    expect(dom().querySelectorAll('bpm-act-budget-type')).toHaveLength(1);
    expect(dom().querySelector('.life-summary')).toBeNull();
    expect(dom().querySelector('.page-toolbar-primary')!.textContent).toContain('Ajouter une dépense récurrente');
    await click('＋ Entrée récurrente');
    const label = dom().querySelector<HTMLInputElement>('[aria-label="Libellé de la nouvelle ligne"]')!;
    label.value = 'Salaire préparé'; label.dispatchEvent(new Event('input'));
    await settle();
    expect(dom().querySelector('.page-toolbar-primary')!.textContent).toContain('Enregistrer tout');
    expect(text()).toContain('1 modification à enregistrer.');
  });

  it('ses liens restent dans Mon projet de vie', async () => {
    await harness.navigateByUrl('/mon-projet-de-vie/budget');
    await settle();
    const hrefs = [...dom().querySelectorAll('rjs-page-banner a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/mon-projet-de-vie/mouvements?volet=plafonds');
    expect(hrefs).toContain('/mon-projet-de-vie/mouvements');
  });

  it('une période passée se lit dans une phrase entière, avec le retour à la période en cours', async () => {
    bpm['lifeManagement'].mockResolvedValue(life('closed'));
    await harness.navigateByUrl('/mon-projet-de-vie/budget?period=2026-11');
    await settle();
    const note = dom().querySelector('.life-reading-note')!.textContent!.replace(/\s+/g, ' ');
    expect(note).toMatch(/Vous consultez Novembre \(.+\) : les repères montrent cette/);
  });

  it('une lecture refusée s’annonce et se relance', async () => {
    bpm['lifeManagement'].mockRejectedValueOnce(new Error('serveur indisponible'));
    await harness.navigateByUrl('/mon-projet-de-vie/budget');
    await settle();
    expect(dom().querySelector('[role="alert"]')).toBeTruthy();
    expect(dom().querySelector('bpm-act-budget-type')).toBeNull();
    [...dom().querySelectorAll<HTMLButtonElement>('[role="alert"] button')][0].click();
    await settle();
    expect(dom().querySelector('bpm-act-budget-type')).toBeTruthy();
  });
});
