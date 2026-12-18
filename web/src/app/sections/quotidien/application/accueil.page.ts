import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Api, CentsPipe, FigureLabelPipe, ReglagesApplicationsService } from '../../../platform/grand-noyau';
import { bpmLoader } from '../../../platform/cadre';
import { aVenir, entreeQuotidien, QUOTIDIEN_D_ORIGINE, resteAVivre } from '../fonctionnalites/entree';

/**
 * Application autonome Mon quotidien · accueil (squelette). Pose la vision et l'ENTRÉE de l'application, lue par le grand
 * noyau ; la SORTIE reste à définir selon les fonctions qui seront demandées (docs/sections/quotidien.md).
 */
@Component({
  selector: 'quotidien-accueil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FigureLabelPipe, CentsPipe],
  templateUrl: './accueil.page.html',
  styleUrl: './accueil.page.scss',
})
export class QuotidienAccueilPage {
  private readonly api = inject(Api);
  private readonly reglages = inject(ReglagesApplicationsService);
  private readonly calculer = this.reglages.calculer.bind(this.reglages);
  /** Horizon des mouvements à venir, réglé dans Réglages › Paramètres du site (aa.quotidien.joursAVenir). */
  protected readonly joursAVenir = () => this.reglages.parametre('quotidien', 'joursAVenir', QUOTIDIEN_D_ORIGINE.joursAVenir);
  protected readonly vision = 'Gérer au même endroit son emploi du temps et son budget personnel : ce qu’on a à faire et ce qu’on dépense, jour après jour.';
  protected readonly entree = 'Le budget personnel du quotidien : les mouvements du budget de vie (entrées et dépenses, prévues et réglées) du cycle en cours, lus par le grand noyau. L’emploi du temps entrera quand le grand noyau exposera ses lectures du calendrier.';
  /** Le budget de vie et le cycle en cours, lus par le grand noyau. */
  protected readonly data = bpmLoader(() => 0, async () => {
    const budgets = await this.api.budgets();
    const vie = budgets.find((b) => b.role === 'life');
    const operations = vie ? (await this.api.budget(vie.id)).operations : [];
    const periodes = (await this.api.metricPeriods()).periods;
    const cycle = periodes.find((p) => p.status === 'current') ?? periodes[0] ?? null;
    const entree = cycle ? entreeQuotidien(operations, cycle.start, cycle.end) : null;
    const jours = this.joursAVenir();
    return {
      cycle, entree, jours,
      resteCents: entree ? await resteAVivre(entree, this.calculer) : null,
      aVenir: entree ? aVenir(entree.mouvements, new Date().toISOString().slice(0, 10), jours) : null,
    };
  });
}
