import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import '../../platform/interfaces.gen';
import { texteDuSite } from '../../core/textes';
import { PROGRAMME_SUITE } from '../../programme/programme.application';
import { suiteApplications, suiteTools } from '../contrat/suite-application';
import type { SuiteBadges, SuiteBridge, SuiteCreation } from '../contrat/suite-application';
import { SuiteRelais, type SuiteOpsReceipt } from '../tampon/suite-relais';
import { SuiteApplicationComponent } from './suite-application.component';
import { SuiteCommandPaletteComponent } from './suite-command-palette.component';
import { SuiteLinks } from './suite-links';
import { SuiteOpsReportButtonComponent } from './suite-ops-report-button.component';
import { SuiteShellComponent } from './suite-shell.component';

const elementOf = (fixture: ComponentFixture<unknown>): HTMLElement => fixture.nativeElement as HTMLElement;
const all = <T extends HTMLElement>(root: HTMLElement, selector: string): T[] => [...root.querySelectorAll<T>(selector)];
const texts = (root: HTMLElement, selector: string): string[] => all(root, selector).map((item) => item.textContent?.trim() ?? '');
const button = (root: HTMLElement, label: string): HTMLButtonElement => {
  const found = all<HTMLButtonElement>(root, 'button').find((item) => item.textContent?.trim().startsWith(label));
  if (!found) throw new Error(`Aucun bouton « ${label} »`);
  return found;
};
const press = (key: string, init: KeyboardEventInit = {}) => window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true, ...init }));
const write = (root: HTMLElement, selector: string, value: string) => {
  const input = root.querySelector<HTMLInputElement>(selector);
  if (!input) throw new Error(`Aucun champ ${selector}`);
  input.value = value;
  input.dispatchEvent(new Event('input'));
};

