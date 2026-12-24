import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { COULEURS, texteDuCode, type PartDepensee, type TonDeRepartition } from '../tampon';
import { FamilleEcart } from './famille-ecart';
import { FamilleImagePoste } from './famille-image-poste';
import { FamilleLigne } from './famille-ligne';
import { FamilleVisage } from './famille-visage';

const SANS_NOM: Record<string, string> = { poste: 'libelle.famille.vide.sans-poste', groupe: 'libelle.famille.vide.sans-poste', personne: 'libelle.famille.vide.pot-commun', projet: 'libelle.famille.recap.vie-courante' };
/** Le filtre de Mouvements qui montre les mêmes dépenses ; une nature n'en a pas : on y retrouve ses postes. */
const FILTRES: Record<string, string> = { poste: 'posteId', personne: 'membreId', projet: 'projetId' };

/** Une part des dépenses du cycle : son montant, comparé au cycle d'avant, et ses lignes quand on l'ouvre. */
@Component({
  selector: 'famille-depense-part',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, PercentPipe, FamilleEcart, FamilleImagePoste, FamilleLigne, FamilleVisage],
  host: { class: 'fam-regroupement', '[class.is-ouvert]': 'ouvert()' },
  templateUrl: './famille-depense-part.html',
})
export class FamilleDepensePart {
  readonly part = input.required<PartDepensee>();
  readonly cycle = input.required<string>();
  /** La couleur de la part dans la barre, reprise devant son nom. */
  readonly ton = input.required<TonDeRepartition>();
  readonly ouvert = input(false);
  readonly basculer = output<void>();
  protected readonly registre = familleUrl('mouvements');
  protected readonly couleur = computed(() => COULEURS[Number(this.ton().slice(1)) - 1] ?? null);
  protected readonly nom = computed(() => nomDeLaPart(this.part()));
  protected readonly requete = computed(() => {
    const { axe, cle } = this.part(), filtre = FILTRES[axe];
    return { cycle: this.cycle(), vue: 'depenses', groupe: filtre ? axe : 'poste', ...(filtre && cle ? { [filtre]: cle } : {}) };
  });
}
/** Le nom d'une part : celui du foyer, celui d'une nature de postes, ou les mots de ce qui n'est rangé nulle part. */
export const nomDeLaPart = ({ axe, cle, libelle }: PartDepensee): string => libelle ?? (axe === 'groupe' && cle ? texteDuCode('groupe', cle) : texteDuSite(SANS_NOM[axe]));
