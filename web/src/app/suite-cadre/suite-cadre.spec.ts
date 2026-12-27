import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteGaugeComponent,
  SuiteKpiStripComponent,
  SuiteShellComponent,
  SuiteSparklineComponent,
  SuiteTimelineComponent,
  SuiteToolbarComponent,
} from './index';

describe('Cadre 1 (suite-cadre) · composants génériques réutilisables', () => {
  it('SuiteShellComponent affiche la marque, le rail de navigation avec badges et les pastilles moteurs', () => {
    TestBed.configureTestingModule({
      imports: [SuiteShellComponent],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(SuiteShellComponent);
    fixture.componentRef.setInput('brandMark', 'PRG');
    fixture.componentRef.setInput('brandTitle', 'Suite Test');
    fixture.componentRef.setInput('brandSubtitle', 'Moteur 2');
    fixture.componentRef.setInput('eyebrow', 'Poste');
    fixture.componentRef.setInput('title', 'Cockpit');
    fixture.componentRef.setInput('backLabel', 'Accueil');
    fixture.componentRef.setInput('navItems', [
      { id: 'c', label: 'Cockpit', icon: '⌘', link: '/test', exact: true },
      { id: 't', label: 'Tickets', icon: '!', link: '/test/tickets', badge: 3, badgeTone: 'warn' },
    ]);
    fixture.componentRef.setInput('engines', [
      { id: 'm1', label: 'M1', ok: true, detail: 'public' },
      { id: 'm2', label: 'M2', ok: true, detail: 'Program' },
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.suite-nav-link').length).toBe(2);
    expect(el.querySelectorAll('.suite-engines rjs-suite-badge').length).toBe(2);
    expect(el.querySelector('.suite-back-link')?.getAttribute('href')).toBe('/modules');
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

    // 1. Points vides (y compris valeurs non finies filtrées) + seuils non affichés sans points
    fixture.componentRef.setInput('label', 'p95');
    fixture.componentRef.setInput('points', [Number.NaN, Number.POSITIVE_INFINITY]);
    fixture.componentRef.setInput('thresholdWarn', 100);
    fixture.componentRef.setInput('thresholdCrit', 250);
    fixture.detectChanges();
    const svg = el.querySelector('svg[role="img"]') as SVGElement;
    expect(svg).not.toBeNull();
    expect(svg.getAttribute('viewBox')).toBe('0 0 240 64');
    expect(svg.getAttribute('aria-label')).toBe('p95: —');
    expect(el.querySelector('.suite-sparkline-empty-line')).not.toBeNull();
    expect(el.querySelector('polyline')).toBeNull();
    expect(el.querySelector('.suite-sparkline-threshold-warn')).toBeNull();
    expect(el.querySelector('.suite-sparkline-threshold-crit')).toBeNull();

    // 2. Un seul point (sans seuils, sans unité) → ligne horizontale centrée (span === 0)
    fixture.componentRef.setInput('points', [42]);
    fixture.componentRef.setInput('thresholdWarn', null);
    fixture.componentRef.setInput('thresholdCrit', null);
    fixture.componentRef.setInput('tone', 'info');
    fixture.detectChanges();
    expect(el.querySelector('.suite-sparkline')?.getAttribute('data-tone')).toBe('info');
    expect(el.querySelector('.suite-sparkline-value')?.textContent?.trim()).toBe('42');
    expect(el.querySelector('polyline')?.getAttribute('points')).toBe('6,32 234,32');
    expect(el.querySelector('polygon')?.getAttribute('points')).toBe('6,32 234,32 234,56 6,56');
    expect(el.querySelector('circle')?.getAttribute('cx')).toBe('234');
    expect(el.querySelector('circle')?.getAttribute('cy')).toBe('32');

    // 3. Plusieurs points + valeur décimale + unité + seuils warn et crit
    fixture.componentRef.setInput('points', [10, 50, 120.456]);
    fixture.componentRef.setInput('unit', 'ms');
    fixture.componentRef.setInput('tone', 'warn');
    fixture.componentRef.setInput('thresholdWarn', 100);
    fixture.componentRef.setInput('thresholdCrit', 200);
    fixture.detectChanges();
    expect(el.querySelector('.suite-sparkline-value')?.textContent?.trim()).toBe('120.46 ms');
    expect(svg.getAttribute('aria-label')).toBe('p95: 120.46 ms');
    const polyPts = el.querySelector('polyline')?.getAttribute('points') ?? '';
    expect(polyPts.split(' ').length).toBe(3);
    const warnLine = el.querySelector('.suite-sparkline-threshold-warn');
    const critLine = el.querySelector('.suite-sparkline-threshold-crit');
    expect(warnLine).not.toBeNull();
    expect(critLine).not.toBeNull();
    expect(Number(critLine?.getAttribute('y1'))).toBeLessThan(Number(warnLine?.getAttribute('y1')));
  });

  it('SuiteGaugeComponent couvre progression bornée 0..100, cible SLO optionnelle, formattedValue et hint', () => {
    TestBed.configureTestingModule({ imports: [SuiteGaugeComponent] });
    const fixture = TestBed.createComponent(SuiteGaugeComponent);
    const el = fixture.nativeElement as HTMLElement;

    // 1. Sans cible, sans formattedValue, sans hint, valeur NaN → 0 %
    fixture.componentRef.setInput('label', 'SLO');
    fixture.componentRef.setInput('value', Number.NaN);
    fixture.detectChanges();
    const bar = el.querySelector('[role="progressbar"]') as SVGElement;
    expect(bar).not.toBeNull();
    expect(bar.getAttribute('aria-valuemin')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    expect(bar.getAttribute('aria-valuetext')).toBe('0%');
    expect(el.querySelector('.suite-gauge-fill')?.getAttribute('width')).toBe('0');
    expect(el.querySelector('.suite-gauge-target')).toBeNull();
    expect(el.querySelector('.suite-gauge-hint')).toBeNull();

    // 2. Avec cible SLO, formattedValue, hint et valeur bornée (> 100 clampée à 100)
    fixture.componentRef.setInput('value', 120);
    fixture.componentRef.setInput('target', 99.9);
    fixture.componentRef.setInput('formattedValue', '99,95 %');
    fixture.componentRef.setInput('hint', '30d');
    fixture.componentRef.setInput('tone', 'ok');
    fixture.detectChanges();
    expect(el.querySelector('.suite-gauge')?.getAttribute('data-tone')).toBe('ok');
    expect(bar.getAttribute('aria-valuenow')).toBe('100');
    expect(bar.getAttribute('aria-valuetext')).toBe('99,95 %');
    expect(el.querySelector('.suite-gauge-fill')?.getAttribute('width')).toBe('240');
    const targetLine = el.querySelector('.suite-gauge-target');
    expect(targetLine).not.toBeNull();
    expect(Number(targetLine?.getAttribute('x1'))).toBeCloseTo(239.76, 1);
    expect(el.querySelector('.suite-gauge-hint')?.textContent?.trim()).toBe('30d');

    // 3. Valeur négative clampée à 0 et cible non finie ignorée
    fixture.componentRef.setInput('value', -15);
    fixture.componentRef.setInput('target', Number.NaN);
    fixture.componentRef.setInput('formattedValue', '');
    fixture.componentRef.setInput('hint', '');
    fixture.componentRef.setInput('tone', 'danger');
    fixture.detectChanges();
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    expect(el.querySelector('.suite-gauge-value')?.textContent?.trim()).toBe('0%');
    expect(el.querySelector('.suite-gauge-target')).toBeNull();
    expect(el.querySelector('.suite-gauge-hint')).toBeNull();
  });
});
