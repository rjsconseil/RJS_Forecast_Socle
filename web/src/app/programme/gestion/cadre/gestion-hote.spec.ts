import '../../../platform/interfaces.gen';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DataChanges } from '../../../core/data-changes';
import { MpvAcces } from '../tampon';
import { apiFixtures } from '../testing/api-fixtures';
import { ChubClient } from '../../../chub/chub-client.service';
import { SuiteScreenSlot, suiteToolCard } from '../../../suite-cadre';
import { PAGE_TOOLBAR_SLOT } from '../../../shared/page-toolbar.component';
import { ApiError } from '../../../core/api-error';
import { mpvUrl } from '../mpv-parcours';
import { GestionHote } from './gestion-hote';
import { MPV_ECRAN } from './mpv-lecture';
import { SERVICES_DE_LA_JAMBE_2 } from './gestion-hote.controller';

/** Un écran du parcours réduit à ses liens : ceux qui créent, ceux qui naviguent. */
@Component({
  selector: 'mpv-ecran-essai',
  template: `
    <a id="depense" href="/programme/gestion/projets?entry=new&project=prj_7">Nouvelle dépense</a>
    <a id="entree" href="/programme/gestion/projets?entry=new&entryDirection=income">Nouvelle entrée</a>
    <a id="tache" href="/programme/gestion/taches/nouvelle?projectId=prj_9">Nouvelle tâche</a>
    <a id="projet" href="/programme/gestion/projets?editProject=new">Nouveau projet</a>
    <input id="champ" />`,
})
class EcranEssai {}

const brief = (open: string[], closed: string[] = [], actif = false) => ({
  closingMode: { active: actif, message: null }, period: { key: '2026-11', label: 'Novembre 2026' }, next: { key: '2026-12', label: 'Décembre 2026' },
  counts: { open: open.length }, percent: 40,
  points: [...open.map((id) => ({ id, label: `Point ${id}`, state: 'open' })), ...closed.map((id) => ({ id, label: `Point ${id}`, state: 'closed' }))],
});

