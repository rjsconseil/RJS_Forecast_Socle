import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import type { FigureEvaluation } from '../../../core/models';
import { BpmApi, bpmLoader } from '../../../platform/connexion';
import type { Loader } from '../../../platform/connexion';

/**
 * Relais Zone Tampon (`S5`) de la fenêtre de traçabilité d'un chiffre (`bpm-figure-trace`) :
 * la lecture `CHUB.PILOTAGE.CHIFFRE.LIRE`, son attente et son erreur, refaite quand le chiffre ou la période change.
 */
@Injectable()
export class BpmFigureTraceRelais {
  private readonly bpm = inject(BpmApi);
  private readonly injector = inject(Injector);

  attacher(figureKey: () => string, period: () => string | undefined): Loader<FigureEvaluation> {
    return runInInjectionContext(this.injector, () =>
      bpmLoader(() => ({ cle: figureKey(), periode: period() }), (k) => this.bpm.figure(k.cle, k.periode)));
  }
}
