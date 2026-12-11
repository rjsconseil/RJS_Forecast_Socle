import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Component } from '@angular/core';
import { Api } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/data/bpm-api.service';
import { BPM_PAGE_PATH } from '../../../bpm/ui/bpm-page-path';
import { mpvPagePath } from '../../mpv-parcours';
import { MpvObjectifsDatesPage } from './mpv-objectifs-dates.page';

@Component({ template: 'objectif' })
class ObjectifStub {}

const goal = { id: 'goal_1', label: 'Études', type: 'etudes', typeLabel: 'Études', date: '2030-09-01', targetTodayCents: 1500000, revision: 3, removed: false };
const profile = () => ({
  principal: { revision: 9, patrimoine: { revision: 4, objectiveCents: 3000000 },
    vision: { horizonYears: 20, annualReturnPct: 3, inflationPct: 2, inflationSource: 'Hypothèse', contributionCents: 20000, contributionCadence: 'monthly', savingsTargetCents: 10000, surplus: null } },
  goalTypes: [{ key: 'etudes', label: 'Études', consumes: true }, { key: 'achat', label: 'Achat', consumes: true }],
});
const projection = (status = 'unknown') => ({
  status, hypotheses: { contributionCents: 10000, extraCents: 0, cadence: 'monthly', startCents: null, horizonYears: 20, inflationPct: 2, ratePct: null },
  rows: [], goals: status === 'estimate' ? [{ goalId: goal.id, status: 'partial', nominalTargetCents: 1800000, coveredCents: 500000, coveragePct: 28 }] : [], goalsTargetTodayCents: 1500000,
});

describe('Mon projet de vie · Objectifs datés', () => {
  let harness: RouterTestingHarness;
  let bpm: Record<string, ReturnType<typeof vi.fn>>;
  const dom = () => harness.routeNativeElement!;
  const element = <T extends HTMLElement>(selector: string) => dom().querySelector<T>(selector)!;
  async function settle() { harness.detectChanges(); await harness.fixture.whenStable(); harness.detectChanges(); }
  async function click(label: string) {
    [...dom().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.trim() === label)!.click();
    await settle();
  }
  beforeEach(async () => {
    sessionStorage.clear();
    bpm = {
      setupProfile: vi.fn().mockResolvedValue(profile()),
      summary: vi.fn().mockResolvedValue({ context: { user: { label: 'Profil test' }, calculationDate: '2026-11-06', scope: 'principal', period: { key: '2026-11', label: 'Novembre 2026', start: '2026-11-01', endExclusive: '2026-12-01' } }, figures: {} }),
      goals: vi.fn().mockResolvedValue([goal]),
      projection: vi.fn().mockResolvedValue(projection()),
      removeGoal: vi.fn().mockResolvedValue({}),
      createGoal: vi.fn().mockResolvedValue({ replayed: false, goal: { label: 'Voyage' } }),
      updateGoal: vi.fn().mockResolvedValue({}),
    };
    TestBed.configureTestingModule({ providers: [
      provideRouter([
        { path: 'mon-projet-de-vie/objectif/echeances', component: MpvObjectifsDatesPage, data: { projectionBasis: 'savings-goal' } },
        { path: 'mon-projet-de-vie/objectif', component: ObjectifStub },
      ]),
      { provide: BPM_PAGE_PATH, useValue: mpvPagePath },
      { provide: BpmApi, useValue: bpm }, { provide: Api, useValue: {} },
    ] });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mon-projet-de-vie/objectif/echeances');
    await settle();
  });

  it('montre le suivi seul, projection sur l’épargne visée, réglages vers Objectif et projection', () => {
    expect(bpm['projection']).toHaveBeenCalledWith({ basis: 'savings-goal' });
    expect(element('.life-goal-list').textContent).toContain('Études');
    expect(dom().querySelector('.objectives-reperes, .objectives-projection, form.life-objective-form')).toBeNull();
    expect(element('.objectives-count').textContent!.trim()).toBe('1 / 1 affichés');
    const liens = [...dom().querySelectorAll<HTMLAnchorElement>('a')].map(a => a.getAttribute('href'));
    expect(liens).toContain('/mon-projet-de-vie/objectif');
    expect(liens).toContain('/mon-projet-de-vie/projets?editProject=new');
    expect(liens.some(h => h?.startsWith('/bpm-astra') || h?.startsWith('/vision'))).toBe(false);
  });

  it('mène à Objectif et projection quand la couverture reste à calculer', async () => {
    expect(element('.page-toolbar-primary').textContent).toContain('Calculer la couverture des objectifs');
    await click('Calculer la couverture des objectifs');
    expect(TestBed.inject(Router).url).toBe('/mon-projet-de-vie/objectif');
  });

  it('crée et modifie un objectif avec l’éditeur partagé', async () => {
    [...dom().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.includes('objectif daté'))!.click();
    await settle();
    expect(element<HTMLInputElement>('input[name="label"]')).toBeTruthy();
    expect(TestBed.inject(Router).url).toContain('goal=new');
    await harness.navigateByUrl('/mon-projet-de-vie/objectif/echeances');
    await settle();
    element<HTMLButtonElement>('[aria-label="Modifier l’objectif Études"]').click();
    await settle();
    expect(element<HTMLInputElement>('input[name="label"]').value).toBe('Études');
  });

  it('retire un objectif uniquement après confirmation, phrase entière avec son nom', async () => {
    element<HTMLButtonElement>('[aria-label="Retirer l’objectif Études"]').click();
    await settle();
    expect(document.body.textContent).toContain('« Études » sera retiré des projections');
    expect(bpm['removeGoal']).not.toHaveBeenCalled();
    await click('Retirer l’objectif');
    expect(bpm['removeGoal']).toHaveBeenCalledWith('goal_1', 3);
  });

  it('propose de revoir puis reporte d’un an un objectif dont la date est passée', async () => {
    bpm['goals'].mockResolvedValue([{ ...goal, id: 'past', label: 'Ancien achat', date: '2026-09-01' }, goal]);
    await click('Actualiser');
    expect(element('.page-toolbar-focus').textContent).toContain('Échéance passée : Ancien achat');
    element<HTMLButtonElement>('[aria-label="Reporter d’un an l’objectif Ancien achat"]').click();
    await settle();
    expect(bpm['updateGoal']).toHaveBeenCalledWith('past', expect.objectContaining({ expectedRevision: 3 }));
    await click('Revoir Ancien achat');
    expect(element<HTMLInputElement>('input[name="label"]').value).toBe('Ancien achat');
  });

  it('filtre les objectifs et garde la synthèse', async () => {
    bpm['projection'].mockResolvedValue(projection('estimate'));
    bpm['goals'].mockResolvedValue([{ ...goal, id: 'g2', label: 'Voiture', type: 'achat', typeLabel: 'Achat', date: '2029-01-01' }, goal]);
    await click('Actualiser');
    await harness.navigateByUrl('/mon-projet-de-vie/objectif/echeances?q=etudes');
    await settle();
    expect(element('.objectives-count').textContent!.trim()).toBe('1 / 2 affichés');
    expect(element('.page-toolbar-scope').textContent).toContain('1 affiché(s) sur 2');
    expect(element('.objectives-summary-band').textContent).toContain('2');
    await click('Effacer les filtres');
    expect(element('.objectives-count').textContent!.trim()).toBe('2 / 2 affichés');
  });
});
