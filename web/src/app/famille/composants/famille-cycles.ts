import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { FamilleTextePipe, nomDuCycle, type CyclePropose } from '../tampon';

/** Le cycle affiché, à choisir parmi ceux du foyer. Le choix reste dans l'adresse. */
@Component({
  selector: 'famille-cycles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleTextePipe],
  template: `
    <label class="fam-choix-cycle">{{ 'libelle.bpm.posting-impact.axe-cycle' | texte }}
      <select name="cycle" (change)="choisir($any($event.target).value)">
        @for (c of cycles(); track c.cle) { <option [value]="c.cle" [selected]="c.cle === actuel()">{{ nom(c) }} · {{ (c.clos ? 'clos' : c.phase) | familleTexte: 'phase' }}</option> }
      </select>
    </label>
  `,
})
export class FamilleCycles {
  readonly cycles = input.required<readonly CyclePropose[]>();
  readonly actuel = input.required<string>();
  private readonly ctx = inject(BpmPageContext);
  protected readonly nom = nomDuCycle;
  protected choisir(cycle: string): void { void this.ctx.setQuery({ cycle: this.cycles().find((c) => c.cle === cycle)?.phase === 'courant' ? null : cycle }); }
}
