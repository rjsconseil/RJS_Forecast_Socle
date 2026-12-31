import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import {
  SuiteBadgeComponent,
  SuiteCommandPaletteComponent,
  SuiteDrawerComponent,
  SuiteGanttViewComponent,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  SuiteMarkdownViewComponent,
  SuiteOpsReportButtonComponent,
  SuiteShellComponent,
  SuiteSparklineComponent,
  SuiteTimelineComponent,
  SuiteToolbarComponent,
  SuiteUptimeBarComponent,
} from './index';

describe('Cadre 1 (suite-cadre) · composants génériques MPV réutilisables', () => {
  it('SuiteShellComponent affiche le bandeau MPV, les étapes teintées, les onglets, + Nouveau, le rail 5 modules et les ponts', () => {
    TestBed.configureTestingModule({
      imports: [SuiteShellComponent],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(SuiteShellComponent);
    const onCreate = vi.fn();
    const onDismiss = vi.fn();
    fixture.componentInstance.createSelect.subscribe(onCreate);
    fixture.componentInstance.toastDismiss.subscribe(onDismiss);

    fixture.componentRef.setInput('brandMark', 'PRG');
    fixture.componentRef.setInput('brandTitle', 'Suite Test');
    fixture.componentRef.setInput('brandSubtitle', 'Moteur 2');
    fixture.componentRef.setInput('eyebrow', 'Poste');
    fixture.componentRef.setInput('title', 'Cockpit');
    fixture.componentRef.setInput('helpText', 'Synthèse opérationnelle.');
    fixture.componentRef.setInput('part', 'projets');
    fixture.componentRef.setInput('backLabel', 'Accueil');
    fixture.componentRef.setInput('tabsNote', 'Porte 8/8');
    fixture.componentRef.setInput('steps', [
      { id: 's1', label: 'Cockpit', link: '/test', teinte: 'quotidien', before: true },
      { id: 's2', label: 'Projets', link: '/test/projets', teinte: 'projets', active: true },
    ]);
    fixture.componentRef.setInput('navItems', [
      { id: 'c', label: 'Cockpit', icon: '⌘', link: '/test', exact: true },
      { id: 't', label: 'Tickets', icon: '!', link: '/test/tickets', badge: 3, badgeTone: 'warn' },
    ]);
    fixture.componentRef.setInput('createItems', [
      { kind: 'project', label: 'Projet', icon: 'projets', key: 'P', teinte: 'projets' },
      { kind: 'ticket', label: 'Ticket', icon: 'meteo', key: 'T', teinte: 'cycles' },
    ]);
    fixture.componentRef.setInput('bridges', [
      { id: 'b1', partLabel: 'Portail', label: 'Outils', value: '9/9', hint: 'Synchronisés', link: '/portail', teinte: 'patrimoine', icon: 'patrimoine', state: 'ok' },
    ]);
    fixture.componentRef.setInput('closingBanner', { title: 'Alerte', text: '1 ticket P1', link: '/test/tickets', linkLabel: 'Voir' });
    fixture.componentRef.setInput('toast', { text: 'Projet créé', link: '/test/projets', linkLabel: 'Ouvrir' });
    fixture.componentRef.setInput('priorityFocus', { title: 'Priorité', detail: 'Vérifier la porte 8/8', tone: 'warning' });
    fixture.componentRef.setInput('engines', [
      { id: 'm1', label: 'M1', ok: true, detail: 'public' },
      { id: 'm2', label: 'M2', ok: true, detail: 'Program' },
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.hasAttribute('data-interface-frame')).toBe(true);
    expect(el.getAttribute('data-part')).toBe('projets');
    expect(el.querySelectorAll('.astra-part-steps li').length).toBe(2);
    expect(el.querySelectorAll('.suite-nav-link').length).toBe(2);
    expect(el.querySelectorAll('.suite-engines rjs-suite-badge').length).toBe(2);
    expect(el.querySelector('.suite-back-link')?.getAttribute('href')).toBe('/modules');
    expect(el.querySelector('.astra-closing-banner')).not.toBeNull();
    expect(el.querySelectorAll('.astra-bridge').length).toBe(1);
    expect(el.querySelector('.astra-tabs-note')?.textContent?.trim()).toBe('Porte 8/8');

    // Menu + Nouveau puis sélection
    (el.querySelector('.astra-new-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.astra-new-menu button').length).toBe(2);
    (el.querySelector('.astra-new-menu button') as HTMLButtonElement).click();
    expect(onCreate).toHaveBeenCalledWith('project');

    // Fermeture toast
    (el.querySelector('.astra-toast button') as HTMLButtonElement).click();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('SuiteUptimeBarComponent rend les segments 30 jours et les statuts ok/warn/fail/empty', () => {
    TestBed.configureTestingModule({ imports: [SuiteUptimeBarComponent] });
    const fixture = TestBed.createComponent(SuiteUptimeBarComponent);
    fixture.componentRef.setInput('label', 'Disponibilité 30j');
    fixture.componentRef.setInput('summary', '99,95 %');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.suite-uptime-seg').length).toBe(30);

    fixture.componentRef.setInput('days', [
      { date: '2026-12-25', status: 'ok', availabilityPct: 100 },
      { date: '2026-12-26', status: 'warn', availabilityPct: 99.5 },
      { date: '2026-12-27', status: 'fail', availabilityPct: 95 },
    ]);
    fixture.detectChanges();
    const segs = fixture.nativeElement.querySelectorAll('.suite-uptime-seg');
    expect(segs.length).toBe(3);
    expect(segs[0].getAttribute('data-status')).toBe('ok');
    expect(segs[1].getAttribute('data-status')).toBe('warn');
    expect(segs[2].getAttribute('data-status')).toBe('fail');
  });

  it('SuiteMarkdownViewComponent lit un titre ou une citation suivis d’une tabulation ou d’une espace insécable, sans se figer', () => {
    TestBed.configureTestingModule({ imports: [SuiteMarkdownViewComponent] });
    const fixture = TestBed.createComponent(SuiteMarkdownViewComponent);
    fixture.componentRef.setInput('content', '##\u00a0Étapes\n###\tDétail\n>\u00a0Citation\nFin');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.suite-md-h2')?.textContent).toContain('Étapes');
    expect(root.querySelector('.suite-md-h3')?.textContent).toContain('Détail');
    expect(root.querySelector('.suite-md-quote')?.textContent).toContain('Citation');
  });

  it('SuiteMarkdownViewComponent rend titres, listes, citations et blocs code sans innerHTML', () => {
    TestBed.configureTestingModule({ imports: [SuiteMarkdownViewComponent] });
    const fixture = TestBed.createComponent(SuiteMarkdownViewComponent);
    fixture.componentRef.setInput('copyLabel', 'Copier');
    fixture.componentRef.setInput('content', [
      '## Diagnostic',
      'Vérifier **PostgreSQL** via `npm run base:verifier`.',
      '> Attention au schéma.',
      '- Étape 1',
      '- Étape 2',
      '1. Lancer le contrôle',
      '```bash',
      'npm run base:verifier',
      '```',
    ].join('\n'));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.suite-md-h2')?.textContent?.trim()).toBe('Diagnostic');
    expect(el.querySelector('strong')?.textContent).toBe('PostgreSQL');
    expect(el.querySelector('.suite-md-code')?.textContent).toBe('npm run base:verifier');
    expect(el.querySelector('.suite-md-quote')).not.toBeNull();
    expect(el.querySelectorAll('ul li').length).toBe(2);
    expect(el.querySelectorAll('ol li').length).toBe(1);
    expect(el.querySelector('.suite-md-pre')?.textContent).toContain('npm run base:verifier');
  });

  it('SuiteKpiStripComponent rend les cartes KPI et émet selectKpi au clic si cliquable', () => {
    TestBed.configureTestingModule({ imports: [SuiteKpiStripComponent] });
    const fixture = TestBed.createComponent(SuiteKpiStripComponent);
    const spy = vi.fn();
    fixture.componentInstance.selectKpi.subscribe(spy);
    fixture.componentRef.setInput('items', [
      { id: 'k1', label: 'Livrables', value: 8, tone: 'info', clickable: true },
      { id: 'k2', label: 'Tickets', value: 2, tone: 'warn', clickable: false },
    ]);
    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('.suite-kpi-card');
    expect(cards.length).toBe(2);
    (cards[0] as HTMLElement).click();
    (cards[1] as HTMLElement).click();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0].id).toBe('k1');
  });

  it('SuiteDrawerComponent s’ouvre, ferme sur Escape et sur clic bouton fermer', () => {
    TestBed.configureTestingModule({ imports: [SuiteDrawerComponent] });
    const fixture = TestBed.createComponent(SuiteDrawerComponent);
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('title', 'Détail');
    fixture.componentRef.setInput('subtitle', 'TCK-001');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
    fixture.componentInstance.onEscape();
    expect(closed).toHaveBeenCalledTimes(1);
    (fixture.nativeElement.querySelector('.suite-drawer-close') as HTMLButtonElement).click();
    expect(closed).toHaveBeenCalledTimes(2);
  });

  it('SuiteToolbarComponent, SuiteTimelineComponent et SuiteBadgeComponent rendent leurs états', () => {
    TestBed.configureTestingModule({
      imports: [SuiteToolbarComponent, SuiteTimelineComponent, SuiteBadgeComponent],
    });
    const tb = TestBed.createComponent(SuiteToolbarComponent);
    const onSearch = vi.fn();
    tb.componentInstance.searchChange.subscribe(onSearch);
    tb.componentRef.setInput('searchPlaceholder', 'Filtrer');
    tb.detectChanges();
    const input = tb.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'backup';
    input.dispatchEvent(new Event('input'));
    expect(onSearch).toHaveBeenCalledWith('backup');

    const tl = TestBed.createComponent(SuiteTimelineComponent);
    tl.componentRef.setInput('items', [
      { id: 'e1', at: '2026-12-27T08:00:00Z', title: 'Création', detail: 'OK', badge: 'statut', tone: 'ok' },
    ]);
    tl.detectChanges();
    expect(tl.nativeElement.querySelectorAll('.suite-timeline-item').length).toBe(1);
  });

  it('SuiteSparklineComponent couvre série vide, 1 point, plusieurs points, décimaux, unité et seuils warn/crit', () => {
    TestBed.configureTestingModule({ imports: [SuiteSparklineComponent] });
    const fixture = TestBed.createComponent(SuiteSparklineComponent);
    const el = fixture.nativeElement as HTMLElement;

    fixture.componentRef.setInput('label', 'p95');
    fixture.componentRef.setInput('points', [Number.NaN, Number.POSITIVE_INFINITY]);
    fixture.componentRef.setInput('thresholdWarn', 100);
    fixture.componentRef.setInput('thresholdCrit', 250);
    fixture.detectChanges();
    const svg = el.querySelector('svg[role="img"]') as SVGElement;
    expect(svg.getAttribute('aria-label')).toBe('p95: —');
    expect(el.querySelector('.suite-sparkline-empty-line')).not.toBeNull();

    fixture.componentRef.setInput('points', [42]);
    fixture.componentRef.setInput('thresholdWarn', null);
    fixture.componentRef.setInput('thresholdCrit', null);
    fixture.componentRef.setInput('tone', 'info');
    fixture.detectChanges();
    expect(el.querySelector('.suite-sparkline-value')?.textContent?.trim()).toBe('42');

    fixture.componentRef.setInput('points', [10, 50, 120.456]);
    fixture.componentRef.setInput('unit', 'ms');
    fixture.componentRef.setInput('tone', 'warn');
    fixture.componentRef.setInput('thresholdWarn', 100);
    fixture.componentRef.setInput('thresholdCrit', 200);
    fixture.detectChanges();
    expect(el.querySelector('.suite-sparkline-value')?.textContent?.trim()).toBe('120.46 ms');
    const warnLine = el.querySelector('.suite-sparkline-threshold-warn');
    const critLine = el.querySelector('.suite-sparkline-threshold-crit');
    expect(Number(critLine?.getAttribute('y1'))).toBeLessThan(Number(warnLine?.getAttribute('y1')));
  });

  it('SuiteGaugeComponent couvre progression bornée 0..100, cible SLO optionnelle, formattedValue et hint', () => {
    TestBed.configureTestingModule({ imports: [SuiteGaugeComponent] });
    const fixture = TestBed.createComponent(SuiteGaugeComponent);
    const el = fixture.nativeElement as HTMLElement;

    fixture.componentRef.setInput('label', 'SLO');
    fixture.componentRef.setInput('value', Number.NaN);
    fixture.detectChanges();
    const bar = el.querySelector('[role="progressbar"]') as SVGElement;
    expect(bar.getAttribute('aria-valuenow')).toBe('0');

    fixture.componentRef.setInput('value', 120);
    fixture.componentRef.setInput('target', 99.9);
    fixture.componentRef.setInput('formattedValue', '99,95 %');
    fixture.componentRef.setInput('hint', '30d');
    fixture.componentRef.setInput('tone', 'ok');
    fixture.detectChanges();
    expect(bar.getAttribute('aria-valuenow')).toBe('100');
    expect(el.querySelector('.suite-gauge-hint')?.textContent?.trim()).toBe('30d');

    fixture.componentRef.setInput('value', -15);
    fixture.componentRef.setInput('target', Number.NaN);
    fixture.componentRef.setInput('formattedValue', '');
    fixture.componentRef.setInput('hint', '');
    fixture.detectChanges();
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
  });

  it('SuiteShellComponent gère raccourcis clavier (+, Escape, lettre), menu Créer, rail outils et toast', () => {
    TestBed.configureTestingModule({
      imports: [SuiteShellComponent],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(SuiteShellComponent);
    const created: string[] = [];
    let dismissed = false;
    fixture.componentInstance.createSelect.subscribe((k) => created.push(k));
    fixture.componentInstance.toastDismiss.subscribe(() => { dismissed = true; });
    fixture.componentRef.setInput('brandMark', 'PRG');
    fixture.componentRef.setInput('brandTitle', 'Programme');
    fixture.componentRef.setInput('title', 'Cockpit');
    fixture.componentRef.setInput('navItems', []);
    fixture.componentRef.setInput('createItems', [
      { kind: 'project', label: 'Projet', icon: 'projets', key: 'P', teinte: 'projets' },
      { kind: 'risk', label: 'Risque', icon: 'meteo', key: 'R', teinte: 'budget' },
    ]);
    fixture.componentRef.setInput('toast', { text: 'Créé', link: '/programme', linkLabel: 'Ouvrir' });
    fixture.componentRef.setInput('priorityFocus', { title: 'Nominal', detail: 'OK', tone: 'success' });
    fixture.detectChanges();

    // Raccourci '+' ouvre le menu, 'P' déclenche createSelect('project')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.astra-new-menu')).not.toBeNull();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p' }));
    fixture.detectChanges();
    expect(created).toEqual(['project']);

    // Ouverture + fermeture Escape + fermeture clic extérieur
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    fixture.detectChanges();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.astra-new-menu')).toBeNull();

    // Bouton outils + fermeture toast
    (fixture.nativeElement.querySelector('.astra-tools-jump') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('.astra-toast button') as HTMLButtonElement).click();
    expect(dismissed).toBe(true);
  });

  it('SuiteCommandPaletteComponent gère ⌘K, la saisie de recherche, la sélection et Escape', () => {
    TestBed.configureTestingModule({ imports: [SuiteCommandPaletteComponent] });
    const fixture = TestBed.createComponent(SuiteCommandPaletteComponent);
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const onQuery = vi.fn();
    const onSelect = vi.fn();
    fixture.componentInstance.openRequested.subscribe(onOpen);
    fixture.componentInstance.closed.subscribe(onClose);
    fixture.componentInstance.queryChange.subscribe(onQuery);
    fixture.componentInstance.selectItem.subscribe(onSelect);
    fixture.componentRef.setInput('title', 'Recherche');
    fixture.componentRef.setInput('closeLabel', 'Fermer');
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
    expect(onOpen).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('results', [
      { entityType: 'kb', id: 'kba_1', code: 'KB-001', title: 'Architecture', subtitle: 'doc', route: '/programme/connaissance', status: 'publie' },
    ]);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'arch';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(onQuery).toHaveBeenCalledWith('arch');

    (fixture.nativeElement.querySelector('.suite-cmdk-item') as HTMLButtonElement).click();
    expect(onSelect).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('SuiteOpsReportButtonComponent ouvre le tiroir et émet un événement OPS normalisé', () => {
    TestBed.configureTestingModule({ imports: [SuiteOpsReportButtonComponent] });
    const fixture = TestBed.createComponent(SuiteOpsReportButtonComponent);
    const emitted: unknown[] = [];
    fixture.componentInstance.submitted.subscribe((d) => emitted.push(d));
    fixture.componentRef.setInput('buttonLabel', 'Signaler');
    fixture.componentRef.setInput('submitLabel', 'Envoyer');
    fixture.componentRef.setInput('defaultComponent', 'programme');
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.suite-ops-trigger') as HTMLButtonElement).click();
    fixture.detectChanges();
    const titleInput = fixture.nativeElement.querySelector('#ops-ev-title') as HTMLInputElement;
    titleInput.value = 'Bug détecté';
    titleInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.suite-ops-btn-primary') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(emitted.length).toBe(1);
    // Le tiroir et la saisie restent tant que l'application n'a pas confirmé l'envoi.
    expect((fixture.nativeElement.querySelector('#ops-ev-title') as HTMLInputElement).value).toBe('Bug détecté');
    fixture.componentInstance.fermer();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#ops-ev-title')).toBeNull();
  });

  it('SuiteGanttViewComponent projette les barres, signale les cycles SQL et émet la sélection projet', () => {
    TestBed.configureTestingModule({ imports: [SuiteGanttViewComponent] });
    const fixture = TestBed.createComponent(SuiteGanttViewComponent);
    const picked: string[] = [];
    fixture.componentInstance.selectProject.subscribe((id) => picked.push(id));
    fixture.componentRef.setInput('title', 'Gantt SQL');
    fixture.componentRef.setInput('cycleAlertText', 'Cycle SQL détecté');
    fixture.componentRef.setInput('items', [
      {
        id: 'ptk_1', programId: 'prg_1', projectId: 'pjt_1', projectCode: 'PRG-V2', projectTitle: 'V2',
        streamCode: 'V5', code: 'PTK-001', title: 'Jalon 1', owner: 'Ops', status: 'en_cours', priority: 'P1',
        weight: 3, isMilestone: true, dependsOnTaskId: null, dependsOnCode: '', depth: 0, hasCycle: true,
        startDate: '2026-12-20', endDate: '2026-12-28', durationDays: 8, isOverdue: false, isCritical: true,
      },
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cycle SQL détecté');
    // Dernier jour compris : une tâche seule occupe toute la fenêtre.
    expect((fixture.nativeElement.querySelector('.suite-gantt-bar') as HTMLElement).style.width).toBe('100%');
    (fixture.nativeElement.querySelector('.suite-gantt-label') as HTMLButtonElement).click();
    expect(picked).toEqual(['pjt_1']);
  });
});
