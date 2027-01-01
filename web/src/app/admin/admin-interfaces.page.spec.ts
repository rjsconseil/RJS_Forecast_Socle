import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Api, ApiError } from '../core/api.service';
import { ChubInterfaceService, Jambe2InterfaceService } from '../core/chub-interface';
import { AdminInterfacesPage } from './admin-interfaces.page';

const interfaces = [
  { id: 1, code: 'bpm-astra', label: 'BPM-Astra', role: 'standard', basePath: '/bpm-astra', description: 'Standard' },
  { id: 3, code: 'famille', label: 'Budget Famille', role: 'specifique', basePath: '/famille', description: 'Foyer' },
];
const parametre = (key: string, extra = {}) => ({ key, label: key, description: null, module: 'administration', group: 'CHUB', type: 'boolean', scope: 'global', unit: null, value: false, defaultValue: false, origin: 'défaut du code', revision: 0, updatedAt: null, history: [], ...extra });

async function ouvrir(api: Record<string, unknown> = {}, active = 1, { jambe2 = false, repond = true } = {}) {
  const chub = { interfaces: signal(interfaces), interfaceId: signal(active), defaultInterfaceId: signal(1), loaded: signal(repond), origin: signal(active === 1 ? 'défaut du code' : 'base'), load: vi.fn(async () => null) };
  const mock = {
    adminParameter: vi.fn(async (cle: string) => parametre(cle, cle === 'chub.interfaceActive' ? { type: 'integer', revision: 4 } : {})),
    activerInterface: vi.fn(async (id: number) => { chub.interfaceId.set(id); chub.origin.set('base'); return {}; }),
    reinitialiserInterface: vi.fn(async () => { chub.interfaceId.set(1); chub.origin.set('défaut du code'); return {}; }),
    setParameter: vi.fn(async () => ({})), resetParameter: vi.fn(async () => ({})),
    ...api,
  };
  TestBed.configureTestingModule({ imports: [AdminInterfacesPage], providers: [provideRouter([]), { provide: Api, useValue: mock }, { provide: jambe2 ? Jambe2InterfaceService : ChubInterfaceService, useValue: chub }, ...(jambe2 ? [{ provide: ActivatedRoute, useValue: { snapshot: { data: { jambe2 } } } }] : [])] });
  const fixture = TestBed.createComponent(AdminInterfacesPage);
  const relire = async () => { fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r)); fixture.detectChanges(); };
  await relire();
  const root = fixture.nativeElement as HTMLElement;
  const cliquer = async (texte: string, dans: Element = root) => { [...dans.querySelectorAll('button')].find((b) => b.textContent?.includes(texte))!.click(); await relire(); };
  return { root, api: mock, chub, relire, cliquer, carte: (code: string) => root.querySelector(`[data-interface="${code}"]`)! };
}

describe('Interfaces Forecast', () => {
  it('ouvre une autre interface, puis revient à la standard', async () => {
    const p = await ouvrir();
    expect(p.carte('bpm-astra').classList).toContain('est-active');
    await p.cliquer('Ouvrir celle-ci', p.carte('famille'));
    expect(p.api.activerInterface).toHaveBeenCalledWith(3, 4, undefined);
    expect(p.carte('famille').classList).toContain('est-active');
    expect(p.root.textContent).toContain('RJS Forecast ouvre maintenant Budget Famille.');
    await p.cliquer('Revenir à l’interface standard');
    expect(p.api.reinitialiserInterface).toHaveBeenCalledWith(4, undefined);
    expect(p.carte('bpm-astra').classList).toContain('est-active');
  });

  it('règle l’accès aux autres interfaces', async () => {
    const p = await ouvrir();
    p.root.querySelector<HTMLInputElement>('[data-setting="chub.verrouillerInterfacesInactives"] [role="switch"]')!.click();
    await p.relire();
    await p.cliquer('Enregistrer');
    expect(p.api.setParameter).toHaveBeenCalledWith('chub.verrouillerInterfacesInactives', { value: true, note: undefined, expectedRevision: 0 }, undefined);
  });

  it('règle la Jambe 2 dans sa base, avec les mêmes gestes', async () => {
    const p = await ouvrir({}, 1, { jambe2: true });
    expect(p.root.querySelector('h1, h2')?.textContent).toContain('Forecast_Jambe_2');
    expect(p.root.querySelector('[data-setting="chub.exposerVuesMiddleware"]')).toBeNull();
    await p.cliquer('Ouvrir celle-ci', p.carte('famille'));
    expect(p.api.activerInterface).toHaveBeenCalledWith(3, 4, 'jambe2');
    expect(p.root.textContent).toContain('Forecast_Jambe_2 ouvre maintenant Budget Famille.');
    await p.cliquer('Revenir à l’interface standard');
    expect(p.api.reinitialiserInterface).toHaveBeenCalledWith(4, 'jambe2');
  });

  it('ne propose aucun réglage quand la Jambe 2 est arrêtée', async () => {
    const p = await ouvrir({}, 1, { jambe2: true, repond: false });
    expect(p.api.adminParameter).not.toHaveBeenCalled();
    expect(p.root.querySelector('[data-setting]')).toBeNull();
  });

  it('dit pourquoi un choix est refusé, et ne change rien', async () => {
    const p = await ouvrir({ activerInterface: vi.fn().mockRejectedValue(new ApiError(409, { code: 'STALE_VERSION', action: null, message: 'Modifié entre-temps.' })) }, 3);
    await p.cliquer('Ouvrir celle-ci', p.carte('bpm-astra'));
    expect(p.root.textContent).toContain('Modifié entre-temps.');
    expect(p.carte('famille').classList).toContain('est-active');
  });
});
