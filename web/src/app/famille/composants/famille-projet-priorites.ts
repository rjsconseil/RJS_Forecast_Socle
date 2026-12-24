import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { GestesProjets, enAction, presse, type Projet } from '../tampon';
import { FamillePriorite } from './famille-priorite';

/** Ce qui presse dans un projet, trois choses au plus, la plus urgente d'abord. Rien ne presse : on le dit, avec la suite. */
@Component({
  selector: 'famille-projet-priorites',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamillePriorite],
  host: { class: 'fam-priorites' },
  template: `
    @for (x of pressantes(); track x.action.cle) { <famille-priorite [ton]="x.action.ton" [titre]="x.action.titre" [detail]="x.action.detail" [lien]="x.geste ? null : x.action.lien" [requete]="x.action.requete" [action]="x.geste ? x.action.verbe : null" (agir)="x.geste?.()" /> }
    @empty {
      @if (suite(); as a) { <famille-priorite ton="succes" [titre]="'libelle.famille.projets.rien-ne-presse' | texte" [detail]="a.titre" [lien]="a.lien" [requete]="a.requete" /> }
      @else { <famille-priorite ton="succes" [titre]="'libelle.famille.projets.rien-ne-presse' | texte" [detail]="'libelle.famille.projet.rien-a-faire' | texte" /> }
    }
  `,
})
export class FamilleProjetPriorites {
  readonly projet = input.required<Projet>();
  private readonly gestes = inject(GestesProjets);
  private readonly actions = computed(() => { const p = this.projet(); return p.actions.map((a) => enAction(p, a)); });
  protected readonly pressantes = computed(() => this.actions().filter(presse).slice(0, 3).map((action) => ({ action, geste: this.gestes.gesteDe(this.projet(), action.cle) })));
  protected readonly suite = computed(() => this.actions()[0] ?? null);
}
