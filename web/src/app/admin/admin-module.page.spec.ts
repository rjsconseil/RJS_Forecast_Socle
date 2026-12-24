import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api, ApiError, RecetteContext, UserDirectory } from '../core/api.service';
import { AdminPage } from './admin';
import { AdminModulePage } from './admin-module.page';
import { adresseDuModule } from './adresse-module';
import { lireSaisie, valeurEnClair, type ReglageMontre } from './reglage-guide.component';

const base = { module: 'financement', group: 'Financement', scope: 'global', unit: null, min: null, max: null, updatedAt: null, description: 'Aide' };
const mode = { ...base, key: 'financement.overrunBillingMode', label: 'Dépassement accordé', type: 'text', choices: ['cycle', 'none'], choiceLabels: { cycle: 'En fin de cycle', none: 'Tout de suite' } };
const zero = { ...base, key: 'financement.allowZeroAllocation', label: 'Enveloppe à 0 €', type: 'boolean' };
const duModule = (d: object, value: unknown, extra = {}) => ({ ...d, value, defaultValue: value, origin: 'défaut du code', revision: 0, history: [], ...extra });
const pour = (d: object, value: unknown, extra = {}) => ({ ...d, value, defaultValue: value, valeurDuModule: 'cycle', origin: 'profil livré', revision: 1, note: null, historique: [], ...extra });
const application = (appId: string, libelle: string, parametres: object[]) => ({ appId, libelle, signature: 'sig:app:' + appId, niveau: 3, actif: true, groupes: [], parametres });
const financement = (famille = {}) => ({
  module: { id: 'financement', label: 'Financement', level: 2, levelLabel: 'Middleware', dependsOn: ['users'], kinds: ['envelope'], parameters: 2, variables: 0, metrics: 0, roleLabel: 'Transverse' },
  parametres: [duModule(mode, 'cycle'), duModule(zero, false)],
  ailleurs: [{ page: 'calculs', label: 'Calculs de base', nombre: 3 }],
  application: null,
  applications: [application('bpm', 'BPM', [pour(mode, 'cycle')]), application('famille', 'Budget Famille', [pour(mode, 'none', famille)])],
});

async function ouvrir(api: Record<string, unknown> = {}, module = 'Financement') {
  const mock = {
    adminModule: vi.fn(async () => financement()),
    setParameter: vi.fn(async () => ({})), resetParameter: vi.fn(async () => ({})),
    setAppParameter: vi.fn(async () => ({})), resetAppParameter: vi.fn(async () => ({})),
    ...api,
  };
  TestBed.configureTestingModule({ imports: [AdminModulePage], providers: [provideRouter([]), { provide: Api, useValue: mock }] });
  const fixture = TestBed.createComponent(AdminModulePage);
  fixture.componentRef.setInput('module', module);
  const relire = async () => { fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r)); fixture.detectChanges(); };
  await relire();
  const root = fixture.nativeElement as HTMLElement;
  const carte = (cle: string, app?: string) => root.querySelector<HTMLElement>(`${app ? `[data-application="${app}"]` : '[aria-labelledby="mod-params"]'} [data-setting="${cle}"]`)!;
  const cliquer = async (dans: HTMLElement, texte: string) => { [...dans.querySelectorAll('button')].find((b) => b.textContent?.includes(texte))!.click(); await relire(); };
  return { root, api: mock, relire, carte, cliquer };
}

