import { Injectable, Injector, computed, inject, runInInjectionContext, signal } from '@angular/core';
import { MpvAcces } from '../tampon';
import type { RegisterLine } from '../tampon';
import { creerEcriture } from '../../../platform/tampon';
import { localToday } from '../../../calendar/calendar-dates';
import { Settlement } from './settlement';
import type { SettleableLine } from './quick-settle';

export type QuickSettleOutcome = 'settled' | 'need-detail' | 'pending';

/** Relais Zone Tampon du règlement rapide (`bpm-quick-settle`). */
@Injectable()
export class BpmQuickSettleRelais {
  private readonly bpm = inject(MpvAcces);
  private readonly injector = inject(Injector);
  private settlement!: Settlement;
  /** Lecture de la ligne entière avant son règlement ; son refus s'affiche comme celui du règlement. */
  private readonly lecture = creerEcriture<string | null>(null, (e) => e.messageUtilisateur);

  readonly done = signal(false);

  attacher(lineId: () => string) {
    this.settlement = runInInjectionContext(this.injector, () => new Settlement(lineId));
    return {
      busy: this.settlement.busy,
      message: this.settlement.message,
      confirmation: this.settlement.confirmation,
      errorMessage: computed(() => this.lecture.erreur() ?? this.settlement.error()?.message ?? null),
    };
  }

  async settle(line: SettleableLine): Promise<QuickSettleOutcome> {
    if (this.done()) return 'pending';
    // Relue à chaque geste : le montant ou la date ont pu changer depuis le premier clic.
    const full = line.kind ? (line as RegisterLine) : await this.lecture.lancer(async () => (await this.bpm.line(line.id)).line);
    if (!full) return 'pending';
    if (full.budgetRole === 'standard' || full.projectCharge) {
      return 'need-detail';
    }
    // « Aujourd'hui » est le jour du geste, pas celui de l'ouverture de la page.
    this.settlement.realDate.set(localToday());
    if (!(await this.settlement.settle(full))) return 'pending';
    this.done.set(true);
    return 'settled';
  }
}
