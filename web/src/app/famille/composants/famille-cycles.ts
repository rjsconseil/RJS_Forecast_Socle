import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleTextePipe, nomDuCycle, type CyclePropose } from '../tampon';

/** Le cycle affiché : le précédent, le suivant, ou un choix parmi ceux du foyer. Le choix reste dans l'adresse. */
@Component({
  selector: 'famille-cycles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleTextePipe],
  template: `
    <div class="astra-period fam-choix-cycle" role="group" [attr.aria-label]="'libelle.bpm.posting-impact.axe-cycle' | texte">
      <button type="button" class="astra-tool-icon" [disabled]="!voisins().avant" (click)="choisir(voisins().avant)" [attr.aria-label]="'libelle.famille.chiffre.cycle-precedent' | texte"><span data-astra-icon="precedent" aria-hidden="true"></span></button>
      <span class="astra-period-label" aria-hidden="true"><span data-astra-icon="cycle"></span></span>
      <select name="cycle" [attr.aria-label]="'libelle.bpm.posting-impact.axe-cycle' | texte" (change)="choisir($any($event.target).value)">
        @for (c of cycles(); track c.cle) { <option [value]="c.cle" [selected]="c.cle === actuel()">{{ nom(c) }} · {{ (c.clos ? 'clos' : c.phase) | familleTexte: 'phase' }}</option> }
      </select>
      <button type="button" class="astra-tool-icon" [disabled]="!voisins().apres" (click)="choisir(voisins().apres)" [attr.aria-label]="'libelle.famille.cycle.suivant' | texte"><span data-astra-icon="suivant" aria-hidden="true"></span></button>
    </div>
  `,
})
export class FamilleCycles {
  readonly cycles = input.required<readonly CyclePropose[]>();
  readonly actuel = input.required<string>();
  private readonly ctx = inject(TamponContextePage);
  protected readonly nom = nomDuCycle;
  /** Les cycles voisins, dans l'ordre du temps, quel que soit l'ordre de la liste. */
  protected readonly voisins = computed(() => {
    const cles = this.cycles().map((c) => c.cle).sort();
    const rang = cles.indexOf(this.actuel());
    return { avant: cles[rang - 1] ?? null, apres: cles[rang + 1] ?? null };
  });
  protected choisir(cycle: string | null): void { void this.ctx.setQuery({ cycle: this.cycles().find((c) => c.cle === cycle)?.phase === 'courant' ? null : cycle }); }
}
