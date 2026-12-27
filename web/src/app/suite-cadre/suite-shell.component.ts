import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TextePipe } from '../core/textes';
import { ForecastStylesHost } from '../presentation/forecast-styles';
import { PAGE_TOOLBAR_SLOT, type PageToolbarSlot } from '../shared/page-toolbar.component';
import { SuiteBadgeComponent } from './suite-badge.component';
import type {
  SuiteBannerAlert,
  SuiteBridgeItem,
  SuiteCreateItem,
  SuiteEngineStatus,
  SuiteNavItem,
  SuitePartTone,
  SuiteRailFocus,
  SuiteStepItem,
  SuiteToastNotice,
} from './suite-cadre.types';

/**
 * Coquille extérieure Cadre 1 (`suite-cadre`) — Alignée sur le cadre natif *Mon projet de vie*
 * (`<rjs-forecast-styles />`, `data-interface-frame`, `.astra-part-band`, `.astra-titlebar`,
 * `.astra-tabs`, `.astra-closing-banner`, `.astra-body` + `.astra-rail` 5 modules, `.astra-toast`
 * et barre d'accès rapide mobile).
 *
 * Totalement rétrocompatible avec les suites consommant `navItems`, `engines`, `[shellActions]` et `[shellBanner]`.
 */
@Component({
  selector: 'rjs-suite-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, TextePipe, ForecastStylesHost, SuiteBadgeComponent],
  providers: [{ provide: PAGE_TOOLBAR_SLOT, useFactory: () => inject(SuiteShellComponent).slot }],
  host: {
    'data-interface-frame': '',
    '[attr.data-part]': 'part()',
    '[attr.data-titled]': "'true'",
    '(document:click)': 'onDocumentClick($event)',
  },
  styleUrls: ['./suite-shell.component.scss'],
  template: `
    <rjs-forecast-styles />

    <!-- 1. Bandeau de parcours teinté (.astra-part-band + .astra-part-steps) -->
    <div class="astra-part-band suite-part-band">
      <a class="astra-part-id" [routerLink]="brandLink()">
        <span class="astra-part-mark" [attr.data-astra-icon]="brandIcon()" aria-hidden="true"></span>
        <span>
          <b>{{ brandTitle() }}</b>
          @if (brandSubtitle()) {
            <small>{{ brandSubtitle() }}</small>
          }
        </span>
      </a>

      @if (steps().length > 0) {
        <ol class="astra-part-steps" [attr.aria-label]="brandTitle()">
          @for (step of steps(); track step.id) {
            <li
              [class.is-current]="step.active"
              [class.is-before]="step.before"
              [attr.data-teinte]="step.teinte"
            >
              <a
                [routerLink]="step.link"
                [attr.aria-current]="step.active ? 'step' : null"
                [attr.title]="step.label"
              >
                <span class="astra-step-dot" aria-hidden="true"></span>
                <span class="astra-step-label">{{ step.label }}</span>
              </a>
            </li>
          }
        </ol>
      } @else if (eyebrow()) {
        <span class="suite-part-eyebrow">{{ eyebrow() }}</span>
      }
    </div>

    <!-- 2. Barre de titre collante (.astra-titlebar) : titre, sélecteurs/actions, + Nouveau, onglets -->
    <header class="astra-titlebar" role="toolbar" [attr.aria-label]="title()">
      <div class="astra-titlebar-head">
        <div class="astra-titlebar-title">
          <h1>{{ title() }}</h1>
          @if (helpText()) {
            <p [title]="helpText()">{{ helpText() }}</p>
          }
        </div>

        <div class="astra-tools">
          <div
            #barSlot
            class="astra-bar-primary"
            [attr.aria-label]="'libelle.navigation.cadre.action-principale-de-la-page' | texte"
          ></div>

          <div class="suite-titlebar-commands">
            <ng-content select="[shellActions]" />

            @if (createItems().length > 0) {
              <div class="astra-new">
                <button
                  type="button"
                  class="astra-new-button"
                  aria-haspopup="menu"
                  [attr.aria-expanded]="menuOpen()"
                  (click)="toggleMenu($event)"
                >
                  <span data-astra-icon="plus" aria-hidden="true"></span>
                  {{ 'libelle.navigation.cadre.nouveau' | texte }}
                  <kbd aria-hidden="true">+</kbd>
                </button>
                @if (menuOpen()) {
                  <ul
                    class="astra-new-menu"
                    role="menu"
                    [attr.aria-label]="'libelle.navigation.cadre.creer' | texte"
                  >
                    @for (item of sortedCreateItems(); track item.kind) {
                      <li role="none">
                        <button
                          type="button"
                          role="menuitem"
                          [attr.data-to]="item.teinte"
                          (click)="triggerCreate(item.kind)"
                        >
                          <span
                            class="astra-new-icon"
                            [attr.data-astra-icon]="item.icon"
                            aria-hidden="true"
                          ></span>
                          {{ item.label }}
                          <kbd aria-hidden="true">{{ item.key }}</kbd>
                        </button>
                      </li>
                    }
                  </ul>
                }
              </div>
            }

            <button
              type="button"
              class="astra-tools-jump"
              aria-controls="suite-workspace-tools"
              [attr.aria-label]="'libelle.navigation.cadre.filtres-et-outils-de-la-page' | texte"
              [title]="'libelle.navigation.cadre.filtres-et-outils-de-la-page' | texte"
              (click)="showTools()"
            >
              <span data-astra-icon="reglages" aria-hidden="true"></span>
              <span>{{ 'libelle.navigation.cadre.outils' | texte }}</span>
            </button>
          </div>
        </div>
      </div>

      <nav class="astra-tabs" [attr.aria-label]="brandTitle()">
        @if (prevTab(); as prev) {
          <a
            class="astra-tab-step"
            [routerLink]="prev.link"
            [attr.aria-label]="prev.label"
            [attr.title]="prev.label"
          >
            <span data-astra-icon="precedent" aria-hidden="true"></span>
          </a>
        }

        @for (item of navItems(); track item.id) {
          <a
            class="suite-nav-link"
            [routerLink]="item.link"
            routerLinkActive="is-current suite-nav-active"
            [routerLinkActiveOptions]="{ exact: !!item.exact }"
            [attr.data-part]="item.teinte ?? part()"
          >
            <span class="suite-tab-label">{{ item.label }}</span>
            @if (item.badge !== undefined && item.badge !== null && item.badge !== '') {
              <rjs-suite-badge [label]="String(item.badge)" [tone]="item.badgeTone ?? 'neutral'" />
            }
          </a>
        }

        @if (nextTab(); as next) {
          <a
            class="astra-tab-step"
            [routerLink]="next.link"
            [attr.aria-label]="next.label"
            [attr.title]="next.label"
          >
            <span data-astra-icon="suivant" aria-hidden="true"></span>
          </a>
        }

        @if (tabsNote()) {
          <span class="astra-tabs-note" role="status">{{ tabsNote() }}</span>
        }
      </nav>
    </header>

    <!-- 3. Bandeau d'alerte transverse (.astra-closing-banner) & bannières projetées -->
    @if (closingBanner(); as banner) {
      <div class="astra-closing-banner" role="status">
        <span [attr.data-astra-icon]="banner.icon ?? 'meteo'" aria-hidden="true"></span>
        <p><b>{{ banner.title }}</b> {{ banner.text }}</p>
        @if (banner.link && banner.linkLabel) {
          <a [routerLink]="banner.link">{{ banner.linkLabel }}</a>
        }
      </div>
    }

    <div class="suite-banner-slot">
      <ng-content select="[shellBanner]" />
    </div>

    <!-- 4. Corps principal : écran métier à gauche (.astra-screen) + boîte à outils 5 modules à droite (.astra-rail) -->
    <div class="astra-body">
      <main class="astra-screen suite-screen">
        <ng-content />
      </main>

      <aside
        #toolsRail
        id="suite-workspace-tools"
        class="astra-rail"
        tabindex="-1"
        [attr.aria-label]="'libelle.navigation.cadre.commandes-de-la-page-et-liens-vers-les-a' | texte"
      >
        <!-- Modules 1 (Priorité), 2 (Autres actions), 3 (Affiner) projetés par rjs-page-toolbar -->
        <div #slot class="astra-rail-slot"></div>

        <!-- Fallback Module 1 (Priorité) si aucune page-toolbar ne l'occupe -->
        @if (priorityFocus(); as pf) {
          <section class="astra-mod suite-rail-focus" data-mod="focus" [attr.data-state]="pf.tone ?? 'info'">
            <h2 class="astra-rail-title">{{ pf.title }}</h2>
            @if (pf.detail) {
              <p>{{ pf.detail }}</p>
            }
          </section>
        }

        <!-- Contenu optionnel d'affinage ou de contexte injecté par le cadre -->
        <ng-content select="[railExtra]" />

        <!-- Module 4 : Créer (mêmes actions teintées que + Nouveau) -->
        @if (createItems().length > 0) {
          <section
            class="astra-mod"
            data-mod="create"
            [attr.aria-label]="'libelle.navigation.cadre.creer' | texte"
          >
            <h2 class="astra-rail-title">{{ 'libelle.navigation.cadre.creer' | texte }}</h2>
            <div class="astra-rail-create">
              @for (item of sortedCreateItems(); track item.kind) {
                <button
                  type="button"
                  [attr.data-to]="item.teinte"
                  [class.is-own]="item.teinte === part()"
                  (click)="triggerCreate(item.kind)"
                >
                  <span
                    class="astra-new-icon"
                    [attr.data-astra-icon]="item.icon"
                    aria-hidden="true"
                  ></span>
                  {{ item.label }}
                </button>
              }
            </div>
          </section>
        }

        <!-- Module 5 : Aller vers (ponts chiffrés en direct .astra-bridges) -->
        @if (bridges().length > 0) {
          <section
            class="astra-mod"
            data-mod="go"
            [attr.aria-label]="'libelle.navigation.cadre.aller-vers' | texte"
          >
            <h2 class="astra-rail-title">{{ 'libelle.navigation.cadre.aller-vers' | texte }}</h2>
            <div class="astra-bridges">
              @for (b of bridges(); track b.id) {
                <a
                  class="astra-bridge"
                  [routerLink]="b.link"
                  [attr.data-to]="b.teinte"
                  [attr.data-state]="b.state ?? 'ok'"
                >
                  <span class="astra-bridge-part">
                    <span [attr.data-astra-icon]="b.icon" aria-hidden="true"></span>
                    {{ b.partLabel }}
                  </span>
                  <span class="astra-bridge-label">{{ b.label }}</span>
                  <strong>{{ b.value }}</strong>
                  @if (b.hint) {
                    <small>{{ b.hint }}</small>
                  }
                </a>
              }
            </div>
          </section>
        }

        <!-- Santé moteurs live + lien retour socle -->
        @if (engines().length > 0 || (backLink() && backLabel())) {
          <section class="astra-mod suite-rail-meta" data-mod="go">
            @if (engines().length > 0) {
              <div class="suite-engines">
                @for (eng of engines(); track eng.id) {
                  <rjs-suite-badge
                    [label]="eng.detail ? eng.label + ' · ' + eng.detail : eng.label"
                    [tone]="eng.ok ? 'ok' : 'danger'"
                  />
                }
              </div>
            }
            @if (backLink() && backLabel()) {
              <a class="suite-back-link" [routerLink]="backLink()">← {{ backLabel() }}</a>
            }
          </section>
        }
      </aside>
    </div>

    <!-- 5. Toast de confirmation (.astra-toast) -->
    @if (toast(); as t) {
      <div class="astra-toast" role="status">
        <span data-astra-icon="cloture" aria-hidden="true"></span>
        <span>{{ t.text }}</span>
        @if (t.link && t.linkLabel) {
          <a [routerLink]="t.link">{{ t.linkLabel }}</a>
        }
        <button
          type="button"
          [attr.aria-label]="'libelle.navigation.cadre.fermer-le-message' | texte"
          (click)="toastDismiss.emit()"
        ><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
      </div>
    }

    <!-- 6. Barre d'accès rapide mobile (< 768 px, cibles >= 44 px) -->
    @if (mobileNav().length > 0) {
      <nav class="suite-mobile-quickbar" [attr.aria-label]="brandTitle()">
        @for (item of mobileNav(); track item.id) {
          <a
            class="suite-mobile-quickbar-item"
            [routerLink]="item.link"
            routerLinkActive="is-active"
            [routerLinkActiveOptions]="{ exact: !!item.exact }"
          >
            <span>{{ item.label }}</span>
          </a>
        }
        <button type="button" class="suite-mobile-quickbar-item suite-mobile-quickbar-primary" (click)="showTools()">
          <span>{{ 'libelle.navigation.cadre.outils' | texte }}</span>
        </button>
      </nav>
    }
  `,
})
export class SuiteShellComponent {
  protected readonly String = String;

