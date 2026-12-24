import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, FamilleFoyer, FamilleGestes, GestesDecisions, SIGNES_DES_AVIS, noteSurCinq, type Option, type Sujet } from '../tampon';
import { FamilleMenu } from './famille-menu';
import { FamilleVisage, FamilleVisages } from './famille-visage';

const NOTES = [1, 2, 3, 4, 5];

/** Une proposition d'un vote : ce qu'elle coûte, le pour et le contre, qui l'a choisie, ce que chacun en dit, et mon bouton pour voter. */
@Component({
  selector: 'famille-proposition',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, FamilleCodePipe, FamilleMenu, FamilleVisage, FamilleVisages],
  templateUrl: './famille-proposition.html',
})
export class FamilleProposition {
  readonly sujet = input.required<Sujet>();
  readonly option = input.required<Option>();
  /** La personne peut voter maintenant. */
  readonly votant = input.required<boolean>();
  /** La personne peut donner son avis et proposer autre chose. */
  readonly parle = input.required<boolean>();
  /** Mon vote sur cette proposition : 1 si je la choisis, sinon ma note ou mon rang ; 0 sans vote. */
  readonly monVote = input(0);
  /** Mon seul choix : il se remplace, il ne se retire pas. */
  readonly seul = input(false);
  readonly voter = output<number>();

  protected readonly gestes = inject(GestesDecisions);
  protected readonly enCours = inject(FamilleGestes).enCours;
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly signes = SIGNES_DES_AVIS;
  protected readonly notes = NOTES;
  protected readonly noteSurCinq = noteSurCinq;
  protected readonly ouvert = computed(() => this.sujet().statut === 'ouvert');
  protected readonly enTete = computed(() => !this.sujet().cache && !this.sujet().exAequo && this.option().id === this.sujet().gagnantId);
  protected readonly votants = computed(() => this.option().votes.map((v) => v.membreId));
  /** Une note ou un rang se lit à côté du visage de qui l'a donné. */
  protected readonly chiffre = computed(() => ['notes', 'classement'].includes(this.sujet().mode));
  protected readonly monAvis = computed(() => this.option().avis.find((a) => a.moi) ?? null);
  protected readonly modifiable = computed(() => this.ouvert() && (this.foyer.droits().gerer || this.option().auteurId === this.foyer.moi()?.id));
}
