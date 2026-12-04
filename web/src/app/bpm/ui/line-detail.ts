import { BpmAmount } from './amount';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { BpmRouterLink } from './bpm-router-link';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { toApiError } from '../../core/api.service';
import { BpmApi } from '../data/bpm-api.service';
import { LineDetail, RegisterLine } from '../data/bpm-models';
import { cents, shortDate, signedCents, parseAmount } from '../../core/format';
import { BpmPostingImpact } from './posting-impact';
import { BpmModal } from './modal';
import { FUNDING_ACTIONS, FUNDING_RESULTS, ProjectFunding } from './project-funding';
import { bpmLoader, BpmRefresh, newRequestKey } from './page-context';
import { settleDateWarnings, Settlement } from './settlement';

import { BpmState } from './state';
import { TextePipe } from '../../core/textes';

/**
 * Détail d'une échéance ou d'une opération (panneau partagé) : identité, prévu/réel, différence,
 * statut, définition récurrente, historique des règlements et actions de pointage autorisées.
 * La modification ouvre l'éditeur BPM partagé (sortie `edit`).
 * Présentation de la référence : fenêtre `rjs-modal` et fiche `.bpm-guide` (`bpm-settlement`, `bpm-workspace-nav`).
 */
interface ShareGap {
  reason: 'task-share';
  budgetId: string;
  budgetRevision: number;
  taskId: string;
  taskTitle: string;
  shareCents: number | null;
  neededCents: number;
  availableCents: number | null;
  /** Dépassement qu'accorder la part demande (calculé par le middleware Budget). */
  grantOverrunCents: number;
  pendingOverrun: PendingOverrun | null;
  /** La demande en attente, une fois autorisée, couvre la part nécessaire (calculé par le middleware Budget). */
  pendingCovers: boolean;
}

interface PendingOverrun {
  id: string;
  revision: number;
  amountCents: number;
  taskId: string | null;
  taskTitle: string | null;
  requestCents: number | null;
}

