import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { FigureInput } from '../../../core/models';
import { EurosPipe, FigureValuePipe, ShortDatePipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { signesDeLaFormule } from './figure-signes';

/** Un montant qui entre dans un chiffre : son nom, son signe, sa valeur, puis ce qui le compose. */
@Component({
  selector: 'li[bpmFigureEntree]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, EurosPipe, FigureValuePipe, ShortDatePipe, BpmFigureEntree],
  styleUrl: './figure-entree.scss',
  template: `
    @let n = entree();
    <p class="figure-entree">
      <span class="figure-signe">{{ signe() }}</span><span>{{ n.label }}</span>
      <strong>{{ n.value | figureValue: n.unit ?? 'EUR' : (n.unit === '%' ? 1 : 2) }}</strong>
    </p>
    @if (n.note) { <p class="figure-note">{{ n.note }}</p> }
    @if (n.inputs?.length || n.sources.length) {
      <details>
        <summary>{{ 'libelle.mpv.chiffre.ce-qui-le-compose' | texte }}</summary>
        <ul>
          @for (c of n.inputs ?? []; track c.name + $index) { <li bpmFigureEntree [entree]="c" [signe]="signes(n.formula)?.get(c.name) ?? ''"></li> }
          @for (s of n.sources; track s.id + $index) {
            <li><p class="figure-entree"><span class="figure-signe"></span><span>{{ s.label }} <small>{{ s.date | shortDate }}</small></span><strong>{{ s.amount | euros }}</strong></p></li>
          }
        </ul>
      </details>
    }
  `,
})
export class BpmFigureEntree {
  readonly entree = input.required<FigureInput>();
  readonly signe = input('');
  protected readonly signes = signesDeLaFormule;
}
