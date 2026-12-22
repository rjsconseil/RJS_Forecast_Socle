import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../core/textes';

export type MetricTone = 'success' | 'danger' | 'warning' | 'accent' | 'neutral';
export type MetricValueState = 'ok' | 'unknown' | 'zero' | 'unavailable';
export interface MetricDetail {
  label: string;
  value: string;
  tone?: MetricTone | null;
  segments?: { text: string; tone?: MetricTone | null }[];
}
/** Une tuile de chiffre clé : libellé, valeur, aide et, au besoin, un lien vers le détail. */
export interface MetricTile {
  id: string;
  label: string;
  value: string;
  /** Valeur source facultative : la présentation du signe ne se déduit jamais d'un texte formaté. */
  amountCents?: number | null;
  /** État explicite de la valeur : distingue « inconnu », « zéro » et « calcul impossible » (Tome 10 §14.2). */
  valueState?: MetricValueState | null;
  /** Clé de métrique serveur (`bpm.*`) ouvrant la traçabilité « du chiffre au fait » (CHUB.PILOTAGE.CHIFFRE.LIRE). */
  figureKey?: string | null;
  suffix?: string;
  note?: string;
  tone?: MetricTone | null;
  emphasis?: boolean;
  symbol?: 'income' | 'expense' | 'balance';
  detailsPlacement?: 'aside' | 'between';
  details?: MetricDetail[];
  checks?: MetricDetail[];
  actions?: {
    label: string;
    link: string;
    query?: Record<string, string> | null;
    fragment?: string;
  }[];
  steps?: ('done' | 'current' | 'todo')[];
  link?: string;
  query?: Record<string, string> | null;
  preserveQuery?: boolean;
  fragment?: string;
}

/**
 * La rangée de chiffres clés commune aux applications. Les calculs restent au
 * module propriétaire ; la tuile ne fait que présenter et relier.
 */
