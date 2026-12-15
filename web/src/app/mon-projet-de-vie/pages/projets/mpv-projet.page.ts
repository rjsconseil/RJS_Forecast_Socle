import { ChangeDetectionStrategy, Component, forwardRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../../core/format';
import { TASK_STATUS_LABEL, type TaskStatus } from '../../../core/models';
import { TextePipe } from '../../../core/textes';
import { displayDate } from '../../../projects/workspace-parts';
import {
  BpmAmount, BpmEntryFlow, BpmLifeProjectCockpit, BpmLineDetail, BpmModal, BpmOverflowDirective,
  BpmOverrunRequestComponent, BpmPageBanner, BpmPageContext, BpmProjectChargeList, BpmProjectController,
  BpmProjectEditor, BpmProjectFlowsPanel, BpmProjectTaskPanel, BpmRouterLink, BpmTaskEditor,
  BpmTaskRequestsComponent, BpmTaskShareDialog, PROJECT_PAGE,
} from '../../../bpm/contrat-interface/ecrans';
import { mpvUrl } from '../../mpv-parcours';

/**
 * Fiche projet (Mon projet de vie) : délègue toute la logique métier à `BpmProjectController`
 * (contrat d'interface) et ne porte que son gabarit, ses styles, son préfixe `/mon-projet-de-vie/projets`
 * et ses libellés forkés.
 */
@Component({
  selector: 'mpv-projet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [BpmPageContext, { provide: PROJECT_PAGE, useExisting: forwardRef(() => MpvProjetPage) }],
  imports: [
    TextePipe, BpmAmount, BpmProjectFlowsPanel, BpmTaskShareDialog,
    BpmPageBanner, NgTemplateOutlet, CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup,
    BpmRouterLink, CentsPipe, ShortDatePipe, BpmOverrunRequestComponent, BpmEntryFlow,
    BpmLineDetail, BpmTaskRequestsComponent, BpmLifeProjectCockpit, BpmProjectChargeList,
    BpmProjectEditor, BpmTaskEditor, BpmOverflowDirective, BpmModal, BpmProjectTaskPanel, PercentPipe,
  ],
  templateUrl: './mpv-projet.page.html',
  styleUrls: ['./mpv-projets.page.scss', './mpv-projet.page.scss', './mpv-projet-taches-statut.scss'],
})
export class MpvProjetPage extends BpmProjectController {
  protected override projectsBasePath(): string {
    return mpvUrl('projets');
  }
  protected override projectScopeText(title: string, visibleCount: number, totalCount: number): string {
    return texteDuSite('libelle.mpv.projets.projet.projet-titre-selection-nombre-nombre2-accord', { titre: title, nombre: visibleCount, nombre2: totalCount });
  }
  protected override settledValidatedText(saved: string, realizedDate: string): string {
    return texteDuSite('libelle.mpv.projets.projet.confirmation-il-est-remonte-au-budget', { confirmation: saved, date: displayDate(realizedDate) });
  }
  protected override settledBeforeAllocationText(saved: string): string {
    return texteDuSite('libelle.mpv.projets.projet.confirmation-sa-date-reelle-precede-lattribution', { confirmation: saved });
  }
  protected override settledUnfundedText(saved: string): string {
    return texteDuSite('libelle.mpv.projets.projet.confirmation-ce-projet-na-pas-denveloppe', { confirmation: saved });
  }
  protected override taskStatusSavedText(title: string, status: TaskStatus): string {
    return texteDuSite('libelle.mpv.projets.projet.titre-enregistree-en-statut', { titre: title, statut: TASK_STATUS_LABEL[status] });
  }
}
