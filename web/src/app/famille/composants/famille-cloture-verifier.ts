import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { FamilleTextePipe, GestesMouvements, type Verification } from '../tampon';

/** Pourquoi le relire avant de clore, dit simplement. */
const POURQUOI: Record<string, { icone: string; texte: string }> = {
  sans_poste: { icone: 'budget', texte: 'libelle.famille.cloture.verifier.sans-poste' },
  plafond: { icone: 'plafonds', texte: 'libelle.famille.cloture.verifier.plafond' },
  doublon: { icone: 'mouvements', texte: 'libelle.famille.cloture.verifier.doublon' },
};

/** Première étape : ce qu'il vaut mieux relire tant que le cycle est ouvert, chaque ligne avec le geste qui la corrige. */
@Component({
  selector: 'famille-cloture-verifier',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, ShortDatePipe, TextePipe, FamilleTextePipe],
  template: `
    <ul class="fam-controles">
      @for (v of verifications(); track v.cle) {
        @let mots = pourquoi[v.cle];
        <li>
          <h3><span [attr.data-astra-icon]="mots.icone" aria-hidden="true"></span>{{ v.cle | familleTexte: 'verification' }}<span class="fam-compteur">{{ v.lignes.length }}</span></h3>
          <p class="fam-note">{{ mots.texte | texte }}</p>
          <ul>
            @for (l of v.lignes; track l.id) {
              <li><div><b>{{ l.libelle }}</b><small>@if (l.date) { {{ l.date | shortDate }} · {{ l.montantCents | cents }} } @else { {{ 'libelle.famille.cloture.verifier.de-trop' | texte: { montant: l.montantCents } }} }</small></div>
                @switch (v.cle) {
                  @case ('sans_poste') { @if (gestes()) { <button type="button" class="btn btn-secondary fam-petit" (click)="mouvements.corriger(l.id)">{{ 'libelle.famille.cloture.verifier.choisir' | texte }}<span class="visually-hidden">{{ l.libelle }}</span></button> } }
                  @case ('plafond') { <a class="fam-lien" [routerLink]="plafonds" [queryParams]="{ cycle: cycle(), poste: l.id }">{{ 'libelle.famille.cloture.verifier.voir' | texte }}<span class="visually-hidden">{{ l.libelle }}</span></a> }
                  @default { <a class="fam-lien" [routerLink]="registre" [queryParams]="{ cycle: cycle(), fiche: l.id }">{{ 'libelle.famille.cloture.verifier.regarder' | texte }}<span class="visually-hidden">{{ l.libelle }}</span></a> }
                }
              </li>
            }
          </ul>
        </li>
      }
    </ul>
  `,
})
export class FamilleClotureVerifier {
  readonly verifications = input.required<readonly Verification[]>();
  readonly cycle = input.required<string>();
  readonly gestes = input(false);
  protected readonly mouvements = inject(GestesMouvements);
  protected readonly pourquoi = POURQUOI;
  protected readonly plafonds = familleUrl('plafonds');
  protected readonly registre = familleUrl('mouvements');
}
