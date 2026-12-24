import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { GestesEpargne, imageDeLObjectif, jourDansLeCycle, type Cycle, type EpargneVisee, type ObjectifDuCycle } from '../tampon';

/** Quatrième étape : ce que chaque objectif demandait dans ce cycle, ce qui y a été mis, et de quoi compléter avant de clore. */
@Component({
  selector: 'famille-cloture-epargne',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, TextePipe],
  template: `
    @if (visee(); as v) {
      @if (v.viseeCents) {
        <p class="fam-objectif"><strong>{{ v.placeCents | cents: 'carte' }}</strong><span>{{ 'libelle.famille.cloture.epargner.sur' | texte: { montant: v.viseeCents } }}</span></p>
        <progress class="fam-jauge" [value]="v.placeCents" [max]="v.viseeCents" [attr.data-ton]="v.tenu ? 'succes' : null" [attr.aria-label]="'libelle.famille.patrimoine.epargne-visee' | texte"></progress>
      }
    }
    @if (concernes().length) {
      <ul class="fam-usages fam-a-ranger">
        @for (o of concernes(); track o.id) {
          <li><span class="fam-embleme" data-taille="moyen" aria-hidden="true">{{ image(o) }}</span>
            <a [routerLink]="page" [queryParams]="{ objectif: o.id }"><b>{{ o.nom }}</b><small>{{ 'libelle.famille.cloture.epargner.pour-lui' | texte: { place: o.placeCents, visee: o.viseeCents } }}</small></a>
            @if (o.tenu) { <span class="fam-etat" data-ton="succes">{{ 'libelle.famille.action.fait' | texte }}</span> }
            @else if (gestes()) { <button type="button" class="btn btn-secondary fam-petit" (click)="mettre(o)">{{ 'libelle.famille.cloture.epargner.mettre' | texte: { montant: o.manqueCents } }}<span class="visually-hidden">{{ o.nom }}</span></button> }
            @else { <span class="fam-note">{{ 'libelle.famille.cloture.epargner.manque' | texte: { montant: o.manqueCents } }}</span> }</li>
        }
      </ul>
    }
  `,
})
export class FamilleClotureEpargne {
  readonly cycle = input.required<Pick<Cycle, 'fin'>>();
  readonly visee = input.required<EpargneVisee | null>();
  readonly objectifs = input.required<readonly ObjectifDuCycle[]>();
  readonly gestes = input(false);
  private readonly epargne = inject(GestesEpargne);
  /** Ceux à qui ce cycle demandait quelque chose, ou qui ont reçu quand même. */
  protected readonly concernes = computed(() => this.objectifs().filter((o) => o.viseeCents || o.placeCents));
  protected readonly image = imageDeLObjectif;
  protected readonly page = familleUrl('objectifs');
  protected mettre(o: ObjectifDuCycle): void { void this.epargne.rangerPour(o.id, o.manqueCents, jourDansLeCycle(this.cycle())); }
}
