import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RecetteContext } from '../core/api.service';
import { NavigationSystem } from '../navigation/navigation.service';
import { Journey } from './journey';
import { PageObjectLabels } from './plan-context';
import { PinnedPages, ShellPreferences } from './shell-preferences';
import { CommandPalette, SHELL_SHORTCUTS } from './command-palette';

describe('CommandPalette', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CommandPalette],
      providers: [
        provideRouter([]),
        { provide: RecetteContext, useValue: { userId: signal<string | null>('u1'), connected: signal(true) } },
        { provide: NavigationSystem, useValue: { configuration: signal({ version: 1, scopes: {} }), labelFor: (_id: string, fallback: string) => fallback } },
        { provide: Journey, useValue: { steps: signal([]), current: signal(-1) } },
        { provide: PageObjectLabels, useValue: { label: signal<string | null>(null) } },
        { provide: PinnedPages, useValue: { items: signal([]), isPinned: () => false, toggle: vi.fn() } },
        { provide: ShellPreferences, useValue: { singleKeys: signal(true), density: signal('comfortable'), setSingleKeys: vi.fn(), setDensity: vi.fn() } },
      ],
    });
  });

  it('expose les raccourcis clavier du cadre', () => {
    expect(SHELL_SHORTCUTS.length).toBeGreaterThanOrEqual(10);
  });

  it('filtre et bascule entre recherche et aide clavier', () => {
    const fixture = TestBed.createComponent(CommandPalette);
    const comp = fixture.componentInstance as any;
    fixture.detectChanges();

    expect(comp.opened()).toBe(false);
    comp.search('budget');
    expect(comp.text()).toBe('budget');
    expect(comp.active()).toBe(0);

    comp.mode.set('help');
    expect(comp.mode()).toBe('help');
    comp.closed();
    expect(comp.opened()).toBe(false);
  });
});

describe('CommandPalette · avec le vrai plan du site', () => {
  beforeAll(() => { Element.prototype.scrollIntoView = () => undefined; });
  async function ouvrir() {
    localStorage.clear(); sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] });
    const router = TestBed.inject(Router);
    TestBed.inject(RecetteContext).select('usr_1');
    await router.navigateByUrl('/mon-projet-de-vie/mouvements?period=2026-11');
    const fixture = TestBed.createComponent(CommandPalette);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    fixture.componentInstance.open();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const options = () => [...root.querySelectorAll<HTMLElement>('[role=option]')];
    const actif = () => options().findIndex((o) => o.classList.contains('is-active'));
    const touche = async (key: string, init: KeyboardEventInit = {}) => {
      root.querySelector('dialog')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
      await fixture.whenStable();
    };
    const chercher = async (texte: string) => {
      const champ = root.querySelector('input')!;
      champ.value = texte;
      champ.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    return { fixture, router, root, options, actif, touche, chercher };
  }

  it('se parcourt au clavier, en boucle, et Entrée ouvre la destination', async () => {
    const p = await ouvrir();
    expect(p.options().length).toBeGreaterThan(2);
    expect(p.actif()).toBe(0);
    await p.touche('ArrowUp');
    expect(p.actif()).toBe(p.options().length - 1);
    await p.touche('ArrowDown');
    expect(p.actif()).toBe(0);
    await p.touche('End');
    expect(p.actif()).toBe(p.options().length - 1);
    await p.touche('Home');
    expect(p.root.querySelector('input')!.getAttribute('aria-activedescendant')).toBe('quick-item-0');
    await p.chercher('patrimoine');
    const adresse = p.options()[0].getAttribute('href')!;
    await p.touche('Enter');
    expect(p.fixture.componentInstance.opened()).toBe(false);
    expect(p.router.url).toBe(adresse);
  });

  it('dit quand rien ne répond, et montre l’aide avec « ? »', async () => {
    const p = await ouvrir();
    await p.chercher('zzzzqqq');
    expect(p.options()).toEqual([]);
    expect(p.root.querySelector('.quick-empty')!.textContent).toContain('zzzzqqq');
    await p.touche('Enter');
    expect(p.fixture.componentInstance.opened()).toBe(true);
    await p.chercher('');
    await p.touche('?');
    expect(p.root.querySelectorAll('.quick-help dl > div').length).toBe(SHELL_SHORTCUTS.length);
    p.root.querySelector<HTMLButtonElement>('.quick-back')!.click();
    await p.fixture.whenStable();
    expect(p.options().length).toBeGreaterThan(0);
    p.fixture.componentInstance.toggle();
    expect(p.fixture.componentInstance.opened()).toBe(false);
  });

  it('retrouve une page épinglée', async () => {
    const p = await ouvrir();
    TestBed.inject(PinnedPages).toggle('/mon-projet-de-vie/taches', 'Mes tâches à moi', 'Projets');
    await p.fixture.whenStable();
    expect(p.root.querySelector('[data-kind=pinned]')!.textContent).toContain('Mes tâches à moi');
  });
});
