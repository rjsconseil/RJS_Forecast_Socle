import { Injectable, Injector, inject, runInInjectionContext, signal } from '@angular/core';
import { BpmApi, bpmLoader } from '../../../platform/connexion';
import type { ProjectOverrun, TaskBudgetRequest } from '../../../platform/connexion';
import { traduireErreurTampon } from '../../../platform/tampon';
import { ProjectFunding } from '../ui/project-funding';

/** Relais Zone Tampon de la fenêtre de décision de financement en clôture (`bpm-closing-decision`). */
@Injectable()
export class BpmClosingDecisionRelais {
  private readonly bpm = inject(BpmApi);
  private readonly funding = inject(ProjectFunding);
  private readonly injector = inject(Injector);

  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  creerLecture(projectId: () => string | null) {
    return runInInjectionContext(this.injector, () =>
      bpmLoader(projectId, (id) => (id ? this.bpm.projectDetail(id) : Promise.resolve(null))),
    );
  }

  decideOverrun(o: ProjectOverrun, decision: 'approve' | 'refuse', onDone: (msg: string) => void): Promise<void> {
    return this.run(() => this.funding.decide(o, decision), onDone);
  }

  decideRequest(
    request: TaskBudgetRequest,
    decision: 'approve' | 'refuse' | 'cancel',
    budgetRevision: number | undefined,
    onDone: (msg: string) => void,
  ): Promise<void> {
    return this.run(() => this.funding.decideTaskRequest(request, decision, budgetRevision), onDone);
  }

  private async run(act: () => Promise<{ message: string }>, onDone: (msg: string) => void): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      onDone((await act()).message);
    } catch (err) {
      this.error.set(traduireErreurTampon(err).messageUtilisateur);
    } finally {
      this.busy.set(false);
    }
  }
}

/** Relais Zone Tampon de la fenêtre de plafond de poste en clôture (`bpm-closing-cap`). */
@Injectable()
export class BpmClosingCapRelais {
  private readonly bpm = inject(BpmApi);
  private readonly injector = inject(Injector);

  creerLecture(periodKey: () => string) {
    return runInInjectionContext(this.injector, () => bpmLoader(periodKey, (period) => this.bpm.spendingCaps(period)));
  }
}
