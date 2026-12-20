import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { RegisterLine } from '../../../platform/connexion';
import { TextePipe } from '../../../core/textes';
import { BpmQuickSettleRelais } from './quick-settle.relais';

/**
 * Une échéance telle qu'une page l'affiche : la ligne complète du registre, ou sa forme allégée
 * (Gestion du projet de vie), dont la ligne complète est relue au moment du règlement.
 */
export type SettleableLine = Pick<RegisterLine, 'id' | 'label' | 'direction' | 'settled'> & { status: string; kind?: RegisterLine['kind'] };

/** Une échéance que l'on peut encore régler : une opération ou une occurrence prévue, due ou en retard. */
export const isSettleable = (line: SettleableLine) =>
  !line.settled && (line.kind === undefined || line.kind === 'operation' || line.kind === 'occurrence') && (line.status === 'due' || line.status === 'late' || line.status === 'pending');

/**
 * Cockpit : régler une échéance d'un geste — Présentation pure. Toute la lecture/écriture transite par
 * `BpmQuickSettleRelais` (Zone Tampon).
 */
@Component({
  imports: [TextePipe],
  selector: 'bpm-quick-settle',
  providers: [BpmQuickSettleRelais],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (done()) {
      <span class="qs-done" role="status">{{ income() ? 'Reçu' : 'Payé' }} ✓</span>
    } @else if (settleable()) {
      <button
        type="button"
        class="btn small"
        [class.btn-primary]="line().status !== 'pending' || !!confirmation()"
        [class.btn-secondary]="line().status === 'pending' && !confirmation()"
        [disabled]="busy()"
        [attr.aria-label]="(confirmation() ? 'Confirmer le règlement : ' : income() ? 'Marquer reçue aujourd’hui : ' : 'Marquer payée aujourd’hui : ') + line().label"
        [title]="'libelle.bpm.quick-settle.aujourdhui-au-montant-prevu-ouvrez-la-fi' | texte"
        (click)="settle($event)"
      >{{ busy() ? '…' : confirmation() ? 'Confirmer' : income() ? 'Reçu' : 'Payé' }}</button>
      @if (confirmation() && message(); as m) {
        <p class="qs-note" role="alert">{{ m }}</p>
      }
      @if (errorMessage(); as errMsg) {
        <p class="qs-note is-error" role="alert">{{ errMsg }} <button type="button" class="qs-link" (click)="open($event)">{{ 'libelle.bpm.quick-settle.ouvrir-la-fiche' | texte }}</button></p>
      }
    }
  `,
  styles: `
    :host { display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px; }
    :host:empty { display: none; }
    .btn { white-space: nowrap; }
    .qs-done { color: var(--status-success); font-size: 12px; font-weight: 700; white-space: nowrap; }
    .qs-note { flex: 1 1 100%; margin: 0; padding: 6px 8px; border-radius: 4px; background: var(--status-warning-surface); color: var(--status-warning); font-size: 12px; text-align: left; white-space: normal; }
    .qs-note.is-error { background: var(--status-danger-surface); color: var(--status-danger); }
    .qs-link { padding: 0; border: 0; background: none; color: inherit; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
  `,
})
export class BpmQuickSettle {
  readonly line = input.required<SettleableLine>();
  readonly settled = output<SettleableLine>();
  readonly detail = output<SettleableLine>();
  private readonly relais = inject(BpmQuickSettleRelais);
  private readonly etat = this.relais.attacher(() => this.line().id);

  protected readonly busy = this.etat.busy;
  protected readonly message = this.etat.message;
  protected readonly errorMessage = this.etat.errorMessage;
  protected readonly confirmation = this.etat.confirmation;
  protected readonly done = this.relais.done;
  protected readonly income = computed(() => this.line().direction === 'income');
  protected readonly settleable = computed(() => isSettleable(this.line()));

  protected async settle(event: Event) {
    event.stopPropagation();
    const line = this.line();
    const outcome = await this.relais.settle(line);
    if (outcome === 'need-detail') this.detail.emit(line);
    else if (outcome === 'settled') this.settled.emit(line);
  }

  protected open(event: Event) {
    event.stopPropagation();
    this.detail.emit(this.line());
  }
}
