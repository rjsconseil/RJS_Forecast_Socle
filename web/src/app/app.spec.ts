import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { CHUB_UI_COOKIE, ChubContextService } from './chub/chub-context.service';
import { RecetteContext, UserDirectory } from './core/api.service';
import { AuthSession } from './core/auth-session';
import type { TestUser } from './core/models';
import { NAVIGATION_CATALOG } from './navigation/navigation.service';
import { SITE_NAVIGATION } from './plan/navigation-adapter';
import { PinnedPages, ShellPreferences } from './plan/shell-preferences';

const camille = { id: 'usr_1', label: 'Camille Martin', userTypeLabel: 'Individuel' } as unknown as TestUser;

describe('coquille du site', () => {
  async function ouvrir(url: string, { connexion = null as null | 'exigee', annuaire = async () => [camille] } = {}) {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('rjs.activeUserId', 'usr_1');
    const users = signal<TestUser[]>([]);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: NAVIGATION_CATALOG, useValue: SITE_NAVIGATION },
        { provide: UserDirectory, useValue: { users, refresh: async () => { const u = await annuaire(); users.set(u); return u; } } },
        { provide: AuthSession, useValue: {
          status: signal({ mode: connexion ? 'required' : 'local', account: null }), required: signal(!!connexion), signedIn: signal(false), administrateur: signal(!connexion), refresh: vi.fn(),
        } },
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    const fixture = TestBed.createComponent(App);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    const settle = async () => { for (let i = 0; i < 3; i++) await fixture.whenStable(); };
    await settle();
    const touche = async (key: string, init: KeyboardEventInit = {}, cible: EventTarget = document.body) => {
      cible.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
      await settle();
    };
    return { fixture, router, touche, settle, root: fixture.nativeElement as HTMLElement };
  }
  afterEach(() => {
    document.querySelectorAll('dialog[open]').forEach((d) => d.removeAttribute('open'));
    document.cookie = `${CHUB_UI_COOKIE}=; path=/; max-age=0`;
  });

  it('donne à l’interface ouverte sa marque, son menu et la page courante', async () => {
    const { root } = await ouvrir('/mon-projet-de-vie/mouvements');
    const shell = root.querySelector('.app-shell')!;
    expect(shell.getAttribute('data-presentation')).toBe('forecast');
    expect(shell.getAttribute('data-menu-application')).toBe('mon-projet-de-vie');
    expect(root.querySelector('.astra-brand')!.textContent).toContain('Mon projet de vie');
    expect(root.querySelector('.astra-nav [aria-current]')).not.toBeNull();
    expect(root.textContent).toContain('Camille Martin');
  });

  it('dans Réglages, le menu garde l’interface d’où l’on vient', async () => {
    const p = await ouvrir('/mon-projet-de-vie/mouvements');
    await p.router.navigateByUrl('/reglages');
    await p.settle();
    expect(p.root.querySelector('.app-shell')!.getAttribute('data-menu-application')).toBe('mon-projet-de-vie');
  });

  it('les zones techniques montrent leurs sections et leur fil d’Ariane', async () => {
    const { root } = await ouvrir('/projects');
    expect(root.querySelectorAll('.section-switch-entry').length).toBeGreaterThan(0);
    expect(root.querySelector('.app-shell')!.getAttribute('data-presentation')).toBeNull();
  });

  it('raccourcis : la recherche s’ouvre partout, les touches seules hors d’une saisie', async () => {
    const p = await ouvrir('/projects');
    const palette = () => p.root.querySelector('dialog.quick-palette')!.hasAttribute('open');
    const champ = document.createElement('input');
    document.body.append(champ);
    await p.touche('/', {}, champ);
    expect(palette()).toBe(false);
    champ.remove();
    await p.touche('k', { ctrlKey: true });
    expect(palette()).toBe(true);
    await p.touche('k', { ctrlKey: true });
    expect(palette()).toBe(false);

    const prefs = TestBed.inject(ShellPreferences);
    const avant = prefs.focus();
    await p.touche('m');
    expect(prefs.focus()).toBe(!avant);
    await p.touche('m');
    await p.touche('e');
    expect(TestBed.inject(PinnedPages).has('/projects')).toBe(true);
    await p.touche('e');
    expect(TestBed.inject(PinnedPages).has('/projects')).toBe(false);
    prefs.setSingleKeys(false);
    await p.touche('m');
    expect(prefs.focus()).toBe(avant);
  });

  it('raccourcis : onglet, étape et section suivants suivent l’ordre du plan', async () => {
    const p = await ouvrir('/projects');
    await p.touche('3');
    expect(p.router.url).toBe('/tasks');
    await p.touche('2');
    expect(p.router.url).toBe('/projects');
    for (const t of ['h', 'n', 'p', 'j', 'k', 'g', 'r', 's', 'd', 'f']) await p.touche(t);
    expect(p.root.querySelector('.app-shell')).not.toBeNull();
  });

  it('un profil disparu de l’annuaire laisse le site non connecté', async () => {
    await ouvrir('/modules', { annuaire: async () => [] });
    expect(TestBed.inject(RecetteContext).userId()).toBeNull();
  });

  it('un annuaire illisible affiche l’erreur', async () => {
    const { fixture } = await ouvrir('/modules', { annuaire: async () => { throw new Error('API arrêtée'); } });
    expect((fixture.componentInstance as any).error()).toBeTruthy();
  });

  it('connexion exigée : toute page mène à la connexion et garde l’adresse demandée', async () => {
    const { router } = await ouvrir('/mon-projet-de-vie/taches', { connexion: 'exigee' });
    expect(router.url).toMatch(/connexion/);
    expect(decodeURIComponent(router.url)).toContain('/mon-projet-de-vie/taches');
  });

  it('cloisonne PinnedPages et rjs.menu.interface par CHUB tout en gardant rjs-forecast-shell et rjs-forecast-appearance globaux', async () => {
    const p = await ouvrir('/mon-projet-de-vie/mouvements');
    const chub = TestBed.inject(ChubContextService);
    const pinned = TestBed.inject(PinnedPages);
    const prefs = TestBed.inject(ShellPreferences);

    // Sur principal : clés historiques sans préfixe.
    expect(sessionStorage.getItem('rjs.menu.interface')).toBe('mon-projet-de-vie');
    pinned.toggle('/projects', 'Projets', 'Noyau');
    expect(localStorage.getItem('rjs-pins:usr_1')).toContain('/projects');

    // Bascule sur sandbox : les épingles et l'interface mémorisée sont cloisonnées.
    chub.setChubId('sandbox');
    TestBed.inject(RecetteContext).select('usr_1');
    await p.settle();
    expect(pinned.has('/projects')).toBe(false);
    pinned.toggle('/tasks', 'Tâches', 'Noyau');
    expect(localStorage.getItem('chub:sandbox:rjs-pins:usr_1')).toContain('/tasks');
    expect(localStorage.getItem('rjs-pins:usr_1')).not.toContain('/tasks');
    expect(sessionStorage.getItem('chub:sandbox:rjs.menu.interface')).toBe('mon-projet-de-vie');

    // Préférences appareil (rjs-forecast-shell et rjs-forecast-appearance) restent globales (sans préfixe chub:sandbox:).
    prefs.setDensity('compact');
    expect(localStorage.getItem('rjs-forecast-shell')).toContain('compact');
    expect(localStorage.getItem('chub:sandbox:rjs-forecast-shell')).toBeNull();
    (p.fixture.componentInstance as any).setVisualStyle({ target: { value: 'editorial' } });
    expect(localStorage.getItem('rjs-forecast-appearance')).toBe('editorial');
    expect(localStorage.getItem('chub:sandbox:rjs-forecast-appearance')).toBeNull();
  });
});
