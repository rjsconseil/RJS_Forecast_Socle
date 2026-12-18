import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Api, CentsPipe, FigureLabelPipe, PercentPipe, ReglagesApplicationsService } from '../../../platform/grand-noyau';
import { bpmLoader } from '../../../platform/cadre';
import { avecDisponible, BUDGET_D_ORIGINE, entreeBudget } from '../fonctionnalites/entree';

/**
 * Application autonome Mon budget · accueil (squelette). Pose la vision et l'ENTRÉE de l'application, lue par le grand
 * noyau ; la SORTIE reste à définir selon les fonctions qui seront demandées (docs/sections/budget.md).
 */
@Component({
  selector: 'budget-accueil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FigureLabelPipe, CentsPipe, PercentPipe],
  templateUrl: './accueil.page.html',
  styleUrl: './accueil.page.scss',
})
export class BudgetAccueilPage {
  private readonly api = inject(Api);
  private readonly reglages = inject(ReglagesApplicationsService);
  private readonly calculer = this.reglages.calculer.bind(this.reglages);
  protected readonly vision = 'Prendre en charge le patrimoine dès qu’il est disponible (ni dépensé ni engagé pour un projet ou une dépense à venir) et le « manager » : investissements en bourse ou sur des projets avec un but de rendement.';
  protected readonly entree = 'Le patrimoine disponible : le patrimoine constitué (stock d’ouverture + résultats des cycles capitalisés) moins ce qui est engagé pour l’avenir. Tant que le grand noyau n’expose pas ces engagements, le disponible reste inconnu plutôt que surestimé.';
  /** Réserve de sécurité et part investie, réglées dans Réglages › Paramètres du site (aa.budget.*). */
  protected readonly reserveSecurite = () => this.reglages.parametre('budget', 'reserveSecurite', BUDGET_D_ORIGINE.reserveSecurite);
  /** La réserve de sécurité, réglée en euros, en centimes pour le format du site. */
  protected readonly reserveCents = () => this.reserveSecurite() * 100;
  protected readonly partInvestie = () => this.reglages.parametre('budget', 'partInvestie', BUDGET_D_ORIGINE.partInvestie);
  /** Le patrimoine, lu par le grand noyau ; les engagements futurs ne sont pas encore exposés. */
  protected readonly data = bpmLoader(() => 0, async () => ({
    entree: await avecDisponible(entreeBudget(await this.api.patrimoine()), this.calculer, { reserveSecurite: this.reserveSecurite(), partInvestie: this.partInvestie() }),
  }));
}
