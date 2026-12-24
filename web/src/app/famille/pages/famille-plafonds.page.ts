import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleExplication } from '../composants/famille-explication';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamillePlafond } from '../composants/famille-plafond';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, FamilleTextePipe, GestesFoyer, legendeDesNiveaux, relaisPlafonds, tuilesDesPlafonds, type Poste } from '../tampon';

/**
 * Les plafonds du cycle : ce que chaque poste a le droit de dépenser, ce qu'il a consommé et ce qui reste. Copie de l'idée
 * de la page Plafonds de BPM-Astra (bpm/pages/caps.html), sans lien entre les deux.
 */
@Component({
  selector: 'famille-plafonds-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, PercentPipe, FamilleTextePipe, MetricTilesComponent, FamilleColonneBloc, FamilleCycles, FamilleExplication, FamilleLecture, FamillePlafond],
  templateUrl: './famille-plafonds.page.html',
  styleUrl: './famille-plafonds.page.scss',
})
export class FamillePlafondsPage {
  protected readonly relais = relaisPlafonds();
  protected readonly gestes = inject(GestesFoyer);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly legende = legendeDesNiveaux();
  protected readonly tuiles = tuilesDesPlafonds;
  protected readonly reglages = familleUrl('reglages');
  /** Le poste dont on règle le plafond. */
  protected readonly ouvert = signal<Poste | null>(null);
  /** Un poste sans dépense n'a encore rien consommé : il est au plus bas. */
  protected niveauDe(p: Poste): string { return !p.niveau || p.niveau === 'none' ? 'low' : p.niveau; }
}
