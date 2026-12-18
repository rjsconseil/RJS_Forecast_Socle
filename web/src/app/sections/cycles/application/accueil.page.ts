import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Api, CentsPipe, FigureLabelPipe, PercentPipe, ReglagesApplicationsService } from '../../../platform/grand-noyau';
import { bpmLoader } from '../../../platform/cadre';
import { avecTauxDEpargne, CYCLES_D_ORIGINE, entreeCycles } from '../fonctionnalites/entree';

/**
 * Application autonome Mes cycles · accueil (squelette). Pose la vision et l'ENTRÉE de l'application, lue par le grand
 * noyau ; la SORTIE reste à définir selon les fonctions qui seront demandées (docs/sections/cycles.md).
 */
@Component({
  selector: 'cycles-accueil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FigureLabelPipe, CentsPipe, PercentPipe],
  templateUrl: './accueil.page.html',
  styleUrl: './accueil.page.scss',
})
export class CyclesAccueilPage {
  private readonly api = inject(Api);
  private readonly reglages = inject(ReglagesApplicationsService);
  private readonly calculer = this.reglages.calculer.bind(this.reglages);
  protected readonly vision = 'Analyser les comportements financiers du quotidien, cycle après cycle, pour améliorer le taux d’épargne à chaque cycle.';
  protected readonly entree = 'Les cycles et, pour chacun, ce qui a été reçu et dépensé (mouvements réglés du budget de vie, à leur date réelle), l’épargne et le taux d’épargne.';
  /** Nombre de cycles analysés et taux d'épargne visé, réglés dans Réglages › Paramètres du site (aa.cycles.*). */
  protected readonly cyclesAnalyses = () => this.reglages.parametre('cycles', 'cyclesAnalyses', CYCLES_D_ORIGINE.cyclesAnalyses);
  protected readonly tauxVise = () => this.reglages.parametre('cycles', 'tauxVise', CYCLES_D_ORIGINE.tauxVise);
  /** Les cycles et les mouvements du budget de vie, lus par le grand noyau. */
  protected readonly data = bpmLoader(() => 0, async () => {
    const budgets = await this.api.budgets();
    const vie = budgets.find((b) => b.role === 'life');
    const operations = vie ? (await this.api.budget(vie.id)).operations : [];
    const cycles = entreeCycles((await this.api.metricPeriods()).periods, operations, this.cyclesAnalyses());
    return { cycles: await avecTauxDEpargne(cycles, this.calculer, this.tauxVise()) };
  });
}
