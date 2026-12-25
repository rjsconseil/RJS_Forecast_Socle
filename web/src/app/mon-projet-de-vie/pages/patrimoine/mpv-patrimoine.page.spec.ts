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
  let createAsset: ReturnType<typeof vi.fn>;
  let updateAsset: ReturnType<typeof vi.fn>;
  let revalueAsset: ReturnType<typeof vi.fn>;
  let disposeAsset: ReturnType<typeof vi.fn>;
  const dom = () => harness.routeNativeElement!;
  async function settle() { for (let i = 0; i < 3; i++) { harness.detectChanges(); await harness.fixture.whenStable(); } }
  async function open(life: unknown = apiFixtures().lifeManagement) {
    sessionStorage.clear();
    lifeManagement = vi.fn().mockResolvedValue(life);
    createAsset = vi.fn().mockResolvedValue({ asset: {} });
    updateAsset = vi.fn().mockResolvedValue({ asset: {} });
    revalueAsset = vi.fn().mockResolvedValue({ valuationId: 'val_1', asset: {} });
    disposeAsset = vi.fn().mockResolvedValue({ capitalizationId: 'cap_1', asset: {} });
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'mon-projet-de-vie/patrimoine', component: MpvPatrimoinePage }]),
      { provide: Api, useValue: {} },
      { provide: BpmApi, useValue: { lifeManagement, createAsset, updateAsset, revalueAsset, disposeAsset } },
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
      standardRates: {
        immobilier: { type: 'immobilier', label: 'Immobilier', annualRatePct: 2, annualRateBps: 200 },
        vehicule: { type: 'vehicule', label: 'Véhicule', annualRatePct: -15, annualRateBps: -1500 },
      },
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
    const section = () => dom().querySelector('#astra-assets-title')?.closest('section');
    expect(section()).toBeTruthy();
    expect(section()!.textContent).toContain('Studio locatif');
    expect(section()!.textContent).toMatch(/31\s?470/);

    const btn = (label: string) => [...section()!.querySelectorAll('button')].find(b => b.textContent?.trim() === label) as HTMLButtonElement;
    // 1. Créer un actif (mode mixte patrimoine + budget)
    btn('Ajouter un actif').click();
    await settle();
    const form = section()!.querySelector('form')!;
    const setInput = (idx: number, val: string) => {
      const el = form.querySelectorAll<HTMLInputElement>('input')[idx];
      el.value = val;
      el.dispatchEvent(new Event('input'));
    };
    const setSelect = (idx: number, val: string) => {
      const el = form.querySelectorAll<HTMLSelectElement>('select')[idx];
      el.value = val;
      el.dispatchEvent(new Event('change'));
    };
    setInput(0, 'Voiture familiale');
    setSelect(0, 'vehicule');
    setInput(1, '2026-11-05');
    setInput(2, '10000');
    setSelect(1, 'mixed');
    await settle();
    setInput(3, '6000');
    setInput(4, '4000');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
    expect(createAsset).toHaveBeenCalledWith(expect.objectContaining({
      label: 'Voiture familiale',
      assetType: 'vehicule',
      acquisitionDate: '2026-11-05',
      acquisitionValue: 10000,
      patrimoineContribution: 6000,
      budgetContribution: 4000,
    }));

    // 2. Réévaluer un actif existant
    const revBtn = btn('Réévaluer');
    expect(revBtn).toBeTruthy();
    expect(revBtn.disabled).toBe(false);
    revBtn.click();
    await settle();
    const revForm = section()!.querySelector('form')!;
    const revInputs = revForm.querySelectorAll<HTMLInputElement>('input');
    revInputs[0].value = '2026-11-10'; revInputs[0].dispatchEvent(new Event('input'));
    revInputs[1].value = '21000'; revInputs[1].dispatchEvent(new Event('input'));
    revForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
    expect(revalueAsset).toHaveBeenCalledWith('ast_1', expect.objectContaining({
      expectedRevision: 1,
      valuationDate: '2026-11-10',
      value: 21000,
    }));

    // 3. Céder un actif existant
    btn('Céder').click();
    await settle();
    const dispForm = section()!.querySelector('form')!;
    const dispInputs = dispForm.querySelectorAll<HTMLInputElement>('input');
    dispInputs[0].value = '2026-11-15'; dispInputs[0].dispatchEvent(new Event('input'));
    dispInputs[1].value = '22000'; dispInputs[1].dispatchEvent(new Event('input'));
    dispForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
    expect(disposeAsset).toHaveBeenCalledWith('ast_1', expect.objectContaining({
      expectedRevision: 1,
      disposalDate: '2026-11-15',
      disposalValue: 22000,
    }));
  });
});
