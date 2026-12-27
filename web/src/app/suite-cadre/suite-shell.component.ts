import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SuiteBadgeComponent } from './suite-badge.component';
import type { SuiteEngineStatus, SuiteNavItem } from './suite-cadre.types';

/**
 * Coquille extérieure Cadre 1 (`suite-cadre`) — Poupée Russe générique réutilisable pour toutes
 * les suites d'applications autonomes de RJS Forecast :
 *   - Rail latéral de navigation (adaptatif en barre horizontale sur mobile ≤ 900 px) ;
 *   - Barre supérieure contextuelle (titre, surtitre, pastilles santé moteurs live, actions globales) ;
 *   - Zone bannière (`[shellBanner]`) et contenu principal (`<ng-content />`).
 */
@Component({
  selector: 'rjs-suite-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, SuiteBadgeComponent],
  styleUrls: ['./suite-shell.component.scss'],
  template: `
    <div class="suite-shell" data-ui-pattern="suite-shell">
      <aside class="suite-rail" [attr.aria-label]="brandTitle()">
        <div class="suite-brand">
          <span class="suite-brand-mark" aria-hidden="true">{{ brandMark() }}</span>
          <div class="suite-brand-text">
            <strong class="suite-brand-title">{{ brandTitle() }}</strong>
            @if (brandSubtitle()) {
              <span class="suite-brand-sub">{{ brandSubtitle() }}</span>
            }
          </div>
        </div>

        <nav class="suite-nav" [attr.aria-label]="brandTitle()">
          @for (item of navItems(); track item.id) {
            <a
              class="suite-nav-link"
              [routerLink]="item.link"
              routerLinkActive="suite-nav-active"
              [routerLinkActiveOptions]="{ exact: !!item.exact }"
            >
              <span class="suite-nav-icon" aria-hidden="true">{{ item.icon }}</span>
              <span class="suite-nav-label">{{ item.label }}</span>
              @if (item.badge !== undefined && item.badge !== null && item.badge !== '') {
                <rjs-suite-badge [label]="String(item.badge)" [tone]="item.badgeTone ?? 'neutral'" />
              }
            </a>
          }
        </nav>

        <div class="suite-rail-foot">
          @if (backLink() && backLabel()) {
            <a class="suite-back-link" [routerLink]="backLink()">← {{ backLabel() }}</a>
          }
        </div>
      </aside>

      <div class="suite-main">
        <header class="suite-topbar">
          <div class="suite-topbar-context">
            @if (eyebrow()) {
              <span class="suite-eyebrow">{{ eyebrow() }}</span>
            }
            <h1 class="suite-heading">{{ title() }}</h1>
          </div>

          <div class="suite-topbar-right">
            @if (engines().length) {
              <div class="suite-engines">
                @for (eng of engines(); track eng.id) {
                  <rjs-suite-badge
                    [label]="eng.detail ? eng.label + ' · ' + eng.detail : eng.label"
                    [tone]="eng.ok ? 'ok' : 'danger'"
                  />
                }
              </div>
            }
            <div class="suite-topbar-actions">
              <ng-content select="[shellActions]" />
            </div>
          </div>
        </header>

        <div class="suite-banner-slot">
          <ng-content select="[shellBanner]" />
        </div>

        <main class="suite-content">
          <ng-content />
        </main>
      </div>
    </div>
  `,
})
export class SuiteShellComponent {
  protected readonly String = String;
  readonly brandMark = input('⌘');
  readonly brandTitle = input.required<string>();
  readonly brandSubtitle = input('');
  readonly eyebrow = input('');
  readonly title = input.required<string>();
  readonly navItems = input.required<readonly SuiteNavItem[]>();
  readonly engines = input<readonly SuiteEngineStatus[]>([]);
  readonly backLink = input<string | null>('/modules');
  readonly backLabel = input('');
}
