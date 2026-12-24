import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, FamillePortraits, GestesProjets, type Charge } from '../tampon';
import { FamilleDelai } from './famille-delai';
import { FamilleVisage } from './famille-visage';

/** Qui fait quoi : ce que chacun porte en ce moment, sa première tâche, et de quoi lui en confier une. */
@Component({
  selector: 'famille-equipe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, FamilleDelai, FamilleVisage],
  template: `
    <ul class="fam-equipe">
      @for (c of charges(); track c.id) {
        <li [attr.data-couleur]="portraits.de(c.membreId).couleur">
          <famille-visage [membre]="c.membreId" [nom]="true" taille="moyen" />
          <p class="fam-equipe-porte">
            <span>{{ (c.taches ? 'libelle.commun.tache-s' : 'libelle.famille.equipe.aucune-tache') | texte: { nombre: c.taches } }}</span>
            @if (c.tachesEnRetard) { <span class="fam-etat" data-ton="danger">{{ 'libelle.quotidien.gestion.en-retard-2' | texte: { nombre: c.tachesEnRetard } }}</span> }
            @if (c.questions) { <span class="fam-etat" data-ton="attente">{{ 'libelle.famille.equipe.reponses' | texte: { nombre: c.questions } }}</span> }
          </p>
          @if (c.premiere; as t) { <a class="fam-equipe-tache" [routerLink]="lien(t.projetId)"><span>{{ t.titre }}<small>{{ t.projet }}</small></span><famille-delai [jour]="t.jour" /></a> }
          @if (droits().gerer) { <button type="button" class="fam-lien" (click)="projets.ajouterTache(undefined, { responsableId: c.membreId })" [attr.aria-label]="'libelle.famille.equipe.confier-a' | texte: { nom: c.nom }">{{ 'libelle.famille.equipe.confier' | texte }}</button> }
        </li>
      }
    </ul>
  `,
})
export class FamilleEquipe {
  readonly charges = input.required<readonly Charge[]>();
  protected readonly projets = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly portraits = inject(FamillePortraits);
  protected readonly lien = familleProjetUrl;
}
