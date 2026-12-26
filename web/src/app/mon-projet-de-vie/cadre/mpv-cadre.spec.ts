import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DataChanges } from '../../core/data-changes';
import { MpvAcces } from '../tampon';
import { apiFixtures } from '../testing/api-fixtures';
import { MpvCadre } from './mpv-cadre';

/** Un écran du parcours réduit à ses liens : ceux qui créent, ceux qui naviguent. */
@Component({
  selector: 'mpv-ecran-essai',
  template: `
    <a id="depense" href="/mon-projet-de-vie/projets?entry=new&project=prj_7">Nouvelle dépense</a>
    <a id="entree" href="/mon-projet-de-vie/projets?entry=new&entryDirection=income">Nouvelle entrée</a>
    <a id="tache" href="/mon-projet-de-vie/taches/nouvelle?projectId=prj_9">Nouvelle tâche</a>
    <a id="projet" href="/mon-projet-de-vie/projets?editProject=new">Nouveau projet</a>
    <input id="champ" />`,
})
class EcranEssai {}

const brief = (open: string[], closed: string[] = [], actif = false) => ({
  closingMode: { active: actif, message: null }, period: { key: '2026-11', label: 'Novembre 2026' }, next: { key: '2026-12', label: 'Décembre 2026' },
  counts: { open: open.length }, percent: 40,
  points: [...open.map((id) => ({ id, label: `Point ${id}`, state: 'open' })), ...closed.map((id) => ({ id, label: `Point ${id}`, state: 'closed' }))],
});

