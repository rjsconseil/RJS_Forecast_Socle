import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { TASK_STATUS_LABEL, type TaskMutationResult } from '../../../core/models';
import { CentsPipe } from '../../../core/format';
import { ItemSummaryComponent } from '../../../projects/workspace-parts';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';
import {
  BpmAmount, BpmPageBanner, BpmPageContext, BpmRouterLink, BpmTaskEditor, BpmTasksController,
} from '../../../bpm/contrat-interface/ecrans';

/**
 * Tâches (Mon projet de vie) : délègue toute la logique métier à `BpmTasksController` (contrat d'interface)
 * et ne porte que son gabarit, ses styles et ses libellés forkés.
 */
@Component({
  selector: 'mpv-taches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [BpmPageContext],
  imports: [
    TextePipe, FigureLabelPipe, BpmAmount,
    BpmPageBanner, BpmTaskEditor, BpmRouterLink, CentsPipe,
    CdkDropListGroup, CdkDropList, CdkDrag, CdkDragHandle, ItemSummaryComponent,
  ],
  styleUrl: '../projets/mpv-projets.page.scss',
  templateUrl: './mpv-taches.page.html',
})
export class MpvTachesPage extends BpmTasksController {
  protected override lateFocusTitle(count: number): string {
    return texteDuSite('libelle.mpv.projets.taches.nombre-tache-taches-ont', { nombre: count });
  }
  protected override fundingFocusTitle(count: number): string {
    return texteDuSite('libelle.mpv.projets.taches.nombre-tache-taches-ont-2', { nombre: count });
  }
  protected override summaryFocusTitle(visibleCount: number, remainingCount: number): string {
    return texteDuSite('libelle.mpv.projets.taches.nombre-dans-cette-vue-a-poursuivre', { nombre: visibleCount, nombre2: remainingCount });
  }
  protected override createdInProjectNotice(title: string, projectTitle: string | null): string {
    return texteDuSite('libelle.mpv.projets.taches.titre-creee-dans-projet', { titre: title, projet: projectTitle });
  }
  protected override statusSavedMessage(r: TaskMutationResult): string {
    return texteDuSite('libelle.mpv.projets.projet.titre-enregistree-en-statut', { titre: r.task.title, statut: TASK_STATUS_LABEL[r.task.status] });
  }
}
