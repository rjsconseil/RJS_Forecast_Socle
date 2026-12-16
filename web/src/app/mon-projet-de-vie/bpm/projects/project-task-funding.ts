// Fiche projet : gestes de financement d'une tâche (part, part libérée, demande de montant, décision, retour au
// budget de vie). Chaque geste passe par l'écriture avec relecture de la page (`ProjectWriteFlow.run`).
import { newRequestKey } from '../../../core/api.service';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { parseAmount } from '../../../core/format';
import { BpmApi } from '../data/bpm-api.service';
import { BpmTaskCard, ReturnCadence, TaskBudgetRequest } from '../data/bpm-projects.models';
import { BpmFormDraft } from '../ui/form-draft';
import { ProjectFunding } from '../ui/project-funding';
import { ProjectWriteFlow } from './project-write-flow';

export interface ProjectTaskFundingHost {
  run: ProjectWriteFlow['run'];
  notice: ProjectWriteFlow['notice'];
  bpm: BpmApi;
  funding: ProjectFunding;
  /** Révision du budget du projet lu. */
  budgetRevision(): number | undefined;
  /** Demande de montant enregistrée : la page referme son formulaire. */
  requestSent(): void;
  /** Retour enregistré : la page referme son éditeur. */
  returnSaved(): void;
}

export class ProjectTaskFunding {
  /** Clés de demande gardées tant qu’une demande n’est pas lue (rejeu sans doublon). */
  readonly requestKeys = new Map<string, string>();

  constructor(private host: ProjectTaskFundingHost) {}

  saveShare(budgetId: string, t: BpmTaskCard, raw: string, revision: number, onSaved?: () => void) {
    const amount = parseAmount(raw);
    if (amount === 'invalid' || (amount !== null && amount < 0)) {
      this.host.notice.set({
        text: texteDuSite('libelle.bpm.project-task-funding.indiquez-une-part-en-euros-deux'),
        error: true,
      });
      return;
    }
    return this.host.run(
      (fund) =>
        this.host.bpm.setTaskShare(budgetId, t.task.id, amount, revision, { authorizeOverrun: fund }).then(result => { onSaved?.(); return result; }),
      amount === null
        ? texteDuSite('libelle.bpm.funding-dialogs.part-de-titre-retiree', { titre: t.task.title })
        : texteDuSite('libelle.bpm.project-task-funding.part-de-titre-enregistree', { titre: t.task.title }),
      texteDuSite('libelle.bpm.project-task-funding.la-part-de-titre', { titre: t.task.title }),
    );
  }

  /** Tâche terminée : la part non consommée revient à l'enveloppe (part ramenée au réglé, par le middleware). */
  releaseShare(budgetId: string, t: BpmTaskCard, revision: number) {
    return this.host.run(
      () => this.host.funding.releaseShare({ budgetId, taskId: t.task.id, revision }),
      (r) => r.message,
    );
  }

  async requestBudget(
    budgetId: string,
    t: BpmTaskCard,
    controls: HTMLFormControlsCollection,
    draft?: BpmFormDraft,
  ) {
    const get = (name: string) => (controls.namedItem(name) as HTMLInputElement).value;
    const amount = parseAmount(get('amount'));
    if (amount === null || amount === 'invalid' || amount <= 0) {
      this.host.notice.set({
        text: texteDuSite('libelle.bpm.project-task-funding.indiquez-le-montant-total-souhaite-en'),
        error: true,
      });
      return;
    }
    const note = get('note');
    const signature = JSON.stringify([budgetId, t.task.id, amount, note]);
    const requestKey = this.requestKeys.get(signature) ?? newRequestKey();
    this.requestKeys.set(signature, requestKey);
    const ok = await this.host.run(async () => {
      await this.host.bpm.requestTaskBudget(budgetId, t.task.id, { requestKey, amount, note });
      this.requestKeys.delete(signature);
    }, texteDuSite('libelle.bpm.project-task-funding.demande-de-titre-enregistree-validez-la', { titre: t.task.title }));
    if (ok) { draft?.clear(); this.host.requestSent(); }
    return ok;
  }

  decideRequest(e: {
    request: TaskBudgetRequest;
    decision: 'approve' | 'refuse' | 'cancel';
  }) {
    const revision = this.host.budgetRevision();
    return this.host.run(
      () => this.host.funding.decideTaskRequest(e.request, e.decision, revision),
      (r) => r.message,
    );
  }

  async saveReturn(
    budgetId: string,
    t: BpmTaskCard,
    f: HTMLFormControlsCollection,
    revision: number,
    draft?: BpmFormDraft,
  ) {
    const get = (n: string) =>
      (f.namedItem(n) as HTMLInputElement | HTMLSelectElement | null)?.value ?? '';
    const amount = parseAmount(get('amount'));
    if (amount === null || amount === 'invalid' || amount <= 0) {
      this.host.notice.set({ text: texteDuSite('libelle.bpm.project-task-funding.indiquez-le-montant-du-retour-en'), error: true });
      return;
    }
    const ok = await this.host.run(
      () =>
        this.host.bpm.setTaskReturn(budgetId, t.task.id, {
          label: get('label'),
          amount,
          cadence: get('cadence') as ReturnCadence,
          expectedRevision: revision,
        }),
      t.task.status === 'done'
        ? texteDuSite('libelle.bpm.project-task-funding.retour-enregistre-dans-le-budget-du', { titre: t.task.title })
        : texteDuSite('libelle.bpm.project-task-funding.retour-prevu-il-sera-enregistre-dans', { titre: t.task.title }),
    );
    if (ok) { draft?.clear(); this.host.returnSaved(); }
  }

  removeReturn(budgetId: string, t: BpmTaskCard, revision: number) {
    return this.host.run(
      () =>
        this.host.bpm.setTaskReturn(budgetId, t.task.id, { amount: null, expectedRevision: revision }),
      texteDuSite('libelle.bpm.project-task-funding.retour-de-titre-retire', { titre: t.task.title }),
    );
  }
}
