import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { CentsPipe, PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { ModalComponent } from '../../shared/modal.component';
import { FamilleGestes, GestesFoyer, echelleDuPlafond, effetDuPlafond, plafondEcrit, plafondLu, type Poste } from '../tampon';

/**
 * Régler le plafond d'un poste : le curseur ou le clavier donnent le montant, le reste ou le dépassement suit aussitôt.
 * Copie de l'idée de la fenêtre des plafonds de BPM-Astra (bpm/ui/cap-dialog.ts), sans lien entre les deux.
 */
@Component({
  selector: 'famille-plafond',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, PercentPipe, ModalComponent],
  templateUrl: './famille-plafond.html',
  styleUrl: './famille-plafond.scss',
})
export class FamillePlafond {
  readonly poste = input.required<Poste>();
  readonly ferme = output<void>();
  private readonly foyer = inject(GestesFoyer);
  protected readonly gestes = inject(FamilleGestes);
  protected readonly consomme = computed(() => this.poste().chiffres?.totalCents ?? 0);
  /** Le montant saisi, en euros : c'est lui qui s'enregistre ; le curseur ne fait que l'écrire. */
  protected readonly montant = linkedSignal(() => plafondEcrit(this.poste().plafondCents));
  private readonly lu = computed(() => plafondLu(this.montant()));
  protected readonly lisible = computed(() => this.lu() !== 'invalid');
  protected readonly plafondCents = computed(() => { const lu = this.lu(); return lu === 'invalid' ? null : lu; });
  protected readonly effet = computed(() => effetDuPlafond(this.plafondCents(), this.consomme()));
  /** L'échelle ne grandit que si le montant écrit la dépasse : le curseur ne bouge pas sous le doigt. */
  protected readonly echelle = linkedSignal<number | null, { pas: number; max: number }>({
    source: this.plafondCents,
    computation: (plafond, avant) => (avant && (plafond ?? 0) <= avant.value.max ? avant.value : echelleDuPlafond(plafond, this.consomme())),
  });

  protected glisser(cents: number): void { this.montant.set(plafondEcrit(cents)); }
  protected ecrire(texte: string): void { this.montant.set(texte); }
  protected async enregistrer(cents: number | null): Promise<void> {
    if (await this.foyer.plafonner(this.poste(), cents)) this.ferme.emit();
  }
}
