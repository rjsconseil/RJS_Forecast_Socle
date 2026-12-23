import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api } from '../../../core/api.service';
import { BpmApi } from '../../bpm/contrat-interface/connexion';
import { apiFixtures } from '../../bpm/testing/api-fixtures';
import { MpvObjectifPage } from './mpv-objectif.page';

const profile = () => ({
  principal: { revision: 9, patrimoine: { revision: 4, objectiveCents: 5000000 },
    vision: { horizonYears: 3, annualReturnPct: null, inflationPct: 2, savingsTargetCents: 50000 } },
  goalTypes: [],
});
const projection = () => ({
  status: 'estimate', hypotheses: { contributionCents: 50000, extraCents: 0, cadence: 'monthly', startCents: 1107000, horizonYears: 3, inflationPct: 2, ratePct: 0 },
  rows: [0, 1, 2, 3].map(n => ({ n, year: 2026 + n, nominalCents: 1107000 + n * 600000, realCents: 1107000 + n * 580000 })),
  goals: [], goalsTargetTodayCents: 0,
});

describe('Mon projet de vie · Objectif et projection', () => {
  let harness: RouterTestingHarness;
  let bpm: Record<string, ReturnType<typeof vi.fn>>;
  const dom = () => harness.routeNativeElement!;
  async function settle() { for (let i = 0; i < 3; i++) { harness.detectChanges(); await harness.fixture.whenStable(); } }
  async function change(id: string, value: string) {
    const input = dom().querySelector<HTMLInputElement>('#' + id)!;
    input.value = value;
    input.dispatchEvent(new Event('change'));
    await settle();
  }
  async function enregistrer() {
    [...dom().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.includes('Enregistrer ce cap'))!.click();
    await settle();
  }
  beforeEach(async () => {
    sessionStorage.clear();
    bpm = {
      setupProfile: vi.fn().mockResolvedValue(profile()),
      lifeManagement: vi.fn().mockResolvedValue(apiFixtures().lifeManagement),
      projection: vi.fn().mockResolvedValue(projection()),
      updateVision: vi.fn().mockResolvedValue({ revision: 10 }),
      updatePatrimoine: vi.fn().mockResolvedValue({}),
    };
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'mon-projet-de-vie/objectif', component: MpvObjectifPage }]),
      { provide: Api, useValue: {} }, { provide: BpmApi, useValue: { ...bpm, saveCap: BpmApi.prototype.saveCap } },
    ] });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mon-projet-de-vie/objectif');
    await settle();
  });

  it('projette sur l’épargne visée et mène au patrimoine et aux objectifs datés du parcours', () => {
    expect(bpm['projection']).toHaveBeenCalledWith(expect.objectContaining({ basis: 'savings-goal', horizon: 3 }));
    expect(dom().querySelector('svg')).toBeTruthy();
    const liens = [...dom().querySelectorAll<HTMLAnchorElement>('a')].map(a => a.getAttribute('href') ?? '');
    expect(liens).toContain('/mon-projet-de-vie/patrimoine');
    expect(liens).toContain('/mon-projet-de-vie/objectif/echeances');
    expect(liens.every(h => h.startsWith('/mon-projet-de-vie'))).toBe(true);
  });

  it('essaie une épargne visée dans la projection avant de l’enregistrer, sans toucher au patrimoine visé', async () => {
    await change('astra-savings', '600');
    expect(bpm['projection']).toHaveBeenLastCalledWith(expect.objectContaining({ basis: 'savings-goal', extra: 100 }));
    expect(bpm['updateVision']).not.toHaveBeenCalled();
    await enregistrer();
    expect(bpm['updateVision']).toHaveBeenCalledWith(expect.objectContaining({ expectedRevision: 9, savingsTarget: 600 }));
    expect(bpm['updatePatrimoine']).not.toHaveBeenCalled();
  });

  it('enregistre le patrimoine visé seul et refuse un montant invalide', async () => {
    await change('astra-wealth', 'abc');
    await enregistrer();
    expect(bpm['updatePatrimoine']).not.toHaveBeenCalled();
    await change('astra-wealth', '60 000');
    await enregistrer();
    expect(bpm['updatePatrimoine']).toHaveBeenCalledWith({ expectedRevision: 4, objective: 60000 });
    expect(bpm['updateVision']).not.toHaveBeenCalled();
  });

  it('soumet ensemble les deux versions et seulement les champs modifiés', async () => {
    await change('astra-wealth', '61 000');
    await change('astra-savings', '0');
    await enregistrer();
    expect(bpm['updateVision']).toHaveBeenCalledExactlyOnceWith({
      expectedRevision: 9, savingsTarget: 0, wealthTarget: { expectedRevision: 4, objective: 61000 },
    });
    expect(bpm['updatePatrimoine']).not.toHaveBeenCalled();
  });

  it('bloque un horizon invalide et garde le brouillon après un refus du serveur', async () => {
    await change('astra-wealth', '');
    const horizon = dom().querySelector<HTMLInputElement>('input[inputmode="numeric"]')!;
    const saisir = async (value: string) => {
      horizon.value = value;
      horizon.dispatchEvent(new Event('change'));
      await settle();
    };
    await saisir('3,5');
    await enregistrer();
    expect(bpm['updateVision']).not.toHaveBeenCalled();
    expect(bpm['updatePatrimoine']).not.toHaveBeenCalled();
    await saisir('12');
    bpm['updateVision'].mockRejectedValueOnce(new Error('Version modifiée'));
    await enregistrer();
    expect(bpm['updateVision']).toHaveBeenCalledExactlyOnceWith({
      expectedRevision: 9, horizonYears: 12, wealthTarget: { expectedRevision: 4, objective: null },
    });
    expect(bpm['updatePatrimoine']).not.toHaveBeenCalled();
    expect(dom().querySelector<HTMLInputElement>('#astra-wealth')!.value).toBe('');
    expect(horizon.value).toBe('12');
    await vi.waitFor(() => { harness.detectChanges(); expect(dom().textContent).toContain('Enregistrer ce cap'); });
  });
});
