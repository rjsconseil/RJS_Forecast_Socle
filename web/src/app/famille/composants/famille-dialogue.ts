import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { ModalComponent } from '../../shared/modal.component';
import { FamilleGestes, estVisible, parEtapes, type Valeur } from '../tampon';

/** La fenêtre de tous les gestes : la saisie à gauche, son effet sur le budget à droite, avant de valider. */
@Component({
  selector: 'famille-dialogue',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ModalComponent, TextePipe, CentsPipe],
  templateUrl: './famille-dialogue.html',
})
export class FamilleDialogue {
  protected readonly gestes = inject(FamilleGestes);
  protected readonly champs = computed(() => this.gestes.ouvert()?.champs.filter((c) => estVisible(c, this.gestes.saisie())) ?? []);

  /** Les champs rangés par étape numérotée ; un geste court n'a pas d'étape. */
  protected readonly etapes = computed(() => parEtapes(this.champs()));

  protected envoyer(evenement: Event): void {
    evenement.preventDefault();
    if (!this.gestes.ouvert()?.apercuSeul) void this.gestes.valider();
  }
  protected ecrire(cle: string, evenement: Event): void {
    const champ = evenement.target as HTMLInputElement;
    this.gestes.changer(cle, champ.type === 'checkbox' ? champ.checked : champ.value);
  }
  protected cocher(cle: string, valeur: string, coche: boolean): void {
    const choisies = this.liste(cle);
    this.gestes.changer(cle, coche ? [...choisies, valeur] : choisies.filter((v) => v !== valeur));
  }
  protected liste(cle: string): string[] {
    const valeur: Valeur = this.gestes.saisie()[cle];
    return Array.isArray(valeur) ? valeur : [];
  }
}