  readonly brandMark = input('⌘');
  readonly brandIcon = input('pilotage');
  readonly brandLink = input('/modules');
  readonly brandTitle = input.required<string>();
  readonly brandSubtitle = input('');
  readonly eyebrow = input('');
  readonly title = input.required<string>();
  readonly helpText = input('');
  readonly part = input<SuitePartTone>('quotidien');
  readonly steps = input<readonly SuiteStepItem[]>([]);
  readonly navItems = input.required<readonly SuiteNavItem[]>();
  readonly prevTab = input<{ readonly label: string; readonly link: string } | null>(null);
  readonly nextTab = input<{ readonly label: string; readonly link: string } | null>(null);
  readonly tabsNote = input('');
  readonly createItems = input<readonly SuiteCreateItem[]>([]);
  readonly bridges = input<readonly SuiteBridgeItem[]>([]);
  readonly closingBanner = input<SuiteBannerAlert | null>(null);
  readonly toast = input<SuiteToastNotice | null>(null);
  readonly priorityFocus = input<SuiteRailFocus | null>(null);
  readonly engines = input<readonly SuiteEngineStatus[]>([]);
  readonly backLink = input<string | null>('/modules');
  readonly backLabel = input('');

  readonly createSelect = output<string>();
  readonly toastDismiss = output<void>();

