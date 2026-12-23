import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleProjetCarte } from '../composants/famille-projet-carte';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, GestesProjets, relaisProjets } from '../tampon';

/** Tous les projets du foyer, ceux qui avancent d'abord. */
@Component({
  selector: 'famille-projets-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleLecture, FamilleProjetCarte],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        <section class="astra-card" aria-labelledby="fam-en-cours-titre">
          <div class="astra-card-head"><h2 id="fam-en-cours-titre">{{ 'libelle.famille.projets.en-cours' | texte }}</h2>
            @if (droits().gerer) { <button type="button" class="btn btn-primary" (click)="creer()">{{ 'libelle.famille.geste.creer-un-projet' | texte }}</button> }</div>
          @if (d.enCours.length) { <div class="fam-cartes">@for (p of d.enCours; track p.id) { <famille-projet-carte [projet]="p" /> }</div> }
          @else { <p class="fam-vide">{{ 'libelle.famille.vide.aucun-projet-ouvert' | texte }}</p> }
        </section>
        @if (d.finis.length) {
          <section class="astra-card" aria-labelledby="fam-finis-titre"><h2 id="fam-finis-titre">{{ 'libelle.famille.projets.finis' | texte }}</h2><div class="fam-cartes">@for (p of d.finis; track p.id) { <famille-projet-carte [projet]="p" /> }</div></section>
        }
      }
    </div>
  `,
})
export class FamilleProjetsPage {
  protected readonly relais = relaisProjets();
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly gestes = inject(GestesProjets);
  private readonly routeur = inject(Router);
  protected creer(): void { this.gestes.creer((id) => void this.routeur.navigateByUrl(familleProjetUrl(id))); }
}