@Component({
  selector: 'rjs-metric-tiles',
  imports: [NgTemplateOutlet, RouterLink, TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './metric-tiles.component.scss',
  template: `
    <div
      class="metric-tiles"
      role="list"
      [attr.aria-label]="label()"
      [attr.data-variant]="variant()"
      [attr.data-layout]="layout()"
    >
      @for (tile of tiles(); track tile.id) {
        @if (tile.link && !tile.actions?.length) {
          <a
            class="metric-tile"
            role="listitem"
            [class.is-emphasis]="tile.emphasis"
            [attr.data-tone]="tile.tone ?? null"
            [attr.data-symbol]="tile.symbol ?? null"
            [attr.data-details-placement]="tile.detailsPlacement ?? null"
            [routerLink]="tile.link"
            [queryParams]="tile.query ?? null"
            [queryParamsHandling]="tile.preserveQuery ? 'preserve' : null"
            [fragment]="tile.fragment"
            (click)="selectFragment(tile.fragment)"
            data-ui-pattern="metric"
          >
            <ng-container *ngTemplateOutlet="body; context: { $implicit: tile }" />
          </a>
        } @else {
          <article
            class="metric-tile"
            role="listitem"
            [class.is-emphasis]="tile.emphasis"
            [attr.data-tone]="tile.tone ?? null"
            [attr.data-symbol]="tile.symbol ?? null"
            [attr.data-details-placement]="tile.detailsPlacement ?? null"
            data-ui-pattern="metric"
          >
            <ng-container *ngTemplateOutlet="body; context: { $implicit: tile }" />
          </article>
        }
      }
    </div>
    <ng-template #body let-tile>
      @if (tile.symbol) {
        <span class="metric-symbol" aria-hidden="true">
          @if (tile.symbol === 'balance') { = } @else {
            <!-- Flèche dessinée (tracé net à toute taille) : vers le haut pour une entrée, vers le bas pour une sortie. -->
            <svg class="metric-arrow" viewBox="0 0 24 24" focusable="false"><path d="M12 19.5V4.5" /><path d="M5.5 11 12 4.5 18.5 11" /></svg>
          }
        </span>
      }
      @if (tile.detailsPlacement === 'between') {
        <div class="metric-flow-layout">
          <div class="metric-principal">
            <ng-container *ngTemplateOutlet="headline; context: { $implicit: tile }" />
          </div>
          <div class="metric-flow-description">
            <ng-container *ngTemplateOutlet="foot; context: { $implicit: tile }" />
            <ng-container *ngTemplateOutlet="details; context: { $implicit: tile }" />
          </div>
        </div>
      } @else if (tile.detailsPlacement === 'aside') {
        <div class="metric-principal">
          <ng-container *ngTemplateOutlet="headline; context: { $implicit: tile }" /><ng-container
            *ngTemplateOutlet="foot; context: { $implicit: tile }"
          />
        </div>
        <div class="metric-aside">
          <ng-container *ngTemplateOutlet="details; context: { $implicit: tile }" />
          @if (tile.checks?.length || tile.actions?.length) {
            <div class="metric-controls">
              @for (check of tile.checks ?? []; track check.label) {
                <span class="metric-check" [attr.data-tone]="check.tone ?? null"
                  ><small>{{ check.label }}</small
                  ><strong>{{ check.value }}</strong></span
                >
              }
            </div>
          }
          @if (tile.actions?.length) {
            <div class="metric-actions">
              @for (action of tile.actions; track action.label) {
                <a
                  [routerLink]="action.link"
                  [queryParams]="action.query ?? null"
                  [fragment]="action.fragment"
                  (click)="selectFragment(action.fragment)"
                  >{{ action.label }} <span aria-hidden="true">→</span></a
                >
              }
            </div>
          }
        </div>
      } @else {
        <ng-container *ngTemplateOutlet="headline; context: { $implicit: tile }" />
        <ng-container *ngTemplateOutlet="details; context: { $implicit: tile }" />
        <ng-container *ngTemplateOutlet="foot; context: { $implicit: tile }" />
      }
    </ng-template>
    <ng-template #headline let-tile>
      <div class="metric-head">
        <small class="metric-label">{{ tile.label }}</small>
        @if (tile.figureKey) {
          <button
            type="button"
            class="metric-trace-btn"
            [attr.aria-label]="'libelle.site.metric-tiles.comprendre-ce-chiffre' | texte"
            [attr.title]="'libelle.site.metric-tiles.comprendre-ce-chiffre' | texte"
            (click)="selectFigure($event, tile.figureKey)"
          >?</button>
        }
      </div>
      <strong class="metric-value" [attr.data-value-tone]="valueTone(tile)" [attr.data-value-state]="valueState(tile)"
        >{{ tile.value }}
        @if (tile.suffix) {
          <span>{{ tile.suffix }}</span>
        }
      </strong>
    </ng-template>
    <ng-template #foot let-tile>
      @if (tile.steps?.length) {
        <span class="metric-steps" aria-hidden="true">
          @for (step of tile.steps; track $index) {
            <span [attr.data-step]="step"></span>
          }
        </span>
      }
      @if (tile.note) {
        <span class="metric-note">{{ tile.note }}</span>
      }
    </ng-template>
    <ng-template #details let-tile>
      @if (tile.details?.length) {
        <span class="metric-details">
          @for (detail of tile.details; track detail.label) {
            <span [attr.data-tone]="detail.tone ?? null"
              >{{ detail.label }} {{ detail.value }}
              @for (segment of detail.segments ?? []; track $index) {
                <span class="metric-segment" [attr.data-tone]="segment.tone ?? null">{{
                  segment.text
                }}</span>
              }
            </span>
          }
        </span>
      }
    </ng-template>
  `,
})
export class MetricTilesComponent {
  protected valueTone(tile: MetricTile): MetricTone | null {
    if (tile.amountCents === null || tile.amountCents === 0 || (tile.amountCents !== undefined && !Number.isFinite(tile.amountCents))) return 'neutral';
    if (tile.tone) return tile.tone;
    if (tile.amountCents === undefined) return tile.symbol === 'income' ? 'success' : tile.symbol === 'expense' ? 'danger' : null;
    const value = tile.amountCents * (tile.symbol === 'expense' ? -1 : 1);
    return value > 0 ? 'success' : value < 0 ? 'danger' : 'neutral';
  }
  protected valueState(tile: MetricTile): MetricValueState | null {
    if (tile.valueState) return tile.valueState;
    if (tile.amountCents === null) return 'unknown';
    if (tile.amountCents === 0) return 'zero';
    return null;
  }
  readonly fragmentSelected = output<string>();
  readonly figureSelected = output<string>();
  protected selectFragment(fragment?: string) {
    if (fragment) this.fragmentSelected.emit(fragment);
  }
  protected selectFigure(event: Event, figureKey?: string | null) {
    event.preventDefault();
    event.stopPropagation();
    if (figureKey) this.figureSelected.emit(figureKey);
  }
  /** « instrument » : la lecture d'un tableau de bord de cockpit (étiquettes techniques, liseré lumineux). */
  readonly layout = input<'auto' | 'first-wide' | 'last-wide' | 'stacked'>('auto');
  readonly variant = input<'default' | 'instrument'>('default');
  readonly tiles = input.required<MetricTile[]>();
  readonly label = input.required<string>();
}
