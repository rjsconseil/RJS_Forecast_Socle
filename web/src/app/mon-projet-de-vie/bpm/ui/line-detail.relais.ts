import { Injectable, Injector, computed, inject, runInInjectionContext, signal } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { toApiError } from '../../../core/api.service';
import { BpmApi, BpmRefresh, bpmLoader, newRequestKey } from '../../../platform/connexion';
import type { LineDetail, Loader } from '../../../platform/connexion';
import { shortDate } from '../../../core/format';
import { ProjectFunding } from './project-funding';
import { FUNDING_RESULTS } from './project-funding.labels';
import { Settlement } from './settlement';
import { settleDateWarnings } from './settlement.helpers';

export interface ShareGap {
  reason: 'task-share';
  budgetId: string;
  budgetRevision: number;
  taskId: string;
  taskTitle: string;
  shareCents: number | null;
  neededCents: number;
  availableCents: number | null;
  grantOverrunCents: number;
  pendingOverrun: PendingOverrun | null;
  pendingCovers: boolean;
}

export interface PendingOverrun {
  id: string;
  revision: number;
  amountCents: number;
  taskId: string | null;
  taskTitle: string | null;
  requestCents: number | null;
}

/** Relais Zone Tampon de la fiche détaillée d'échéance (`bpm-line-detail`). */
@Injectable()
export class BpmLineDetailRelais {
  private readonly bpm = inject(BpmApi);
  private readonly refresh = inject(BpmRefresh);
  private readonly funding = inject(ProjectFunding);
  private readonly injector = inject(Injector);

  loader!: Loader<LineDetail>;
  private settlement!: Settlement;

  readonly decisionNotice = signal<string | null>(null);
  readonly confirmCancelEntry = signal(false);
  readonly confirm = signal<'skip' | 'delete' | null>(null);
  private skipKey = newRequestKey('skip');

  attacher(lineId: () => string, period: () => string | undefined) {
    this.loader = runInInjectionContext(this.injector, () =>
      bpmLoader(
        () => ({ id: lineId(), period: period() }),
        (k) => this.bpm.line(k.id, k.period),
      ),
    );
    this.settlement = runInInjectionContext(this.injector, () => new Settlement(lineId));
    const overrun = computed(() => {
      const e = this.settlement.refusal();
      if (e?.body.code !== 'OVERRUN_AUTHORIZATION_REQUIRED') return null;
      const x = e.body.details as unknown as { budgetId: string; taskId: string | null; overrunCents: number };
      return x?.budgetId && x.overrunCents > 0 ? x : null;
    });
    const shareGap = computed(() => {
      const e = this.settlement.refusal();
      const x = e?.body.details as unknown as ShareGap | undefined;
      return x?.reason === 'task-share' && x.budgetId && x.taskId ? x : null;
    });
    return {
      loader: this.loader,
      d: computed(() => this.loader.data()),
      busy: this.settlement.busy,
      message: this.settlement.message,
      actionError: this.settlement.error,
      realDate: this.settlement.realDate,
      realAmount: this.settlement.realAmount,
      accountingDate: this.settlement.accountingDate,
      fundingSource: this.settlement.fundingSource,
      settleConfirmation: this.settlement.confirmation,
      overrun,
      shareGap,
    };
  }

  settleWarnings(v: LineDetail): string[] {
    const d = this.settlement.realDate();
    const out: string[] = [];
    if (!d || v.line.direction !== 'charge') return out;
    const p = v.project;
    if (p && !p.funded && !p.taskFundingRequired) {
      out.push(texteDuSite('libelle.budget.operation.libelle-na-pas-encore-denveloppe-ce', { libelle: p.name }));
    } else if (p?.allocationDate && (this.settlement.accountingDate() || d) < p.allocationDate) {
      out.push(texteDuSite('libelle.budget.operation.date-dimputation-anterieure-a-lattribution-de', { date: shortDate(p.allocationDate) }));
    }
    return [...out, ...settleDateWarnings(v.line, d)];
  }

