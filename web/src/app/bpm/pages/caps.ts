import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { BpmPageContext, BpmPageFrame, BpmState } from '../ui';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmCapDialog } from '../ui/cap-dialog';
import { TextePipe } from '../../core/textes';
import { BpmCapsController } from './caps.controller';

/**
 * Plafonds : la liste de tous les postes de dépenses, avec ou sans plafond. Un poste plafonné montre ce qu'il a engagé
 * sur le cycle (payé + à payer) et ce qu'il reste, ou son dépassement ; un poste sans plafond propose d'en fixer un.
 * Le plafond se règle dans une fenêtre ouverte depuis le poste ; il ne bloque jamais une dépense.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-caps-page',
  providers: [BpmPageContext],
  imports: [TextePipe, BpmPageFrame, BpmState, BpmRouterLink, MetricTilesComponent, BpmCapDialog, CentsPipe],
  styleUrls: ['./caps.scss'],
  templateUrl: './caps.html',
})
export class BpmCapsPage extends BpmCapsController {
  /** Adresse du détail d'un poste (`std:` retiré pour les postes standards). */
  protected detailLink(ref: string) {
    return '/argent/postes/' + ref.replace(/^std:/, '');
  }
  protected readonly detailQuery = computed(() => ({ ...this.ctx.carry(), from: 'plafonds' }));
}
