import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, FamilleFoyer, GestesProjets, type ProjetVue } from '../tampon';
import { FamilleProgres } from './famille-progres';
import { FamilleProjetArgent } from './famille-projet-argent';
import { FamilleProjetMoment } from './famille-projet-moment';
import { FamilleEmbleme, FamilleVisages } from './famille-visage';

const TONS: Record<string, string> = { en_cours: 'succes', preparation: 'attente' };

/** L'état d'un projet, visible quel que soit l'onglet : son statut, quand, qui, où en sont les tâches et les jours, son argent. */
@Component({
  selector: 'famille-projet-entete',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleCodePipe, FamilleProgres, FamilleProjetArgent, FamilleProjetMoment, FamilleEmbleme, FamilleVisages],
  template: `
    @let p = vue().projet;
    @let c = p.chiffres;
    @let statut = p.statut | familleCode: 'familleStatutProjet';
    <section class="astra-card fam-synthese" [attr.aria-label]="p.titre">
      <div class="fam-entete-tete">
        <famille-embleme [gabarit]="p.gabarit" taille="grand" />
        <div>
          <div class="fam-entete-ligne">
            @if (droits().gerer) { <button type="button" class="fam-etat" [attr.data-ton]="ton()" [attr.aria-label]="'libelle.famille.projet.statut-a-changer' | texte: { statut }" (click)="gestes.statuer(p)">{{ statut }}<span data-astra-icon="suivant" aria-hidden="true"></span></button> }
            @else { <span class="fam-etat" [attr.data-ton]="ton()">{{ statut }}</span> }
            <span>{{ p.gabarit | familleCode: 'familleGabarit' }}</span>
            <famille-projet-moment [projet]="p" [court]="false" />
          </div>
          @if (p.description) { <p>{{ p.description }}</p> }
          <div class="fam-entete-ligne"><famille-visages [membres]="p.participantIds" [max]="8" taille="moyen" />@if (p.responsable) { <span>{{ 'libelle.famille.projet.mene-par' | texte: { nom: p.responsable } }}</span> }</div>
        </div>
      </div>
      <div class="fam-entete-suivi">
        @if (p.suivi; as s) { <famille-progres [suivi]="s" titre="libelle.famille.page.taches" /> }
        @if (c.joursTotal !== null && c.joursEcoules !== null) {
          <div class="fam-progres"><span>{{ 'libelle.quotidien.indicateurs.jours' | texte }}</span><b>{{ 'libelle.famille.projet.jours-sur' | texte: { jours: c.joursEcoules, total: c.joursTotal } }}</b>
            <progress class="fam-jauge" [value]="c.joursEcoules" [max]="c.joursTotal || 1" [attr.aria-label]="'libelle.quotidien.indicateurs.jours' | texte"></progress>
            <small>{{ (c.joursEcoules ? 'libelle.famille.projet.jours-ecoules' : 'libelle.famille.projet.jours-a-venir') | texte }}</small></div>
        }
      </div>
      @if (droits().voirBudget) { <famille-projet-argent [chiffres]="c" /> }
    </section>
  `,
})
export class FamilleProjetEntete {
  readonly vue = input.required<ProjetVue>();
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly ton = computed(() => TONS[this.vue().projet.statut] ?? 'neutre');
}
