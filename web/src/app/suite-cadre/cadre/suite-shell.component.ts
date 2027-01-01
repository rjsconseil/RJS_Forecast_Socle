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
import { RouterLink, type Params } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { ForecastStylesHost } from '../../presentation/forecast-styles';
import { PAGE_TOOLBAR_SLOT, type PageToolbarSlot } from '../../shared/page-toolbar.component';
import { SuiteBadgeComponent } from '../blocs/suite-badge.component';
import { SuiteStateComponent } from '../blocs/suite-state.component';
import type {
  SuiteAirDeFamille,
  SuiteAppItem,
  SuiteBannerAlert,
  SuiteBridgeItem,
  SuiteCreateItem,
  SuiteEngineStatus,
  SuiteLineageInfo,
  SuiteNavItem,
  SuitePartTone,
  SuiteRailFocus,
  SuiteStepItem,
  SuiteToastNotice,
} from '../contrat/suite-display';
import { SUITE_ENGINES } from '../contrat/suite-states';
import { SuiteStylesHost } from './suite-styles';

/**
 * Poupée 2 · la coquille : elle dessine le cadre commun et n'affiche que ce qu'on lui donne. Elle ne connaît ni fiche, ni
 * application, ni adresse : `rjs-suite-application` lit la fiche et la remplit. Même dessin que *Mon projet de vie*
 * (`data-interface-frame`, `.astra-part-band`, `.astra-titlebar`, `.astra-tabs`, `.astra-body`, `.astra-rail`).
 *
 * De haut en bas, chaque poupée à sa place : les applications de la suite et les familles de celle qui est ouverte (le
 * bandeau), l'outil ouvert (le titre), les outils de sa famille (les onglets), puis l'écran et la boîte à outils.
 */
