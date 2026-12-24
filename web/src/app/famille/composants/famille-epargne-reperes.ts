import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CentsPipe, formatNumber } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleTextePipe, moisDuCycle, phraseDuPalier, type LecturePatrimoine } from '../tampon';
import { FamilleSection } from './famille-section';

/** De quoi voir venir : combien de mois l'épargne ferait vivre la famille, et ce qu'elle met de côté d'habitude. */
@Component({
  selector: 'famille-epargne-reperes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CentsPipe, TextePipe, FamilleTextePipe, FamilleSection],
  template: `
    @let s = lecture().suivi;
    <famille-section [titre]="'libelle.famille.patrimoine.reperes.titre'" icone="meteo">
      @if (s.moisCouverts !== null) {
        <p class="fam-mois"><strong>{{ nombre(s.moisCouverts) }}</strong> <span>{{ 'libelle.famille.patrimoine.reperes.mois' | texte }}</span><span class="fam-etat" [attr.data-ton]="s.palier === 'solide' ? 'succes' : s.palier === 'fragile' ? 'danger' : 'attente'">{{ s.palier | familleTexte: 'palier' }}</span></p>
        <div class="fam-echelle">
          <progress class="fam-jauge" [value]="s.moisCouverts" max="12" [attr.data-ton]="s.palier === 'solide' ? 'succes' : s.palier === 'fragile' ? 'danger' : 'attente'" [attr.aria-label]="'libelle.famille.patrimoine.reperes.titre' | texte"></progress>
          <ol aria-hidden="true"><li>0</li><li>3</li><li>6</li><li>9</li><li>{{ 'libelle.famille.patrimoine.reperes.douze' | texte }}</li></ol>
        </div>
        <p>{{ phrase(s) }}</p>
      } @else { <p class="fam-note">{{ 'libelle.famille.patrimoine.reperes.pas-encore' | texte }}</p> }
      <dl class="fam-paires">
        @if (s.depensesMoyennesCents !== null) { <div><dt>{{ 'libelle.famille.patrimoine.reperes.depenses' | texte }}</dt><dd>{{ s.depensesMoyennesCents | cents: 'carte' }}</dd></div> }
        @if (s.epargneMoyenneCents !== null) { <div><dt>{{ 'libelle.famille.patrimoine.reperes.habitude' | texte }}</dt><dd>{{ s.epargneMoyenneCents | cents: 'carte' }}</dd></div> }
        @if (meilleur(); as m) { <div><dt>{{ 'libelle.famille.patrimoine.reperes.meilleur' | texte: { mois: nom(m.id) } }}</dt><dd data-ton="succes">{{ m.miseDeCoteCents | cents: 'carte' }}</dd></div> }
      </dl>
    </famille-section>
  `,
})
export class FamilleEpargneReperes {
  readonly lecture = input.required<LecturePatrimoine>();
  protected readonly meilleur = computed(() => this.lecture().historique.find((h) => h.meilleur) ?? null);
  protected readonly phrase = phraseDuPalier;
  protected readonly nom = moisDuCycle;
  protected nombre(mois: number): string { return formatNumber(mois, 1, 0); }
}
