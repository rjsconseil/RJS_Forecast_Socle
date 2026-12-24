import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { ModalComponent } from '../../shared/modal.component';
import { FamilleGestes, estVisible, parEtapes, type Champ, type ChoixDeChamp, type Valeur } from '../tampon';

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
  /** Pas à pas : l'étape montrée. Elle repart de la première à chaque ouverture. */
  private readonly pas = linkedSignal({ source: this.gestes.ouvert, computation: () => 0 });
  protected readonly rang = computed(() => Math.min(this.pas(), this.etapes().length - 1));
  protected readonly montrees = computed(() => (this.gestes.ouvert()?.pas ? this.etapes().slice(this.rang(), this.rang() + 1) : this.etapes()));
  protected readonly derniere = computed(() => !this.gestes.ouvert()?.pas || this.rang() >= this.etapes().length - 1);
  protected readonly resume = computed(() => this.gestes.ouvert()?.resume?.(this.gestes.saisie()) ?? null);

  protected propositions(champ: Champ): readonly ChoixDeChamp[] { return champ.choix?.(this.gestes.saisie()) ?? []; }
  /** Des réponses courtes ou dessinées (des visages) se lisent mieux en boutons que dans une liste fermée. */
  protected enBoutons(champ: Champ): boolean { return champ.type === 'choix' && (!!champ.boutons || this.propositions(champ).some((c) => c.signe)); }

  protected enTuiles(champ: Champ): boolean { return this.propositions(champ).some((c) => c.aide); }

  protected aller(rang: number): void { this.pas.set(rang); }

  /** « Suivant » vérifie l'étape avant d'avancer. À la dernière, on envoie ; un refus ramène à l'étape du champ à revoir. */
  protected async envoyer(evenement: Event): Promise<void> {
    evenement.preventDefault();
    if (this.gestes.ouvert()?.apercuSeul) return;
    if (!this.derniere()) {
      if (this.gestes.controler(this.montrees()[0].champs)) this.pas.set(this.rang() + 1);
      return;
    }
    await this.gestes.valider();
    const fautes = this.gestes.erreursChamps();
    const aRevoir = this.etapes().findIndex((e) => e.champs.some((c) => fautes[c.cle]));
    if (aRevoir >= 0) this.pas.set(aRevoir);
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