describe('cadre de Mon projet de vie', () => {
  let harness: RouterTestingHarness;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  const version = signal(0);
  const dom = () => harness.routeNativeElement!;
  const texte = (s: string) => dom().querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  const cadre = () => harness.routeDebugElement!.componentInstance as any;
  async function settle() {
    for (let i = 0; i < 4; i++) { harness.detectChanges(); await harness.fixture.whenStable(); await new Promise((r) => setTimeout(r)); }
    harness.detectChanges();
  }
  async function open({ slug = 'mouvements', suivi = brief([]), life = apiFixtures().lifeManagement, query = '' } = {}) {
    api = {
      lifeManagement: vi.fn().mockResolvedValue(life), closingBrief: vi.fn().mockResolvedValue(suivi),
      openCycles: vi.fn().mockResolvedValue({}), setupProfile: vi.fn().mockResolvedValue({ goalTypes: [] }),
      // Lectures des fenêtres de création : leur contenu a ses propres tests.
      costCenters: vi.fn().mockResolvedValue([]),
    };
    version.set(0);
    const data = { mpvSlug: slug, mpvScreen: () => Promise.resolve(EcranEssai) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'mon-projet-de-vie/' + slug, component: MpvCadre, data }, { path: '**', component: EcranEssai }]),
        { provide: MpvAcces, useValue: api },
        { provide: DataChanges, useValue: { localVersion: version, version, remoteVersion: signal(0) } },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mon-projet-de-vie/' + slug + query);
    await settle();
  }
  const touche = (key: string, cible: EventTarget = document.body) => {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    cible.dispatchEvent(e);
    return e;
  };
  beforeAll(() => { Element.prototype.scrollIntoView = () => undefined; });
  beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });

  it('présente l’étape ouverte, le titre, les onglets, l’écran et les ponts chiffrés', async () => {
    await open();
    expect(dom().querySelectorAll('.astra-part-steps li.is-current').length).toBe(1);
    expect(texte('h1')).toBeTruthy();
    expect(dom().querySelectorAll('.astra-tabs a.is-current').length).toBe(1);
    expect(dom().querySelector('mpv-ecran-essai')).not.toBeNull();
    expect(dom().querySelectorAll('.astra-bridge').length).toBeGreaterThan(0);
    expect(dom().querySelector('.astra-closing-banner')).toBeNull();
  });

  it('« + » ouvre le menu, la lettre choisit l’objet ; une saisie en cours garde ses touches', async () => {
    await open();
    touche('+', dom().querySelector('#champ')!);
    expect(cadre().menu()).toBe(false);
    expect(touche('+').defaultPrevented).toBe(true);
    await settle();
    expect(dom().querySelectorAll('.astra-new-menu [role=menuitem]').length).toBe(5);
    touche('Escape');
    expect(cadre().menu()).toBe(false);
    touche('+');
    dom().querySelector<HTMLElement>('h1')!.click();
    expect(cadre().menu()).toBe(false); // un clic à côté referme
    touche('+');
    touche('o');
    expect(cadre().menu()).toBe(false);
    expect(cadre().actions.creating()).toEqual({ kind: 'goal', projectId: undefined });
    TestBed.tick();
    expect(api['setupProfile']).toHaveBeenCalledTimes(1);
    touche('+'); // une fenêtre est ouverte : le raccourci ne fait rien
    expect(cadre().menu()).toBe(false);
  });

  it.each([
    ['depense', { kind: 'charge', projectId: 'prj_7' }], ['entree', { kind: 'income', projectId: undefined }],
    ['tache', { kind: 'task', projectId: 'prj_9' }], ['projet', { kind: 'project', projectId: undefined }],
  ])('le lien de création « %s » d’un écran ouvre la fenêtre sans quitter la page', async (id, attendu) => {
    await open();
    const clic = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    dom().querySelector('#' + id)!.dispatchEvent(clic);
    expect(clic.defaultPrevented).toBe(true);
    expect(cadre().actions.creating()).toEqual(attendu);
    expect(TestBed.inject(Router).url).toBe('/mon-projet-de-vie/mouvements');
  });

  it('la période recule et revient à aujourd’hui, jamais au-delà du cycle courant', async () => {
    await open();
    expect(cadre().nav().period).toBe(true);
    const router = TestBed.inject(Router);
    touche(']');
    await settle();
    expect(router.url).not.toContain('period=');
    touche('[');
    await settle();
    expect(router.url).toContain('period=2026-10');
    cadre().today();
    await settle();
    expect(router.url).not.toContain('period=');
  });

  it('un cycle que le temps a ouvert est enregistré une seule fois', async () => {
    const life = apiFixtures().lifeManagement;
    life.context.period.opened = false;
    await open({ life });
    expect(api['openCycles']).toHaveBeenCalledTimes(1);
  });

  it('un point qui se clôt est annoncé, avec le lien du suivi de clôture', async () => {
    await open({ suivi: brief(['a', 'b', 'c']) });
    expect(cadre().actions.toast()).toBeNull();
    api['closingBrief'].mockResolvedValue(brief(['b', 'c'], ['a']));
    version.set(1);
    await settle();
    expect(cadre().actions.toast()).toMatchObject({ link: '/mon-projet-de-vie/cloture' });
    expect(cadre().actions.toast().text).toContain('Point a');
    api['closingBrief'].mockResolvedValue(brief([], ['a', 'b', 'c']));
    version.set(2);
    await settle();
    expect(cadre().actions.toast().text).toContain('2');
  });

  it('un cycle terminé qui attend sa clôture s’annonce sur toutes les pages, sauf la sienne', async () => {
    await open({ suivi: brief(['a'], [], true) });
    expect(texte('.astra-closing-banner')).toContain('Novembre 2026');
    TestBed.resetTestingModule();
    await open({ slug: 'cloture', suivi: brief(['a'], [], true) });
    expect(dom().querySelector('.astra-closing-banner')).toBeNull();
    expect(dom().querySelector('.astra-part-steps li.is-current')).not.toBeNull();
  });

  it('après une création : la fenêtre se ferme et un message mène à l’objet créé', async () => {
    await open();
    cadre().actions.create('project');
    cadre().projectSaved({ projectId: 'prj_1', title: 'Voyage' });
    expect(cadre().actions.creating()).toBeNull();
    expect(cadre().actions.toast()).toMatchObject({ link: '/mon-projet-de-vie/projets/prj_1' });
    expect(cadre().actions.toast().text).toContain('Voyage');
    cadre().saved('Dépense enregistrée', 'mouvements');
    expect(cadre().actions.toast().link).toBeUndefined(); // déjà sur la page de la liste
    cadre().saved('Tâche enregistrée', 'taches');
    expect(cadre().actions.toast().link).toBe('/mon-projet-de-vie/taches');
  });

  it('range les commandes de l’écran dans la boîte à outils et y masque les liens déjà en onglet', async () => {
    await open();
    const host = document.createElement('div'); const primary = document.createElement('button'); const actions = document.createElement('div');
    const onglet = cadre().nav().tabs[0].url;
    actions.innerHTML = `<a id="double" href="${onglet}">Page</a><a id="garde" href="${onglet}" data-astra-keep>Page</a><a id="autre" href="/ailleurs">Ailleurs</a>`;
    host.append(actions);
    const rendre = cadre().slot.claim({ host, primary, actions });
    expect(dom().querySelector('.astra-rail-slot')!.contains(host)).toBe(true);
    expect([...actions.querySelectorAll('[data-astra-tab]')].map((a) => a.id)).toEqual(['double']);
    expect(cadre().slot.claim({ host, primary, actions })).toBeNull(); // une seule barre par écran
    rendre();
    expect(primary.isConnected).toBe(false);
    cadre().calendarLayout(new CustomEvent('calendarlayout', { detail: { toolsHeight: 120 } }));
    expect(harness.routeDebugElement!.nativeElement.style.getPropertyValue('--astra-calendar-tools-height')).toBe('120px');
    cadre().calendarLayout(new CustomEvent('calendarlayout', { detail: { toolsHeight: null } }));
    expect(harness.routeDebugElement!.nativeElement.hasAttribute('data-calendar-tools')).toBe(false);
  });

  it('ouvre directement la saisie d’une dépense depuis le raccourci PWA (?action=depense) et la barre mobile', async () => {
    await open({ query: '?action=depense' });
    expect(cadre().actions.creating()).toEqual({ kind: 'charge', projectId: undefined });
    const barre = dom().querySelector('.mpv-mobile-quickbar');
    expect(barre).not.toBeNull();
    expect(barre!.querySelectorAll('.mpv-mobile-quickbar-item').length).toBe(3);
  });
});
