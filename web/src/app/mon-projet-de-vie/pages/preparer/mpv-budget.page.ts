import { mpvUrl } from '../../mpv-parcours';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { RecetteContext, toApiError } from '../../../core/api.service';
import { TextePipe } from '../../../core/textes';
import { BpmApi } from '../../../bpm/contrat-interface/ecrans';
import { BpmLifeManagement } from '../../../bpm/contrat-interface/ecrans';
import { cycleReadingText } from '../../../bpm/contrat-interface/ecrans';
import { BpmActBudgetType } from '../../../bpm/contrat-interface/ecrans';
import { BpmPageBanner, BpmPageContext, BpmPageFocus, BpmPageResult, BpmRefresh } from '../../../bpm/contrat-interface/ecrans';
import { BpmRouterLink } from '../../../bpm/contrat-interface/ecrans';

/**
 * Mon projet de vie › Préparer le cycle › Budget récurrent : copie de la vue « Budget type » (`life-budget`) de la gestion
 * du projet de vie de BPM (bpm/life/life-management.page), seule. Le bandeau et sa commande principale (ajouter une
 * dépense récurrente, ou tout enregistrer), puis le panneau partagé du budget type (bpm/pages/act-budget-type), qui
 * garde ses lectures et ses commandes. Les autres vues de la gestion du projet de vie vivent dans leurs propres étapes.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'mpv-budget',
  providers: [BpmPageContext],
  styleUrl: '../../../bpm/contrat-interface/styles/life-management-page.scss',
  imports: [TextePipe, BpmPageBanner, BpmRouterLink, BpmActBudgetType],
  templateUrl: './mpv-budget.page.html',
})
export class MpvBudgetPage {
  protected readonly mouvements = mpvUrl('mouvements');
  protected readonly ctx = inject(BpmPageContext);
  private readonly bpm = inject(BpmApi);
  private readonly route = inject(ActivatedRoute);
  private readonly refresh = inject(BpmRefresh);
  private readonly context = inject(RecetteContext);
  protected readonly budgetType = viewChild(BpmActBudgetType);
  private sequence = 0;
  private readingOwner = this.context.userId();

  /** Période consultée (`?period=AAAA-MM`) ; absente = période en cours. */
  private readonly periodKey = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly period = computed(() => this.periodKey().get('period') || undefined);
  protected readonly data = signal<BpmLifeManagement | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly mutationBlocked = computed(() => this.loading() || !!this.error());

  protected readonly pageScope = computed(() => {
    const d = this.data();
    return d ? [d.context.user.label, d.context.period?.label ?? 'Cycle à configurer'].join(' · ') : '';
  });
  protected readonly pageResult = computed<BpmPageResult | null>(() => {
    const budget = this.budgetType();
    if (budget?.saving()) return { message: texteDuSite('libelle.quotidien.gestion.enregistrement-du-budget-type'), tone: 'info' };
    if (budget?.feedback()) return { message: budget.feedback()!, tone: budget.feedback()!.includes(texteDuSite('libelle.quotidien.gestion.non-enregistree')) ? 'warning' : 'success' };
    if (this.error()) return { message: texteDuSite('libelle.quotidien.gestion.lecture-non-actualisee', { erreur: this.error() }), tone: 'danger' };
    return null;
  });
  protected readonly pageFocus = computed<BpmPageFocus | null>(() => {
    if (!this.data()) return null;
    const budget = this.budgetType();
    return {
      title: budget?.pendingChanges() ? texteDuSite('libelle.mpv.preparer.budget.nombre-modification-du-budget-type', { nombre: budget.pendingChanges() }) : budget?.editing() ? texteDuSite('libelle.quotidien.gestion.budget-recurrent-en-modification') : texteDuSite('libelle.quotidien.gestion.budget-recurrent-fige'),
      detail: budget?.editing()
        ? texteDuSite('libelle.quotidien.gestion.enregistrez-chaque-ligne-avec-son-bouton')
        : 'Les lignes sont celles enregistrées. « Modifier » ouvre l’édition ; rien ne change avant l’enregistrement.',
      tone: budget?.pendingChanges() ? 'warning' : 'info',
    };
  });
  protected readonly priorityLabel = computed(() => this.budgetType()?.pendingChanges() ? texteDuSite('libelle.mpv.preparer.budget.enregistrer-tout-nombre-modification', { nombre: this.budgetType()!.pendingChanges() }) : texteDuSite('libelle.quotidien.gestion.ajouter-une-depense-recurrente'));
  protected runPriority() {
    const budget = this.budgetType();
    if (budget?.pendingChanges()) void budget.saveAll();
    else budget?.addRecurring('charge');
  }

  protected readonly reading = computed(() => this.data()?.cycle.reading ?? null);
  /** État de la période consultée, en minuscules, pour la phrase de lecture. */
  protected readonly readingStatus = computed(() => cycleReadingText(this.reading()).status.toLowerCase());

  /** Chaque changement de période (ou d'utilisateur) relit la page. */
  private readonly reader = effect(() => {
    this.period();
    this.refresh.version();
    const owner = this.context.userId();
    untracked(() => {
      if (owner !== this.readingOwner) {
        this.data.set(null);
        this.readingOwner = owner;
      }
      void this.load();
    });
  });

  async load() {
    const sequence = ++this.sequence;
    this.loading.set(true);
    try {
      const data = await this.bpm.lifeManagement(this.period());
      if (sequence !== this.sequence) return;
      this.data.set(data);
      this.error.set('');
    } catch (err) {
      if (sequence === this.sequence) this.error.set(toApiError(err).message);
    } finally {
      if (sequence === this.sequence) this.loading.set(false);
    }
  }
}
