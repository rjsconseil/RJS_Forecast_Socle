import { ChangeDetectionStrategy, Component } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { CentsPipe } from '../../../core/format';
import { MetricTilesComponent } from '../../../shared/metric-tiles.component';
import { BpmCapDialog, BpmCapsController, BpmPageContext, BpmPageFrame, BpmRouterLink, BpmState } from '../../../bpm/contrat-interface/ecrans';
import { TextePipe } from '../../../core/textes';
import { vueMouvements } from './mpv-volets';

/**
 * Plafonds (Mon projet de vie) : délègue toute la logique métier à `BpmCapsController` (contrat d'interface)
 * et ne porte que son gabarit, ses styles, ses libellés forkés et ses liens vers les volets de Mouvements.
 */
@Component({
  selector: 'mpv-plafonds',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [BpmPageContext],
  imports: [TextePipe, BpmPageFrame, BpmState, BpmRouterLink, MetricTilesComponent, BpmCapDialog, CentsPipe],
  styleUrl: './mpv-plafonds.page.scss',
  templateUrl: './mpv-plafonds.page.html',
})
export class MpvPlafondsPage extends BpmCapsController {
  protected readonly vue = vueMouvements;

  protected override overFocusDetail(list: string): string {
    return texteDuSite('libelle.mpv.preparer.plafonds.liste-ouvrez-le-poste-pour-revoir', { liste: list });
  }

  protected override uncappedFocusDetail(count: number): string {
    return texteDuSite('libelle.mpv.preparer.plafonds.nombre-poste-postes-nont', { nombre: count });
  }
}
