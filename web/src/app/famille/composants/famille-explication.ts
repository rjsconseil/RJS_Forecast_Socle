import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { ModalComponent } from '../../shared/modal.component';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, FamillePortraits, etatDuPlafond, partsDesPersonnes, relaisExplication, type PosteAPlafonner } from '../tampon';
import { FamilleImagePoste } from './famille-image-poste';
import { FamilleJauge } from './famille-jauge';
import { FamilleLecture } from './famille-lecture';
import { FamilleMouvements } from './famille-mouvements';
import { FamillePlafond } from './famille-plafond';
import { FamilleRepartition } from './famille-repartition';

/** « Pourquoi ce poste en est là ? » : d'où vient son chiffre, qui le paie, ce qui pèse, et de quoi régler son plafond (`?poste=`). */
@Component({
  selector: 'famille-explication',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, SignedCentsPipe, ModalComponent, FamilleImagePoste, FamilleJauge, FamilleLecture, FamilleMouvements, FamillePlafond, FamilleRepartition],
  templateUrl: './famille-explication.html',
})
export class FamilleExplication {
  protected readonly relais = relaisExplication();
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly portraits = inject(FamillePortraits);
  private readonly ctx = inject(TamponContextePage);
  protected readonly etatDe = etatDuPlafond;
  protected readonly mouvements = familleUrl('mouvements');
  /** La fenêtre du plafond prend la place de l'explication, puis la rend. */
  protected readonly reglage = linkedSignal({ source: () => this.relais.vue().donnees?.poste.id, computation: () => false });
  protected readonly parts = computed(() => partsDesPersonnes(this.relais.vue().donnees?.payeurs ?? [], (id) => this.portraits.de(id)));
  /** Le même objet tant que la lecture ne change pas : la saisie du plafond reste en place. */
  protected readonly aPlafonner = computed((): PosteAPlafonner | null => { const e = this.relais.vue().donnees; return e ? { ...e.poste, chiffres: e.chiffres } : null; });
  protected fermer(): void { void this.ctx.setQuery({ poste: null }); }
}
