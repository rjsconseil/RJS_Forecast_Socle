import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleRepartition, type PartDeRepartition } from '../composants/famille-repartition';
import { FamilleReplis, Replis } from '../composants/famille-replis';
import { FamilleSection } from '../composants/famille-section';
import { FamilleVisage } from '../composants/famille-visage';
import { familleUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, FamillePortraits, FamilleTextePipe, GestesFoyer, relaisReglages, teinteDe, type Poste } from '../tampon';

/** Les réglages : le foyer, le partage des charges, l'argent de poche et les postes du budget. */
@Component({
  selector: 'famille-reglages-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, ShortDatePipe, FamilleCodePipe, FamilleTextePipe, FamilleColonneBloc, FamilleLecture, FamilleRepartition, FamilleReplis, FamilleSection, FamilleVisage],
  templateUrl: './famille-reglages.page.html',
})
export class FamilleReglagesPage {
  protected readonly lectures = relaisReglages();
  protected readonly gestes = inject(GestesFoyer);
  protected readonly foyer = inject(FamilleFoyer);
  private readonly portraits = inject(FamillePortraits);
  protected readonly url = familleUrl;
  protected readonly replis = new Replis(true);
  protected readonly sens = signal<'depense' | 'recette' | 'archives'>('depense');
  /** Les postes affichés, rangés par groupe. */
  protected readonly groupes = computed((): { groupe: string; postes: Poste[] }[] => {
    const lu = this.lectures.budget.vue().donnees;
    if (!lu) return [];
    if (this.sens() === 'depense') return lu.groupesDeDepenses;
    return this.sens() === 'recette' ? [{ groupe: 'revenus', postes: lu.postesDeRevenus }] : [{ groupe: 'archives', postes: lu.archives }];
  });
  protected readonly cles = computed(() => this.groupes().map((g) => g.groupe));
  /** Les pourcentages choisis pour le foyer : 60 %, c'est 60 € sur 100 € de dépenses. */
  protected readonly partsDuFoyer = computed(() => (this.lectures.membres.vue().donnees?.parts ?? []).filter((p) => p.posteId === null).map((p) => ({ id: p.membreId, part: p.part })));
  /** La part de chacun sur le mois en cours, telle que la base la calcule avec le partage choisi. */
  protected readonly partsDuMois = computed((): PartDeRepartition[] => (this.lectures.membres.vue().donnees?.comptes ?? [])
    .filter((c) => c.attenduCents).map((c) => ({ cle: c.membreId, libelle: c.nom, montantCents: c.attenduCents, ton: teinteDe(this.portraits.de(c.membreId).couleur) })));
}