  protected readonly menuOpen = signal(false);
  private readonly slotUsed = signal(false);
  private readonly slotHost = viewChild.required<ElementRef<HTMLElement>>('slot');
  private readonly barHost = viewChild.required<ElementRef<HTMLElement>>('barSlot');
  private readonly toolsRail = viewChild.required<ElementRef<HTMLElement>>('toolsRail');

  protected readonly sortedCreateItems = computed(() => {
    const activePart = this.part();
    return [...this.createItems()].sort((a, b) => Number(b.teinte === activePart) - Number(a.teinte === activePart));
  });

  protected readonly mobileNav = computed(() => {
    const stepList = this.steps();
    if (stepList.length > 0) {
      return stepList.slice(0, 3).map((s) => ({ id: s.id, label: s.label, link: s.link, exact: false }));
    }
    return this.navItems().slice(0, 3).map((n) => ({ id: n.id, label: n.label, link: n.link, exact: n.exact }));
  });

  readonly slot: PageToolbarSlot = {
    claim: ({ host, primary }) => {
      if (this.slotUsed()) return null;
      this.slotHost().nativeElement.append(host);
      this.barHost().nativeElement.append(primary);
      this.slotUsed.set(true);
      return () => {
        primary.remove();
        this.slotUsed.set(false);
      };
    },
  };

