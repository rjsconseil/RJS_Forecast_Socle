import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { tuilesDesProjets, type Groupe, type SyntheseProjets } from '../tampon';
import { FamilleCompteurs, type Compteur } from './famille-compteurs';
import { FamilleProgres } from './famille-progres';

/** Tous les projets en une carte : combien par statut (un clic filtre), l'avancement d'ensemble, puis l'argent pour les parents. */
@Component({
  selector: 'famille-projets-resume',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleCompteurs, FamilleProgres],
  template: `
    <section class="astra-card fam-synthese" [attr.aria-label]="'libelle.famille.projets.resume' | texte">
      <div class="fam-synthese-tete">
        <famille-compteurs [compteurs]="compteurs()" [choisi]="choisi()" [label]="'libelle.projets.liste.projets-par-statut' | texte" (choisir)="choisir.emit($event)" />
        @if (ensemble(); as e) { <famille-progres [suivi]="e" [titre]="'libelle.site.workspace-parts.progression-globale'" /> }
      </div>
      @if (synthese(); as s) {
        <dl class="fam-chiffres">@for (t of tuiles(s); track t.id) { <div [attr.data-chiffre]="t.id"><dt>{{ t.label }}</dt><dd [attr.data-ton]="t.tone">{{ t.value }}</dd><small>{{ t.note }}</small></div> }</dl>
      }
    </section>
  `,
})
export class FamilleProjetsResume {
  readonly compteurs = input.required<readonly Compteur[]>();
  readonly choisi = input('');
  readonly ensemble = input<Groupe | null>(null);
  /** Absente pour qui ne voit pas le budget complet. */
  readonly synthese = input<SyntheseProjets | null>(null);
  readonly choisir = output<string | null>();
  protected readonly tuiles = tuilesDesProjets;
}
