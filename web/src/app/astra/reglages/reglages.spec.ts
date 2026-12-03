import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Api } from '../../core/api.service';
import { FigureLabels } from '../../core/figure-labels';
import { NumberFormatsService } from '../../core/number-formats';
import { CalculDeBase } from '../../core/models';
import { REGLAGES_PAGES, REGLAGES_URL, reglagesUrl } from '../../platform/reglage-du-site';
import { SITE_SECTIONS } from '../../platform/sections';
import { ASTRA_APPLICATION } from '../astra.application';
import { ReglagesPage } from './reglages-cadre';
import { chiffresDesCalculs } from './calculs.page';
import { chiffresDesFormats } from './formats.page';
import { chiffresDesListes } from './listes.page';
import { chiffresDesParametres } from './parametres.page';

const evaluation = (value: number | null) => ({ key: 'k', label: 'k', status: 'ok', value, unit: 'eur', decimals: 2, description: null, module: 'bpm', unavailableReason: null, explanation: '', formula: 'x', inputs: [], period: null,
  parameter: { key: 'metric.k', revision: 0, origin: 'défaut du code', updatedAt: null, isDefault: true } });
const calcul = (key: string, group: string | null, extra: object = {}) => ({
  key, label: key, defaultLabel: key, unit: 'eur', decimals: 2, group, module: 'bpm', description: null, formula: 'x', defaultFormula: 'x', references: [],
  parameter: { key: 'metric.' + key, revision: 0, origin: 'défaut du code', updatedAt: null, history: [] },
  usages: [{ page: '/bpm-astra/bilans', label: 'Ligne' }], reusedBy: [], labelParameter: { key: 'metric-label.' + key, revision: 0, origin: 'défaut du code', updatedAt: null },
  evaluation: evaluation(10), source: 'donnees', occurrences: 1, repris: false, ...extra,
}) as unknown as CalculDeBase;
const CALCULS = [
  calcul('bpm.revenus', 'Période', { repris: true, occurrences: 6 }),
  calcul('bpm.resultat', 'Période', { source: 'chiffres', parameter: { key: 'metric.bpm.resultat', revision: 2, origin: 'administration', updatedAt: null, history: [] } }),
  calcul('patrimoine.stock', 'Patrimoine', { label: 'Épargne', evaluation: evaluation(null) }),
];
const param = (key: string, value: unknown, origin = 'défaut du code') => ({ key, label: key, description: null, module: 'm', group: 'g', type: 'list', scope: 'site', unit: null, value, defaultValue: value, origin, revision: 0, updatedAt: null, history: [] });
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('section Réglages', () => {
  it('est une section technique REG, hors des cinq sections du site', () => {
    expect(SITE_SECTIONS.map((s) => s.key)).not.toContain('reglages');
    expect(REGLAGES_PAGES.map((p) => p.label)).toEqual(['Calculs de base', 'Formats', 'Listes du site', 'Paramètres du site']);
    expect(reglagesUrl('formats')).toBe('/bpm-astra/reglages/formats');
  });

  it('a une route par page, l’accueil de la section mène aux calculs, l’ancienne page reste servie', () => {
    const routes = ASTRA_APPLICATION.routes;
    for (const page of REGLAGES_PAGES) expect(routes.find((r) => r.path === REGLAGES_URL.slice(1) + '/' + page.slug)?.data?.['reglage']).toBe(page.slug);
    expect(routes.find((r) => r.path === REGLAGES_URL.slice(1))?.redirectTo).toBe(REGLAGES_URL.slice(1) + '/calculs');
    expect(routes.find((r) => r.path === 'bpm-astra/reglage-du-site/calculs')?.data?.['onglet']).toBe('calculs');
    const details = ASTRA_APPLICATION.details ?? [];
    expect(details.find((d) => d.pattern.test('/bpm-astra/reglages/listes'))?.label).toBe('Listes du site');
  });

  it('compte les chiffres de chaque page', () => {
    const c = chiffresDesCalculs({ period: null, calculs: CALCULS, functions: [], references: [] });
    expect(c).toMatchObject({ total: 3, familles: 2, repris: 1, donnees: 2, chiffres: 1, formules: 1, noms: 1, inconnus: 1, occurrences: 8 });
    expect(chiffresDesCalculs(null).total).toBe(0);
    const f = chiffresDesFormats({
      formats: { tableauDecimales: 2, carteDecimales: 0, pourcentageDecimales: 1, separateurDecimal: ',', separateurMilliers: 'espace', espaceAvantPourcentage: true },
      parameters: [{ key: 'format.a', field: 'tableauDecimales', label: 'Décimales', description: null, value: 2, defaultValue: 2, revision: 1, origin: 'administration' }],
    });
    expect(f.regles).toBe(1);
    expect(f.reglesLabels).toEqual(['Décimales']);
    expect(f.tableau).toMatch(/^10\s?266,12\s?€$/);
    expect(f.pourcentage).toMatch(/^20,5\s?%$/);
    expect(chiffresDesFormats(null).tableau).toBe('—');
    const l = chiffresDesListes({
      postes: param('budget.centresStandards', [{ key: 'a', label: 'A', direction: 'income' }, { key: 'b', label: 'B', direction: 'charge' }], 'administration') as never,
      indispensables: param('bpm.chargesIndispensables', ['std:b']) as never,
      personnels: [{ ref: 'x', label: 'X', direction: 'charge', directionLabel: 'Dépense', standard: false }],
    });
    expect(l).toEqual({ standard: 2, entrees: 1, depenses: 1, personnels: 1, indispensables: 1, regles: 1 });
    const p = chiffresDesParametres([param('users.types', []), param('bpm.verrouCycleSuivant', true, 'administration'), param('calendrier.noyau', {}), param('autre', 1)] as never);
    expect(p).toMatchObject({ total: 3, regles: 1, origine: 2, calendriers: 1, reglesLabels: ['bpm.verrouCycleSuivant'] });
  });
});