describe('Poupée 2 · la coquille', () => {
  const shell = (inputs: Record<string, unknown> = {}) => {
    TestBed.configureTestingModule({ imports: [SuiteShellComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(SuiteShellComponent);
    for (const [name, value] of Object.entries({ title: 'Cockpit', ...inputs })) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture;
  };
  const createItems = [
    { kind: 'ticket', label: 'Ticket', icon: 'meteo', key: 'T', teinte: 'cycles' },
    { kind: 'project', label: 'Projet', icon: 'projets', key: 'P', teinte: 'projets' },
  ];

  it('montre chaque poupée à sa place : applications, familles, outil, outils de la famille, boîte à outils', () => {
    const fixture = shell({
      part: 'projets', code: 'OUT-X', helpText: 'À quoi il sert', tabsNote: 'Porte 8/8', createItems, backLabel: 'Toutes',
      apps: [{ id: 'a', label: 'Programme', link: '/a', active: true }, { id: 'b', label: 'Forge', link: '/b', active: false }],
      steps: [
        { id: 's1', label: 'Pilotage', link: '/a', teinte: 'projets', active: true },
        { id: 's2', label: 'Opérations', link: '/a/t', teinte: 'cycles' },
      ],
      up: { label: 'Projets', link: '/a/projets' },
      navItems: [
        { id: 'c', label: 'Cockpit', link: '/a', active: true },
        { id: 't', label: 'Tickets', link: '/a/t', badge: 3, badgeTone: 'warn' },
        { id: 'l', label: 'Ailleurs', link: '/z', linked: true },
      ],
      prevTab: { label: 'Avant', link: '/a/0' }, nextTab: { label: 'Après', link: '/a/2' },
      bridges: [{ id: 'b1', partLabel: 'Portail', label: 'Outils', value: '9/9', hint: 'Lus', link: '/p', teinte: 'patrimoine', icon: 'patrimoine' }],
      closingBanner: { title: 'Alerte', text: '1 ticket P1', link: '/a/t', linkLabel: 'Voir' },
      toast: { text: 'Créé', link: '/a/projets', linkLabel: 'Ouvrir' },
      priorityFocus: { title: 'Priorité', detail: 'La porte 8/8', tone: 'warn' },
    });
    const el = elementOf(fixture);
    expect(el.getAttribute('data-part')).toBe('projets');
    expect(el.querySelector('.astra-part-id')?.textContent).toContain('Programme');
    expect(texts(el, '.suite-app-link')).toEqual(['Forge']);
    expect(el.querySelector('.suite-families [aria-current="step"]')?.textContent).toContain('Pilotage');
    expect(all(el, '.suite-mobile-quickbar a')).toHaveLength(2);
    expect(el.querySelector('h1')?.textContent).toBe('Cockpit');
    expect(el.querySelector('.suite-tool-code')?.textContent).toBe('OUT-X');
    expect(el.querySelector('.suite-up')?.getAttribute('href')).toBe('/a/projets');
    expect(texts(el, '.suite-tab-label')).toEqual(['Cockpit', 'Tickets', 'Ailleurs']);
    expect(el.querySelector('.suite-nav-link[aria-current="page"]')?.textContent).toContain('Cockpit');
    expect(all(el, '.suite-nav-link rjs-suite-badge')).toHaveLength(1);
    expect(all(el, '.suite-tab-out')).toHaveLength(1);
    expect(all(el, '.astra-tab-step').map((link) => link.getAttribute('href'))).toEqual(['/a/0', '/a/2']);
    expect(el.querySelector('.astra-tabs-note')?.textContent).toBe('Porte 8/8');
    expect(el.querySelector('.astra-closing-banner a')?.getAttribute('href')).toBe('/a/t');
    expect(el.querySelector('.astra-bridge')?.getAttribute('href')).toBe('/p');
    expect(el.querySelector('.suite-rail-focus')?.textContent).toContain('La porte 8/8');
    expect(el.querySelector('.suite-back-link')?.getAttribute('href')).toBe('/modules');
  });

  it('une famille seule ne se montre pas dans le bandeau ; un moteur non mesuré n’est pas dit en marche', () => {
    const el = elementOf(shell({
      steps: [{ id: 's1', label: 'Seule', link: '/a', teinte: 'projets', active: true }],
      engines: [{ id: 'm1', label: 'M1', ok: true, detail: 'public' }, { id: 'm2', label: 'M2', ok: false }, { id: 'm3', label: 'M3', ok: null }],
    }));
    expect(el.querySelector('.suite-families')).toBeNull();
    expect(el.querySelector('.suite-mobile-quickbar')).toBeNull();
    expect(texts(el, '.suite-engines rjs-suite-state')).toEqual([
      texteDuSite('libelle.suite.moteur.ok'), texteDuSite('libelle.suite.moteur.arret'), texteDuSite('libelle.suite.moteur.attente'),
    ]);
  });

  it('« Nouveau » s’ouvre au clic ou avec « + », range d’abord les gestes de la famille, et se ferme avec Échap ou un clic ailleurs', () => {
    const fixture = shell({ part: 'projets', createItems, toast: { text: 'Créé' } });
    const el = elementOf(fixture);
    const created = vi.fn();
    const dismissed = vi.fn();
    fixture.componentInstance.createSelect.subscribe(created);
    fixture.componentInstance.toastDismiss.subscribe(dismissed);
    const menu = () => { fixture.detectChanges(); return el.querySelector<HTMLElement>('.astra-new-menu'); };

    el.querySelector<HTMLButtonElement>('.astra-new-button')?.click();
    expect(texts(menu()!, 'button')[0]).toContain('Projet');
    menu()?.querySelector('button')?.click();
    expect(created).toHaveBeenLastCalledWith('project');
    expect(menu()).toBeNull();

    press('+');
    expect(menu()).not.toBeNull();
    press('x');
    press('t');
    expect(created).toHaveBeenLastCalledWith('ticket');

    press('+');
    press('Escape');
    expect(menu()).toBeNull();
    press('+');
    expect(menu()).not.toBeNull();
    document.body.click();
    expect(menu()).toBeNull();
    press('+', { metaKey: true });
    expect(menu()).toBeNull();

    el.querySelector<HTMLButtonElement>('.astra-rail-create button')?.click();
    expect(created).toHaveBeenCalledTimes(3);
    el.querySelector<HTMLButtonElement>('.astra-tools-jump')?.click();
    expect(document.activeElement === el.querySelector('#suite-workspace-tools') || !el.isConnected).toBe(true);
    el.querySelector<HTMLButtonElement>('.astra-toast button')?.click();
    expect(dismissed).toHaveBeenCalledTimes(1);
  });
});

describe('Poupée 2 · la recherche de la suite', () => {
  const palette = () => {
    TestBed.configureTestingModule({ imports: [SuiteCommandPaletteComponent] });
    const fixture = TestBed.createComponent(SuiteCommandPaletteComponent);
    fixture.componentRef.setInput('tools', [
      { id: 'tickets', label: 'Tickets', help: 'Suivre les demandes', code: '', place: 'Programme › Opérations', link: '/programme/tickets', icon: 'meteo', teinte: 'cycles' },
      { id: 'mco', label: 'Maintien', help: 'Sauvegardes', code: 'OUT-MCO-01', place: 'Exploitation › MCO', link: '/exploitation/mco', icon: 'cycle', teinte: 'cycles' },
    ]);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    const spies = { asked: vi.fn(), closed: vi.fn(), query: vi.fn(), picked: vi.fn() };
    fixture.componentInstance.openRequested.subscribe(spies.asked);
    fixture.componentInstance.closed.subscribe(spies.closed);
    fixture.componentInstance.queryChange.subscribe(spies.query);
    fixture.componentInstance.picked.subscribe(spies.picked);
    return { fixture, el: elementOf(fixture), ...spies };
  };

  it('⌘K l’ouvre, puis la ferme ; Échap et un clic à côté la ferment', () => {
    const { fixture, el, asked, closed } = palette();
    press('k', { metaKey: true });
    expect(closed).toHaveBeenCalledTimes(1);
    const dialog = el.querySelector('dialog')!;
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    dialog.click();
    button(el, texteDuSite('libelle.commun.fermer')).click();
    expect(closed).toHaveBeenCalledTimes(4);
    fixture.componentRef.setInput('open', false);
    fixture.detectChanges();
    press('k', { ctrlKey: true });
    press('k');
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('un outil se trouve par son nom, son code ou son usage, sans accent ni casse', () => {
    const { fixture, el, query } = palette();
    const trouves = (demande: string) => { write(el, '.suite-cmdk-input', demande); fixture.detectChanges(); return texts(el, '.suite-cmdk-item strong'); };
    expect(texts(el, '.suite-cmdk-item strong')).toEqual(['Tickets', 'Maintien']);
    expect(trouves('OPERATIONS')).toEqual(['Tickets']);
    expect(query).toHaveBeenLastCalledWith('OPERATIONS');
    expect(trouves('out-mco')).toEqual(['Maintien']);
    expect(trouves('zzz')).toEqual([]);
    expect(el.querySelector('.suite-cmdk-note')?.textContent).toContain('zzz');
  });

  it('les objets du serveur suivent les outils, sans répéter un outil déjà montré ; les flèches et Entrée choisissent', () => {
    const { fixture, el, picked } = palette();
    const objet = { code: 'KB-1', title: 'Architecture', subtitle: 'doc', status: 'publie' };
    fixture.componentRef.setInput('results', [
      { ...objet, entityType: 'kb', id: 'k1', route: '/programme/connaissance?article=k1' },
      { ...objet, entityType: 'tool', id: 'x', title: 'Tickets', route: '/programme/tickets' },
      { ...objet, entityType: 'nouveau', id: 'n', title: 'Nouveau', code: '', route: '/n' },
      { ...objet, entityType: 'kb', id: 'sans-page', route: '' },
    ]);
    fixture.componentRef.setInput('loading', true);
    fixture.componentRef.setInput('error', 'Serveur occupé');
    fixture.detectChanges();
    expect(texts(el, '.suite-cmdk-item strong')).toEqual(['Tickets', 'Maintien', 'Architecture', 'Nouveau']);
    expect(el.querySelector('[role="alert"]')?.textContent).toBe('Serveur occupé');
    const input = el.querySelector<HTMLInputElement>('.suite-cmdk-input')!;
    const key = (name: string) => { input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })); fixture.detectChanges(); };
    key('ArrowUp');
    expect(el.querySelector('.suite-cmdk-item.is-active strong')?.textContent).toBe('Nouveau');
    key('ArrowDown');
    key('ArrowDown');
    key('Enter');
    expect(picked).toHaveBeenLastCalledWith('/exploitation/mco');
    all<HTMLButtonElement>(el, '.suite-cmdk-item')[2].click();
    expect(picked).toHaveBeenLastCalledWith('/programme/connaissance?article=k1');
  });
});

describe('Poupée 2 · « Signaler »', () => {
  it('propose l’outil ouvert, refuse un résumé vide, garde la saisie jusqu’à la réponse', () => {
    TestBed.configureTestingModule({ imports: [SuiteOpsReportButtonComponent] });
    const fixture = TestBed.createComponent(SuiteOpsReportButtonComponent);
    const el = elementOf(fixture);
    const submitted = vi.fn();
    fixture.componentInstance.submitted.subscribe(submitted);
    fixture.componentRef.setInput('component', 'exp-mco');
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('.suite-ops-trigger')?.click();
    fixture.detectChanges();
    const send = el.querySelector<HTMLButtonElement>('.suite-ops-submit')!;
    expect(send.disabled).toBe(true);
    expect(el.querySelector<HTMLInputElement>('#ops-ev-comp')?.value).toBe('exp-mco');

    write(el, '#ops-ev-title', '  Bug détecté ');
    write(el, '#ops-ev-comp', ' ');
    write(el, '#ops-ev-desc', 'Détail');
    fixture.detectChanges();
    send.click();
    expect(submitted).toHaveBeenCalledWith({
      categorie: 'bug', severite: 'P2', titre: 'Bug détecté', composant: 'exp-mco', description: 'Détail', cleDeduplication: '',
    });
    fixture.componentRef.setInput('error', 'Refusé');
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#ops-ev-title')?.value).toBe('  Bug détecté ');
    expect(el.querySelector('[role="alert"]')?.textContent).toBe('Refusé');
    fixture.componentInstance.fermer();
    fixture.detectChanges();
    expect(el.querySelector('#ops-ev-title')).toBeNull();
  });
});

describe('Poupée 2 · les liens par nom', () => {
  it('ouvrent un outil, un de ses objets ou une page du site ; un nom inconnu mène aux modules', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const links = TestBed.inject(SuiteLinks);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    expect(links.link('exp-incidents')).toBe('/exploitation/incidents');
    expect(links.link('admin')).toMatch(/^\/admin/);
    expect(links.link('inconnu')).toBe('/modules');
    await links.open('exp-incidents', { runbook: 'I-04' });
    expect(navigate).toHaveBeenCalledWith(['/exploitation/incidents'], { queryParams: { runbook: 'I-04' } });
    await links.openItem('programme-projets', 'pjt_1');
    expect(navigateByUrl).toHaveBeenCalledWith('/programme/projets/pjt_1');
  });
});

describe('Poupée 2 · le cadre rempli par une fiche', () => {
  const relais = {
    resultats: signal([]), rechercheEnCours: signal(false), erreurRecherche: signal(null), envoiEnCours: signal(false), erreurEnvoi: signal<string | null>(null),
    rechercher: vi.fn().mockResolvedValue(undefined), signaler: vi.fn(), oublierErreurEnvoi: vi.fn(),
  };

  @Component({ selector: 'rjs-essai-vide', template: '' })
  class Vide {}

  @Component({
    selector: 'rjs-essai-cadre',
    imports: [SuiteApplicationComponent],
    template: `
      <rjs-suite-application
        [application]="fiche" [badges]="badges" [creations]="creations" [bridges]="bridges" [toast]="toast()" [error]="error()"
        [alert]="{ tool: 'ticketing-file', title: 'Alerte', text: 'P1', action: 'Voir' }"
        [emptyState]="{ title: 'Vide', text: 'Rien', action: 'Remplir' }"
        [reportContext]="{ programId: 'prg_1', contexte: { instance: 'i1' } }"
        (create)="seen('create', $event)" (reload)="seen('reload')" (initialize)="seen('initialize')" (reported)="seen('reported')" (toastDismiss)="seen('dismiss')"
      />`,
  })
  class Hote {
    readonly fiche = PROGRAMME_SUITE;
    readonly badges: SuiteBadges<typeof PROGRAMME_SUITE> = { 'programme-exploitation': { value: 4, tone: 'warn' }, 'programme-kb': { value: null } };
    readonly creations: SuiteCreation[] = [{ kind: 'ticket', label: 'Ticket', key: 'T', tool: 'ticketing-file' }];
    readonly bridges: SuiteBridge[] = [
      { tool: 'exp-mco', label: 'Sauvegardes', value: 2 },
      { tool: 'programme-kb', label: 'Articles', value: 4 },
    ];
    readonly toast = signal<{ text: string } | null>(null);
    readonly error = signal<string | null>(null);
    readonly seen = vi.fn();
  }

  const open = async (url: string) => {
    TestBed.configureTestingModule({
      imports: [Hote],
      providers: [provideRouter([{ path: '**', component: Vide }]), { provide: SuiteRelais, useValue: relais }],
    });
    await TestBed.inject(Router).navigateByUrl(url);
    const fixture = TestBed.createComponent(Hote);
    fixture.detectChanges();
    return { fixture, el: elementOf(fixture), host: fixture.componentInstance };
  };

  it('tire de la fiche les applications, les familles, les onglets de la famille ouverte, le titre et les voisins', async () => {
    const { el } = await open('/programme/connaissance');
    expect(all(el, '.suite-apps a')).toHaveLength(4);
    expect(all(el, '.suite-families li')).toHaveLength(PROGRAMME_SUITE.families.length);
    expect(texts(el, '.suite-tab-label')).toEqual([
      ...PROGRAMME_SUITE.families[1].tools.map((tool) => texteDuSite(tool.label)),
      ...(PROGRAMME_SUITE.families[1].linked ?? []).map((tool) => texteDuSite(tool.label)),
    ]);
    expect(el.querySelector('h1')?.textContent).toBe(texteDuSite('libelle.programme.nav.kb'));
    expect(el.querySelector('.suite-lineage')?.textContent?.trim()).toBe('Forecast');
    expect(el.querySelector('rjs-suite-shell')?.getAttribute('data-air-famille')).toBe('cadre');
    expect(all(el, '.suite-nav-link rjs-suite-badge')).toHaveLength(1);
    expect(all(el, '.astra-tab-step').map((link) => link.getAttribute('href'))).toEqual(['/programme/exploitation', '/programme/gestion']);
    // L'outil ouvert ne se propose pas lui-même.
    expect(all(el, '.astra-bridge').map((link) => link.getAttribute('href'))).toEqual(['/exploitation/mco']);
  });

  it('une fiche ouverte garde l’onglet de son outil et propose d’y revenir', async () => {
    const { el } = await open('/programme/projets/pjt_1');
    expect(el.querySelector('.suite-up')?.getAttribute('href')).toBe('/programme/projets');
    expect(el.querySelector('.suite-nav-link[aria-current="page"]')?.textContent).toContain(texteDuSite('libelle.programme.nav.projets'));
  });

  it('rend à l’application ses gestes : créer, relire, remplir, fermer le message', async () => {
    const { fixture, el, host } = await open('/programme');
    host.toast.set({ text: 'Fait' });
    host.error.set('Lecture refusée');
    fixture.detectChanges();
    expect(el.querySelector('.suite-alert-error')?.textContent).toBe('Lecture refusée');
    el.querySelector<HTMLButtonElement>('.astra-rail-create button')?.click();
    el.querySelector<HTMLButtonElement>('.suite-reload')?.click();
    button(el, 'Remplir').click();
    el.querySelector<HTMLButtonElement>('.astra-toast button')?.click();
    expect(host.seen.mock.calls.map(([name]) => name)).toEqual(['create', 'reload', 'initialize', 'dismiss']);
  });

  it('la recherche connaît les outils de toute la suite et ouvre celui qu’on choisit', async () => {
    const { fixture, el } = await open('/programme');
    el.querySelector<HTMLButtonElement>('.suite-search')?.click();
    fixture.detectChanges();
    expect(relais.rechercher).toHaveBeenCalledWith('');
    expect(all(el, '.suite-cmdk-item').length).toBe(suiteApplications().flatMap(suiteTools).length);
    write(el, '.suite-cmdk-input', 'OUT-SUP-01');
    fixture.detectChanges();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    el.querySelector<HTMLButtonElement>('.suite-cmdk-item')?.click();
    expect(navigate).toHaveBeenCalledWith('/exploitation/supervision');
  });

  it('un signalement part avec l’outil, sa famille et l’adresse ; le tiroir ne se ferme que s’il est reçu', async () => {
    const { fixture, el, host } = await open('/programme/exploitation');
    const settle = async () => { await Promise.resolve(); await Promise.resolve(); fixture.detectChanges(); };
    el.querySelector<HTMLButtonElement>('.suite-ops-trigger')?.click();
    fixture.detectChanges();
    write(el, '#ops-ev-title', 'Panne');
    fixture.detectChanges();
    relais.signaler.mockResolvedValueOnce(null);
    el.querySelector<HTMLButtonElement>('.suite-ops-submit')?.click();
    await settle();
    expect(el.querySelector('#ops-ev-title')).not.toBeNull();
    expect(relais.signaler.mock.calls[0][0]).toMatchObject({
      sourceOutil: 'OUT-MCO-03', famille: 'mco', titre: 'Panne', programId: 'prg_1', contexte: { instance: 'i1', route: '/programme/exploitation' },
    });
    const recu: SuiteOpsReceipt = { deduplique: false, ticket: { id: 't', code: 'TCK-9' } };
    relais.signaler.mockResolvedValueOnce(recu);
    el.querySelector<HTMLButtonElement>('.suite-ops-submit')?.click();
    await settle();
    expect(el.querySelector('#ops-ev-title')).toBeNull();
    expect(el.querySelector('.astra-toast')?.textContent).toContain('TCK-9');
    expect(el.querySelector('.astra-toast a')?.getAttribute('href')).toBe('/ticketing');
    expect(host.seen).toHaveBeenCalledWith('reported');
    el.querySelector<HTMLButtonElement>('.astra-toast button')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.astra-toast')).toBeNull();
  });
});
