import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe, SignedCentsPipe, dateHeure } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { ModalComponent } from '../../shared/modal.component';
import { familleUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, GestesMouvements, jourLocal, relaisFiche } from '../tampon';
import { FamilleDelai } from './famille-delai';
import { FamilleJauge } from './famille-jauge';
import { FamilleVisage } from './famille-visage';

const QUI: Record<string, string> = { recette: 'libelle.famille.champ.qui-recoit', depense: 'libelle.famille.champ.payeur' };

/** Tout sur un mouvement : combien, qui, quand, où il compte, d'où il vient, ses notes, et ce qu'on peut encore en faire (`?fiche=`). */
@Component({
  selector: 'famille-fiche',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, SignedCentsPipe, ShortDatePipe, ModalComponent, FamilleCodePipe, FamilleDelai, FamilleJauge, FamilleVisage],
  templateUrl: './famille-fiche.html',
})
export class FamilleFiche {
  protected readonly relais = relaisFiche();
  protected readonly gestes = inject(GestesMouvements);
  private readonly foyer = inject(FamilleFoyer);
  private readonly ctx = inject(TamponContextePage);
  protected readonly quand = dateHeure;
  protected readonly url = familleUrl;
  protected get aujourdhui(): string { return jourLocal(); }
  protected readonly qui = QUI;
  /** Un parent agit sur tout, chacun sur ses dépenses privées ; un cycle clos ne change plus. */
  protected readonly peut = computed(() => { const f = this.relais.vue().donnees; return !!f && !f.clos && (this.foyer.droits().gerer || f.mouvement.prive); });
  protected fermer(): void { void this.ctx.setQuery({ fiche: null }); }
}
