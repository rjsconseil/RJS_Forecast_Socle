import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../platform/interfaces.gen';
import { texteDuSite } from '../../core/textes';
import {
  SUITE_PAGE,
  SUITE_SEVERITIES,
  SuiteCheckComponent,
  SuiteCommandComponent,
  SuiteCopyComponent,
  SuiteDrawerComponent,
  SuiteFactsComponent,
  SuiteFieldComponent,
  SuiteFigurePipe,
  SuiteFilterComponent,
  SuiteGanttViewComponent,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  SuiteMarkdownViewComponent,
  SuiteMomentPipe,
  SuiteMoreComponent,
  SuiteOpenDirective,
  SuitePanelComponent,
  SuitePhaseComponent,
  SuiteSparklineComponent,
  SuiteStateComponent,
  SuiteStatePipe,
  SuiteSubmitComponent,
  SuiteTabsComponent,
  SuiteTimelineComponent,
  SuiteToolbarComponent,
  SuiteUptimeBarComponent,
  SuiteValueComponent,
  suiteMoment,
  suiteNumber,
  suiteRate,
  type SuiteGanttItem,
  type SuiteTabItem,
} from '../index';

@Component({
  selector: 'rjs-essai-blocs',
  imports: [
    SuiteCheckComponent, SuiteFieldComponent, SuiteFilterComponent, SuiteMoreComponent, SuiteOpenDirective, SuitePanelComponent, SuitePhaseComponent,
    SuiteStateComponent, SuiteStatePipe, SuiteSubmitComponent, SuiteTabsComponent, SuiteFigurePipe, SuiteMomentPipe,
  ],
  template: `
    <rjs-suite-tabs label="Vues" [tabs]="tabs" [(active)]="tab" />
    <rjs-suite-field name="titre" label="Titre" help="En une ligne" [(value)]="title" />
    <rjs-suite-field name="corps" kind="code" label="Corps" [(value)]="body" />
    <rjs-suite-field name="poids" kind="number" min="1" max="10" label="Poids" [(value)]="weight" />
    <rjs-suite-field name="choix" label="Choix" emptyLabel="Aucun" [options]="['P1', 'P2']" [(value)]="choice" />
    <rjs-suite-filter label="Gravité" [options]="['P1', 'P2']" [(value)]="filter" />
    <rjs-suite-check label="Chiffrée" [(checked)]="checked" />
    <rjs-suite-submit [disabled]="blocked()" (save)="seen('save')" (cancelled)="seen('cancel')" />
    <rjs-suite-more [total]="total()" [(shown)]="shown" />
    <rjs-suite-phase step="agir"><rjs-suite-panel title="Panneau" accent /></rjs-suite-phase>
    <rjs-suite-phase label="Étape 1" />
    <rjs-suite-state id="etat" [of]="severities" value="P1" label="92" />
    <output id="ecrit">{{ 'P2' | suiteState: severities }} {{ null | suiteFigure }} {{ null | suiteMoment }}</output>
    <div id="carte" (suiteOpen)="seen('open')"><button type="button" (click)="seen('inside')">Dedans</button></div>
    <table><tbody><tr id="ligne" (suiteOpen)="seen('row')"><td>Ligne</td></tr></tbody></table>
  `,
})
class Hote {
  readonly severities = SUITE_SEVERITIES;
  readonly tabs: readonly SuiteTabItem<'a' | 'b' | 'c'>[] = [{ id: 'a', label: 'A', count: 0 }, { id: 'b', key: 'libelle.commun.fermer' }, { id: 'c', label: 'C', count: null }];
  readonly tab = signal<'a' | 'b' | 'c'>('a');
  readonly title = signal('');
  readonly body = signal('');
  readonly weight = signal(3);
  readonly choice = signal('');
  readonly filter = signal<string>('');
  readonly checked = signal(false);
  readonly blocked = signal(true);
  readonly total = signal(SUITE_PAGE + 7);
  readonly shown = signal(SUITE_PAGE);
  readonly seen = vi.fn();
}

