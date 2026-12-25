import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api } from '../../../core/api.service';
import { BpmApi, type BpmLifeManagement } from '../../../platform/connexion';
import { apiFixtures } from '../../bpm/testing/api-fixtures';
import { MpvPatrimoinePage } from './mpv-patrimoine.page';

describe('Mon projet de vie · Patrimoine', () => {
  let harness: RouterTestingHarness;
  let lifeManagement: ReturnType<typeof vi.fn>;
  const dom = () => harness.routeNativeElement!;
  async function settle() { for (let i = 0; i < 3; i++) { harness.detectChanges(); await harness.fixture.whenStable(); } }
  async function open(life: unknown = apiFixtures().lifeManagement) {
    sessionStorage.clear();
    lifeManagement = vi.fn().mockResolvedValue(life);
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'mon-projet-de-vie/patrimoine', component: MpvPatrimoinePage }]),
      { provide: Api, useValue: {} }, { provide: BpmApi, useValue: { lifeManagement } },
    ] });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mon-projet-de-vie/patrimoine');
    await settle();
  }

  it('montre le patrimoine à date, sa composition et les versements des cycles par ID', async () => {
    await open();
    expect(lifeManagement).toHaveBeenCalled();
    expect(dom().querySelector('.astra-wealth-now .astra-cap-figure')?.textContent).toMatch(/11\s?070/);
    expect(dom().querySelector('.astra-composition')).toBeTruthy();
    const ids = [...dom().querySelectorAll('.astra-closure-id')].map(x => x.textContent?.trim());
    expect(ids).toEqual(['AOU26_00001', 'SEP26_00002'].filter(id => ids.includes(id)));
    expect(ids.length).toBe(2);
    expect(dom().querySelector('.astra-wealth-after-block')?.textContent).toContain('Novembre 2026');
  });

  it('écrit tous ses liens dans le parcours, jamais vers BPM-Astra', async () => {
    await open();
    const liens = [...dom().querySelectorAll<HTMLAnchorElement>('a')].map(a => a.getAttribute('href') ?? '');
    for (const page of ['cloture', 'objectif', 'bilans', 'projets']) expect(liens.some(h => h.startsWith('/mon-projet-de-vie/' + page))).toBe(true);
    expect(liens.every(h => h.startsWith('/mon-projet-de-vie'))).toBe(true);
  });

  it('liste les projets payés par le patrimoine, sinon le dit', async () => {
    await open();
    expect(dom().querySelector('.astra-project-list')).toBeNull();
    TestBed.resetTestingModule();
    const life = apiFixtures().lifeManagement;
    life.projects.projects[0].fundingSource = 'patrimoine';
    await open(life);
    const lien = dom().querySelector<HTMLAnchorElement>('.astra-project-list a')!;
    expect(lien.textContent).toContain('Cuisine');
    expect(lien.getAttribute('href')).toMatch(/^\/mon-projet-de-vie\/projets\//);
  });

  it('masque le détail Liquidités / Actifs par défaut et l’affiche quand patrimoine.actifsActifs est actif', async () => {
    await open();
    expect(dom().querySelector('#astra-assets-title')).toBeNull();
    TestBed.resetTestingModule();
    const life = apiFixtures().lifeManagement as unknown as BpmLifeManagement;
    life.patrimoine.detailActifs = {
      patrimoineId: life.patrimoine.patrimoineId,
      actifsActifs: true,
      liquiditesCents: 1107000,
      activeAssetCount: 1,
      disposedAssetCount: 0,
      actifsAcquisitionCents: 2000000,
      actifsValeurActuelleCents: 2040000,
      actifsEcartValeurCents: 40000,
      actifsPartPatrimoineCents: 2000000,
      actifsPartBudgetCents: 0,
      patrimoineTotalCents: 3147000,
      valuationMethod: 'compound',
      standardRates: {},
      assets: [{
        id: 'ast_1',
        patrimoineId: life.patrimoine.patrimoineId,
        revision: 1,
        label: 'Studio locatif',
        assetType: 'immobilier',
        assetTypeLabel: 'Immobilier',
        status: 'active',
        acquisitionDate: '2025-11-01',
        acquisitionValueCents: 2000000,
        patrimoineContributionCents: 2000000,
        budgetContributionCents: 0,
        fundingMode: 'patrimoine',
        annualRateBps: null,
        annualRatePct: null,
        effectiveAnnualRateBps: 200,
        effectiveAnnualRatePct: 2,
        valuationMethod: null,
        effectiveValuationMethod: 'compound',
        residualValueCents: 0,
        currentValueCents: 2040000,
        valueDeltaCents: 40000,
        lastValuationDate: null,
        lastValuationCents: null,
        valuationCount: 0,
        disposalDate: null,
        disposalValueCents: null,
        coreProjectId: null,
        note: null,
      }],
    };
    await open(life);
    const section = dom().querySelector('#astra-assets-title')?.closest('section');
    expect(section).toBeTruthy();
    expect(section!.textContent).toContain('Studio locatif');
    expect(section!.textContent).toMatch(/31\s?470/);
  });
});
