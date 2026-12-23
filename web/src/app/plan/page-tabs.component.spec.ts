import { TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { NAVIGATION_CATALOG } from '../navigation/navigation.service';
import { SITE_NAVIGATION } from './navigation-adapter';
import { PageTabs } from './page-tabs.component';
import { PlanTab } from './site-plan';

const onglets = [
  { link: '/projects', label: 'Projets', current: true, links: [{ key: 'nouveau', label: 'Nouveau projet', link: '/projects/new' }, { key: 'autre', label: 'Autre geste', link: '/projects/x' }] },
  { link: '/projects/kpi', label: 'Repères', current: false, links: [] },
] as unknown as PlanTab[];

@Component({
  imports: [PageTabs],
  template: `<main><h1>Projets</h1><rjs-page-tabs [tabs]="tabs" [url]="url()" />
    <h2>En cours</h2><h2 id="finis">Terminés</h2><details id="pli"><h2 id="archives">Archives</h2></details><h2 hidden>Caché</h2></main>`,
})
class Page {
  tabs = onglets;
  url = signal('/projects');
}

async function ouvrir() {
  TestBed.configureTestingModule({ imports: [Page], providers: [provideRouter([{ path: '**', children: [] }]), { provide: NAVIGATION_CATALOG, useValue: SITE_NAVIGATION }] });
  const fixture = TestBed.createComponent(Page);
  document.body.append(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const tabs = fixture.debugElement.children[0].children.find((c) => c.componentInstance instanceof PageTabs)!.componentInstance as any;
  return { fixture, root, tabs };
}

describe('onglets du bandeau de page', () => {
  const ouverts = new Set<Element>();
  const saufs: Record<string, unknown> = {};
  beforeAll(() => {
    // jsdom ne connaît ni les listes flottantes ni leur sélecteur.
    const proto = HTMLElement.prototype as any;
    for (const nom of ['showPopover', 'hidePopover', 'matches']) saufs[nom] = Object.getOwnPropertyDescriptor(proto, nom);
    proto.showPopover = function (this: HTMLElement) { ouverts.add(this); };
    proto.hidePopover = function (this: HTMLElement) { ouverts.delete(this); };
    proto.matches = function (this: HTMLElement, s: string) { return s === ':popover-open' ? ouverts.has(this) : Element.prototype.matches.call(this, s); };
    window.scrollTo = vi.fn() as never;
  });
  afterAll(() => {
    for (const [nom, d] of Object.entries(saufs)) {
      delete (HTMLElement.prototype as any)[nom];
      if (d) Object.defineProperty(HTMLElement.prototype, nom, d as PropertyDescriptor);
    }
  });
  afterEach(() => { ouverts.clear(); });

  it('relève les sections de la page et leur donne une ancre', async () => {
    const { root, tabs } = await ouvrir();
    expect(tabs.sections.of('/projects').map((s: { label: string }) => s.label)).toEqual(['En cours', 'Terminés', 'Archives']);
    expect(root.querySelector('h2')!.id).toBe('contenu-en-cours-0');
    expect(root.querySelector('#contenu-principal')).not.toBeNull();
  });

  it('aller à une section ouvre le volet qui la contient et y pose le focus', async () => {
    const { fixture, root } = await ouvrir();
    fixture.componentInstance.url.set('/projects#archives');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelector<HTMLDetailsElement>('#pli')!.open).toBe(true);
    expect(document.activeElement?.id).toBe('archives');
  });

  it('le bouton des gestes ouvre puis referme la liste ; au clavier, le premier geste prend la main', async () => {
    const { root } = await ouvrir();
    const chevron = root.querySelector<HTMLButtonElement>('.page-tab-more')!;
    const liste = root.querySelector<HTMLElement>('.page-tab-menu')!;
    // jsdom ne pose pas le focus dans une liste flottante : on regarde qui le demande.
    const premier = vi.spyOn(liste.querySelector('a')!, 'focus');
    chevron.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(ouverts.has(liste)).toBe(true);
    expect(premier).toHaveBeenCalledOnce();
    chevron.click();
    expect(ouverts.has(liste)).toBe(false);
  });

  it('une feuille de sections se referme quand le focus en sort', async () => {
    const { tabs, root } = await ouvrir();
    const feuille = document.createElement('div');
    root.append(feuille);
    tabs.openSections(onglets[1], { currentTarget: feuille });
    expect(tabs.sectionOpen()).toBe('/projects/kpi');
    tabs.leaveSections({ currentTarget: feuille, relatedTarget: feuille });
    expect(tabs.sectionOpen()).toBe('/projects/kpi');
    tabs.leaveSections({ currentTarget: feuille, relatedTarget: document.body });
    expect(tabs.sectionOpen()).toBeNull();
  });
});
