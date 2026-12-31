import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, GestesProjets, moisDuCycle, sourcesDuProjet, type ProjetVue } from '../tampon';
import { FamilleMouvements } from './famille-mouvements';
import { FamilleProjetDepassements } from './famille-projet-depassements';
import { FamilleProjetArgent } from './famille-projet-argent';
import { FamilleProjetLots } from './famille-projet-lots';
import { FamilleSection } from './famille-section';
import { FamilleVide } from './famille-vide';
import { FamilleVisage } from './famille-visage';

/** L'argent d'un projet : ce qui manque et comment y répondre, ses lots, d'où vient l'argent, les dépassements et les dépenses. */
@Component({
  selector: 'famille-projet-finances',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, FamilleCodePipe, FamilleMouvements, FamilleProjetArgent, FamilleProjetDepassements, FamilleProjetLots, FamilleSection, FamilleVide, FamilleVisage],
  templateUrl: './famille-projet-finances.html',
})
export class FamilleProjetFinances {
  readonly vue = input.required<ProjetVue>();
  /** Une dépense à saisir, rangée dans ce lot. */
  readonly depense = output<string>();
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly mois = moisDuCycle;
  protected readonly registre = familleUrl('mouvements');
  /** Au-delà, la suite se lit dans les mouvements, avec leurs filtres. */
  protected readonly MONTRES = 12;
  protected readonly sources = computed(() => sourcesDuProjet(this.vue().projet));
  /** Le lot qui garde le plus d'argent sans dépense : le premier à réduire quand l'enveloppe manque. */
  protected readonly large = computed(() => this.vue().lots.filter((l) => !l.chiffres.clos && (l.chiffres.libreCents ?? 0) > 0).sort((a, b) => (b.chiffres.libreCents ?? 0) - (a.chiffres.libreCents ?? 0))[0] ?? null);
}