  constructor() {
    const onKey = (event: KeyboardEvent) => this.handleKeydown(event);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', onKey, true);
      inject(DestroyRef).onDestroy(() => window.removeEventListener('keydown', onKey, true));
    }
  }

  protected toggleMenu(event: Event): void {
    event.stopPropagation();
    this.menuOpen.update((v) => !v);
  }

  protected triggerCreate(kind: string): void {
    this.menuOpen.set(false);
    this.createSelect.emit(kind);
  }

  protected showTools(): void {
    const rail = this.toolsRail().nativeElement;
    rail.scrollIntoView?.({ block: 'start' });
    rail.focus({ preventScroll: true });
  }

  protected onDocumentClick(event: Event): void {
    const inside = event.target instanceof Element && Boolean(event.target.closest('.astra-new'));
    if (this.menuOpen() && !inside) {
      this.menuOpen.set(false);
    }
  }

  private handleKeydown(event: KeyboardEvent): void {
    if (this.createItems().length === 0) return;
    if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]')) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="textbox"], [role="combobox"]')) return;
    if (event.key === 'Escape' && this.menuOpen()) {
      event.preventDefault();
      this.menuOpen.set(false);
      return;
    }
    if (this.menuOpen()) {
      const upper = event.key.toUpperCase();
      const found = this.createItems().find((c) => c.key.toUpperCase() === upper);
      if (found) {
        event.preventDefault();
        event.stopPropagation();
        this.triggerCreate(found.kind);
      }
      return;
    }
    if (event.key === '+') {
      event.preventDefault();
      this.menuOpen.set(true);
    }
  }
}
