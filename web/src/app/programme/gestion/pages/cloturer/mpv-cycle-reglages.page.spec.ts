import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api, ApiError, RecetteContext } from '../../../../core/api.service';
import { MpvAcces } from '../../tampon';
import { MpvCycleReglagesPage } from './mpv-cycle-reglages.page';

const initial = () => ({
  cycle: { state: 'active', anchorDay: 1, startDate: '2026-11-01', revision: 4 },
  patrimoine: { id: 'pat', openingStock: 1000, openingDate: '2026-11-01', objective: null, revision: 3 },
});
const closure = {
  id: 'clo_1', periodLabel: 'Novembre 2026', periodStart: '2026-11-01', periodEnd: '2026-11-30', result: 120.5, budgetBalanceAfterCents: 0,
  createdAt: '2026-12-01T08:00:00.000Z', capitalizationId: 'cap_1',
  calculation: { metric: 'cycle.resultat', formula: 'entrées − dépenses', explanation: '1 200 − 1 079,50', parameter: { key: 'calcul.cycle.resultat', revision: 2, origin: 'site' } },
};

/** Mon projet de vie › Réglages du cycle : la vue « cycle » des réglages de BPM, seule. */
describe('Mon projet de vie, Réglages du cycle', () => {
  let harness: RouterTestingHarness;
  let dashboard: ReturnType<typeof initial>;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  const dom = () => harness.routeNativeElement!;
  const text = (selector: string) => dom().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  async function settle() { harness.detectChanges(); await harness.fixture.whenStable(); harness.detectChanges(); }
  async function open(closures: unknown[] = []) {
    api['closures'].mockResolvedValue(closures);
    const page = await harness.navigateByUrl('/cloture/reglages', MpvCycleReglagesPage) as any;
    await settle();
    return page;
  }
  beforeEach(async () => {
    sessionStorage.clear();
    dashboard = initial();
    api = {
      dashboard: vi.fn(async () => dashboard),
      closures: vi.fn(async () => []),
      configureCycle: vi.fn(async (body) => { dashboard = { ...dashboard, cycle: { ...dashboard.cycle, anchorDay: body.anchorDay, revision: 5 } }; return dashboard; }),
    };
    const context = { user: { label: 'Profil test' }, budgets: [], period: null, calculationDate: '2026-11-07' };
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'cloture/reglages', component: MpvCycleReglagesPage }]),
      { provide: Api, useValue: {} }, { provide: MpvAcces, useValue: { ...api, summary: async () => ({ context }) } },
    ] });
    TestBed.inject(RecetteContext).select('mpv-cycle-reglages-test', { remember: false });
    harness = await RouterTestingHarness.create();
  });

  it('montre le cycle et l’historique des clôtures, sans le patrimoine ni les postes', async () => {
    await open();
    expect(dom().querySelector('.bc-hero')).toBeTruthy();
    expect(dom().querySelector('.bc-history')).toBeTruthy();
    expect(dom().querySelector('.bc-wealth')).toBeNull();
    expect(dom().querySelector('.bc-centers')).toBeNull();
    expect(text('#bc-cycle-title')).toBe('Cycle actif');
    expect(text('.bc-countdown small')).toContain('Depuis le');
    expect(text('.page-toolbar-primary')).toContain('Enregistrer le cycle');
  });

  it('enregistre le jour d’ancrage avec la commande métier partagée', async () => {
    const page = await open();
    page.cAnchor.set('5');
    await settle();
    dom().querySelector('#mpv-cycle-reglages')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
    expect(api['configureCycle']).toHaveBeenCalledWith({ anchorDay: 5, startDate: '2026-11-01', expectedRevision: 4 });
    expect(text('.bc-ok')).toContain('enregistré');
  });

  it('refuse un jour d’ancrage hors de 1 à 28 sans appeler le serveur', async () => {
    const page = await open();
    page.cAnchor.set('31');
    await settle();
    await page.saveCycle();
    await settle();
    expect(api['configureCycle']).not.toHaveBeenCalled();
    expect(text('.bc-alert')).toContain('1 à 28');
  });

  it('dit un conflit en phrase entière et relit la version actuelle', async () => {
    const page = await open();
    api['configureCycle'].mockRejectedValueOnce(new ApiError(409, { code: 'STALE_VERSION', action: null, message: 'conflit', details: {} }));
    page.cAnchor.set('3');
    await settle();
    await page.saveCycle();
    await settle();
    expect(text('.bc-alert')).toContain('modifié entre-temps');
    (dom().querySelector('.bc-alert button') as HTMLButtonElement).click();
    await settle();
    expect(page.cAnchor()).toBe('1');
  });

  it('garde la version de départ de la saisie quand le cycle a changé ailleurs', async () => {
    const page = await open();
    page.cAnchor.set('3');
    await settle();
    dashboard = { ...dashboard, cycle: { ...dashboard.cycle, anchorDay: 9, revision: 7 } };
    await page.load();
    await page.saveCycle();
    expect(api['configureCycle']).toHaveBeenCalledWith({ anchorDay: 3, startDate: '2026-11-01', expectedRevision: 4 });
  });

  it('fige le cycle après une clôture et la liste dans l’historique', async () => {
    await open([closure]);
    expect(dom().querySelector<HTMLInputElement>('.bc-controls input')!.disabled).toBe(true);
    expect(text('.bc-history tbody')).toContain('Novembre 2026');
    expect(text('.bc-formula')).toContain('calcul.cycle.resultat révision 2 (site) · close le');
    expect(text('.bc-history .bc-state')).toContain('Budget remis à');
  });

  it('masque le choix de cadence par défaut et l’affiche lorsque plusieurs cadences sont autorisées', async () => {
    const page = await open();
    expect(dom().querySelector('#mpv-cycle-frequency')).toBeNull();

    dashboard = {
      ...initial(),
      cycle: { ...initial().cycle, frequency: 'monthly', availableFrequencies: ['monthly', 'quarterly', 'weekly'] } as any,
    };
    await page.load();
    await settle();
    const select = dom().querySelector<HTMLSelectElement>('#mpv-cycle-frequency')!;
    expect(select).toBeTruthy();
    expect([...select.options].map(o => o.value)).toEqual(['monthly', 'quarterly', 'weekly']);
    select.value = 'quarterly';
    select.dispatchEvent(new Event('change'));
    await settle();
    await page.saveCycle();
    await settle();
    expect(api['configureCycle']).toHaveBeenCalledWith({ anchorDay: 1, startDate: '2026-11-01', frequency: 'quarterly', expectedRevision: 4 });
  });
});
