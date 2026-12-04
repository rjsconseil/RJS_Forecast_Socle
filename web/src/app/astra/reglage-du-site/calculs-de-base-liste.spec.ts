import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../core/api.service';
import { FigureLabels } from '../../core/figure-labels';
import { CalculDeBase } from '../../core/models';
import { CalculsDeBaseList, familles, occurrencesText, sansAccents } from './calculs-de-base';
import { REGLAGE_DU_SITE_ONGLETS } from '../../platform/reglage-du-site';
import { ASTRA_APPLICATION } from '../astra.application';

const evaluation = { key: 'k', label: 'k', status: 'ok', value: 3000, unit: 'eur', decimals: 2, description: null, module: 'bpm', unavailableReason: null, explanation: '', formula: 'x', inputs: [], period: null,
  parameter: { key: 'metric.k', revision: 0, origin: 'défaut du code', updatedAt: null, isDefault: true } };
const chiffre = (key: string, label: string, group: string | null, source: 'donnees' | 'chiffres', repris: boolean, usages = 1) => ({
  key, label, defaultLabel: label, unit: 'eur', decimals: 2, group, module: 'bpm', description: null, formula: 'x', defaultFormula: 'x', references: [],
  parameter: { key: 'metric.' + key, revision: 0, origin: 'défaut du code', updatedAt: null, history: [] },
  usages: Array.from({ length: usages }, (_, i) => ({ page: '/bpm-astra/bilans', label: 'Ligne ' + i })), reusedBy: [],
  labelParameter: { key: 'metric-label.' + key, revision: 0, origin: 'défaut du code', updatedAt: null },
  evaluation, source, repris, occurrences: usages,
}) as unknown as CalculDeBase;

const LISTE = [
  chiffre('bpm.revenus', 'Reçu', 'Période', 'donnees', true, 2),
  chiffre('bpm.resultatPeriode', 'Résultat de la période', 'Période', 'chiffres', false),
  chiffre('patrimoine.stock', 'Épargne disponible', 'Patrimoine', 'donnees', false, 0),
  chiffre('autre.x', 'Divers', null, 'donnees', false),
];
const flush = () => new Promise((r) => setTimeout(r, 0));

async function setup(fail = false) {
  const api = {
    calculsDeBase: vi.fn(async () => { if (fail) throw new Error('hors ligne'); return { period: { key: '2026-11', label: 'Novembre 2026' }, calculs: LISTE, functions: [], references: [] }; }),
    metricPeriods: vi.fn(async () => ({ periods: [{ key: '2026-10', label: 'Octobre 2026' }, { key: '2026-11', label: 'Novembre 2026' }] })),
  };
  TestBed.configureTestingModule({
    imports: [CalculsDeBaseList],
    providers: [provideRouter([]), { provide: Api, useValue: api }, { provide: FigureLabels, useValue: { refresh: vi.fn(async () => undefined) } }],
  });
  const fixture = TestBed.createComponent(CalculsDeBaseList);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  return { fixture, api, root: fixture.nativeElement as HTMLElement };
}

