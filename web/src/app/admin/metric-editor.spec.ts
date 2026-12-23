import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api, ApiError, RecetteContext } from '../core/api.service';
import { MetricEditor } from './metric-editor';

const definition = (formula = 'revenus - charges', revision = 2, origin = 'administration') => ({
  key: 'cycle.solde', label: 'Solde du cycle', unit: 'EUR', decimals: 2, group: 'Cycle', module: 'bpm', description: 'Ce qui reste.',
  formula, defaultFormula: 'revenus', references: ['revenus', 'charges'],
  parameter: { key: 'metric.cycle.solde', revision, origin, updatedAt: '2026-12-01', history: [{ revision: 1, at: '2026-12-01', note: 'Essai', previous: 'revenus', value: 'revenus - charges' }] },
});
const catalogue = {
  metrics: [], functions: ['siInconnu'],
  references: [
    { name: 'revenus', type: 'variable', label: 'Revenus', unit: 'EUR', module: 'bpm', description: null },
    { name: 'cycle.solde', type: 'metric', label: 'Solde du cycle', unit: 'EUR', module: 'bpm', description: null },
  ],
};

async function ouvrir(api: Record<string, unknown> = {}, userId: string | null = 'usr_1') {
  const mock = {
    metric: vi.fn(async () => definition()),
    metricCatalog: vi.fn(async () => catalogue),
    metricPeriods: vi.fn(async () => ({ periods: [{ key: '2026-12', label: 'Décembre', status: 'current' }, { key: '2026-11', label: 'Novembre', status: 'closed' }] })),
    previewMetric: vi.fn(),
    setParameter: vi.fn(async () => ({ parameter: { revision: 3 } })),
    resetParameter: vi.fn(async () => ({ parameter: { revision: 4 } })),
    ...api,
  };
  TestBed.configureTestingModule({
    imports: [MetricEditor],
    providers: [provideRouter([]), { provide: Api, useValue: mock }, { provide: RecetteContext, useValue: { userId: signal(userId) } }],
  });
  const fixture = TestBed.createComponent(MetricEditor);
  fixture.componentRef.setInput('key', 'cycle.solde');
  const relire = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
  };
  await relire();
  const root = fixture.nativeElement as HTMLElement;
  return { editeur: fixture.componentInstance as any, root, relire, api: mock, zone: () => root.querySelector('textarea')! };
}
const bouton = (root: HTMLElement, texte: string) => [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === texte)!;

describe('éditeur d’une formule', () => {
  it('montre la définition, son historique et les périodes de l’aperçu', async () => {
    const p = await ouvrir();
    expect(p.zone().value).toBe('revenus - charges');
    expect(p.root.querySelectorAll('.adm-history li')).toHaveLength(1);
    expect([...p.root.querySelectorAll('select option')].map((o) => o.textContent?.trim()).slice(1)).toEqual(['Décembre (en cours)', 'Novembre (close)']);
    // Une formule ne peut pas se citer elle-même.
    expect(bouton(p.root, 'cycle.solde').disabled).toBe(true);
    expect(bouton(p.root, 'Enregistrer').disabled).toBe(true);
  });

  it('insère au curseur et entoure la sélection d’une fonction', async () => {
    const p = await ouvrir();
    p.zone().setSelectionRange(0, 7);
    p.editeur.insert('siInconnu(', ')');
    expect(p.zone().value).toBe('siInconnu(revenus) - charges');
    p.zone().setSelectionRange(p.zone().value.length, p.zone().value.length);
    bouton(p.root, '+').click();
    expect(p.editeur.formula()).toBe('siInconnu(revenus) - charges + ');
  });

  it('enregistre avec la révision lue, puis relit la définition', async () => {
    const metric = vi.fn().mockResolvedValueOnce(definition()).mockResolvedValue(definition('revenus', 3));
    const p = await ouvrir({ metric });
    p.editeur.onInput(' revenus ');
    p.editeur.note.set(' Plus simple ');
    await p.editeur.save();
    await p.relire();
    expect(p.api.setParameter).toHaveBeenCalledWith('metric.cycle.solde', { value: 'revenus', expectedRevision: 2, note: 'Plus simple' });
    expect(p.root.querySelector('.cfg-success')?.textContent).toContain('Formule enregistrée (révision 3).');
    expect(p.editeur.dirty()).toBe(false);
    await p.editeur.reset();
    expect(p.api.resetParameter).toHaveBeenCalledWith('metric.cycle.solde', 3);
    expect(p.editeur.saved()).toBe('Formule par défaut rétablie (révision 4).');
  });

  it('une formule refusée nomme la référence en cause et efface l’aperçu', async () => {
    const refus = new ApiError(400, { code: 'FORMULA_INVALID', action: null, message: 'Référence inconnue.', details: { reference: 'revenuz' } });
    const p = await ouvrir({ previewMetric: vi.fn().mockRejectedValue(refus), setParameter: vi.fn().mockRejectedValue(refus), resetParameter: vi.fn().mockRejectedValue(refus) });
    p.editeur.onInput('revenuz');
    p.editeur.periodKey.set('2026-11');
    await p.editeur.preview();
    await p.relire();
    expect(p.api.previewMetric).toHaveBeenCalledWith('cycle.solde', { formula: 'revenuz', periodKey: '2026-11' });
    expect(p.root.querySelector('.cfg-error')?.textContent).toContain('revenuz');
    await p.editeur.save();
    await p.editeur.reset();
    expect(p.editeur.saved()).toBeNull();
    expect(p.editeur.busy()).toBe(false);
    expect(p.editeur.formula()).toBe('revenuz');
  });

  it('un conflit relit la version actuelle sans perdre la saisie', async () => {
    const metric = vi.fn().mockResolvedValueOnce(definition()).mockResolvedValue(definition('revenus * 2', 6));
    const p = await ouvrir({ metric, setParameter: vi.fn().mockRejectedValue(new ApiError(409, { code: 'STALE_VERSION', action: null, message: 'Version dépassée.' })) });
    p.editeur.onInput('revenus');
    await p.editeur.save();
    await p.relire();
    bouton(p.root, 'Relire la version actuelle').click();
    await p.relire();
    expect(p.editeur.formulaError()).toBeNull();
    expect(p.editeur.formula()).toBe('revenus');
    expect(p.editeur.def().parameter.revision).toBe(6);
  });

  it('sans personne choisie, aucun aperçu ne part ; une formule illisible le dit', async () => {
    const p = await ouvrir({ metric: vi.fn().mockRejectedValue(new ApiError(404, { code: 'NOT_FOUND', action: null, message: 'Chiffre inconnu.' })) }, null);
    await p.editeur.preview();
    await p.editeur.save();
    await p.editeur.reset();
    expect(p.api.metricPeriods).not.toHaveBeenCalled();
    expect(p.api.previewMetric).not.toHaveBeenCalled();
    expect(p.api.setParameter).not.toHaveBeenCalled();
    expect(p.root.querySelector('[role="alert"]')?.textContent).toContain('Chiffre inconnu.');
  });
});
