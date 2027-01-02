import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmRouterLink } from './bpm-router-link';
import { TextePipe } from '../../../core/textes';

/** Erreur affichable (structurellement compatible avec ApiError sans couplage réseau). */
export interface ErreurAffichage {
  readonly message: string;
  readonly cycleAConfigurer?: boolean;
  readonly champ?: string | null;
  readonly body?: { readonly code?: string; readonly details?: Record<string, unknown> };
}

/** Refus de l'API « Cycle à configurer » (règle sur la période), distinct d'une panne : réessayer ne changerait rien. */
export function isCycleRefusal(e: ErreurAffichage | null | undefined): boolean {
  return e?.cycleAConfigurer ?? (e?.body?.code === 'FORBIDDEN_BY_RULE' && e.body?.details?.['field'] === 'period');
}

/**
 * Les deux chemins pour sortir de « Cycle à configurer », partout les mêmes :
 * la gestion du projet de vie (cycle, patrimoine, budget type),
 * ou le seul réglage du cycle pour qui veut aller vite.
 */
@Component({
  selector: 'bpm-cycle-setup',
  imports: [TextePipe, BpmRouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './bpm-ui.scss',
  template: `
    @if (buttons()) {
      <span class="bpm-actions bpm-cycle-setup">
        <a class="btn btn-primary" routerLink="/projet-de-vie">{{ 'libelle.commun.fixer-mon-cycle' | texte }}</a>
        <a class="btn btn-secondary" routerLink="/app/reglages/cycle">{{ 'libelle.bpm.state.regler-seulement-le-cycle' | texte }}</a>
      </span>
    } @else {
      <span class="bpm-cycle-setup">
        <a class="bm-action-link" routerLink="/projet-de-vie">{{ 'libelle.bpm.state.fixer-mon-cycle' | texte }}</a>
        <span aria-hidden="true"> · </span>
        <a class="bm-action-link" routerLink="/app/reglages/cycle">{{ 'libelle.bpm.state.regler-seulement-le-cycle' | texte }}</a>
      </span>
    }
  `,
})
export class BpmCycleSetup {
  readonly buttons = input(false);
}

/**
 * États d'une lecture, dans le vocabulaire des pages BPM de la référence (`bpm-pages.scss`, `bpm-money.scss`) :
 * lecture en cours (`.bpm-help` + `role="status"`), erreur avec nouvelle tentative (`.bpm-error` + `role="alert"`),
 * absence de données (`.bm-empty`). Une valeur inconnue n'est jamais présentée comme un zéro (voir `bpm-metric`).
 */
@Component({
  selector: 'bpm-state',
  imports: [TextePipe, BpmCycleSetup],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './bpm-ui.scss',
  template: `
    @if (error(); as e) {
      @if (isCycleToConfigure(e)) {
        <!-- Règle, pas panne : sans cycle, aucune période n'existe à lire ; réessayer ne changerait rien. -->
        <div class="bm-empty bpm-state-empty bpm-state-cycle" role="status">
          <p>
            <strong>{{ 'libelle.bpm.state.cycle-a-configurer' | texte }}</strong> {{ 'libelle.bpm.state.les-chiffres-d-une-periode-sont-inconnus' | texte }}
          </p>
          <bpm-cycle-setup [buttons]="true" />
        </div>
      } @else {
      <div class="bpm-error bpm-state-error" role="alert">
        <p>{{ e.message }}</p>
        @if (e.champ ?? e.body?.details?.['field']; as field) {
          <p><small>{{ 'libelle.bpm.state.champ-concerne-nom' | texte: { champ: '' + field } }}</small></p>
        }
        <div class="bpm-actions">
          <button type="button" class="btn btn-secondary" (click)="retry.emit()">{{ 'libelle.commun.reessayer' | texte }}</button>
        </div>
      </div>
      }
    } @else if (loading()) {
      <div class="bpm-state-loading" aria-busy="true">
        <p class="bpm-help" role="status">{{ 'aide.lectureEnCours' | texte }}</p>
        @for (i of rows(); track i) {
          <span class="bpm-state-line" aria-hidden="true" [style.inline-size.%]="90 - i * 12"></span>
        }
      </div>
    } @else if (empty()) {
      <div class="bm-empty bpm-state-empty">
        <p>{{ emptyText() }}</p>
        <ng-content />
      </div>
    }
  `,
})
export class BpmState {
  readonly loading = input(false);
  readonly error = input<ErreurAffichage | null>(null);
  readonly empty = input(false);
  readonly emptyText = input(texteDuSite('libelle.bpm.state.aucune-donnee-pour-ce-contexte'));
  readonly lines = input(3);
  readonly retry = output<void>();
  protected rows = () => Array.from({ length: this.lines() }, (_, i) => i);
  protected isCycleToConfigure = isCycleRefusal;
}