  settle(v: LineDetail, fund?: { notice: string }) {
    return this.settlement.settle(v.line, { warnings: this.settleWarnings(v), fund });
  }

  private async fundThenSettle(step: () => Promise<string | null>) {
    const v = this.loader.data();
    if (!v) return;
    this.settlement.busy.set(true);
    try {
      this.decisionNotice.set(await step());
    } catch (e) {
      this.settlement.error.set(toApiError(e));
      this.settlement.busy.set(false);
      return;
    }
    this.settlement.busy.set(false);
    await this.settle(v);
  }

  approvePendingAndSettle(po: PendingOverrun) {
    return this.fundThenSettle(async () => (await this.funding.decide(po, 'approve')).notice ?? null);
  }

  grantShareAndSettle(_gap: ShareGap) {
    const v = this.loader.data();
    return v && this.settle(v, { notice: 'Paiement autorisé. La part existante reste inchangée ; son dépassement éventuel reste visible.' });
  }

  authorizeAndSettle() {
    const v = this.loader.data();
    return v && this.settle(v, { notice: FUNDING_RESULTS.approved });
  }

  async skipOccurrence(v: LineDetail): Promise<boolean> {
    let closed = false;
    await this.correct(async () => {
      await this.bpm.skipOccurrence(v.ids.recurrenceId!, {
        requestKey: this.skipKey,
        occurrenceDate: v.line.occurrenceDate ?? v.line.plannedDate,
        reason: texteDuSite('libelle.budget.operation.ecartee-depuis-le-detail-de-lecheance'),
      });
      this.skipKey = newRequestKey('skip');
      closed = true;
    });
    return closed;
  }

  async deleteDefinition(v: LineDetail): Promise<boolean> {
    let closed = false;
    await this.correct(async () => {
      await this.bpm.cancelRecurrence(v.definition!.id, v.definition!.revision, texteDuSite('libelle.budget.operation.supprimee-depuis-le-detail-de-lecheance'));
      closed = true;
    });
    return closed;
  }

  async restoreOccurrence(v: LineDetail, s: NonNullable<LineDetail['skipped']>[number]): Promise<void> {
    await this.correct(async () => {
      await this.bpm.restoreOccurrence(v.ids.recurrenceId!, { occurrenceDate: s.occurrenceDate, expectedRevision: s.revision });
      this.settlement.message.set(texteDuSite('libelle.budget.operation.echeance-du-date-retablie-elle-est', { date: shortDate(s.occurrenceDate) }));
    });
  }

  private async correct(action: () => Promise<void>) {
    this.settlement.busy.set(true);
    this.settlement.error.set(null);
    try {
      await action();
      this.refresh.bump();
    } catch (e) {
      this.settlement.error.set(toApiError(e));
    } finally {
      this.settlement.busy.set(false);
      this.confirm.set(null);
    }
  }

  async cancelEntry(v: LineDetail): Promise<boolean> {
    this.settlement.busy.set(true);
    this.settlement.error.set(null);
    try {
      await this.bpm.cancelOperation(v.line.operationId!, v.line.revision ?? 0, texteDuSite('libelle.budget.operation.annulee-depuis-le-detail-de-lecheance'));
      this.refresh.bump();
      return true;
    } catch (e) {
      this.settlement.error.set(toApiError(e));
      return false;
    } finally {
      this.settlement.busy.set(false);
      this.confirmCancelEntry.set(false);
    }
  }

  async cancel(v: LineDetail): Promise<void> {
    this.settlement.busy.set(true);
    this.settlement.error.set(null);
    try {
      await this.bpm.cancelRealization(v.line.operationId!, v.line.revision ?? 0);
      this.settlement.message.set(texteDuSite('libelle.budget.operation.reglement-annule-lecheance-redevient-attendue'));
      this.refresh.bump();
    } catch (e) {
      this.settlement.error.set(toApiError(e));
    } finally {
      this.settlement.busy.set(false);
    }
  }
}
