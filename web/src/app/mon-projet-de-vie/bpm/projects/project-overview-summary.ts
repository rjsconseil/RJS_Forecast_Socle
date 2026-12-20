import { BpmAmount } from '../ui/amount';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { BpmProjectsOverview } from '../../../platform/connexion';
import { COLUMNS, TaskStatus } from '../../../core/models';
import { CentsPipe, PercentPipe } from '../../../core/format';
import { FUNDING } from '../ui/project-funding.labels';
import { calcul } from '../../../core/calculs-du-site';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';

/** Même synthèse pour le tableau et la gestion, sur tous les projets du périmètre. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-project-overview-summary',
  imports: [TextePipe, BpmAmount, CentsPipe, FigureLabelPipe, PercentPipe],
  styleUrl: './projects.page.scss',
  template: `
    <section
      class="life-summary"
      [attr.aria-label]="'libelle.bpm.project-overview-summary.synthese-des-projets-et-de-leurs-budgets' | texte"
      [attr.aria-busy]="!data()"
    >
      <div class="life-project-stats" [attr.aria-label]="'libelle.bpm.project-overview-summary.avancement-de-tous-les-projets' | texte">
        <div class="life-stat life-stat-total">
          <span>{{ 'libelle.bpm.project-overview-summary.projets-non-termines' | texte }}</span><strong>{{ data() ? remaining() : '—' }}</strong>
        </div>
        @for (col of columns; track col.id) {
          @if (col.id !== 'done') {
            <div class="life-stat">
              <span
                ><i class="status-dot" [attr.data-status]="col.id" aria-hidden="true"></i
                >{{ col.label }}</span
              ><strong>{{ data() ? (counts()[col.id] ?? 0) : '—' }}</strong>
            </div>
          }
        }
        <div class="life-progress">
          <span>{{ 'projets.partDesProjetsTermines' | chiffre }}</span><strong>{{ data() ? (progress() | pct) : '—' }}</strong>
          <div
            class="progress-track"
            role="progressbar"
            [attr.aria-label]="'libelle.bpm.project-overview-summary.projets-termines' | texte"
            [attr.aria-valuenow]="data() ? progress() : null"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <span [style.width.%]="progress()"></span>
          </div>
        </div>
      </div>
      <dl
        class="life-financial-stats"
        [attr.aria-label]="'libelle.bpm.project-overview-summary.budgets-de-tous-les-projets-de-la-vie-to' | texte"
      >
        <div class="life-financial-stat life-allocated">
          <dt>{{ L.envelopes }}</dt>
          <dd [bpmAmount]="data()?.life?.allocatedCents" bpmTone="info">{{ data() ? (data()!.life.allocatedCents | cents) : '—' }}</dd>
          <span>{{ 'libelle.bpm.project-overview-summary.aux-projets-avec-enveloppe' | texte }}</span>
        </div>
        <div class="life-financial-stat life-paid">
          <dt>{{ L.paidOnEnvelopes }}</dt>
          <dd [bpmAmount]="data()?.life?.paidCents" bpmFlow="expense">{{ data() ? (data()!.life.paidCents | cents) : '—' }}</dd>
          <span>{{ 'libelle.bpm.project-overview-summary.reglements-valides-depuis-chaque-attribu' | texte }}</span>
        </div>
        <div
          class="life-financial-stat life-remaining"
          [class.is-negative]="(data()?.life?.remainingCents ?? 0) < 0"
        >
          <dt>{{ L.remaining }}</dt>
          <dd [bpmAmount]="data()?.life?.remainingCents">{{ data() ? (data()!.life.remainingCents | cents) : '—' }}</dd>
          <span>{{ 'libelle.bpm.project-overview-summary.depassements-autorises-inclus' | texte }}</span>
        </div>
        <div
          class="life-financial-stat life-available"
          [class.is-negative]="(data()?.life?.availableCents ?? 0) < 0"
        >
          <dt>{{ L.toShare }}</dt>
          <dd [bpmAmount]="data()?.life?.availableCents">{{ data() ? (data()!.life.availableCents | cents) : '—' }}</dd>
          <span>{{ 'libelle.bpm.project-overview-summary.enveloppes-pas-encore-accordees-en-parts' | texte }}</span>
        </div>
      </dl>
    </section>
  `,
})
export class BpmProjectOverviewSummaryComponent {
  protected readonly L = FUNDING;
  readonly data = input<BpmProjectsOverview | null>(null);
  readonly includeLifeProject = input(false);
  protected readonly columns = COLUMNS;
  private cards = computed(() => {
    const d = this.data();
    return d ? (this.includeLifeProject() ? [d.lifeProject, ...d.projects] : d.projects) : [];
  });
  protected counts = computed(() => {
    const counts: Partial<Record<TaskStatus, number>> = {};
    for (const p of this.cards()) counts[p.view.column] = (counts[p.view.column] ?? 0) + 1;
    return counts;
  });
  protected remaining = computed(() => this.cards().filter((p) => p.view.column !== 'done').length);
  protected progress = computed(() => {
    const all = this.cards();
    return calcul('projets.partDesProjetsTermines', { termines: all.filter((p) => p.view.column === 'done').length, projets: all.length }) ?? 0;
  });
}