@Component({
  selector: 'rjs-suite-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, ForecastStylesHost, SuiteStylesHost, SuiteBadgeComponent, SuiteStateComponent],
  providers: [{ provide: PAGE_TOOLBAR_SLOT, useFactory: () => inject(SuiteShellComponent).slot }],
  host: {
    'data-interface-frame': '',
    'data-titled': 'true',
    '[attr.data-part]': 'part()',
    '[attr.data-air-famille]': 'familyAir()',
    '(document:click)': 'onDocumentClick($event)',
  },
  styleUrls: ['./suite-shell.component.scss'],
  template: `
    <rjs-forecast-styles />
    <rjs-suite-styles />

    <!-- Le bandeau : les applications de la suite, puis les familles de celle qui est ouverte. -->
    <div class="astra-part-band suite-part-band">
      <nav class="suite-apps" [attr.aria-label]="'libelle.suite.cadre.applications' | texte">
        @for (app of apps(); track app.id) {
          @if (app.active) {
            <a class="astra-part-id" [routerLink]="app.link" [attr.title]="app.lineage || null" aria-current="true">
              <span class="astra-part-mark" [attr.data-astra-icon]="brandIcon()" aria-hidden="true"></span>
              <span><b>{{ app.label }}</b></span>
            </a>
          } @else {
            <a class="suite-app-link" [attr.data-teinte]="app.teinte ?? null" [routerLink]="app.link" [attr.title]="app.lineage || null">{{ app.label }}</a>
          }
        }
        @if (lineage(); as info) {
          <span class="suite-lineage" [attr.title]="info.relation + ' · ' + info.airLabel">{{ info.familyName }}</span>
        }
      </nav>

      @if (steps().length > 1) {
        <ol class="astra-part-steps suite-families" [attr.aria-label]="'libelle.suite.cadre.familles' | texte">
          @for (step of steps(); track step.id) {
            <li [class.is-current]="step.active" [attr.data-teinte]="step.teinte">
              <a
                [routerLink]="step.link"
                [attr.aria-current]="step.active ? 'step' : null"
                [attr.title]="step.help || step.label"
              >
                <span class="astra-step-dot" aria-hidden="true"></span>
                <span class="astra-step-label">{{ step.label }}</span>
              </a>
            </li>
          }
        </ol>
      }
    </div>

    <!-- La barre de titre : l’outil ouvert et ses commandes, puis les outils de sa famille. -->
    <header class="astra-titlebar" role="toolbar" [attr.aria-label]="title()">
      <div class="astra-titlebar-head">
        <div class="astra-titlebar-title">
          @if (up(); as parent) {
            <a class="suite-up" [routerLink]="parent.link" [queryParams]="carry()">
              <span data-astra-icon="precedent" aria-hidden="true"></span>{{ parent.label }}
            </a>
          }
          @if (code()) {
            <span class="suite-tool-code" [attr.title]="'libelle.suite.cadre.code-outil' | texte">{{ code() }}</span>
          }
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

      <nav class="astra-tabs" [attr.aria-label]="'libelle.suite.cadre.outils-de-la-famille' | texte: { famille: family() }">
        @if (prevTab(); as prev) {
          <a class="astra-tab-step" [routerLink]="prev.link" [queryParams]="carry()" [attr.aria-label]="prev.label" [attr.title]="prev.label">
            <span data-astra-icon="precedent" aria-hidden="true"></span>
          </a>
        }

        @for (item of navItems(); track item.id) {
          <a
            class="suite-nav-link"
            [class.is-current]="item.active"
            [routerLink]="item.link"
            [queryParams]="carry()"
            [attr.aria-current]="item.active ? 'page' : null"
            [attr.title]="item.help || null"
          >
            <span class="suite-tab-label">{{ item.label }}</span>
            @if (item.badge !== undefined && item.badge !== null && item.badge !== '') {
              <rjs-suite-badge [label]="String(item.badge)" [tone]="item.badgeTone ?? 'neutral'" />
            }
            @if (item.linked) {
              <span class="suite-tab-out" data-astra-icon="ouvrir" role="img" [attr.aria-label]="'libelle.suite.cadre.outil-ailleurs' | texte"></span>
            }
          </a>
        }

        @if (nextTab(); as next) {
          <a class="astra-tab-step" [routerLink]="next.link" [queryParams]="carry()" [attr.aria-label]="next.label" [attr.title]="next.label">
            <span data-astra-icon="suivant" aria-hidden="true"></span>
          </a>
        }

        @if (tabsNote()) {
          <span class="astra-tabs-note" role="status">{{ tabsNote() }}</span>
        }
      </nav>
    </header>

    <!-- Ce qu’il faut voir avant l’écran : l’alerte de la suite, puis les messages de l’application. -->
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

    <!-- L’écran de l’outil à gauche, la boîte à outils à droite. -->
    <div class="astra-body">
      <div class="astra-screen suite-screen">
        <ng-content />
      </div>

      <aside
        #toolsRail
        id="suite-workspace-tools"
        class="astra-rail"
        tabindex="-1"
        [attr.aria-label]="'libelle.navigation.cadre.commandes-de-la-page-et-liens-vers-les-a' | texte"
      >
        <!-- Une page qui a sa barre d’outils (rjs-page-toolbar) la pose ici. -->
        <div #slot class="astra-rail-slot"></div>

        <!-- Priorité du moment -->
        @if (priorityFocus(); as pf) {
          <section class="astra-mod suite-rail-focus" data-mod="focus" [attr.data-tone]="pf.tone ?? 'info'">
            <h2 class="astra-rail-title">{{ pf.title }}</h2>
            @if (pf.detail) {
              <p>{{ pf.detail }}</p>
            }
          </section>
        }

        <!-- Ce que l’application ajoute à sa boîte à outils -->
        <ng-content select="[railExtra]" />

        <!-- Créer : les mêmes gestes que « Nouveau » -->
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

        <!-- Aller vers : un outil d’une autre famille ou d’une autre application, avec son chiffre du moment -->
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
                  [queryParams]="carry()"
                  [attr.data-to]="b.teinte"
                  [attr.data-state]="b.state ?? 'ok'"
                >
                  <span class="astra-bridge-part">
                    <span [attr.data-astra-icon]="b.icon" aria-hidden="true"></span>
                    {{ b.partLabel }}
                  </span>
                  <span class="astra-bridge-label">{{ b.label }}</span>
                  @if (b.value !== undefined) {
                    <strong>{{ b.value }}</strong>
                  }
                  @if (b.hint) {
                    <small>{{ b.hint }}</small>
                  }
                </a>
              }
            </div>
          </section>
        }

        <!-- Les moteurs sur lesquels tourne l’écran, et le retour à la page des modules -->
        @if (engines().length > 0 || (backLink() && backLabel())) {
          <section class="astra-mod suite-rail-meta" data-mod="go">
            @if (engines().length > 0) {
              <h2 class="astra-rail-title">{{ 'libelle.suite.cadre.moteurs' | texte }}</h2>
              <ul class="suite-engines">
                @for (engine of engines(); track engine.id) {
                  <li>
                    <b>{{ engine.label }}</b>
                    <rjs-suite-state [of]="engineStates" [value]="engine.ok === null ? 'attente' : engine.ok ? 'ok' : 'arret'" />
                    @if (engine.detail) {
                      <small>{{ engine.detail }}</small>
                    }
                  </li>
                }
              </ul>
            }
            @if (backLink() && backLabel()) {
              <a class="suite-back-link" [routerLink]="backLink()">← {{ backLabel() }}</a>
            }
          </section>
        }
      </aside>
    </div>

    <!-- Le message qui confirme un geste -->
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

    <!-- Les fenêtres du cadre et de l’application : recherche, signalement, tiroirs de création. -->
    <ng-content select="[shellOverlay]" />

    <!-- Au téléphone : les familles sous le pouce (cibles de 44 px) -->
    @if (steps().length > 1) {
      <nav class="suite-mobile-quickbar" [attr.aria-label]="'libelle.suite.cadre.familles' | texte">
        @for (step of steps(); track step.id) {
          <a
            class="suite-mobile-quickbar-item"
            [class.is-active]="step.active"
            [attr.data-teinte]="step.teinte"
            [routerLink]="step.link"
            [attr.aria-current]="step.active ? 'step' : null"
          >
            <span>{{ step.label }}</span>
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
  protected readonly engineStates = SUITE_ENGINES;

  /** Poupée 3 : les applications de la suite, et l'icône de celle qui est ouverte. */
  readonly apps = input<readonly SuiteAppItem[]>([]);
  readonly brandIcon = input('pilotage');
  /** Poupée 4 : les familles de l'application, le nom, la teinte et l'air de famille de celle qui est ouverte. */
  readonly steps = input<readonly SuiteStepItem[]>([]);
  readonly family = input('');
  readonly part = input<SuitePartTone>('quotidien');
  readonly familyAir = input<SuiteAirDeFamille>('cadre');
  readonly lineage = input<SuiteLineageInfo | null>(null);
  /** Poupée 5 : l'outil ouvert. `up` : l'outil dont dépend la fiche ouverte. */
  readonly title = input.required<string>();
  readonly code = input('');
  readonly helpText = input('');
  readonly up = input<{ readonly label: string; readonly link: string } | null>(null);
  readonly navItems = input<readonly SuiteNavItem[]>([]);
  readonly prevTab = input<{ readonly label: string; readonly link: string } | null>(null);
  readonly nextTab = input<{ readonly label: string; readonly link: string } | null>(null);
  readonly tabsNote = input('');
  /** La lecture en cours que les liens de l'outil ouvert emportent (sa période). */
  readonly carry = input<Params | null>(null);
  /** La boîte à outils et les messages. */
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