async function ouvrir(reglage: string) {
  const api = {
    calculsDeBase: vi.fn(async () => ({ period: { key: '2026-11', label: 'Novembre 2026' }, calculs: CALCULS, functions: [], references: [] })),
    metricPeriods: vi.fn(async () => ({ periods: [{ key: '2026-11', label: 'Novembre 2026' }] })),
    adminParameters: vi.fn(async () => [param('users.types', [{ key: 'individuel', label: 'Individuel' }]), param('bpm.verrouCycleSuivant', true, 'administration')]),
    adminParameter: vi.fn(async (key: string) => param(key, key === 'budget.centresStandards' ? [{ key: 'a', label: 'A', direction: 'charge' }] : [])),
    budgetCostCenters: vi.fn(async () => []),
  };
  TestBed.configureTestingModule({
    imports: [ReglagesPage],
    providers: [
      provideRouter([]),
      { provide: Api, useValue: api },
      { provide: FigureLabels, useValue: { refresh: vi.fn(async () => undefined) } },
      { provide: NumberFormatsService, useValue: { load: vi.fn(async () => null) } },
      { provide: ActivatedRoute, useValue: { data: of({ reglage }), snapshot: { data: { reglage } } } },
    ],
  });
  const fixture = TestBed.createComponent(ReglagesPage);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  return { fixture, api, root: fixture.nativeElement as HTMLElement };
}

describe('cadre des pages Réglages', () => {
  it('Calculs de base : bandeau, onglets, bande de chiffres, recherche dans la colonne d’outils', async () => {
    const { root, fixture } = await ouvrir('calculs');
    expect(root.querySelector('h1')?.textContent).toBe('Calculs de base');
    expect(root.querySelector('.astra-part-band b')?.textContent).toBe('Réglages');
    const tabs = [...root.querySelectorAll('.astra-tabs a:not(.astra-tab-step)')];
    expect(tabs.map((a) => a.textContent?.trim())).toEqual(['Calculs de base', 'Formats', 'Listes du site', 'Paramètres du site']);
    expect(tabs[0].getAttribute('aria-current')).toBe('page');
    expect(root.querySelector('.astra-tab-step.is-off')).not.toBeNull();
    const kpis = [...root.querySelectorAll('.astra-kpi strong')].map((s) => s.textContent?.trim());
    expect(kpis).toEqual(['3', '1', '2', '1', '2', '1']);
    expect(root.querySelectorAll('astra-calcul-de-base').length).toBe(3);
    const rail = root.querySelector('.astra-rail') as HTMLElement;
    expect(rail.querySelector('[data-mod="focus"]')?.textContent).toContain('1 calcul(s) inconnu(s)');
    const search = rail.querySelector('#calculs-recherche') as HTMLInputElement;
    search.value = 'epargne';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('astra-calcul-de-base').length).toBe(1);
    expect(rail.textContent).toContain('1 sur 3 calculs affichés');
    (rail.querySelector('[data-mod="act"] button') as HTMLButtonElement).click();
    expect([...root.querySelectorAll<HTMLDetailsElement>('details.astra-calcul-where')].every((d) => d.open)).toBe(true);
    expect([...rail.querySelectorAll('[data-mod="go"] a')].map((a) => a.textContent)).toContain('Ancienne page Réglage du site');
  });

  it('Paramètres du site : sa bande de chiffres et sa priorité', async () => {
    const { root } = await ouvrir('parametres');
    expect(root.querySelector('h1')?.textContent).toBe('Paramètres du site');
    expect([...root.querySelectorAll('.astra-kpi strong')].map((s) => s.textContent?.trim())).toEqual(['2', '1', '1', '0']);
    expect(root.querySelector('.astra-rail [data-mod="focus"]')?.textContent).toContain('1 paramètre(s) réglé(s) ici');
    expect(root.querySelector('.astra-tab-step:not(.is-off)')).not.toBeNull();
  });

  it('Listes du site et Formats : bande de chiffres', async () => {
    const listes = await ouvrir('listes');
    expect([...listes.root.querySelectorAll('.astra-kpi strong')].map((s) => s.textContent?.trim())).toEqual(['1', '0', '0', '0']);
    TestBed.resetTestingModule();
    const formats = await ouvrir('formats');
    expect(formats.root.querySelector('h1')?.textContent).toBe('Formats');
    expect(formats.root.querySelector('.astra-rail [data-mod="focus"]')?.textContent).toContain('formats d’origine');
  });
});