describe('onglet Calculs de base : tous les calculs', () => {
  it('n’a plus d’onglet Chiffres clés à part : son adresse mène aux calculs de base', () => {
    expect(REGLAGE_DU_SITE_ONGLETS.some((o) => o.slug === 'chiffres')).toBe(false);
    expect(ASTRA_APPLICATION.routes.find((r) => r.path === 'bpm-astra/reglage-du-site/chiffres')?.redirectTo).toBe('bpm-astra/reglage-du-site/calculs');
  });

  it('compte les occurrences en toutes lettres', () => {
    expect(occurrencesText(0)).toBe('Aucune occurrence');
    expect(occurrencesText(1)).toBe('1 occurrence');
    expect(occurrencesText(4)).toBe('4 occurrences');
  });

  it('range les chiffres par famille, filtre par source et cherche sans accents', () => {
    expect(sansAccents('Épargne Reçue')).toBe('epargne recue');
    expect(familles(LISTE, '', 'tous').map((g) => [g.famille, g.calculs.length])).toEqual([['Période', 2], ['Patrimoine', 1], ['Autres calculs', 1]]);
    expect(familles(LISTE, '', 'chiffres').flatMap((g) => g.calculs.map((c) => c.key))).toEqual(['bpm.resultatPeriode']);
    expect(familles(LISTE, '', 'donnees').flatMap((g) => g.calculs.map((c) => c.key))).toEqual(['bpm.revenus', 'patrimoine.stock', 'autre.x']);
    expect(familles(LISTE, '', 'repris').flatMap((g) => g.calculs.map((c) => c.key))).toEqual(['bpm.revenus']);
    expect(familles(LISTE, 'epargne', 'tous').flatMap((g) => g.calculs.map((c) => c.key))).toEqual(['patrimoine.stock']);
    expect(familles(LISTE, 'patrimoine', 'tous')[0].famille).toBe('Patrimoine');
  });

  it('affiche chaque calcul avec sa source, ses occurrences repliées, ses familles et la période en cours', async () => {
    const { root, api } = await setup();
    expect(api.calculsDeBase).toHaveBeenCalledWith(undefined);
    expect(root.querySelectorAll('astra-calcul-de-base').length).toBe(4);
    expect([...root.querySelectorAll('h3.astra-param-famille')].map((h) => h.textContent?.trim())).toEqual(['Période', 'Patrimoine', 'Autres calculs']);
    const tags = [...root.querySelectorAll('.astra-calcul-tags')].map((t) => t.textContent?.replace(/\s+/g, ' ').trim());
    expect(tags[0]).toContain('Source : données saisies');
        expect(tags[1]).toContain('Source : autres calculs');
    expect(root.textContent).toContain('Affiché sur aucune page');
    const where = [...root.querySelectorAll('details.astra-calcul-where')];
    expect(where.every((d) => !(d as HTMLDetailsElement).open)).toBe(true);
    expect(where[0].querySelector('summary')?.textContent).toContain('2 occurrences');
    expect(where[2].querySelector('summary')?.textContent).toContain('Aucune occurrence');
    expect((root.querySelector('#calculs-periode') as HTMLSelectElement).value).toBe('2026-11');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('4 sur 4 calculs');
  });

  it('filtre la liste à la recherche et au choix de la source, et relit à la période choisie', async () => {
    const { fixture, root, api } = await setup();
    const search = root.querySelector('#calculs-recherche') as HTMLInputElement;
    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('astra-calcul-de-base').length).toBe(0);
    expect(root.textContent).toContain('Aucun calcul ne correspond');
    search.value = '';
    search.dispatchEvent(new Event('input'));
    const filtre = root.querySelector('#calculs-filtre') as HTMLSelectElement;
    filtre.value = 'repris';
    filtre.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(root.querySelectorAll('astra-calcul-de-base').length).toBe(1);
    const periode = root.querySelector('#calculs-periode') as HTMLSelectElement;
    periode.value = '2026-10';
    periode.dispatchEvent(new Event('change'));
    await flush();
    expect(api.calculsDeBase).toHaveBeenLastCalledWith('2026-10');
  });

  it('dit clairement quand les chiffres ne peuvent pas être lus', async () => {
    const { root } = await setup(true);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Les calculs n’ont pas pu être lus');
  });
});

