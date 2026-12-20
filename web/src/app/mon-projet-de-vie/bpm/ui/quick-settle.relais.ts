import { Injectable, Injector, computed, inject, runInInjectionContext, signal } from '@angular/core';
import { BpmApi } from '../../../platform/connexion';
import type { RegisterLine } from '../../../platform/connexion';
import { traduireErreurTampon } from '../../../platform/tampon';
import { Settlement } from './settlement';
import type { SettleableLine } from './quick-settle';

export type QuickSettleOutcome = 'settled' | 'need-detail' | 'pending';

/** Relais Zone Tampon du règlement rapide (`bpm-quick-settle`). */
@Injectable()
export class BpmQuickSettleRelais {
  private readonly bpm = inject(BpmApi);
  private readonly injector = inject(Injector);
  private full: RegisterLine | null = null;
  private settlement!: Settlement;
  private readonly readErrorMessage = signal<string | null>(null);

  readonly done = signal(false);

  attacher(lineId: () => string) {
    this.settlement = runInInjectionContext(this.injector, () => new Settlement(lineId));
    return {
      busy: this.settlement.busy,
      message: this.settlement.message,
      confirmation: this.settlement.confirmation,
      errorMessage: computed(() => this.readErrorMessage() ?? this.settlement.error()?.message ?? null),
    };
  }

  async settle(line: SettleableLine): Promise<QuickSettleOutcome> {
    if (this.done()) return 'pending';
    this.readErrorMessage.set(null);
    try {
      this.full ??= line.kind ? (line as RegisterLine) : (await this.bpm.line(line.id)).line;
    } catch (e) {
      this.readErrorMessage.set(traduireErreurTampon(e).messageUtilisateur);
      return 'pending';
    }
    if (this.full.budgetRole === 'standard' || this.full.projectCharge) {
      return 'need-detail';
    }
    if (!(await this.settlement.settle(this.full))) return 'pending';
    this.done.set(true);
    return 'settled';
  }
}
