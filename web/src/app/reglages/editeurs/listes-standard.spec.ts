import { cleDuPoste, ecritures, INDISPENSABLES_PARAMETER, POSTES_PARAMETER, PosteStandard } from './listes-standard';

const logement: PosteStandard = { key: 'logement', label: 'Logement', direction: 'charge' };
const loisirs: PosteStandard = { key: 'loisirs', label: 'Loisirs', direction: 'charge' };

describe('Listes standard', () => {
  it('tire une clé unique du libellé', () => {
    expect(cleDuPoste('Frais de garde', [])).toBe('fraisDeGarde');
    expect(cleDuPoste('Énergie', ['energie'])).toBe('energie2');
    expect(cleDuPoste('2e voiture', [])).toBe('poste2eVoiture');
  });

  it('retire un poste des charges indispensables avant de le retirer de la liste', () => {
    const steps = ecritures({ postes: [logement, loisirs], indispensables: ['std:logement'] }, { postes: [loisirs], indispensables: [] });
    expect(steps).toEqual([
      { key: INDISPENSABLES_PARAMETER, value: [] },
      { key: POSTES_PARAMETER, value: [loisirs] },
    ]);
  });

  it('ajoute un poste avant de le déclarer indispensable', () => {
    const garde: PosteStandard = { key: 'garde', label: 'Garde', direction: 'charge' };
    const steps = ecritures({ postes: [logement], indispensables: ['std:logement'] }, { postes: [logement, garde], indispensables: ['std:logement', 'std:garde'] });
    expect(steps.map((s) => s.key)).toEqual([POSTES_PARAMETER, INDISPENSABLES_PARAMETER]);
  });

  it('n’écrit rien sans changement', () => {
    expect(ecritures({ postes: [logement], indispensables: ['std:logement'] }, { postes: [logement], indispensables: ['std:logement'] })).toEqual([]);
  });
});

import { TestBed } from '@angular/core/testing';
import { Api } from '../../core/api.service';
import { ListesStandardSettings } from './listes-standard';

const param = (key: string, value: unknown, origin = 'défaut du code', revision = 0) => ({ key, label: key, description: null, module: 'm', group: 'g', type: 'list', scope: 'site', unit: null, value, defaultValue: value, origin, revision, updatedAt: null, history: [] });

const flush = () => new Promise((r) => setTimeout(r, 0));

async function setup(over: { essentials?: string[]; origin?: string } = {}) {
  const store: Record<string, any> = {
    [POSTES_PARAMETER]: param(POSTES_PARAMETER, [{ key: 'salaires', label: 'Salaires', direction: 'income' }, logement, loisirs], over.origin),
    [INDISPENSABLES_PARAMETER]: param(INDISPENSABLES_PARAMETER, over.essentials ?? ['std:logement'], over.origin),
  };
  const api = {
    adminParameter: vi.fn(async (key: string) => structuredClone(store[key])),
    budgetCostCenters: vi.fn(async () => [{ ref: 'cc_1', id: 'cc_1', label: 'Garde', direction: 'charge', directionLabel: 'Charge', standard: false }]),
    setParameter: vi.fn(async (key: string, body: any) => {
      store[key] = { ...store[key], value: body.value, origin: 'administration', revision: body.expectedRevision + 1 };
      return { written: true, parameter: store[key] };
    }),
    resetParameter: vi.fn(async (key: string) => {
      store[key] = { ...store[key], origin: 'défaut du code', revision: store[key].revision + 1 };
      return { written: true, parameter: store[key] };
    }),
  };
  TestBed.configureTestingModule({ imports: [ListesStandardSettings], providers: [{ provide: Api, useValue: api }] });
  const fixture = TestBed.createComponent(ListesStandardSettings);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  return { fixture, c: fixture.componentInstance as any, api, root: fixture.nativeElement as HTMLElement };
}

describe('onglet Listes standard', () => {
  it('montre les postes standard et personnalisés, avec les indispensables cochés', async () => {
    const { root } = await setup();
    expect(root.querySelectorAll('ul[aria-label="Postes standard"] li').length).toBe(3);
    expect(root.querySelectorAll('ul[aria-label="Postes personnalisés"] li').length).toBe(1);
    const checked = [...root.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].map((i) => i.checked);
    expect(checked).toEqual([true, false, false]);
    expect(root.textContent).toContain('Enregistrer pour tout le site');
  });

  it('ajoute un poste indispensable et l’enregistre dans le bon ordre', async () => {
    const { c, api, fixture } = await setup();
    c.newLabel.set('Frais de garde');
    c.add();
    c.toggle('std:fraisDeGarde', true);
    c.toggle('cc_1', true);
    fixture.detectChanges();
    expect(c.changed()).toBe(true);
    c.save(new Event('submit'));
    await flush();
    expect(api.setParameter.mock.calls.map((x: any[]) => x[0])).toEqual([POSTES_PARAMETER, INDISPENSABLES_PARAMETER]);
    expect(api.setParameter.mock.calls[1][1].value).toEqual(['std:logement', 'std:fraisDeGarde', 'cc_1']);
    expect(c.changed()).toBe(false);
  });

  it('retire un poste, renomme, refuse un libellé vide', async () => {
    const { c, api } = await setup();
    c.remove(1);
    expect(c.essentials()).toEqual([]);
    expect(c.removedInUse().length).toBe(1);
    c.rename(0, ' ');
    c.save(new Event('submit'));
    expect(c.error()).toContain('libellé');
    c.rename(0, 'Revenus');
    c.save(new Event('submit'));
    await flush();
    expect(api.setParameter.mock.calls.map((x: any[]) => x[0])).toEqual([INDISPENSABLES_PARAMETER, POSTES_PARAMETER]);
    expect(c.typesText(['famille', 'individuel', 'autre'])).toBe('Famille, Individuel, autre');
  });

  it('reprend les listes d’origine, postes d’abord', async () => {
    const { c, api } = await setup({ origin: 'administration' });
    expect(c.adjusted()).toBe(true);
    c.reset();
    await flush();
    expect(api.resetParameter.mock.calls.map((x: any[]) => x[0])).toEqual([POSTES_PARAMETER, INDISPENSABLES_PARAMETER]);
  });
});

describe('bouton Enregistrer des Listes standard', () => {
  it('reste visible et dit quand il n’y a rien à enregistrer', async () => {
    const { c, root, fixture, api } = await setup();
    expect([...root.querySelectorAll('button')].some((b) => b.textContent?.includes('Enregistrer pour tout le site'))).toBe(true);
    c.save(new Event('submit'));
    fixture.detectChanges();
    expect(api.setParameter).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Aucun changement');
  });
});