describe('onglet Calculs de base : calculs du serveur', () => {
  const serveur = (key: string, sorte: 'formule' | 'agregat') => ({
    ...(chiffre(key, sorte === 'formule' ? 'Marge' : 'Montant ouvert', 'Calculs du serveur · Budget', 'donnees', false, 1) as unknown as Record<string, unknown>),
    sorte, champs: ['marginCents'], labelParameter: null,
    formula: sorte === 'formule' ? 'plafond - paye - aPayer' : 'si(estOuvert, montantPrevu, 0)',
    ...(sorte === 'agregat' ? { regle: 'Somme des montants prévus des lignes en retard, du jour ou à venir.' } : {}),
    parameter: { key: 'calcul.' + key, revision: 0, origin: 'défaut du code', updatedAt: null, history: [] },
    usages: [{ page: 'Plafonds', label: 'Marge' }],
  }) as unknown as CalculDeBase;

  it('montre la formule réglable d’un calcul et celle, par ligne, d’un agrégat avec sa règle d’origine, sans renommage', async () => {
    LISTE.push(serveur('budget.marge', 'formule'), serveur('budget.ouvert', 'agregat'));
    try {
      const { root } = await setup();
      const cards = [...root.querySelectorAll('astra-calcul-de-base')].slice(-2);
      expect(cards[0].textContent).toContain('Calculé ligne à ligne par le serveur');
      expect(cards[0].querySelector('.astra-calcul-edit')).not.toBeNull();
      expect(cards[0].querySelector('.astra-calcul-rename')).toBeNull();
      expect(cards[1].querySelector('.astra-calcul-regle')?.textContent).toContain('en retard, du jour ou à venir');
      expect(cards[1].textContent).toContain('Somme sur les lignes');
      expect(cards[1].querySelector('.astra-calcul-edit')?.textContent).toContain('calculée sur chaque ligne lue');
      // Un écran nommé n'a pas de lien : son nom suffit.
      expect(cards[0].querySelector('.astra-calcul-where a')).toBeNull();
      expect(cards[0].textContent).toContain('Plafonds');
    } finally {
      LISTE.splice(-2, 2);
    }
  });

  it('laisse choisir la source des lignes d’un agrégat parmi les formes qui lisent le même objet', async () => {
    const agr = {
      ...(serveur('patrimoine.verseDesCyclesClos', 'agregat') as unknown as Record<string, unknown>),
      ligne: { cle: 'bilan.verse', label: 'Résultat versé par le cycle clos', objet: 'bilan de cycle' },
      sources: [
        { cle: 'bilan.verse', label: 'Résultat versé par le cycle clos', references: ['montant'] },
        { cle: 'bilan.projets', label: 'Dépenses des projets financés par le cycle', references: ['montant'] },
      ],
      sourceParameter: { key: 'calcul-source.patrimoine.verseDesCyclesClos', revision: 0, origin: 'défaut du code', updatedAt: null, value: 'bilan.verse', defaultValue: 'bilan.verse' },
    } as unknown as CalculDeBase;
    const seule = { ...(serveur('projets.heuresPassees', 'agregat') as unknown as Record<string, unknown>), references: ['heures'],
      ligne: { cle: 'tempsDeTache', label: 'Temps passé sur une tâche', objet: 'tâche' }, sources: [], sourceParameter: null } as unknown as CalculDeBase;
    LISTE.push(agr, seule);
    try {
      const { root, api, fixture } = await setup();
      const setParameter = vi.fn(async () => ({}));
      (api as unknown as Record<string, unknown>)['setParameter'] = setParameter;
      const [carte, carteSeule] = [...root.querySelectorAll('astra-calcul-de-base')].slice(-2);
      const select = carte.querySelector('select') as HTMLSelectElement;
      expect([...select.options].map((o) => o.value)).toEqual(['bilan.verse', 'bilan.projets']);
      expect(carte.textContent).toContain('« bilan de cycle »');
      const bouton = carte.querySelector('form.astra-calcul-rename button[type=submit]') as HTMLButtonElement;
      expect(bouton.disabled).toBe(true);
      select.value = 'bilan.projets';
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      expect(bouton.disabled).toBe(false);
      (carte.querySelector('form.astra-calcul-rename') as HTMLFormElement).dispatchEvent(new Event('submit'));
      await flush();
      expect(setParameter).toHaveBeenCalledWith('calcul-source.patrimoine.verseDesCyclesClos', { value: 'bilan.projets', expectedRevision: 0 });
      // Une seule source possible : elle est dite, sans choix.
      expect(carteSeule.querySelector('select')).toBeNull();
      expect(carteSeule.textContent).toContain('Source des lignes : Temps passé sur une tâche (heures)');
    } finally {
      LISTE.splice(-2, 2);
    }
  });
});
