import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { toApiError } from '../../../core/api.service';
import type { FigureEvaluation } from '../../../core/models';
import { BpmApi } from '../../../platform/connexion';
import type { ErreurAffichage } from './state';

/**
 * Relais Zone Tampon (`S5`) de la fenêtre de traçabilité d'un chiffre (`bpm-figure-trace`).
 * Porte l'appel CHUB (`CHUB.PILOTAGE.CHIFFRE.LIRE` via `BpmApi.figure`) et l'état de chargement/erreur,
 * afin que le composant `BpmFigureTrace` reste 100 % Présentation pure (`S6` · Frontière #1).
 */
@Injectable()
export class BpmFigureTraceRelais {
  private readonly bpm = inject(BpmApi);
  private sequence = 0;

  readonly evaluation = signal<FigureEvaluation | null>(null);
  readonly loading = signal(false);
  readonly error = signal<ErreurAffichage | null>(null);

  attacher(figureKey: () => string, period: () => string | undefined): { reload: () => Promise<void> } {
    const reload = async () => {
      const seq = ++this.sequence;
      this.loading.set(true);
      this.error.set(null);
      try {
        const res = await this.bpm.figure(figureKey(), period());
        if (seq !== this.sequence) return;
        this.evaluation.set(res);
      } catch (err) {
        if (seq !== this.sequence) return;
        this.error.set(toApiError(err));
      } finally {
        if (seq === this.sequence) this.loading.set(false);
      }
    };

    effect(() => {
      figureKey();
      period();
      untracked(() => void reload());
    });

    return { reload };
  }
}
