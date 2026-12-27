import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import {
  SuiteBadgeComponent,
  SuiteDrawerComponent,
  SuiteKpiStripComponent,
  SuiteShellComponent,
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
});