@Component({
  selector: 'bpm-line-detail',
  imports: [TextePipe, BpmAmount, BpmPostingImpact, FormsModule, BpmState, BpmModal, BpmRouterLink],
  styleUrls: ['../ref-styles/bpm-context.scss', '../ref-styles/bpm-pages.scss', './line-detail.scss'],
  template: `
    <bpm-modal [open]="true" [headed]="true" [title]="d()?.line?.label ?? 'Détail de l’échéance'" [busy]="busy()" (closed)="closed.emit()">
      <div class="bpm-guide">
        <bpm-state [loading]="loader.loading() && !d()" [error]="loader.error()" (retry)="loader.reload()" />
        @if (message()) {
          <p class="bld-saved" [class.is-warning]="settleConfirmation()" [attr.role]="settleConfirmation() ? 'alert' : 'status'">{{ message() }}</p>
        }
        @if (actionError(); as e) {
          <p class="bpm-error" role="alert">{{ e.message }} <small>{{ 'libelle.commun.votre-saisie-est-conservee' | texte }}</small></p>
          @if (shareGap(); as g) {
            @if (g.pendingOverrun; as po) {
              <div class="bld-overrun">
                @if (g.pendingCovers) {
                  <p>
                    {{ 'libelle.bpm.line-detail.une-demande-de' | texte }} {{ money(po.requestCents ?? 0) }} {{ 'libelle.bpm.line-detail.pour' | texte }} {{ po.taskTitle }} {{ 'libelle.bpm.line-detail.attend-votre-decision-depassement-de-len' | texte }} {{ money(po.amountCents) }}{{ 'libelle.bpm.line-detail.lautoriser-accorde-cette-part-et-couvre' | texte }}
                  </p>
                  <div class="bpm-actions">
                    <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="approvePendingAndSettle(po)">
                      {{ act.approveRequest + act.andSettle }}
                    </button>
                    <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="actionError.set(null)">{{ 'libelle.bpm.line-detail.garder-la-depense-prevue' | texte }}</button>
                  </div>
                } @else {
                  <p>
                    {{ 'libelle.bpm.line-detail.une-demande-de-depassement-de' | texte }} {{ money(po.amountCents) }}{{ po.taskTitle ? ' pour « ' + po.taskTitle + ' »' : '' }}
                    {{ 'libelle.bpm.line-detail.attend-deja-votre-decision-decidez-la-da' | texte }}
                  </p>
                  <div class="bpm-actions">
                    <a class="btn btn-primary" routerLink="/projet-de-vie/financement" fragment="project-decisions-title" (click)="followLink()">{{ 'libelle.bpm.line-detail.ouvrir-les-decisions-attendues' | texte }}</a>
                    <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="actionError.set(null)">{{ 'libelle.bpm.line-detail.garder-la-depense-prevue' | texte }}</button>
                  </div>
                }
              </div>
            } @else {
            <div class="bld-overrun">
              @if (decisionNotice(); as n) {
                <p class="bld-notice">{{ n }}</p>
              }
              <p>
                {{ 'libelle.bpm.line-detail.vous-pilotez-aussi-le-projet-autorisez-c' | texte }} {{ money(g.neededCents) }} {{ 'libelle.bpm.line-detail.pour' | texte }} {{ g.taskTitle }} »
                @if (g.grantOverrunCents) {
                  {{ 'libelle.bpm.line-detail.lenveloppe-na-que' | texte }} {{ money(g.availableCents ?? 0) }} {{ 'libelle.bpm.line-detail.a-repartir' | texte }} {{ money(g.grantOverrunCents) }} {{ 'libelle.bpm.line-detail.seront-autorises-en-depassement' | texte }}
                }
                {{ 'libelle.bpm.line-detail.et-le-reglement-est-enregistre-dans-la-m' | texte }}
              </p>
              <div class="bpm-actions">
                <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="grantShareAndSettle(g)">
                  {{ 'libelle.bpm.line-detail.autoriser-et-regler' | texte }}
                </button>
                <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="actionError.set(null)">{{ 'libelle.bpm.line-detail.garder-la-depense-prevue' | texte }}</button>
              </div>
            </div>
            }
          }
          @if (overrun(); as o) {
            <div class="bld-overrun">
              <p>
                {{ 'libelle.bpm.line-detail.vous-decidez-pour-le-projet-de-vie-autor' | texte }} {{ money(o.overrunCents) }} {{ 'libelle.bpm.line-detail.et-le-reglement-est-enregistre-aussitot' | texte }}
              </p>
              <div class="bpm-actions">
                <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="authorizeAndSettle()">
                  {{ act.authorize(o.overrunCents) + act.andSettle }}
                </button>
                <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="actionError.set(null)">{{ 'libelle.bpm.line-detail.garder-la-depense-prevue' | texte }}</button>
              </div>
            </div>
          }
        }
        @if (d(); as v) {
          <header>
            <small>{{ v.line.direction === 'income' ? 'Entrée' : 'Charge' }} · {{ v.line.cadenceLabel }}</small>
            <p class="bld-tags">
              <span class="chip" [class]="v.line.status">{{ v.line.statusLabel }}</span>
              @if (v.line.carriedFrom; as cf) {
                <span class="chip warn" [title]="'libelle.bpm.line-detail.non-validee-dans-un-cycle-cloture-elle-s' | texte">{{ 'libelle.bpm.line-detail.reportee-prevue-le' | texte }} {{ date(cf.date) }}</span>
              }
              @if (!v.line.centerKnown) {
                <span class="chip warn">{{ 'libelle.bpm.line-detail.centre-a-preciser' | texte }}</span>
              }
            </p>
          </header>
          <section>
            <h3>{{ 'libelle.bpm.line-detail.prevu-et-reel' | texte }}</h3>
            <dl>
              <div><dt>{{ 'libelle.bpm.line-detail.budget-projet' | texte }}</dt><dd>{{ v.line.budgetRole === 'life' ? 'Budget du projet de vie' : v.line.budgetName }}</dd></div>
              <div><dt>{{ 'libelle.commun.centre' | texte }}</dt><dd>{{ v.line.costCenterLabel ?? 'À préciser' }}</dd></div>
              <div><dt>{{ 'libelle.bpm.line-detail.tache' | texte }}</dt><dd>{{ v.line.taskTitle ?? '—' }}</dd></div>
              <div><dt>{{ 'libelle.commun.date-prevue' | texte }}</dt><dd>{{ date(v.line.plannedDate) }}</dd></div>
              @if (v.timing?.plannedPeriod; as p) { <div><dt>{{ 'libelle.bpm.line-detail.cycle-prevu' | texte }}</dt><dd>{{ p.label }}</dd></div> }
              <div><dt>{{ 'libelle.bpm.line-detail.montant-prevu' | texte }}</dt><dd class="num" [bpmAmount]="v.line.plannedCents" [bpmFlow]="v.line.direction">{{ c(v.line.plannedCents) }}</dd></div>
              <div><dt>{{ 'libelle.bpm.line-detail.date-du-paiement-recu' | texte }}</dt><dd>{{ v.line.realizedDate ? date(v.line.realizedDate) : '—' }}</dd></div>
              @if (v.project && v.line.settled && v.line.projectPosting !== 'historical') { <div><dt>{{ 'libelle.bpm.line-detail.imputation-validee' | texte }}</dt><dd>{{ date(v.line.accountingDate ?? v.line.realizedDate) }} · {{ v.line.fundingSource === 'patrimoine' ? 'Patrimoine' : 'Cycle budgétaire' }}</dd></div> }
              @if (v.timing?.realizedPeriod; as p) { <div><dt>{{ 'libelle.bpm.line-detail.cycle-du-reglement' | texte }}</dt><dd>{{ p.label }}</dd></div> }
              <div><dt>{{ 'libelle.bpm.line-detail.montant-reel' | texte }}</dt><dd class="num" [bpmAmount]="v.line.realizedCents" [bpmFlow]="v.line.direction">{{ v.line.realizedCents === null ? '—' : c(v.line.realizedCents) }}</dd></div>
              <div><dt>{{ 'libelle.bpm.line-detail.difference-reel-prevu' | texte }}</dt><dd class="num" [bpmAmount]="v.line.differenceCents" [bpmTone]="v.line.direction === 'charge' && v.line.differenceCents !== null && v.line.differenceCents !== 0 ? v.line.differenceCents > 0 ? 'danger' : 'success' : undefined">{{ v.line.differenceCents === null ? '—' : s(v.line.differenceCents) }}</dd></div>
            </dl>
          </section>
          @if (v.definition; as def) {
            <section>
              <h3>{{ 'libelle.bpm.line-detail.definition-recurrente' | texte }}</h3>
              <dl>
                <div><dt>{{ 'libelle.bpm.line-detail.repetition' | texte }}</dt><dd>{{ def.cadenceLabel }}</dd></div>
                <div><dt>{{ 'libelle.bpm.line-detail.premiere-echeance' | texte }}</dt><dd>{{ date(def.firstDate) }}</dd></div>
                <div><dt>{{ 'libelle.bpm.line-detail.derniere-echeance' | texte }}</dt><dd>{{ def.endDate ? date(def.endDate) : 'Sans fin' }}</dd></div>
                <div><dt>{{ 'libelle.bpm.line-detail.montant-par-echeance' | texte }}</dt><dd class="num" [bpmAmount]="def.amountCents" [bpmFlow]="v.line.direction">{{ c(def.amountCents) }}</dd></div>
              </dl>
            </section>
          }
          @if (v.line.note) {
            <p><strong>{{ 'libelle.bpm.line-detail.note' | texte }}</strong> {{ v.line.note }}</p>
          }

          @if (v.project; as p) {
            <section class="bld-project">
              <p>{{ v.line.direction === 'income' ? 'Entrée' : 'Dépense' }} {{ 'libelle.bpm.line-detail.du-projet' | texte }} <a [routerLink]="['/app/gestion-projet', p.coreProjectId]" [queryParams]="{ period: v.timing?.realizedPeriod?.key ?? period() }" (click)="followLink()">{{ p.name }}</a>
              @if (p.taskTitle) { {{ 'libelle.bpm.line-detail.tache-2' | texte }} {{ p.taskTitle }} » }
              · {{ p.funded ? 'enveloppe attribuée le ' + date(p.allocationDate!) : 'sans enveloppe attribuée' }}</p>
              <p class="bpm-help">{{ inclusionText(v) }}</p>
              @if (!p.funded && p.taskFundingRequired && v.line.direction === 'charge') {
                <a class="btn btn-primary" [routerLink]="['/app/gestion-projet', p.coreProjectId]" fragment="enveloppe" (click)="followLink()">{{ 'libelle.bpm.line-detail.attribuer-une-enveloppe-au-projet' | texte }}</a>
              }
              @if (p.inclusion === 'included') {
                <a class="btn btn-secondary" [routerLink]="p.fundingSource === 'patrimoine' ? '/vision' : '/projet-de-vie/cloture'" [queryParams]="{ period: v.timing?.accountingPeriod?.key ?? period() }" [fragment]="p.fundingSource === 'patrimoine' ? 'wealth-project-flows' : 'cycle-project-flows'" (click)="followLink()">{{ 'libelle.bpm.line-detail.ouvrir-la-prise-en-charge-du-projet-de-v' | texte }}</a>
              }
            </section>
          }
          @if (v.actions.canSettle) {
            <section>
              <h3>{{ v.line.direction === 'income' ? 'Marquer reçu' : 'Marquer payé' }}</h3>
              <div class="bld-fields">
                <label>{{ 'libelle.bpm.line-detail.date-du-paiement-ou-de-la-reception' | texte }}<input type="date" [(ngModel)]="realDate" name="realDate" /></label>
                <label>{{ 'libelle.bpm.line-detail.montant-reel-2' | texte }}<input inputmode="decimal" [(ngModel)]="realAmount" name="realAmount" /></label>
              </div>
              @if (v.project) {
                <div class="bld-fields">
                  <label>{{ 'libelle.bpm.line-detail.imputer-ce-flux-a' | texte }}<select name="fundingSource" [(ngModel)]="fundingSource"><option value="">{{ v.project.fundingSource === 'patrimoine' ? 'Patrimoine' : 'Cycle budgétaire' }} {{ 'libelle.bpm.line-detail.choix-du-projet' | texte }}</option><option value="cycle">{{ 'libelle.commun.cycle-budgetaire' | texte }}</option><option value="patrimoine">{{ 'libelle.bpm.line-detail.patrimoine-hors-cycle' | texte }}</option></select></label>
                  <label>{{ 'libelle.bpm.line-detail.date-de-validation-et-dimputation' | texte }}<input type="date" name="accountingDate" [(ngModel)]="accountingDate" [min]="realDate()" /></label>
                </div>
                <p class="bpm-help">{{ 'aide.ligne.imputation' | texte }}</p>
                <bpm-posting-impact [source]="fundingSource() || v.project.fundingSource || 'cycle'" [direction]="v.line.direction" [amountCents]="postingAmount(v.line)" [announced]="v.line.plannedDate" [paid]="realDate()" [accounting]="accountingDate()" [anchorDay]="v.context.cycleAnchorDay" [validated]="true" [project]="v.project.name" [task]="v.project.taskTitle ?? ''" />
              }
              @for (w of settleWarnings(v); track w) {
                <p class="bpm-feedback is-warning" role="status">{{ w }}</p>
              }
              <p class="bpm-help">{{ v.actions.settlementPolicy }}</p>
              <div class="bpm-actions">
                <button type="button" class="btn btn-primary" (click)="settle(v)" [disabled]="busy()">{{ settleConfirmation() ? 'Confirmer le règlement malgré l’alerte' : v.line.direction === 'income' ? 'Reçu' : 'Payé' }}</button>
              </div>
            </section>
          }
          @if (v.actions.canCancelSettlement && v.line.operationId) {
            <div class="bpm-actions">
              <button type="button" class="btn btn-danger" (click)="cancel(v)" [disabled]="busy()">{{ 'libelle.bpm.line-detail.annuler-le-reglement' | texte }}</button>
            </div>
          } @else if (v.line.settled) {
            <p class="bpm-help">{{ 'aide.ligne.reglementClos' | texte }}</p>
          }
          <!-- Échéance d'une définition : elle s'écarte si elle n'aura pas lieu ; la définition se supprime si elle a été saisie par erreur. -->
          @if (v.actions.canSkipOccurrence && v.ids.recurrenceId) {
            <div class="bpm-actions">
              @if (confirm() === 'skip') {
                <p class="bpm-feedback is-warning" role="status">{{ 'libelle.bpm.line-detail.cette-echeance-sortira-des-sommes-et-des' | texte }}</p>
                <button type="button" class="btn btn-danger" (click)="skipOccurrence(v)" [disabled]="busy()">{{ 'libelle.bpm.line-detail.confirmer-ecarter-cette-echeance' | texte }}</button>
                <button type="button" class="btn btn-secondary" (click)="confirm.set(null)" [disabled]="busy()">{{ 'libelle.bpm.line-detail.garder-lecheance' | texte }}</button>
              } @else {
                <button type="button" class="btn btn-secondary" (click)="confirm.set('skip')" [disabled]="busy()">{{ 'libelle.bpm.line-detail.ecarter-cette-echeance-elle-naura-pas-li' | texte }}</button>
              }
            </div>
          }
          @if (v.actions.canDeleteDefinition && v.definition) {
            <div class="bpm-actions">
              @if (confirm() === 'delete') {
                <p class="bpm-feedback is-warning" role="status">{{ 'libelle.bpm.line-detail.toutes-les-echeances-de' | texte }} {{ v.definition.label }} {{ 'libelle.bpm.line-detail.sortiront-des-sommes-et-des-listes-saisi' | texte }}</p>
                <button type="button" class="btn btn-danger" (click)="deleteDefinition(v)" [disabled]="busy()">{{ 'libelle.bpm.line-detail.confirmer-la-suppression-de-la-definitio' | texte }}</button>
                <button type="button" class="btn btn-secondary" (click)="confirm.set(null)" [disabled]="busy()">{{ 'libelle.bpm.line-detail.garder-la-definition' | texte }}</button>
              } @else {
                <button type="button" class="btn btn-secondary" (click)="confirm.set('delete')" [disabled]="busy()">{{ 'libelle.bpm.line-detail.supprimer-cette-definition-saisie-par-er' | texte }}</button>
              }
            </div>
          }
          @if (v.actions.canCancelEntry && v.line.operationId) {
            <div class="bpm-actions">
              @if (confirmCancelEntry()) {
                <p class="bpm-feedback is-warning" role="status">{{ 'libelle.bpm.line-detail.la-saisie-sortira-de-tous-les-calculs-do' | texte }}</p>
                <button type="button" class="btn btn-danger" (click)="cancelEntry(v)" [disabled]="busy()">{{ 'libelle.bpm.line-detail.confirmer-lannulation-de-la-saisie' | texte }}</button>
                <button type="button" class="btn btn-secondary" (click)="confirmCancelEntry.set(false)" [disabled]="busy()">{{ 'libelle.bpm.line-detail.garder-la-saisie' | texte }}</button>
              } @else {
                <button type="button" class="btn btn-secondary" (click)="confirmCancelEntry.set(true)" [disabled]="busy()">{{ 'libelle.bpm.line-detail.annuler-cette-saisie-doublon-erreur' | texte }}</button>
              }
            </div>
          }

          <section>
            <h3>{{ 'libelle.bpm.line-detail.historique-des-reglements' | texte }}</h3>
            @if (v.settlements.length) {
              <div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr><th>{{ 'libelle.commun.echeance' | texte }}</th><th>{{ 'libelle.bpm.line-detail.regle-le' | texte }}</th><th class="num">{{ 'libelle.bpm.line-detail.prevu' | texte }}</th><th class="num">{{ 'libelle.bpm.line-detail.reel' | texte }}</th><th></th></tr>
                  </thead>
                  <tbody>
                    @for (r of v.settlements; track r.operationId) {
                      <tr>
                        <td>{{ r.occurrenceDate ? date(r.occurrenceDate) : '—' }}</td>
                        <td>{{ date(r.realizedDate) }}</td>
                        <td class="num" [bpmAmount]="r.plannedCents" [bpmFlow]="v.line.direction">{{ c(r.plannedCents) }}</td>
                        <td class="num" [bpmAmount]="r.realizedCents" [bpmFlow]="v.line.direction">{{ c(r.realizedCents) }}</td>
                        <td>@if (r.outsidePeriod) {<span class="chip">{{ 'libelle.bpm.line-detail.hors-periode' | texte }}</span>}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="bpm-help">{{ 'aide.ligne.aucunReglement' | texte }}</p>
            }
          </section>
          @if (v.skipped?.length) {
            <section>
              <h3>{{ 'libelle.bpm.line-detail.echeances-ecartees' | texte }}</h3>
              <ul class="bld-skipped">
                @for (s of v.skipped; track s.operationId) {
                  <li>
                    <span>{{ date(s.occurrenceDate) }} · {{ c(s.plannedCents) }}@if (s.reason) { · {{ s.reason }} }</span>
                    <button type="button" class="btn btn-secondary" (click)="restoreOccurrence(v, s)" [disabled]="busy()">{{ 'libelle.bpm.line-detail.retablir' | texte }}</button>
                  </li>
                }
              </ul>
            </section>
          }
          <details class="bld-ids">
            <summary>{{ 'libelle.bpm.line-detail.details-techniques' | texte }}</summary>
            <dl>
              <div><dt>{{ 'libelle.bpm.line-detail.ligne' | texte }}</dt><dd>{{ v.ids.lineId }}</dd></div>
              <div><dt>{{ 'libelle.bpm.line-detail.operation' | texte }}</dt><dd>{{ v.ids.operationId ?? '—' }}</dd></div>
              <div><dt>{{ 'libelle.bpm.line-detail.definition-recurrente' | texte }}</dt><dd>{{ v.ids.recurrenceId ?? '—' }}</dd></div>
              <div><dt>{{ 'libelle.commun.budget' | texte }}</dt><dd>{{ v.ids.budgetId }}</dd></div>
              <div><dt>{{ 'libelle.bpm.line-detail.tache' | texte }}</dt><dd>{{ v.ids.taskId ?? '—' }}</dd></div>
            </dl>
          </details>
        }
        <div class="bpm-actions">
          @if (d(); as v) {
            @if (v.actions.canEdit) {
              <button type="button" class="btn btn-primary" (click)="edit.emit(v.line)">{{ 'libelle.commun.modifier' | texte }}</button>
            } @else {
              <p class="bpm-help">{{ v.actions.editReason ?? 'Opération d’une période close : modification financière protégée.' }}</p>
            }
          }
          <button type="button" class="btn btn-secondary" (click)="closed.emit()">{{ 'libelle.commun.fermer' | texte }}</button>
        </div>
      </div>
    </bpm-modal>
  `,
})
export class BpmLineDetail {
  private bpm = inject(BpmApi);
  private router = inject(Router);
  private followingLink = false;
  constructor() {
    // La fermeture du registre retire sa sélection dans l'URL. Elle doit attendre
    // la destination du lien, sinon elle annule la navigation vers le projet.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (this.followingLink && event instanceof NavigationEnd) this.closed.emit();
    });
  }
  protected followLink() { this.followingLink = true; }
  private refresh = inject(BpmRefresh);
  readonly lineId = input.required<string>();
  readonly period = input<string | undefined>(undefined);
  readonly closed = output<void>();
  readonly edit = output<RegisterLine>();

  protected loader = bpmLoader(
    () => ({ id: this.lineId(), period: this.period() }),
    (k) => this.bpm.line(k.id, k.period),
  );
  protected d = computed(() => this.loader.data());
  /** Règlement partagé avec la ligne rapide des échéances : mêmes alertes, même confirmation, mêmes refus. */
  private readonly settlement = new Settlement(() => this.lineId());
  protected busy = this.settlement.busy;
  protected message = this.settlement.message;
  protected actionError = this.settlement.error;
  protected realDate = this.settlement.realDate;
  protected realAmount = this.settlement.realAmount;
  protected accountingDate = this.settlement.accountingDate;
  protected fundingSource = this.settlement.fundingSource;
  protected postingAmount(line: RegisterLine) {
    const amount = this.realAmount() ? parseAmount(this.realAmount()) : line.plannedCents / 100;
    return typeof amount === 'number' && Number.isFinite(amount) ? Math.round(amount * 100) : null;
  }
  protected settleConfirmation = this.settlement.confirmation;

  /** Avertissements avant règlement : cas acceptés mais rarement voulus (hors enveloppe, année probablement erronée). */
  protected settleWarnings(v: LineDetail): string[] {
    const d = this.realDate();
    const out: string[] = [];
    if (!d || v.line.direction !== 'charge') return out;
    const p = v.project;
    if (p && !p.funded && !p.taskFundingRequired) out.push(`« ${p.name} » n’a pas encore d’enveloppe : ce règlement restera dans l’historique du projet, hors budget de vie.`);
    else if (p?.allocationDate && (this.accountingDate() || d) < p.allocationDate)
      out.push(`Date d’imputation antérieure à l’attribution de l’enveloppe (${this.date(p.allocationDate)}). Ce règlement restera dans l’historique du projet, hors enveloppe et hors budget de vie.`);
    return [...out, ...settleDateWarnings(v.line, d)];
  }

  protected c = cents;
  protected s = signedCents;
  protected date = shortDate;
  protected inclusionText(v: LineDetail): string {
    switch (v.project?.inclusion) {
      case 'included': return 'Ce flux est comptabilisé une seule fois, à sa date de validation et selon sa source d’imputation.';
      case 'before-allocation': return 'Ce règlement précède l’attribution : il reste dans l’historique du projet, hors enveloppe et hors Dépensé du projet de vie.';
      case 'unfunded': return v.project?.taskFundingRequired ? 'Attribuez une enveloppe à ce projet avant de régler ses dépenses. Vous pouvez préparer les échéances et les demandes des tâches dès maintenant.' : 'Ce projet n’a pas d’enveloppe. Ses règlements restent dans son historique ; attribuer une enveloppe ne reprend pas les paiements antérieurs.';
      case 'income': return v.line.settled ? 'Ce gain est pris en compte à sa date d’imputation dans le cycle ou le patrimoine.' : 'Vous pouvez encaisser ce gain même si le projet attend son enveloppe. Choisissez son imputation à la validation.';
      case 'pending': return 'Cette dépense est prévue dans le projet. Elle sera imputée au cycle ou au patrimoine lors de sa validation. L’enveloppe et les parts des tâches ne créent aucune dépense.';
      default: return '';
    }
  }

  /** Règle l'échéance. `fund` : la part et le dépassement nécessaires sont accordés par le middleware dans la même écriture. */
  settle(v: LineDetail, fund?: { notice: string }) {
    return this.settlement.settle(v.line, { warnings: this.settleWarnings(v), fund });
  }

  /** Refus « dépassement à autoriser » : le budget de vie peut l'accorder ici et enchaîner le règlement. */
  protected overrun = computed(() => {
    const e = this.settlement.refusal();
    if (e?.body.code !== 'OVERRUN_AUTHORIZATION_REQUIRED') return null;
    const x = e.body.details as unknown as { budgetId: string; taskId: string | null; overrunCents: number };
    return x?.budgetId && x.overrunCents > 0 ? x : null;
  });
  protected money = cents;
  protected decisionNotice = signal<string | null>(null);
  protected readonly funding = inject(ProjectFunding);
  protected readonly act = FUNDING_ACTIONS;

  /** Refus « part de tâche insuffisante » (projet en mode strict) : la part peut être portée au montant nécessaire ici. */
  protected shareGap = computed(() => {
    const e = this.settlement.refusal();
    const x = e?.body.details as unknown as ShareGap | undefined;
    return x?.reason === 'task-share' && x.budgetId && x.taskId ? x : null;
  });

  /** Enchaîne un geste de financement (fonctions de `ProjectFunding`, communes aux pages projet) puis le règlement. */
  private async fundThenSettle(step: () => Promise<string | null>) {
    const v = this.d();
    if (!v) return;
    this.busy.set(true);
    try {
      this.decisionNotice.set(await step());
    } catch (e) {
      this.actionError.set(toApiError(e));
      this.busy.set(false);
      return;
    }
    this.busy.set(false);
    // L'alerte de plafond déjà confirmée reste confirmée : le règlement s'enchaîne sans seconde confirmation.
    await this.settle(v);
  }

  /** La demande en attente couvre ce règlement ; si les parts ont changé depuis, l'avertissement s'affiche et « Accorder … » prend le relais. */
  approvePendingAndSettle(po: PendingOverrun) {
    return this.fundThenSettle(async () => (await this.funding.decide(po, 'approve')).notice ?? null);
  }

  /** Une écriture : la part de la tâche est portée au nécessaire (dépassement compris) et l'échéance réglée. */
  grantShareAndSettle(_gap: ShareGap) {
    const v = this.d();
    return v && this.settle(v, { notice: 'Paiement autorisé. La part existante reste inchangée ; son dépassement éventuel reste visible.' });
  }

  /** Une écriture : le dépassement est autorisé et l'échéance réglée. */
  authorizeAndSettle() {
    const v = this.d();
    return v && this.settle(v, { notice: FUNDING_RESULTS.approved });
  }

  protected confirmCancelEntry = signal(false);
  /** Confirmation en deux temps des corrections d'une définition récurrente. */
  protected confirm = signal<'skip' | 'delete' | null>(null);
  private skipKey = newRequestKey('skip');

  async skipOccurrence(v: LineDetail) {
    await this.correct(async () => {
      await this.bpm.skipOccurrence(v.ids.recurrenceId!, { requestKey: this.skipKey, occurrenceDate: v.line.occurrenceDate ?? v.line.plannedDate, reason: 'Écartée depuis le détail de l’échéance' });
      this.skipKey = newRequestKey('skip');
      this.closed.emit();
    });
  }
  async deleteDefinition(v: LineDetail) {
    await this.correct(async () => {
      await this.bpm.cancelRecurrence(v.definition!.id, v.definition!.revision, 'Supprimée depuis le détail de l’échéance');
      this.closed.emit();
    });
  }
  async restoreOccurrence(v: LineDetail, s: NonNullable<LineDetail['skipped']>[number]) {
    await this.correct(async () => {
      await this.bpm.restoreOccurrence(v.ids.recurrenceId!, { occurrenceDate: s.occurrenceDate, expectedRevision: s.revision });
      this.message.set(`Échéance du ${this.date(s.occurrenceDate)} rétablie : elle est de nouveau attendue.`);
    });
  }
  private async correct(action: () => Promise<void>) {
    this.busy.set(true);
    this.actionError.set(null);
    try {
      await action();
      this.refresh.bump();
    } catch (e) {
      this.actionError.set(toApiError(e));
    } finally {
      this.busy.set(false);
      this.confirm.set(null);
    }
  }

  async cancelEntry(v: LineDetail) {
    this.busy.set(true);
    this.actionError.set(null);
    try {
      await this.bpm.cancelOperation(v.line.operationId!, v.line.revision ?? 0, 'Annulée depuis le détail de l’échéance');
      this.refresh.bump();
      this.closed.emit();
    } catch (e) {
      this.actionError.set(toApiError(e));
    } finally {
      this.busy.set(false);
      this.confirmCancelEntry.set(false);
    }
  }

  async cancel(v: LineDetail) {
    this.busy.set(true);
    this.actionError.set(null);
    try {
      await this.bpm.cancelRealization(v.line.operationId!, v.line.revision ?? 0);
      this.message.set('Règlement annulé : l’échéance redevient attendue.');
      this.refresh.bump();
    } catch (e) {
      this.actionError.set(toApiError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
