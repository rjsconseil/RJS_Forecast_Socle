import { ChangeDetectionStrategy, Component } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { CentsPipe, percentText } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import {
  BpmAmount, BpmBudgetMeterComponent, BpmEnvelopeDialog, BpmModal, BpmOverrunRequestComponent,
  BpmPageBanner, BpmPageContext, type BpmProjectCard, BpmProjectEditor, BpmProjectOverviewSummaryComponent,
  BpmProjectsController, BpmRouterLink, BpmTaskEditor,
} from '../../../bpm/contrat-interface/ecrans';

/**
 * Projets de la vie (Mon projet de vie) : délègue toute la logique métier à `BpmProjectsController`
 * (contrat d'interface) et ne porte que son gabarit, ses styles et ses libellés forkés.
 */
@Component({
  selector: 'mpv-projets',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [BpmPageContext],
  imports: [
    TextePipe, BpmAmount,
    BpmProjectEditor, BpmTaskEditor, BpmPageBanner,
    BpmProjectOverviewSummaryComponent, BpmRouterLink, CentsPipe,
    BpmModal, BpmBudgetMeterComponent, BpmEnvelopeDialog, BpmOverrunRequestComponent,
  ],
  styleUrls: ['./mpv-projets.page.scss', './mpv-projets-cockpit.scss'],
  templateUrl: './mpv-projets.page.html',
})
export class MpvProjetsPage extends BpmProjectsController {
  protected override scopeText(visibleCount: number, totalCount: number): string {
    return texteDuSite('libelle.mpv.projets.projets.section-tous-les-projets-de-la', { nombre: visibleCount, nombre2: totalCount });
  }
  protected override pendingRequestsTitle(count: number): string {
    return texteDuSite('libelle.mpv.projets.projets.nombre-autorisation-autorisations-de', { nombre: count });
  }
  protected override unfundedTitle(count: number): string {
    return texteDuSite('libelle.mpv.projets.projets.nombre-projet-projets-attendent', { nombre: count });
  }
  protected override summaryTitle(visibleCount: number, fundedCount: number): string {
    return texteDuSite('libelle.mpv.projets.projets.nombre-projet-projets-dans', { nombre: visibleCount, nombre2: fundedCount });
  }
  protected override progressTitle(p: BpmProjectCard): string {
    return texteDuSite('libelle.mpv.projets.projets.nombre-nombre2-taches-terminees-pourcentage', { nombre: p.view.doneCount, nombre2: p.view.time.taskCount, pourcentage: percentText(p.view.completionPercent) });
  }
}