const rendered = <T>(fixture: ComponentFixture<T>, inputs: Record<string, unknown>) => {
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
};
const find = <T extends HTMLElement = HTMLElement>(root: HTMLElement, selector: string): T => {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`Rien ne répond à ${selector}`);
  return found;
};
const textsOf = (root: HTMLElement, selector: string) => [...root.querySelectorAll(selector)].map((item) => item.textContent?.trim());

describe('Poupée 6 · saisir et choisir', () => {
  const hote = () => {
    TestBed.configureTestingModule({ imports: [Hote] });
    const fixture = TestBed.createComponent(Hote);
    const el = rendered(fixture, {});
    const fill = (selector: string, value: string, event = 'input') => {
      const field = find<HTMLInputElement>(el, selector);
      field.value = value;
      field.dispatchEvent(new Event(event));
      fixture.detectChanges();
      return field;
    };
    return { fixture, el, fill, host: fixture.componentInstance };
  };

  it('les onglets se parcourent à la souris et aux flèches, en boucle, et montrent leur compte même à zéro', () => {
    const { fixture, el, host } = hote();
    const key = (name: string) => { find(el, '[role="tablist"]').dispatchEvent(new KeyboardEvent('keydown', { key: name, cancelable: true })); fixture.detectChanges(); return host.tab(); };
    expect(textsOf(el, '.suite-tab-count')).toEqual(['0']);
    expect([key('ArrowLeft'), key('ArrowRight'), key('End'), key('Home'), key('x')]).toEqual(['c', 'a', 'c', 'a', 'a']);
    (el.querySelectorAll('[role="tab"]')[1] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(find(el, '[role="tab"][aria-selected="true"]').textContent?.trim()).toBe(texteDuSite('libelle.commun.fermer'));
  });

  it('un champ est relié à son nom et à son aide, et écrit dans le signal de l’écran', () => {
    const { el, fill, host } = hote();
    expect(find(el, 'label[for="titre"]').textContent).toBe('Titre');
    expect(find(el, '#titre').getAttribute('aria-describedby')).toBe('titre-aide');
    expect(find(el, '#titre-aide').textContent).toBe('En une ligne');
    fill('#titre', 'Bonjour');
    fill('textarea#corps', 'a: 1');
    fill('#choix', 'P2', 'change');
    expect([host.title(), host.body(), host.choice()]).toEqual(['Bonjour', 'a: 1', 'P2']);
    expect(textsOf(el, '#choix option')).toEqual(['Aucun', 'P1', 'P2']);
  });

  it('un nombre en cours de frappe garde la dernière valeur juste, puis revient entre ses bornes', () => {
    const { fill, host } = hote();
    fill('#poids', '');
    expect(host.weight()).toBe(3);
    fill('#poids', '42');
    expect(fill('#poids', '42', 'change').value).toBe('10');
    expect(host.weight()).toBe(10);
  });

  it('un nombre facultatif se lit, ou vaut null', () => {
    expect([suiteNumber(' 12.5 '), suiteNumber(''), suiteNumber('abc'), suiteNumber('0')]).toEqual([12.5, null, null, 0]);
  });

  it('un filtre dit ce qu’il filtre quand il montre tout ; la case et l’envoi rendent leur geste', () => {
    const { fixture, el, fill, host } = hote();
    expect(textsOf(el, 'rjs-suite-filter option')[0]).toBe(texteDuSite('libelle.suite.bloc.filtre-tout', { filtre: 'Gravité' }));
    fill('rjs-suite-filter select', 'P1', 'change');
    expect(host.filter()).toBe('P1');
    find<HTMLInputElement>(el, 'rjs-suite-check input').click();
    expect(host.checked()).toBe(true);
    const [save, cancel] = el.querySelectorAll<HTMLButtonElement>('rjs-suite-submit button');
    expect(save.disabled).toBe(true);
    host.blocked.set(false);
    fixture.detectChanges();
    save.click();
    cancel.click();
    expect(host.seen.mock.calls.flat()).toEqual(['save', 'cancel']);
  });

  it('une longue liste dit combien il en reste ; le bouton disparaît quand tout est là', () => {
    const { fixture, el, host } = hote();
    const more = find<HTMLButtonElement>(el, 'rjs-suite-more button');
    expect(more.textContent).toContain('7');
    more.click();
    fixture.detectChanges();
    expect(host.shown()).toBe(2 * SUITE_PAGE);
    expect(el.querySelector('rjs-suite-more button')).toBeNull();
  });

  it('une carte s’ouvre au clic et avec Entrée, sans voler le geste de son bouton ; une ligne reste une ligne', () => {
    const { el, host } = hote();
    const card = find(el, '#carte');
    card.click();
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    find(card, 'button').click();
    find(card, 'button').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    find(el, '#ligne td').click();
    expect(host.seen.mock.calls.flat()).toEqual(['open', 'open', 'inside', 'row']);
    expect(card.getAttribute('role')).toBe('button');
    expect(find(el, '#ligne').hasAttribute('role')).toBe(false);
  });

  it('une phase et un panneau portent leur nom ; un état montre un chiffre sur sa teinte', () => {
    const { el } = hote();
    expect(textsOf(el, '.suite-phase-tag')).toEqual([texteDuSite('libelle.suite.phase.agir'), 'Étape 1']);
    const panel = find(el, 'rjs-suite-panel');
    expect(panel.classList).toContain('suite-panel-accent');
    expect(find(el, `#${panel.getAttribute('aria-labelledby')}`).textContent).toBe('Panneau');
    expect(find(el, '#etat').textContent?.trim()).toBe('92');
    expect(find(el, '#ecrit').textContent?.trim()).toBe('P2 — —');
  });
});

describe('Poupée 6 · le tiroir', () => {
  it('se ferme avec Échap, la croix ou un clic à côté, et c’est l’écran qui décide', () => {
    TestBed.configureTestingModule({ imports: [SuiteDrawerComponent] });
    const fixture = TestBed.createComponent(SuiteDrawerComponent);
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    const el = rendered(fixture, { open: true, title: 'Détail', subtitle: 'TCK-001' });
    const dialog = find<HTMLDialogElement>(el, 'dialog');
    expect(dialog.open).toBe(true);
    const escape = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    find<HTMLButtonElement>(el, '.suite-drawer-close').click();
    find(el, '.suite-drawer-body').click();
    dialog.click();
    expect(closed).toHaveBeenCalledTimes(3);
    expect(dialog.open).toBe(true);
    rendered(fixture, { open: false });
    expect(dialog.open).toBe(false);
  });

  it('montre le refus de cette saisie, jamais celui d’avant l’ouverture', () => {
    TestBed.configureTestingModule({ imports: [SuiteDrawerComponent] });
    const fixture = TestBed.createComponent(SuiteDrawerComponent);
    rendered(fixture, { error: 'Ancien refus' });
    const el = rendered(fixture, { open: true });
    expect(el.querySelector('[role="alert"]')).toBeNull();
    rendered(fixture, { error: null });
    rendered(fixture, { error: 'Ancien refus' });
    expect(find(el, '[role="alert"]').textContent).toBe('Ancien refus');
  });
});

describe('Poupée 6 · montrer une valeur', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('un taux sans rien de compté n’est ni juste ni faux', () => {
    expect(suiteRate(100, 0, 95)).toEqual({ value: '—', tone: 'neutral' });
    expect(suiteRate(null, 4, 95)).toEqual({ value: '—', tone: 'neutral' });
    expect(suiteRate(95, 4, 95).tone).toBe('ok');
    expect(suiteRate(94.9, 4, 95)).toMatchObject({ tone: 'warn', value: expect.stringContaining('94,9') });
  });

  it('un jour et un moment se lisent au format du site, une absence par un tiret', () => {
    expect(suiteMoment(null)).toBe('—');
    expect(suiteMoment('2026-12-27')).not.toContain('2026-12-27');
    expect(suiteMoment('2026-12-27T08:00:00Z').length).toBeGreaterThan(suiteMoment('2026-12-27').length);
  });

  it('les chiffres clés mènent à l’outil qu’ils nomment, et à lui seul', () => {
    TestBed.configureTestingModule({ imports: [SuiteKpiStripComponent], providers: [provideRouter([])] });
    const el = rendered(TestBed.createComponent(SuiteKpiStripComponent), {
      items: [
        { id: 'k1', label: 'Tickets', value: 8, tone: 'info', hint: 'ouverts', tool: 'programme-tickets' },
        { id: 'k2', label: 'Nuits', value: '—' },
        { id: 'k3', label: 'Ailleurs', value: 1, tool: 'inconnu' },
      ],
    });
    expect(textsOf(el, '.suite-kpi-value')).toEqual(['8', '—', '1']);
    expect([...el.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual(['/programme/tickets']);
  });

  it('les données courtes et les valeurs longues', () => {
    TestBed.configureTestingModule({ imports: [SuiteFactsComponent, SuiteValueComponent] });
    const facts = rendered(TestBed.createComponent(SuiteFactsComponent), { items: [{ label: 'Port', value: null }, { label: 'Nom', value: 'api', hint: 'locale' }] });
    expect(textsOf(facts, '.suite-fact-value')).toEqual(['—', 'api']);
    const fixture = TestBed.createComponent(SuiteValueComponent);
    const value = rendered(fixture, { text: 'court' });
    expect(value.querySelector('details')).toBeNull();
    rendered(fixture, { text: 'x'.repeat(2000) });
    expect(find(value, 'summary code').textContent).toHaveLength(161);
    expect(value.querySelector('pre')).toBeNull();
    find(value, 'details').dispatchEvent(new Event('toggle'));
    fixture.detectChanges();
    expect(find(value, 'pre').textContent).toHaveLength(2000);
  });

  it('« Copier » le dit quand c’est fait, et seulement alors', async () => {
    const writeText = vi.fn().mockRejectedValueOnce(new Error('refusé')).mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    TestBed.configureTestingModule({ imports: [SuiteCommandComponent, SuiteCopyComponent] });
    const fixture = TestBed.createComponent(SuiteCommandComponent);
    const el = rendered(fixture, { label: 'Vérifier', text: 'npm test' });
    const click = async () => { find<HTMLButtonElement>(el, 'button').click(); await new Promise((next) => setTimeout(next)); fixture.detectChanges(); return find(el, 'button').textContent?.trim(); };
    expect(await click()).toBe(texteDuSite('libelle.suite.bloc.copier'));
    expect(await click()).toBe(texteDuSite('libelle.suite.bloc.copie'));
    expect(writeText).toHaveBeenLastCalledWith('npm test');
    rendered(fixture, { text: 'npm start' });
    expect(find(el, 'button').textContent?.trim()).toBe(texteDuSite('libelle.suite.bloc.copier'));
  });
});

describe('Poupée 6 · dessiner une mesure', () => {
  it('la disponibilité : une case par jour, qui dit son jour et son état ; trente cases vides sans mesure', () => {
    TestBed.configureTestingModule({ imports: [SuiteUptimeBarComponent] });
    const fixture = TestBed.createComponent(SuiteUptimeBarComponent);
    const el = rendered(fixture, { label: 'Disponibilité' });
    expect(el.querySelectorAll('.suite-uptime-seg[data-status="empty"]')).toHaveLength(30);
    rendered(fixture, {
      summary: '99,95 %',
      days: [
        { date: '2026-12-25', status: 'ok', availabilityPct: 100 },
        { date: '2026-12-26', status: 'warn', availabilityPct: null, detail: 'Sonde lente' },
        { date: '2026-12-27', status: 'fail', availabilityPct: 95 },
      ],
    });
    expect([...el.querySelectorAll('.suite-uptime-seg')].map((seg) => seg.getAttribute('data-status'))).toEqual(['ok', 'warn', 'fail']);
    const [, lente, coupee] = textsOf(el, '.suite-uptime-seg title');
    expect(lente).toBe([suiteMoment('2026-12-26'), texteDuSite('libelle.suite.jour.partiel'), 'Sonde lente'].join(' · '));
    expect(coupee).toContain('95');
    expect(find(el, 'svg').getAttribute('aria-label')).toBe('Disponibilité : 99,95 %');
  });

  it('une courbe : sans mesure elle le dit, puis montre la dernière et place ses seuils', () => {
    TestBed.configureTestingModule({ imports: [SuiteSparklineComponent] });
    const fixture = TestBed.createComponent(SuiteSparklineComponent);
    const el = rendered(fixture, { label: 'p95', points: [Number.NaN, Number.POSITIVE_INFINITY], thresholdWarn: 100 });
    expect(el.querySelector('svg')).toBeNull();
    expect(find(el, '.suite-sparkline-none').textContent).toBe(texteDuSite('libelle.suite.bloc.sans-mesure'));
    rendered(fixture, { points: [42], thresholdWarn: null });
    expect(find(el, '.suite-sparkline-value').textContent).toBe('42');
    rendered(fixture, { points: [10, 50, 120.456], unit: 'ms', thresholdWarn: 100, thresholdCrit: 200, hint: '24 h' });
    expect(find(el, '.suite-sparkline-value').textContent).toBe('120,46 ms');
    expect(Number(find(el, '.suite-sparkline-threshold-crit').getAttribute('y1'))).toBeLessThan(Number(find(el, '.suite-sparkline-threshold-warn').getAttribute('y1')));
    rendered(fixture, { valueText: '2 min' });
    expect(find(el, '.suite-sparkline-value').textContent).toBe('2 min');
  });

  it('une jauge reste entre 0 et 100 et ne montre sa cible que si elle existe', () => {
    TestBed.configureTestingModule({ imports: [SuiteGaugeComponent] });
    const fixture = TestBed.createComponent(SuiteGaugeComponent);
    const el = rendered(fixture, { label: 'SLO', value: Number.NaN });
    const bar = find(el, '[role="progressbar"]');
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    rendered(fixture, { value: 120, target: 99.9, formattedValue: '99,95 %', hint: '30 jours' });
    expect(bar.getAttribute('aria-valuenow')).toBe('100');
    expect(find(el, '.suite-gauge-target').getAttribute('x1')).toBe('99.9%');
    expect(find(el, '.suite-gauge-hint').textContent).toBe('30 jours');
    rendered(fixture, { value: -15, target: Number.NaN, formattedValue: '' });
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    expect(el.querySelector('.suite-gauge-target')).toBeNull();
  });
});

describe('Poupée 6 · lire une suite', () => {
  it('la barre d’une liste cherche, ou se passe de recherche', () => {
    TestBed.configureTestingModule({ imports: [SuiteToolbarComponent] });
    const fixture = TestBed.createComponent(SuiteToolbarComponent);
    const search = vi.fn();
    fixture.componentInstance.searchChange.subscribe(search);
    const el = rendered(fixture, { searchPlaceholder: 'Filtrer' });
    const input = find<HTMLInputElement>(el, 'input');
    input.value = 'backup';
    input.dispatchEvent(new Event('input'));
    expect(search).toHaveBeenCalledWith('backup');
    rendered(fixture, { showSearch: false });
    expect(el.querySelector('input')).toBeNull();
  });

  it('un fil vide le dit ; sinon chaque fait porte son moment, son détail et son auteur', () => {
    TestBed.configureTestingModule({ imports: [SuiteTimelineComponent] });
    const fixture = TestBed.createComponent(SuiteTimelineComponent);
    const el = rendered(fixture, { items: [], emptyText: 'Rien encore' });
    expect(el.textContent?.trim()).toBe('Rien encore');
    rendered(fixture, { items: [{ id: 'e1', at: '2026-12-27T08:00:00Z', title: 'Création', detail: 'OK', author: 'Ana', badge: 'statut', tone: 'ok' }] });
    expect(find(el, 'time').textContent).toBe(suiteMoment('2026-12-27T08:00:00Z'));
    expect(textsOf(el, '.suite-timeline-detail, .suite-timeline-author')).toEqual(['OK', 'Ana']);
  });

  it('un texte mis en forme rend titres, listes, citations et code, sans HTML du contenu', () => {
    TestBed.configureTestingModule({ imports: [SuiteMarkdownViewComponent] });
    const fixture = TestBed.createComponent(SuiteMarkdownViewComponent);
    const el = rendered(fixture, {
      content: ['## Diagnostic', 'Vérifier **PostgreSQL** via `npm run base:verifier`.', '<b>brut</b>', '> Attention au schéma.', '- Étape 1', '- Étape 2', '1. Lancer', '```bash', 'npm run base:verifier', '```'].join('\n'),
    });
    expect(find(el, '.suite-md-h2').textContent?.trim()).toBe('Diagnostic');
    expect(find(el, 'strong').textContent).toBe('PostgreSQL');
    expect(el.querySelector('b')).toBeNull();
    expect(find(el, '.suite-md-code').textContent).toBe('npm run base:verifier');
    expect(el.querySelectorAll('ul li')).toHaveLength(2);
    expect(el.querySelectorAll('ol li')).toHaveLength(1);
    expect(find(el, 'pre').textContent).toContain('npm run base:verifier');
    // Une tabulation ou une espace insécable après le signe ne fige pas la lecture.
    rendered(fixture, { content: '##\u00a0Étapes\n###\tDétail\n>\u00a0Citation\nFin' });
    expect(find(el, '.suite-md-h2').textContent).toContain('Étapes');
    expect(find(el, '.suite-md-h3').textContent).toContain('Détail');
    expect(find(el, '.suite-md-quote').textContent).toContain('Citation');
  });

  it('le calendrier en barres place les tâches, signale une attente en rond et ouvre le projet', () => {
    TestBed.configureTestingModule({ imports: [SuiteGanttViewComponent] });
    const fixture = TestBed.createComponent(SuiteGanttViewComponent);
    const picked = vi.fn();
    fixture.componentInstance.selectProject.subscribe(picked);
    const task: SuiteGanttItem = {
      id: 'ptk_1', programId: 'prg_1', projectId: 'pjt_1', projectCode: 'PRG-V2', projectTitle: 'V2', streamCode: 'V5', code: 'PTK-001', title: 'Jalon 1',
      owner: 'Ops', status: 'P1', priority: 'P1', weight: 3, isMilestone: true, dependsOnTaskId: null, dependsOnCode: '', depth: 0, hasCycle: true,
      startDate: '2026-12-20', endDate: '2026-12-28', durationDays: 8, isOverdue: false, isCritical: true,
    };
    const el = rendered(fixture, { title: 'Calendrier', cycleAlertText: 'Attente en rond', states: SUITE_SEVERITIES, items: [task], emptyText: 'Aucune tâche' });
    expect(el.textContent).toContain('Attente en rond');
    // Dernier jour compris : une tâche seule occupe toute la fenêtre.
    expect(find(el, '.suite-gantt-bar').style.width).toBe('100%');
    find<HTMLButtonElement>(el, '.suite-gantt-label').click();
    expect(picked).toHaveBeenCalledWith('pjt_1');
    rendered(fixture, { items: [] });
    expect(el.textContent).toContain('Aucune tâche');
  });
});
