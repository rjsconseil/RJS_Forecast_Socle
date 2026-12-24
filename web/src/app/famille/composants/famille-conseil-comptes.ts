import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleConseil } from '../tampon';
import { FamilleApports } from './famille-apports';
import { FamilleEquilibre } from './famille-listes';
import { FamilleReglements } from './famille-reglements';

/** Le deuxième temps : ce que chacun a apporté, les versements à faire entre nous et ce qui reste à régler ; pour un enfant, son argent de poche. */
@Component({
  selector: 'famille-conseil-comptes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, FamilleApports, FamilleEquilibre, FamilleReglements],
  template: `
    @if (c.donnees(); as d) {
      @if (d.detail) {
        <div class="fam-cote-a-cote">
          <div><h3>{{ 'libelle.famille.conseil.comptes.entre-nous' | texte }}</h3><famille-equilibre [equilibre]="d.equilibre" [gestes]="true" /></div>
          @if (contributions().length > 1) { <div><h3>{{ 'libelle.famille.conseil.comptes.parts' | texte }}</h3><famille-apports [comptes]="contributions()" /></div> }
        </div>
        @if (d.reglements.nombre) { <div><h3>{{ 'libelle.famille.accueil.a-regler' | texte }}</h3><famille-reglements [reglements]="d.reglements" /></div> }
      }
      @if (poches().length) {
        <div><h3>{{ 'libelle.famille.champ.argent-de-poche-active' | texte }}</h3>
        <ul class="fam-poches">@for (p of poches(); track p.id) { <li><span>{{ p.nom }}</span><strong>{{ p.pocheResteCents | cents }}</strong><small>{{ 'libelle.famille.compte.poche-sur' | texte: { montant: p.pocheCents ?? 0 } }}</small></li> }</ul></div>
      } @else if (!d.detail) { <p class="fam-vide">{{ 'libelle.famille.conseil.comptes.parents' | texte }}</p> }
    }
  `,
})
export class FamilleConseilComptes {
  protected readonly c = inject(FamilleConseil);
  private readonly comptes = computed(() => this.c.donnees()?.comptes ?? []);
  protected readonly contributions = computed(() => this.comptes().filter((x) => x.attenduCents || x.apporteCents));
  protected readonly poches = computed(() => this.comptes().filter((x) => x.pocheCents));
}
