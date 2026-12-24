import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { FamilleConseil } from '../tampon';
import { FamilleVisages } from './famille-visage';

/** La fin du conseil : bravo à tous ceux qui étaient là, et le compte rendu qu'on vient de garder. */
@Component({
  selector: 'famille-conseil-fin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, FamilleVisages],
  template: `
    <section class="astra-card fam-bravo" aria-labelledby="fam-bravo-titre">
      <span class="fam-bravo-signe" aria-hidden="true">🎉</span>
      <h2 id="fam-bravo-titre">{{ 'libelle.famille.conseil.fin.bravo' | texte }}</h2>
      <famille-visages [membres]="ids()" taille="grand" [max]="8" />
      <p>{{ 'libelle.famille.conseil.fin.rendez-vous' | texte }}</p>
      @if (c.donnees()?.conseil?.dernier; as dernier) { <blockquote class="fam-rappel"><b>{{ dernier.titre }}</b><p>{{ dernier.note }}</p></blockquote> }
      <div class="fam-geste-actions"><button type="button" class="btn btn-secondary" (click)="c.aller(null)">{{ 'libelle.famille.conseil.fin.relire' | texte }}</button><a class="btn btn-primary" [routerLink]="url('')">{{ 'libelle.famille.conseil.fin.accueil' | texte }}</a></div>
    </section>
  `,
})
export class FamilleConseilFin {
  protected readonly c = inject(FamilleConseil);
  protected readonly ids = () => this.c.presents().map((m) => m.id);
  protected readonly url = familleUrl;
}
