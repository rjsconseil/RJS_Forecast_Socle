import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleConseil, FamilleTextePipe, HUMEURS } from '../tampon';
import { FamilleEcart } from './famille-ecart';

/** Le premier temps du conseil : le mois en un coup d'œil, où part l'argent, et ce qu'on avait retenu la fois d'avant. */
@Component({
  selector: 'famille-conseil-mois',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, FamilleTextePipe, FamilleEcart],
  template: `
    @let d = c.donnees();
    @if (d) {
      @let m = d.cycle;
      <div class="fam-meteo">
        <span aria-hidden="true">{{ humeurs[d.humeur].signe }}</span>
        <div>
          @if (d.detail && d.humeur !== 'vide') {
            <p>{{ (m.soldeProjeteCents < 0 ? 'libelle.famille.conseil.mois.manquera' : 'libelle.famille.conseil.mois.restera') | texte }}</p>
            <strong [attr.data-ton]="m.soldeProjeteCents < 0 ? 'danger' : null">{{ m.soldeProjeteCents | cents: 'carte' }}</strong>
          }
          <progress class="fam-jauge" [value]="m.joursEcoules" [max]="m.joursTotal" aria-hidden="true"></progress>
          <small>{{ 'libelle.famille.cycle.jours-restants' | texte: { nombre: m.joursRestants, total: m.joursTotal } }}</small>
        </div>
      </div>
      @if (d.conseil.dernier; as dernier) {
        <blockquote class="fam-rappel"><b>{{ 'libelle.famille.conseil.mois.la-derniere-fois' | texte: { date: dernier.jour | shortDate } }}</b><p>{{ dernier.note || dernier.titre }}</p><small>{{ 'libelle.famille.conseil.mois.l-a-t-on-fait' | texte }}</small></blockquote>
      }
      @if (c.depenses.vue().donnees; as groupes) {
        @if (groupes.length) {
          <div><h3>{{ 'libelle.famille.conseil.mois.ou-va' | texte }}</h3>
          <ul class="fam-ou-va">
            @for (g of groupes; track g.cle) {
              <li><span>{{ g.cle | familleTexte: 'groupe' }}</span><progress class="fam-jauge" [value]="g.part ?? 0" max="100" aria-hidden="true"></progress><strong>{{ g.depensesTotalCents | cents: 'carte' }}</strong><famille-ecart [cents]="g.ecartCents" /></li>
            }
          </ul></div>
        }
      }
    }
  `,
})
export class FamilleConseilMois {
  protected readonly c = inject(FamilleConseil);
  protected readonly humeurs = HUMEURS;
}
