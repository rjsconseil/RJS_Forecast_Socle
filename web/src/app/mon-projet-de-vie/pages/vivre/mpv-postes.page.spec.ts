import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api, RecetteContext } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/data/bpm-api.service';
import { BPM_PAGE_PATH } from '../../../bpm/ui/bpm-page-path';
import { mpvPagePath } from '../../mpv-parcours';
import { MpvPostesPage } from './mpv-postes.page';

const STANDARD = { ref: 'std:alimentation', standard: true, label: 'Alimentation', direction: 'charge', directionLabel: 'Charges' };

// Mon projet de vie › Postes : la copie du bloc « Postes et revenus » de BPM, seul sur sa page.
describe('Mon projet de vie › Postes', () => {
  let harness: RouterTestingHarness;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  const dom = () => harness.routeNativeElement!;
  async function settle() { harness.detectChanges(); await harness.fixture.whenStable(); harness.detectChanges(); }

  beforeEach(async () => {
    sessionStorage.clear();
    api = {
      costCenters: vi.fn(async () => [STANDARD]),
      addCostCenter: vi.fn(async () => ({ costCenters: [STANDARD, { ref: 'personal', standard: false, label: 'Honoraires', direction: 'income', directionLabel: 'Revenus' }] })),
      dashboard: vi.fn(), configureCycle: vi.fn(), updatePatrimoine: vi.fn(),
    };
    const context = { user: { label: 'Profil test' }, budgets: [], period: null, calculationDate: '2026-11-07' };
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'mon-projet-de-vie/mouvements', component: MpvPostesPage }]),
      { provide: BPM_PAGE_PATH, useValue: mpvPagePath },
      { provide: Api, useValue: {} }, { provide: BpmApi, useValue: { ...api, summary: async () => ({ context }) } },
    ] });
    TestBed.inject(RecetteContext).select('mpv-postes-test', { remember: false });
    harness = await RouterTestingHarness.create();
  });

  it('montre seulement les postes : ni cycle, ni patrimoine, ni clôtures', async () => {
    await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=postes');
    await settle();
    expect(dom().querySelector('.bc-centers')!.textContent).toContain('Alimentation');
    for (const absent of ['.bc-hero', '.bc-history', '.bc-wealth']) expect(dom().querySelector(absent)).toBeNull();
    expect(api['dashboard']).not.toHaveBeenCalled();
    expect(dom().querySelector('.bc-centers')!.textContent).toContain('Aucun poste personnel');
  });

  it('le lien vers les plafonds reste dans Mon projet de vie', async () => {
    await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=postes');
    await settle();
    const link = dom().querySelector<HTMLAnchorElement>('nav[tools] a, .page-toolbar-shortcuts a')!;
    expect(link.getAttribute('href')).toBe('/mon-projet-de-vie/mouvements?volet=plafonds');
  });

  it('ajoute une source personnelle avec la commande métier partagée', async () => {
    const page = await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=postes', MpvPostesPage) as any;
    await settle();
    page.ccLabel.set('Honoraires'); page.ccDirection.set('income');
    await settle();
    expect(dom().querySelector('.page-toolbar-primary')!.textContent).toContain('Ajouter « Honoraires »');
    dom().querySelector('#mpv-center-settings')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
    expect(api['addCostCenter']).toHaveBeenCalledWith({ requestKey: expect.any(String), label: 'Honoraires', direction: 'income' });
    expect(dom().querySelector('.bc-centers')!.textContent).toContain('Honoraires');
    expect(page.ccLabel()).toBe('');
  });

  it('un nom vide est refusé sans appeler le serveur', async () => {
    const page = await harness.navigateByUrl('/mon-projet-de-vie/mouvements?volet=postes', MpvPostesPage) as any;
    await settle();
    await page.addCenter();
    await settle();
    expect(api['addCostCenter']).not.toHaveBeenCalled();
    expect(dom().querySelector('[role="alert"]')!.textContent).toContain('Indiquez le nom');
  });
});