describe('hôte des écrans repris dans Programme', () => {
  let harness: RouterTestingHarness;
  const rangee: HTMLElement[] = [];
  let api: Record<string, ReturnType<typeof vi.fn>>;
  const version = signal(0);
  const cadreParts = () => TestBed.inject(SuiteScreenSlot).parts();
  const chub = { orienter: vi.fn(), executerDonnees: vi.fn(), finir: vi.fn() };
  const dom = () => harness.routeNativeElement!;
  const texte = (s: string) => dom().querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  const cadre = () => harness.routeDebugElement!.componentInstance as any;
  async function settle() {
    for (let i = 0; i < 4; i++) { harness.detectChanges(); await harness.fixture.whenStable(); await new Promise((r) => setTimeout(r)); }
    harness.detectChanges();
  }
  async function open({ slug = 'mouvements', suivi = brief([]), life = apiFixtures().lifeManagement, query = '', lire = vi.fn().mockResolvedValue(life) } = {}) {
    api = {
      lifeManagement: lire, closingBrief: vi.fn().mockResolvedValue(suivi),
      openCycles: vi.fn().mockResolvedValue({}), setupProfile: vi.fn().mockResolvedValue({ goalTypes: [] }),
      // Lectures des fenêtres de création : leur contenu a ses propres tests.
      costCenters: vi.fn().mockResolvedValue([]),
    };
    version.set(0);
    chub.finir = vi.fn(); chub.orienter = vi.fn().mockReturnValue(chub.finir); chub.executerDonnees = vi.fn().mockResolvedValue({});
    const data = { mpvSlug: slug };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'programme/gestion/' + slug, component: GestionHote, data }, { path: '**', component: EcranEssai }]),
        { provide: MPV_ECRAN, useValue: () => () => Promise.resolve(EcranEssai) },
        { provide: MpvAcces, useValue: api }, SuiteScreenSlot, { provide: ChubClient, useValue: chub },
        { provide: PAGE_TOOLBAR_SLOT, useValue: { claim: (p: { host: HTMLElement }) => { rangee.push(p.host); return () => { rangee.pop(); }; } } },
        { provide: DataChanges, useValue: { localVersion: version, version, remoteVersion: signal(0) } },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/programme/gestion/' + slug + query);
    await settle();
  }
  const touche = (key: string, cible: EventTarget = document.body) => {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    cible.dispatchEvent(e);
    return e;
  };
  beforeAll(() => { Element.prototype.scrollIntoView = () => undefined; });
  beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });

  it('remet au cadre de Programme ses créations, ses ponts chiffrés et son choix de période, puis les reprend', async () => {
    await open();
    expect(chub.orienter).toHaveBeenCalledWith('jambe2', SERVICES_DE_LA_JAMBE_2);
    expect(dom().querySelector('mpv-ecran-essai')).not.toBeNull();
    expect(cadreParts()!.creations.map(c => c.kind)).toEqual(['charge', 'income', 'project', 'task', 'goal']);
    expect(cadreParts()!.bridges.length).toBeGreaterThan(0);
    for (const pont of cadreParts()!.bridges) expect(suiteToolCard(pont.tool), pont.tool).not.toBeNull();
    for (const c of cadreParts()!.creations) expect(suiteToolCard(c.tool!), c.kind).not.toBeNull();
    expect(cadreParts()!.commands).toBeTruthy();
    expect(dom().querySelector('.astra-closing-banner')).toBeNull();
    await harness.navigateByUrl('/ailleurs');
    expect(cadreParts()).toBeNull();
    expect(chub.finir).toHaveBeenCalledTimes(1);
  });

  it('« Nouveau » du cadre ouvre la fenêtre de saisie ; les types d’objectif ne sont lus qu’une fois', async () => {
    await open();
    cadreParts()!.create('goal');
    expect(cadre().actions.creating()).toEqual({ kind: 'goal', projectId: undefined });
    TestBed.tick();
    expect(api['setupProfile']).toHaveBeenCalledTimes(1);
  });

  it('première visite : l’espace de l’équipe se prépare une fois, puis la page se relit', async () => {
    const life = vi.fn().mockRejectedValueOnce(new ApiError(404, { code: 'NOT_FOUND', action: null, message: 'À préparer', details: { preparation: { status: 'to-prepare' } } })).mockResolvedValue(apiFixtures().lifeManagement);
    await open({ lire: life });
    expect(chub.executerDonnees).toHaveBeenCalledExactlyOnceWith('CHUB.COMPOSITION.PREPARER');
    expect(cadre().period()).not.toBeNull();
    TestBed.resetTestingModule();
    await open({ lire: vi.fn().mockRejectedValue(new ApiError(404, { code: 'NOT_FOUND', action: null, message: 'Autre refus' })) });
    expect(chub.executerDonnees).not.toHaveBeenCalled();
    expect(cadre().period()).toBeNull();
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
    expect(TestBed.inject(Router).url).toBe('/programme/gestion/mouvements');
  });

  it('la période recule et revient à aujourd’hui, jamais au-delà du cycle courant', async () => {
    await open();
    expect(cadre().avecPeriode()).toBe(true);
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
    expect(cadre().actions.toast()).toMatchObject({ link: '/programme/gestion/cloture' });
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
  });

  it('après une création : la fenêtre se ferme et un message mène à l’objet créé', async () => {
    await open();
    cadre().actions.create('project');
    cadre().projectSaved({ projectId: 'prj_1', title: 'Voyage' });
    expect(cadre().actions.creating()).toBeNull();
    expect(cadre().actions.toast()).toMatchObject({ link: '/programme/gestion/projets/prj_1' });
    expect(cadre().actions.toast().text).toContain('Voyage');
    cadre().saved('Dépense enregistrée', 'mouvements');
    expect(cadre().actions.toast().link).toBeUndefined(); // déjà sur la page de la liste
    cadre().saved('Tâche enregistrée', 'taches');
    expect(cadre().actions.toast().link).toBe('/programme/gestion/taches');
  });

  it('range les commandes de l’écran dans la boîte à outils et y masque les liens déjà en onglet', async () => {
    await open();
    const host = document.createElement('div'); const primary = document.createElement('button'); const actions = document.createElement('div');
    const onglet = mpvUrl('budget');
    actions.innerHTML = `<a id="double" href="${onglet}">Page</a><a id="garde" href="${onglet}" data-astra-keep>Page</a><a id="autre" href="/ailleurs">Ailleurs</a>`;
    host.append(actions);
    const rendre = cadre().slot.claim({ host, primary, actions });
    expect(rangee).toEqual([host]);
    expect([...actions.querySelectorAll('[data-astra-tab]')].map((a) => a.id)).toEqual(['double']);
    rendre();
    expect(rangee).toEqual([]);
    cadre().calendarLayout(new CustomEvent('calendarlayout', { detail: { toolsHeight: 120 } }));
    expect(harness.routeDebugElement!.nativeElement.style.getPropertyValue('--astra-calendar-tools-height')).toBe('120px');
    cadre().calendarLayout(new CustomEvent('calendarlayout', { detail: { toolsHeight: null } }));
    expect(harness.routeDebugElement!.nativeElement.hasAttribute('data-calendar-tools')).toBe(false);
  });

  it('ouvre directement la saisie d’une dépense depuis le raccourci PWA (?action=depense)', async () => {
    await open({ query: '?action=depense' });
    expect(cadre().actions.creating()).toEqual({ kind: 'charge', projectId: undefined });
  });
});
