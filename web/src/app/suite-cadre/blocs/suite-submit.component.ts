import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TextePipe } from '../../core/textes';

/**
 * Poupée 6 · la fin d'une saisie : enregistrer ou renoncer, toujours dans cet ordre, au même endroit et avec les mêmes mots.
 *
 *     <rjs-suite-submit drawerActions [disabled]="!titre().trim()" (save)="creer()" (cancelled)="tiroir.set(false)" />
 */
@Component({
  selector: 'rjs-suite-submit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  host: { class: 'suite-actions' },
  template: `
    <button type="button" class="suite-btn suite-btn-primary" [disabled]="disabled()" (click)="save.emit()">
      {{ label() || ('libelle.commun.enregistrer' | texte) }}
    </button>
    <button type="button" class="suite-btn" (click)="cancelled.emit()">{{ 'libelle.commun.annuler' | texte }}</button>
  `,
})
export class SuiteSubmitComponent {
  /** Par défaut, « Enregistrer ». */
  readonly label = input('');
  readonly disabled = input(false);
  readonly save = output<void>();
  readonly cancelled = output<void>();
}
