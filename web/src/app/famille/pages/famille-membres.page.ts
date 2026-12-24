import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleApports } from '../composants/famille-apports';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleComptes, FamilleEquilibre } from '../composants/famille-listes';
import { FamillePersonne } from '../composants/famille-personne';
import { FamilleSection } from '../composants/famille-section';
import { FamilleVide } from '../composants/famille-vide';
import { FamilleVisage, FamilleVisages } from '../composants/famille-visage';
import { FamilleAccueil, FamilleCodePipe, FamilleFoyer, FamilleTextePipe, GestesFoyer, GestesMouvements, codesDe, nomDuCycle, relaisMembres, type MembreVue } from '../tampon';

/** La famille : une carte par personne, puis qui a apporté quoi sur le cycle et qui doit combien. */
@Component({
  selector: 'famille-membres-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TextePipe, FamilleCodePipe, FamilleTextePipe, FamilleApports, FamilleColonneBloc, FamilleComptes, FamilleCycles, FamilleEquilibre, FamilleLecture, FamillePersonne, FamilleSection, FamilleVide, FamilleVisage, FamilleVisages,
  ],
  templateUrl: './famille-membres.page.html',
})
export class FamilleMembresPage {
  protected readonly relais = relaisMembres();
  protected readonly gestes = inject(GestesFoyer);
  protected readonly mouvements = inject(GestesMouvements);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly nom = nomDuCycle;
  /** Ce que chaque rôle permet se lit à la demande. */
  protected readonly codes = codesDe('role');
  protected readonly roles = signal(false);
  protected readonly avecRole = (presents: readonly MembreVue[], role: string): string[] => presents.filter((p) => p.membre.role === role).map((p) => p.membre.id);
  private readonly accueil = inject(FamilleAccueil).relais;
  /** Ce que chacun porte en ce moment, lu avec l'accueil. */
  protected readonly charges = computed(() => new Map(this.accueil.vue().donnees?.charges.map((c) => [c.membreId, c])));
}
