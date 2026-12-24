import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { CentsPipe, PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { ModalComponent } from '../../shared/modal.component';
import { FamilleGestes, GestesFoyer, echelleDuPlafond, effetDuPlafond, etatDuPlafond, plafondEcrit, plafondLu, type PosteAPlafonner } from '../tampon';
import { FamilleImagePoste } from './famille-image-poste';

/**
 * Régler le plafond d'un poste : le curseur, le clavier ou un montant déjà connu donnent la limite, et l'effet sur le cycle
 * se lit à côté avant d'enregistrer. Sans poste, la fenêtre demande d'abord lequel.
 */
@Component({
  selector: 'famille-plafond',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, PercentPipe, ModalComponent, FamilleImagePoste],
  templateUrl: './famille-plafond.html',
  styleUrl: './famille-plafond.scss',
})
export class FamillePlafond {
  readonly poste = input<PosteAPlafonner | null>(null);
  /** Les postes proposés quand aucun n'est donné. */
  readonly parmi = input<readonly PosteAPlafonner[]>([]);
  readonly ferme = output<void>();
  private readonly foyer = inject(GestesFoyer);
  protected readonly gestes = inject(FamilleGestes);
  protected readonly etatDe = etatDuPlafond;
  protected readonly choisi = linkedSignal(() => this.poste());
  protected readonly consomme = computed(() => this.choisi()?.chiffres?.totalCents ?? 0);
  /** Le montant saisi, en euros : c'est lui qui s'enregistre ; le curseur et les repères ne font que l'écrire. */
  protected readonly montant = linkedSignal(() => plafondEcrit(this.choisi()?.plafondCents ?? null));
  private readonly lu = computed(() => plafondLu(this.montant()));
  protected readonly lisible = computed(() => this.lu() !== 'invalid');
  protected readonly plafondCents = computed(() => { const lu = this.lu(); return lu === 'invalid' ? null : lu; });
  protected readonly effet = computed(() => effetDuPlafond(this.plafondCents(), this.consomme()));
  protected readonly effetAvant = computed(() => effetDuPlafond(this.choisi()?.plafondCents ?? null, this.consomme()));
  /** Les montants que la famille connaît : ce que le poste coûte ce cycle, et ce qu'il a coûté au cycle d'avant s'il est différent. */
  protected readonly reperes = computed(() => {
    const c = this.choisi()?.chiffres;
    const reperes = [{ label: 'libelle.famille.plafond.comme-ce-cycle', cents: c?.totalCents }, { label: 'libelle.famille.plafond.comme-avant', cents: c?.precedentCents }].flatMap((r) => (r.cents ? [{ label: r.label, cents: r.cents }] : []));
    return reperes.filter((r, rang) => reperes.findIndex((autre) => autre.cents === r.cents) === rang);
  });
  /** L'échelle ne grandit que si le montant écrit la dépasse : le curseur ne bouge pas sous le doigt. */
  protected readonly echelle = linkedSignal<{ plafond: number | null; consomme: number }, { pas: number; max: number }>({
    source: () => ({ plafond: this.plafondCents(), consomme: this.consomme() }),
    computation: ({ plafond, consomme }, avant) => (avant && avant.source.consomme === consomme && (plafond ?? 0) <= avant.value.max ? avant.value : echelleDuPlafond(plafond, consomme)),
  });

  protected glisser(cents: number): void { this.montant.set(plafondEcrit(cents)); }
  protected ecrire(texte: string): void { this.montant.set(texte); }
  protected async enregistrer(cents: number | null): Promise<void> {
    const poste = this.choisi();
    if (poste && await this.foyer.plafonner(poste, cents)) this.ferme.emit();
  }
}
