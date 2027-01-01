import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { copierTexte } from '../../shared/copier';

/**
 * Poupée 6 · le bouton « Copier » : il met un texte dans le presse-papiers et le dit. Un autre texte montré à sa place lui
 * rend son premier mot.
 *
 *     <rjs-suite-copy [text]="compteRendu()" [label]="'…' | texte" />
 */
@Component({
  selector: 'rjs-suite-copy',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <button type="button" class="suite-btn" [class.suite-btn-ghost]="!label()" [disabled]="!text()" (click)="copy()">
      <span aria-live="polite">{{ copied() === text() ? ('libelle.suite.bloc.copie' | texte) : label() || ('libelle.suite.bloc.copier' | texte) }}</span>
    </button>
  `,
})
export class SuiteCopyComponent {
  readonly text = input.required<string>();
  /** Ce que le bouton dit avant la copie ; « Copier » sans lui. */
  readonly label = input('');
  protected readonly copied = signal<string | null>(null);

  protected async copy(): Promise<void> {
    const text = this.text();
    if (await copierTexte(text)) this.copied.set(text);
  }
}
