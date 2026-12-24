import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CentsPipe, PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { imageDeLObjectif, moisDuJour, prochainObjectif, type LecturePatrimoine } from '../tampon';
import { FamilleDelai } from './famille-delai';
import { FamilleAide } from './famille-vide';

/** Tous les objectifs en cours en quatre chiffres : ce qu'ils visent, ce qui est là, ce qui reste avec le rythme voulu, et le prochain atteint. */
@Component({
  selector: 'famille-objectifs-chiffres',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CentsPipe, PercentPipe, TextePipe, FamilleAide, FamilleDelai],
  template: `
    @let v = lecture().visees;
    <section class="astra-cap fam-coffre" [attr.aria-label]="'libelle.famille.objectifs.tuiles' | texte">
      <div>
        <span class="astra-cap-kicker">{{ 'libelle.famille.objectifs.tuile.place' | texte }}</span>
        <famille-aide [texte]="'libelle.famille.objectifs.aide.place' | texte" />
        <strong class="astra-cap-figure">{{ v.placeCents | cents: 'carte' }}</strong>
        <progress class="fam-jauge" [value]="v.avancement ?? 0" max="100" [attr.aria-label]="'libelle.commun.avancement' | texte"></progress>
        <p><b>{{ v.avancement | pct }}</b> {{ 'libelle.famille.objectifs.chiffre.du-chemin' | texte }}</p>
      </div>
      <div>
        <span class="astra-cap-kicker">{{ 'libelle.famille.objectifs.chiffre.vise' | texte }}</span>
        <famille-aide [texte]="'libelle.famille.objectifs.aide.vise' | texte" />
        <strong class="astra-cap-figure">{{ v.viseCents | cents: 'carte' }}</strong>
        <p>{{ 'libelle.famille.objectifs.tuile.en-cours' | texte: { nombre: v.enCours } }}</p>
      </div>
      <div>
        <span class="astra-cap-kicker">{{ 'libelle.famille.objectif.effet.a-reunir' | texte }}</span>
        <famille-aide [texte]="'libelle.famille.objectifs.aide.reste' | texte" />
        <strong class="astra-cap-figure">{{ v.resteCents | cents: 'carte' }}</strong>
        <p>{{ 'libelle.famille.objectifs.chiffre.rythme' | texte: { effort: v.effortMensuelCents, rythme: v.rythmeCents } }}</p>
      </div>
      <div>
        <span class="astra-cap-kicker">{{ 'libelle.famille.objectifs.chiffre.prochain' | texte }}</span>
        <famille-aide [texte]="'libelle.famille.objectifs.aide.prochain' | texte" />
        @if (prochain(); as o) {
          <strong class="astra-cap-figure">{{ mois(v.prochainLe!) }}</strong>
          <p><span aria-hidden="true">{{ image(o) }}</span>&ngsp;<b>{{ o.nom }}</b>&ngsp;<famille-delai [jour]="v.prochainLe" /></p>
        } @else { <strong class="astra-cap-figure">—</strong><p>{{ 'libelle.famille.objectifs.tuile.sans-rythme' | texte }}</p> }
      </div>
    </section>
  `,
})
export class FamilleObjectifsChiffres {
  readonly lecture = input.required<LecturePatrimoine>();
  protected readonly prochain = computed(() => (this.lecture().visees.prochainLe ? prochainObjectif(this.lecture()) : null));
  protected readonly image = imageDeLObjectif;
  protected readonly mois = moisDuJour;
}
