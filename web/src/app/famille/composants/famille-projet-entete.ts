import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { FamilleCodePipe, FamilleFoyer, GestesProjets, partsDeLEnveloppe, type ProjetVue } from '../tampon';
import { FamilleProgres } from './famille-progres';
import { FamilleProjetMoment } from './famille-projet-moment';
import { FamilleRepartition } from './famille-repartition';
import { FamilleEmbleme, FamilleVisages } from './famille-visage';

const TONS: Record<string, string> = { en_cours: 'succes', preparation: 'attente' };

/** L'état d'un projet, visible quel que soit l'onglet : son statut, quand, qui, puis où en sont les tâches, les jours et l'enveloppe. */
@Component({
  selector: 'famille-projet-entete',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, PercentPipe, FamilleCodePipe, FamilleProgres, FamilleProjetMoment, FamilleRepartition, FamilleEmbleme, FamilleVisages],
  template: `
    @let p = vue().projet;
    @let c = p.chiffres;
    @let statut = p.statut | familleCode: 'familleStatutProjet';
    <section class="astra-card fam-synthese" [attr.aria-label]="p.titre">
      <div class="fam-entete-tete">
        <famille-embleme [gabarit]="p.gabarit" taille="grand" />
        <div>
          <div class="fam-entete-ligne">
            @if (droits().gerer) { <button type="button" class="fam-etat" [attr.data-ton]="ton()" [attr.aria-label]="changer(statut)" (click)="gestes.statuer(p)">{{ statut }}<span data-astra-icon="suivant" aria-hidden="true"></span></button> }
            @else { <span class="fam-etat" [attr.data-ton]="ton()">{{ statut }}</span> }
            <span>{{ p.gabarit | familleCode: 'familleGabarit' }}</span>
            <famille-projet-moment [projet]="p" [court]="false" />
          </div>
          @if (p.description) { <p>{{ p.description }}</p> }
          <div class="fam-entete-ligne"><famille-visages [membres]="p.participantIds" [max]="8" taille="moyen" />@if (p.responsable) { <span>{{ 'libelle.famille.projet.mene-par' | texte: { nom: p.responsable } }}</span> }</div>
        </div>
      </div>
      <div class="fam-entete-suivi">
        @if (p.suivi; as s) { <famille-progres [suivi]="s" [titre]="'libelle.famille.page.taches'" /> }
        @if (c.joursTotal !== null && c.joursEcoules !== null) {
          <div class="fam-progres"><span>{{ 'libelle.famille.projet.jours' | texte }}</span><b>{{ 'libelle.famille.projet.jours-sur' | texte: { jours: c.joursEcoules, total: c.joursTotal } }}</b>
            <progress class="fam-jauge" [value]="c.joursEcoules" [max]="c.joursTotal || 1" [attr.aria-label]="'libelle.famille.projet.jours' | texte"></progress>
            <small>{{ (c.joursEcoules ? 'libelle.famille.projet.jours-ecoules' : 'libelle.famille.projet.jours-a-venir') | texte }}</small></div>
        }
        @if (droits().voirBudget) {
          <div class="fam-progres"><span>{{ 'libelle.famille.projet.enveloppe' | texte }}</span><b>{{ c.partConsommee | pct }}</b>
            <famille-repartition [parts]="barre()" [label]="'libelle.famille.projet.barre' | texte" [legende]="false" />
            <small>{{ (c.enveloppeCents ? 'libelle.famille.projet.regle-sur' : 'libelle.famille.projet.sans-enveloppe') | texte: { regle: c.regleCents ?? 0, enveloppe: c.enveloppeCents ?? 0 } }}
              @if ((c.depassementCents ?? 0) > 0) { <strong data-ton="danger">{{ 'libelle.famille.lot.manque' | texte: { montant: c.depassementCents ?? 0 } }}</strong> }
              @else if ((c.disponibleCents ?? 0) > 0) { <span>{{ 'libelle.famille.lot.a-repartir' | texte: { montant: c.disponibleCents ?? 0 } }}</span> }</small></div>
        }
      </div>
    </section>
  `,
})
export class FamilleProjetEntete {
  readonly vue = input.required<ProjetVue>();
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly barre = computed(() => partsDeLEnveloppe(this.vue().projet.chiffres));
  protected readonly changer = (statut: string): string => texteDuSite('libelle.famille.projet.statut-a-changer', { statut });
  protected readonly ton = computed(() => TONS[this.vue().projet.statut] ?? 'neutre');
}
