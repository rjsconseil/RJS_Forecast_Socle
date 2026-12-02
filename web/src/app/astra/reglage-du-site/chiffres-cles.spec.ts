import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../core/api.service';
import { FigureLabels } from '../../core/figure-labels';
import { ChiffreCle } from '../../core/models';
import { ChiffresClesList, familles, sansAccents } from './chiffres-cles';
import { REGLAGE_DU_SITE_ONGLETS } from '../../platform/reglage-du-site';
import { ASTRA_APPLICATION } from '../astra.application';

const evaluation = { key: 'k', label: 'k', status: 'ok', value: 3000, unit: 'eur', decimals: 2, description: null, module: 'bpm', unavailableReason: null, explanation: '', formula: 'x', inputs: [], period: null,
  parameter: { key: 'metric.k', revision: 0, origin: 'défaut du code', updatedAt: null, isDefault: true } };
const chiffre = (key: string, label: string, group: string | null, source: 'donnees' | 'chiffres', calculDeBase: boolean, usages = 1) => ({
  key, label, defaultLabel: label, unit: 'eur', decimals: 2, group, module: 'bpm', description: null, formula: 'x', defaultFormula: 'x', references: [],
  parameter: { key: 'metric.' + key, revision: 0, origin: 'défaut du code', updatedAt: null, history: [] },
  usages: Array.from({ length: usages }, (_, i) => ({ page: '/bpm-astra/bilans', label: 'Ligne ' + i })), reusedBy: [],
  labelParameter: { key: 'metric-label.' + key, revision: 0, origin: 'défaut du code', updatedAt: null },
  evaluation, source, calculDeBase,
}) as unknown as ChiffreCle;

const LISTE = [
  chiffre('bpm.revenus', 'Reçu', 'Période', 'donnees', true, 2),
  chiffre('bpm.resultatPeriode', 'Résultat de la période', 'Période', 'chiffres', false),
  chiffre('patrimoine.stock', 'Épargne disponible', 'Patrimoine', 'donnees', false, 0),
  chiffre('autre.x', 'Divers', null, 'donnees', false),
];
const flush = () => new Promise((r) => setTimeout(r, 0));

async function setup(fail = false) {
  const api = {
    chiffresCles: vi.fn(async () => { if (fail) throw new Error('hors ligne'); return { period: { key: '2026-11', label: 'Novembre 2026' }, chiffres: LISTE, functions: [], references: [] }; }),
    metricPeriods: vi.fn(async () => ({ periods: [{ key: '2026-10', label: 'Octobre 2026' }, { key: '2026-11', label: 'Novembre 2026' }] })),
  };
  TestBed.configureTestingModule({
    imports: [ChiffresClesList],
    providers: [provideRouter([]), { provide: Api, useValue: api }, { provide: FigureLabels, useValue: { refresh: vi.fn(async () => undefined) } }],
  });
  const fixture = TestBed.createComponent(ChiffresClesList);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  return { fixture, api, root: fixture.nativeElement as HTMLElement };
}

describe('onglet Chiffres clés', () => {
  it('a son onglet prêt et sa route', () => {
    expect(REGLAGE_DU_SITE_ONGLETS.find((o) => o.slug === 'chiffres')?.pret).toBe(true);
    expect(ASTRA_APPLICATION.routes.find((r) => r.path === 'bpm-astra/reglage-du-site/chiffres')?.data?.['onglet']).toBe('chiffres');
  });

  it('range les chiffres par famille, filtre par source et cherche sans accents', () => {
    expect(sansAccents('Épargne Reçue')).toBe('epargne recue');
    expect(familles(LISTE, '', 'tous').map((g) => [g.famille, g.chiffres.length])).toEqual([['Période', 2], ['Patrimoine', 1], ['Autres chiffres', 1]]);
    expect(familles(LISTE, '', 'chiffres').flatMap((g) => g.chiffres.map((c) => c.key))).toEqual(['bpm.resultatPeriode']);
    expect(familles(LISTE, '', 'donnees').flatMap((g) => g.chiffres.map((c) => c.key))).toEqual(['bpm.revenus', 'patrimoine.stock', 'autre.x']);
    expect(familles(LISTE, '', 'base').flatMap((g) => g.chiffres.map((c) => c.key))).toEqual(['bpm.revenus']);
    expect(familles(LISTE, 'epargne', 'tous').flatMap((g) => g.chiffres.map((c) => c.key))).toEqual(['patrimoine.stock']);
    expect(familles(LISTE, 'patrimoine', 'tous')[0].famille).toBe('Patrimoine');
  });

  it('affiche chaque chiffre avec sa source, ses familles et la période en cours', async () => {
    const { root, api } = await setup();
    expect(api.chiffresCles).toHaveBeenCalledWith(undefined);
    expect(root.querySelectorAll('astra-calcul-de-base').length).toBe(4);
    expect([...root.querySelectorAll('h3.astra-param-famille')].map((h) => h.textContent?.trim())).toEqual(['Période', 'Patrimoine', 'Autres chiffres']);
    const tags = [...root.querySelectorAll('.astra-chiffre-tags')].map((t) => t.textContent?.replace(/\s+/g, ' ').trim());
    expect(tags[0]).toContain('Source : données saisies');
    expect(tags[0]).toContain('Calcul de base');
    expect(tags[1]).toContain('Source : autres chiffres');
    expect(root.textContent).toContain('Affiché sur aucune page');
    expect((root.querySelector('#chiffres-periode') as HTMLSelectElement).value).toBe('2026-11');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('4 sur 4 chiffres');
  });

  it('filtre la liste à la recherche et au choix de la source, et relit à la période choisie', async () => {
    const { fixture, root, api } = await setup();
    const search = root.querySelector('#chiffres-recherche') as HTMLInputElement;
    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('astra-calcul-de-base').length).toBe(0);
    expect(root.textContent).toContain('Aucun chiffre ne correspond');
    search.value = '';
    search.dispatchEvent(new Event('input'));
    const filtre = root.querySelector('#chiffres-filtre') as HTMLSelectElement;
    filtre.value = 'base';
    filtre.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(root.querySelectorAll('astra-calcul-de-base').length).toBe(1);
    const periode = root.querySelector('#chiffres-periode') as HTMLSelectElement;
    periode.value = '2026-10';
    periode.dispatchEvent(new Event('change'));
    await flush();
    expect(api.chiffresCles).toHaveBeenLastCalledWith('2026-10');
  });

  it('dit clairement quand les chiffres ne peuvent pas être lus', async () => {
    const { root } = await setup(true);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Les chiffres n’ont pas pu être lus');
  });
});
