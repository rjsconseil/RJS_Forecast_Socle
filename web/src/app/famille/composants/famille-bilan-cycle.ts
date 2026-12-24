import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, ShortDatePipe, dateEnClair } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { FamilleTextePipe, ecartDeDepense, moisDuCycle, moisSeul, partsDesNatures, pointsForts, type BilanCycle, type DetailDuCycle } from '../tampon';
import { FamilleClotureEpargne } from './famille-cloture-epargne';
import { FamilleEgalite } from './famille-egalite';
import { FamilleRepartition } from './famille-repartition';
import { FamilleSection } from './famille-section';
import { FamilleEmbleme, FamilleVisage } from './famille-visage';

/** Le bilan d'un cycle : son résultat, le mot de la famille, où est parti l'argent, l'épargne visée et ce qu'on a fait ensemble. */
@Component({
  selector: 'famille-bilan-cycle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, PercentPipe, ShortDatePipe, TextePipe, FamilleTextePipe, FamilleClotureEpargne, FamilleEgalite, FamilleEmbleme, FamilleRepartition, FamilleSection, FamilleVisage],
  host: { class: 'fam-pile' },
  templateUrl: './famille-bilan-cycle.html',
})
export class FamilleBilanCycle {
  readonly cycle = input.required<BilanCycle>();
  readonly detail = input.required<DetailDuCycle>();
  protected readonly recapitulatif = familleUrl('recapitulatif');
  protected readonly cloture = familleUrl('cloture');
  protected readonly nom = moisDuCycle;
  protected readonly mois = moisSeul;
  protected readonly ecart = ecartDeDepense;
  protected readonly forts = computed(() => pointsForts(this.cycle()));
  protected readonly parts = computed(() => partsDesNatures(this.detail().natures));
  protected readonly le = (iso: string | null) => (iso ? dateEnClair(iso, 'jourMoisAnnee', { local: true }) : '');
}
