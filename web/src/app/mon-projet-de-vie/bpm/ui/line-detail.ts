import { BpmAmount } from './amount';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { BpmRouterLink } from './bpm-router-link';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import type { LineDetail, RegisterLine } from '../../../platform/connexion';
import { cents, shortDate, signedCents, parseAmount } from '../../../core/format';
import { BpmPostingImpact } from './posting-impact';
import { BpmModal } from './modal';
import { FUNDING_ACTIONS } from './project-funding.labels';
import { BpmState } from './state';
import { TextePipe } from '../../../core/textes';
import { BpmLineDetailHistory } from './line-detail-history';
import { BpmLineDetailRelais, type PendingOverrun, type ShareGap } from './line-detail.relais';

/**
 * Détail d'une échéance ou d'une opération : Présentation pure.
 * Toute la lecture, le règlement et les écritures transitent par `BpmLineDetailRelais` (Zone Tampon).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-line-detail',
  imports: [TextePipe, BpmAmount, BpmPostingImpact, FormsModule, BpmState, BpmModal, BpmRouterLink, BpmLineDetailHistory],
  providers: [BpmLineDetailRelais],
  styleUrls: ['../ref-styles/bpm-context.scss', '../ref-styles/bpm-pages.scss', './line-detail.scss'],
  templateUrl: './line-detail.html',
})
export class BpmLineDetail {
  private readonly router = inject(Router);
  private readonly relais = inject(BpmLineDetailRelais);
  private followingLink = false;

  readonly lineId = input.required<string>();
  readonly period = input<string | undefined>(undefined);
  readonly closed = output<void>();
  readonly edit = output<RegisterLine>();

  private readonly etat = this.relais.attacher(() => this.lineId(), () => this.period());
  protected readonly loader = this.etat.loader;
  protected readonly d = this.etat.d;
  protected readonly busy = this.etat.busy;
  protected readonly message = this.etat.message;
  protected readonly actionError = this.etat.actionError;
  protected readonly effacerErreur = this.etat.effacerErreur;
  protected readonly realDate = this.etat.realDate;
  protected readonly realAmount = this.etat.realAmount;
  protected readonly accountingDate = this.etat.accountingDate;
  protected readonly fundingSource = this.etat.fundingSource;
  protected readonly settleConfirmation = this.etat.settleConfirmation;
  protected readonly overrun = this.etat.overrun;
  protected readonly shareGap = this.etat.shareGap;
  protected readonly decisionNotice = this.relais.decisionNotice;
  protected readonly confirmCancelEntry = this.relais.confirmCancelEntry;
  protected readonly confirm = this.relais.confirm;

  protected readonly act = FUNDING_ACTIONS;
  protected readonly c = cents;
  protected readonly money = cents;
  protected readonly s = signedCents;
  protected readonly date = shortDate;

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (this.followingLink && event instanceof NavigationEnd) this.closed.emit();
    });
  }

  protected followLink() { this.followingLink = true; }

  protected postingAmount(line: RegisterLine) {
    const amount = this.realAmount() ? parseAmount(this.realAmount()) : line.plannedCents / 100;
    return typeof amount === 'number' && Number.isFinite(amount) ? Math.round(amount * 100) : null;
  }

  protected settleWarnings(v: LineDetail): string[] {
    return this.relais.settleWarnings(v);
  }

  protected inclusionText(v: LineDetail): string {
    switch (v.project?.inclusion) {
      case 'included': return texteDuSite('libelle.budget.operation.ce-flux-est-comptabilise-une-seule');
      case 'before-allocation': return texteDuSite('libelle.budget.operation.ce-reglement-precede-lattribution-il-reste');
      case 'unfunded': return v.project?.taskFundingRequired ? texteDuSite('libelle.budget.operation.attribuez-une-enveloppe-a-ce-projet') : 'Ce projet n’a pas d’enveloppe. Ses règlements restent dans son historique ; attribuer une enveloppe ne reprend pas les paiements antérieurs.';
      case 'income': return v.line.settled ? texteDuSite('libelle.budget.operation.ce-gain-est-pris-en-compte') : texteDuSite('libelle.budget.operation.vous-pouvez-encaisser-ce-gain-meme');
      case 'pending': return texteDuSite('libelle.budget.operation.cette-depense-est-prevue-dans-le');
      default: return '';
    }
  }

  settle(v: LineDetail, fund?: { notice: string }) { return this.relais.settle(v, fund); }
  approvePendingAndSettle(po: PendingOverrun) { return this.relais.approvePendingAndSettle(po); }
  grantShareAndSettle(gap: ShareGap) { return this.relais.grantShareAndSettle(gap); }
  authorizeAndSettle() { return this.relais.authorizeAndSettle(); }

  async skipOccurrence(v: LineDetail) {
    if (await this.relais.skipOccurrence(v)) this.closed.emit();
  }

  async deleteDefinition(v: LineDetail) {
    if (await this.relais.deleteDefinition(v)) this.closed.emit();
  }

  restoreOccurrence(v: LineDetail, s: NonNullable<LineDetail['skipped']>[number]) {
    return this.relais.restoreOccurrence(v, s);
  }

  async cancelEntry(v: LineDetail) {
    if (await this.relais.cancelEntry(v)) this.closed.emit();
  }

  cancel(v: LineDetail) {
    return this.relais.cancel(v);
  }
}