describe('page de configuration d’un module', () => {
  it('chaque module a son adresse', () => {
    expect(['financement', 'object-management', 'bpm'].map(adresseDuModule)).toEqual(['/admin/Financement', '/admin/ObjectManagement', '/admin/Bpm']);
  });

  it('montre les réglages du module, puis ceux de chaque application', async () => {
    const p = await ouvrir();
    expect(p.api.adminModule).toHaveBeenCalledWith('Financement');
    expect(p.root.querySelectorAll('[data-application]')).toHaveLength(2);
    expect(p.carte(mode.key, 'famille').querySelector<HTMLInputElement>('input:checked')!.value).toBe('none');
    expect(p.carte(mode.key, 'famille').textContent).toContain('En fin de cycle');
    expect(p.carte(zero.key).querySelector('[role="switch"]')).toBeTruthy();
    expect(p.root.querySelector('.mod-ailleurs a')!.getAttribute('href')).toBe('/reglages/calculs');
    expect(p.carte(mode.key).querySelector('form')).toBeNull();
  });

  it('règle le module et une application, chacun avec sa révision', async () => {
    const p = await ouvrir();
    p.carte(zero.key).querySelector<HTMLInputElement>('[role="switch"]')!.click();
    await p.relire();
    await p.cliquer(p.carte(zero.key), 'Enregistrer');
    expect(p.api.setParameter).toHaveBeenCalledWith(zero.key, { value: true, note: undefined, expectedRevision: 0 });

    p.carte(mode.key, 'famille').querySelector<HTMLInputElement>('input[value="cycle"]')!.click();
    await p.relire();
    const note = p.carte(mode.key, 'famille').querySelector<HTMLInputElement>('form input')!;
    note.value = 'Essai'; note.dispatchEvent(new Event('input'));
    await p.cliquer(p.carte(mode.key, 'famille'), 'Enregistrer');
    expect(p.api.setAppParameter).toHaveBeenCalledWith('financement', 'famille', mode.key, { value: 'cycle', note: 'Essai', expectedRevision: 1 });
    expect(p.root.textContent).toContain('enregistré pour Budget Famille');
  });

  it('rétablit la valeur livrée d’une application et montre ses changements', async () => {
    const regle = { value: 'cycle', defaultValue: 'none', origin: 'application', revision: 2, historique: [{ revision: 2, value: 'cycle', previous: 'none', at: '2026-12-24T10:00:00.000Z', note: 'Essai', by: null, isDefault: false }] };
    const p = await ouvrir({ adminModule: vi.fn(async () => financement(regle)) });
    expect(p.carte(mode.key, 'famille').textContent).toContain('Réglé pour elle');
    expect(p.carte(mode.key, 'famille').querySelector('.adm-history li')!.textContent).toContain('Tout de suite → En fin de cycle');
    await p.cliquer(p.carte(mode.key, 'famille'), 'Revenir à la valeur livrée');
    expect(p.api.resetAppParameter).toHaveBeenCalledWith('financement', 'famille', mode.key, 2);
  });

  it('un refus s’affiche sur la carte concernée, un conflit propose de relire', async () => {
    const p = await ouvrir({ setAppParameter: vi.fn().mockRejectedValue(new ApiError(409, { code: 'STALE_VERSION', action: null, message: 'Modifié entre-temps.' })) });
    p.carte(mode.key, 'bpm').querySelector<HTMLInputElement>('input[value="none"]')!.click();
    await p.relire();
    await p.cliquer(p.carte(mode.key, 'bpm'), 'Enregistrer');
    expect(p.carte(mode.key, 'bpm').querySelector('[role="alert"]')!.textContent).toContain('Modifié entre-temps.');
    expect(p.carte(mode.key, 'famille').querySelector('[role="alert"]')).toBeNull();
    await p.cliquer(p.carte(mode.key, 'bpm'), 'Relire');
    expect(p.api.adminModule).toHaveBeenCalledTimes(2);
    expect(p.root.querySelector('[role="alert"]')).toBeNull();
  });

  it('une application montre sa signature et les modules qu’elle appelle ; un module inconnu le dit', async () => {
    const page = { ...financement(), applications: [], parametres: [], application: { ...application('bpm', 'BPM', []), services: [{ id: 'financement', label: 'Financement', reglages: 6 }, { id: 'budget', label: 'Budget', reglages: 0 }] } };
    const p = await ouvrir({ adminModule: vi.fn(async () => page) }, 'Bpm');
    expect(p.root.textContent).toContain('sig:app:bpm');
    expect([...p.root.querySelectorAll('.mod-liens a')].map((a) => a.getAttribute('href'))).toEqual(['/admin/Financement', '/admin/Budget']);
    TestBed.resetTestingModule();
    const q = await ouvrir({ adminModule: vi.fn().mockRejectedValue(new ApiError(404, { code: 'NOT_FOUND', action: null, message: 'Aucun module ne porte ce nom.' })) }, 'Rien');
    expect(q.root.querySelector('[role="alert"]')!.textContent).toContain('Aucun module');
  });

  it('lit et écrit chaque type de valeur', () => {
    const r = (type: string, extra = {}) => ({ ...duModule(base, 0), type, key: 'k', label: 'K', ...extra }) as unknown as ReglageMontre;
    expect(lireSaisie(r('integer', { min: 1, max: 5 }), '3')).toEqual({ value: 3 });
    expect(lireSaisie(r('number'), '2,5')).toEqual({ value: 2.5 });
    expect(lireSaisie(r('list'), '[1]')).toEqual({ value: [1] });
    expect(lireSaisie(r('object'), '{"a":1}')).toEqual({ value: { a: 1 } });
    for (const [type, saisie] of [['integer', '9'], ['integer', '2,5'], ['number', ''], ['list', '{}'], ['object', '[]'], ['object', '{'], ['text', ' ']]) {
      expect('erreur' in lireSaisie(r(type, { min: 1, max: 5 }), saisie), `${type} « ${saisie} »`).toBe(true);
    }
    expect([null, true, [1, 2], { a: 1 }, 2.5, 'x'].map((v) => valeurEnClair({ unit: null }, v))).toEqual(['—', 'Oui', '2 éléments', '1 réglage', '2,5', 'x']);
  });
});

describe('administration', () => {
  it('chaque module du tableau mène à sa page, et le bandeau aux interfaces', async () => {
    const modules = [0, 1, 2, 3].map((level) => ({ ...financement().module, id: ['users', 'core', 'object-management', 'famille'][level], label: 'M' + level, level }));
    const mock = { adminModules: async () => modules, adminParameters: async () => [], journal: async () => [], recentErrors: async () => [] };
    TestBed.configureTestingModule({ imports: [AdminPage], providers: [provideRouter([]), { provide: Api, useValue: mock }, { provide: UserDirectory, useValue: { users: signal([]) } }, { provide: RecetteContext, useValue: { userId: signal(null) } }] });
    const fixture = TestBed.createComponent(AdminPage);
    fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r)); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect([...root.querySelectorAll('tbody a')].map((a) => a.getAttribute('href'))).toEqual(['/admin/Users', '/admin/Core', '/admin/ObjectManagement', '/admin/Famille']);
    expect([...root.querySelectorAll('a')].find((a) => a.textContent?.includes('Interfaces Forecast'))!.getAttribute('href')).toBe('/admin/interfaces');
  });
});
