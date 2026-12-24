import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleFoyer, FamilleGestes, GestesDecisions, etatDuSujet, maVoix, reglesDuVote, type Nomme, type Option, type Sujet } from '../tampon';
import { FamilleDecision } from './famille-decision';
import { FamilleDelai } from './famille-delai';
import { FamilleMenu } from './famille-menu';
import { FamilleProposition } from './famille-proposition';
import { FamilleVise } from './famille-vise';
import { FamilleVisages } from './famille-visage';

/** Une question posée à la famille : sa règle, qui a répondu, les propositions côte à côte. Un clic suffit pour voter ; décidée, elle montre le résultat. */
@Component({
  selector: 'famille-sujet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, FamilleDecision, FamilleDelai, FamilleMenu, FamilleProposition, FamilleVise, FamilleVisages],
  templateUrl: './famille-sujet.html',
  host: { '[attr.id]': "'sujet-' + sujet().id" },
})
export class FamilleSujet {
  readonly sujet = input.required<Sujet>();
  readonly lots = input.required<readonly Nomme[]>();
  readonly participe = input.required<boolean>();
  readonly vise = input(false);
  protected readonly gestes = inject(GestesDecisions);
  protected readonly enCours = inject(FamilleGestes).enCours;
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly ouvert = computed(() => this.sujet().statut === 'ouvert');
  protected readonly enLice = computed(() => this.sujet().options.filter((o) => o.statut !== 'ecartee'));
  protected readonly ecartees = computed(() => this.sujet().options.filter((o) => o.statut === 'ecartee'));
  protected readonly pilote = computed(() => this.foyer.droits().gerer || this.sujet().auteurId === this.foyer.moi()?.id);
  protected readonly parle = computed(() => this.ouvert() && (this.participe() || this.foyer.droits().gerer));
  protected readonly votant = computed(() => this.ouvert() && this.participe() && !this.sujet().delaiPasse);
  protected readonly etat = computed(() => etatDuSujet(this.sujet(), this.participe(), this.foyer.droits().gerer));
  protected readonly regles = computed(() => reglesDuVote(this.sujet()));
  protected readonly maVoix = computed(() => maVoix(this.sujet(), this.participe(), this.foyer.moi(), this.foyer.droits().gerer));
  protected readonly attendus = computed(() => this.sujet().sansVote.map((m) => m.id));
  protected readonly ontVote = computed(() => { const attendus = new Set(this.attendus()); return this.foyer.membres().map((m) => m.id).filter((id) => !attendus.has(id) && this.sujet().options.some((o) => o.votes.some((v) => v.membreId === id))); });
  private readonly envoye = computed(() => [...this.sujet().monBulletin].sort((a, b) => a.valeur - b.valeur).map((c) => c.optionId));
  /** Mon classement en cours, de la préférée à la dernière : il part quand je l'envoie. Les autres votes partent au clic. */
  protected readonly ordre = linkedSignal<string, readonly string[]>({ source: () => this.envoye().join(), computation: () => this.envoye() });
  protected readonly aEnvoyer = computed(() => this.ordre().length > 0 && this.ordre().join() !== this.envoye().join());

  protected monVote(o: Option): number {
    if (this.sujet().mode === 'classement') return this.ordre().indexOf(o.id) + 1;
    return this.sujet().monBulletin.find((c) => c.optionId === o.id)?.valeur ?? 0;
  }
  protected seul(o: Option): boolean { return this.sujet().monBulletin.length === 1 && this.monVote(o) > 0; }
  /** Un choix remplace le précédent ; approuver ou noter ne touche que la proposition cliquée ; un classement se compose d'abord. */
  protected voter(o: Option, valeur: number): void {
    const s = this.sujet();
    if (s.mode === 'classement') { this.ordre.update((ids) => (valeur ? [...ids, o.id] : ids.filter((id) => id !== o.id))); return; }
    const autres = s.mode === 'unique' ? [] : s.monBulletin.filter((c) => c.optionId !== o.id);
    void this.gestes.voter(s, valeur ? [...autres, { optionId: o.id, valeur }] : autres);
  }
  protected envoyer(): void { void this.gestes.voter(this.sujet(), this.ordre().map((optionId, rang) => ({ optionId, valeur: rang + 1 }))); }
}
