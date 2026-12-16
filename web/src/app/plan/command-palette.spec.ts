import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
