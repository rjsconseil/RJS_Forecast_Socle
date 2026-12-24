import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';

/** Les blocs repliables d'une page : chacun s'ouvre seul, ou tous ensemble. `replis = new Replis(true)` : ouverts au départ. */
export class Replis {
  private readonly etat = signal<{ tous: boolean; sauf: ReadonlySet<string> }>({ tous: true, sauf: new Set() });
  constructor(ouverts = true) { this.etat.set({ tous: ouverts, sauf: new Set() }); }
  estOuvert(cle: string): boolean { const { tous, sauf } = this.etat(); return tous !== sauf.has(cle); }
  basculer(cle: string): void {
    this.etat.update(({ tous, sauf }) => { const suivant = new Set(sauf); if (!suivant.delete(cle)) suivant.add(cle); return { tous, sauf: suivant }; });
  }
  tous(ouverts: boolean): void { this.etat.set({ tous: ouverts, sauf: new Set() }); }
  /** Vrai tant qu'un bloc au moins est replié : le bouton propose alors de tout déplier. */
  resteReplie(cles: readonly string[]): boolean { return cles.some((cle) => !this.estOuvert(cle)); }
}

/** « Tout déplier » ou « Tout replier », selon ce qui reste à ouvrir. */
@Component({
  selector: 'famille-replis',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    @let ouvrir = replis().resteReplie(cles());
    <button type="button" class="fam-lien" (click)="replis().tous(ouvrir)">{{ (ouvrir ? 'libelle.cycles.cloture.tout-deplier' : 'libelle.cycles.cloture.tout-replier') | texte }}</button>
  `,
})
export class FamilleReplis {
  readonly replis = input.required<Replis>();
  readonly cles = input.required<readonly string[]>();
}
