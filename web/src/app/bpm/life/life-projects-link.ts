import { BpmAmount } from '../ui/amount';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmApi } from '../data/bpm-api.service';
import { CentsPipe, SignedCentsPipe, PercentPipe } from '../../core/format';
import { bpmLoader } from '../ui';
import { FigureLabelPipe } from '../../core/figure-labels';
import { TextePipe } from '../../core/textes';

/** La page de « Mon projet de vie » qui affiche le lien. */
export type LifeLinkContext = 'cycle' | 'pilotage' | 'patrimoine' | 'postes';

/**
 * Le lien principal de « Mon projet de vie » : l'argent que le projet de vie confie à ses projets de la vie.
 * L'enveloppe attribuée devient des parts de tâches, puis des dépenses réglées ; ces dépenses comptent dans le
 * cycle où elles sont payées, sur leur poste et ses plafonds, et elles retiennent une part de ce qui rejoint le
 * patrimoine. Le même bandeau, sur les quatre pages, dit ce que ce lien représente pour la page affichée.
 */
@Component({
  selector: 'bpm-life-projects-link',
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmRouterLink, CentsPipe, SignedCentsPipe, PercentPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (overview.data(); as o) {
      <section class="lpl" data-bpm-tone="nav-petrol" aria-labelledby="lpl-title">
        <header class="lpl-head">
          <div>
            <p class="lpl-kick">{{ 'libelle.bpm.life-projects-link.le-projet-de-vie-et-ses-projets-de-la-vi' | texte }}</p>
            <h2 id="lpl-title">{{ title() }}</h2>
          </div>
          <a class="btn btn-secondary small" routerLink="/projet-de-vie/projets">{{ 'libelle.bpm.life-projects-link.ouvrir-les-projets-au-quotidien' | texte }}</a>
        </header>

        <!-- La chaîne : du projet de vie aux tâches, puis retour au cycle. -->
        <ol class="lpl-chain">
          <li><small>{{ 'libelle.bpm.life-projects-link.le-projet-de-vie-attribue' | texte }}</small><strong [bpmAmount]="o.life.allocatedCents" bpmTone="info">{{ o.life.allocatedCents | cents }}</strong><span>{{ 'libelle.commun.a' | texte }} {{ o.life.fundedCount }} / {{ 'libelle.commun.projet-s' | texte: { nombre: o.life.projectCount } }}</span></li>
          <li><small>{{ 'libelle.bpm.life-projects-link.les-projets-repartissent' | texte }}</small><strong [bpmAmount]="o.life.sharesCents" bpmTone="info">{{ o.life.sharesCents | cents }}</strong><span>{{ 'libelle.bpm.life-projects-link.en-parts-de-taches' | texte }} {{ o.life.availableCents | cents }} {{ 'libelle.bpm.life-projects-link.a-repartir' | texte }}</span></li>
          <li><small>{{ 'libelle.bpm.life-projects-link.les-taches-reglent' | texte }}{{ periodLabel() ? ' · ' + periodLabel() : '' }}</small><strong [bpmAmount]="projectsPaidCents()" bpmFlow="expense">{{ projectsPaidCents() | cents }}</strong><span>{{ 'libelle.bpm.life-projects-link.comptes-au-cycle' | texte }}@if (withdrawnCents()) { · {{ withdrawnCents() | cents }} {{ 'libelle.bpm.life-projects-link.preleves-sur-le-patrimoine' | texte }} }</span></li>
          <li class="lpl-here">
            @switch (context()) {
              @case ('cycle') {
                <small>{{ 'libelle.bpm.life-projects-link.dans-le-depense-du-cycle' | texte }}</small><strong>{{ projectsSharePct() | pct }}</strong>
                <span>{{ 'libelle.bpm.life-projects-link.sans-les-projets-le-resultat-serait' | texte }} {{ resultWithoutProjects() | signedCents }}</span>
              }
              @case ('pilotage') {
                <small>{{ 'libelle.bpm.life-projects-link.a-decider-pour-les-projets' | texte }}</small><strong>{{ o.life.taskRequests.length + o.life.pendingRequests.length }}</strong>
                <span>{{ 'libelle.bpm.life-projects-link.demande-s' | texte }} {{ 'libelle.bpm.life-projects-link.projet-s-sans-enveloppe' | texte: { nombre: o.life.projectCount - o.life.fundedCount } }} {{ o.life.deficitCount }} {{ 'libelle.bpm.life-projects-link.en-depassement' | texte }}</span>
              }
              @case ('patrimoine') {
                <small>{{ 'champ.projectsRetainedCents' | chiffre }}</small><strong [bpmAmount]="bilans.data()?.totals?.projectsRetainedCents ?? 0" bpmFlow="expense">{{ bilans.data()?.totals?.projectsRetainedCents ?? 0 | cents }}</strong>
                <span>{{ (bilans.data()?.totals?.projectsClosedCents ?? 0) | cents }} {{ 'libelle.bpm.life-projects-link.retenus-par-les-cycles-clos' | texte }} {{ (bilans.data()?.totals?.withdrawnCents ?? 0) | cents }} {{ 'libelle.bpm.life-projects-link.preleves-hors-cycle' | texte }} {{ o.life.remainingCents | cents }} {{ 'libelle.bpm.life-projects-link.encore-a-depenser' | texte }}</span>
              }
              @case ('postes') {
                <small>{{ 'libelle.bpm.life-projects-link.dans-vos-postes-ce-cycle' | texte }}</small><strong [bpmAmount]="projectsPaidCents()" bpmFlow="expense">{{ projectsPaidCents() | cents }}</strong>
                <span>{{ 'libelle.bpm.life-projects-link.comptes-dans-les-plafonds-des-postes-ou' | texte }}</span>
              }
            }
          </li>
        </ol>

        <p class="lpl-note">{{ note() }}</p>

        @if (context() === 'postes' && bilan.data()?.bilan?.projectCenters?.length) {
          <ul class="lpl-list" [attr.aria-label]="'libelle.bpm.life-projects-link.depenses-des-projets-par-poste' | texte">
            @for (c of bilan.data()!.bilan.projectCenters!; track c.ref) {
              <li><span>{{ c.label }}<small>{{ c.projects.join(' · ') }}</small></span><strong [bpmAmount]="c.paidCents" bpmFlow="expense">{{ c.paidCents | cents }}</strong></li>
            }
          </ul>
        } @else if (projects().length) {
          <ul class="lpl-list" [attr.aria-label]="'libelle.bpm.life-projects-link.projets-de-la-vie-finances' | texte">
            @for (p of projects(); track p.id) {
              <li>
                <a [routerLink]="['/app/gestion-projet', p.id, 'budget']">{{ p.title }}@if (p.source === 'patrimoine') { <em class="lpl-source">{{ 'libelle.bpm.life-projects-link.patrimoine' | texte }}</em> }<small>{{ p.cyclePaid ? (p.cyclePaid | cents) + ' réglés ce cycle · ' : '' }}{{ p.paid | cents }} {{ 'libelle.commun.sur' | texte }} {{ p.envelope | cents }}</small></a>
                <span class="lpl-bar" role="img" [attr.aria-label]="p.pct + ' % de l’enveloppe réglée'"><span [style.width.%]="p.pct" [class.is-over]="p.pct >= 100"></span></span>
              </li>
            }
          </ul>
        }
      </section>
    }
  `,
  styleUrl: './life-projects-link.scss',
})
export class BpmLifeProjectsLink {
  readonly context = input.required<LifeLinkContext>();
  /** La période lue par la page ; sans elle, la période en cours. */
  readonly periodKey = input<string | null | undefined>(null);
  private readonly bpm = inject(BpmApi);
  protected readonly overview = bpmLoader(() => 0, () => this.bpm.projectsOverview());
  protected readonly bilan = bpmLoader(() => this.periodKey() || 'current', (k) => this.bpm.bilan(k));
  protected readonly bilans = bpmLoader(() => this.context(), (c) => (c === 'patrimoine' ? this.bpm.bilans() : Promise.resolve(null)));

  protected readonly periodLabel = computed(() => this.bilan.data()?.bilan.period.label ?? '');
  protected readonly projectsPaidCents = computed(() => this.bilan.data()?.bilan.patrimoine.projectsCents ?? 0);
  protected readonly withdrawnCents = computed(() => this.bilan.data()?.bilan.patrimoine.withdrawnCents ?? 0);
  protected readonly projectsSharePct = computed(() => this.bilan.data()?.bilan.natures.find((n) => n.key === 'projet')?.sharePct ?? null);
  protected readonly resultWithoutProjects = computed(() => {
    const b = this.bilan.data()?.bilan;
    const r = b?.patrimoine.capitalizedCents ?? b?.flows.resultCents ?? null;
    return r === null ? null : r + (b?.patrimoine.projectsCents ?? 0);
  });
  protected readonly title = computed(() => ({
    cycle: 'Ce que vos projets pèsent sur le cycle',
    pilotage: 'Le projet de vie finance ses projets',
    patrimoine: 'Ce que vos projets retiennent du patrimoine',
    postes: 'Les dépenses de vos projets dans vos postes',
  })[this.context()]);
  protected readonly note = computed(() => ({
    cycle: 'Une dépense de tâche compte dans le cycle choisi pour sa validation. Sa date de paiement reste tracée, même si elle appartient à un autre cycle.',
    pilotage: 'Les enveloppes et les parts préparent les moyens sans débiter le budget. Seuls les dépenses et gains validés depuis les tâches sont imputés au cycle choisi ou au patrimoine.',
    patrimoine: 'La source se choisit pour chaque dépense ou gain de tâche : le cycle choisi pour sa validation, ou directement le patrimoine après validation.',
    postes: 'Une dépense de projet est réglée sur un poste : elle compte dans le plafond de ce poste, comme toute autre dépense du cycle.',
  })[this.context()]);
  /** Les projets financés : réglé depuis l'attribution sur l'enveloppe, et réglé pendant la période lue. */
  protected readonly projects = computed(() => {
    const cycle = new Map((this.bilan.data()?.bilan.projects ?? []).map((p) => [p.coreProjectId, p.paidCents]));
    return (this.overview.data()?.projects ?? [])
      .filter((p) => p.role === 'standard' && p.budget?.regime)
      .map((p) => {
        const envelope = p.budget!.ceilingCents ?? p.budget!.allocationCents ?? 0;
        return { id: p.project.id, title: p.project.title, source: p.budget!.fundingSource ?? 'cycle', paid: p.budget!.paidCents, envelope, cyclePaid: cycle.get(p.project.id) ?? 0, pct: envelope ? Math.min(100, Math.round((p.budget!.paidCents / envelope) * 100)) : 0 };
      })
      .sort((x, y) => y.cyclePaid - x.cyclePaid || y.paid - x.paid)
      .slice(0, 4);
  });
}
