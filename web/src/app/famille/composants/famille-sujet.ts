import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, FamilleFoyer, FamilleGestes, GestesDecisions, compteDAvis, type Nomme, type Option, type Sujet } from '../tampon';

const REACTIONS = ['👍', '❤️', '😂', '🤔'];

/** Une décision à prendre : les propositions comparées, les avis de chacun, le bulletin de vote et le résultat. */
@Component({
  selector: 'famille-sujet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, FamilleCodePipe],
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
  protected readonly reactions = REACTIONS;
  protected readonly compteDAvis = compteDAvis;
  protected readonly ouvert = computed(() => this.sujet().statut === 'ouvert');
  protected readonly enLice = computed(() => this.sujet().options.filter((o) => o.statut !== 'ecartee'));
  protected readonly ecartees = computed(() => this.sujet().options.filter((o) => o.statut === 'ecartee'));
  protected readonly pilote = computed(() => this.foyer.droits().gerer || this.sujet().auteurId === this.foyer.moi()?.id);
  /** Le bulletin en cours : repart du vote déjà exprimé, à chaque fois que le serveur en rend un autre. */
  protected readonly bulletin = linkedSignal<string, Readonly<Record<string, number>>>({
    source: () => JSON.stringify(this.sujet().monBulletin), computation: () => Object.fromEntries(this.sujet().monBulletin.map((c) => [c.optionId, c.valeur])),
  });
  protected readonly rangs = computed(() => this.enLice().map((_, i) => i + 1));
  protected readonly notes = [1, 2, 3, 4, 5];

  protected monAvis(o: Option): string | null { return o.avis.find((a) => a.moi)?.position ?? null; }
  protected peutModifier(o: Option): boolean { return this.ouvert() && (this.foyer.droits().gerer || o.auteurId === this.foyer.moi()?.id); }
  protected choisir(optionId: string, valeur: number): void {
    const seul = this.sujet().mode === 'unique';
    this.bulletin.update((b) => {
      const suite = { ...(seul ? {} : b) };
      if (valeur) suite[optionId] = valeur; else delete suite[optionId];
      return suite;
    });
  }
  protected voter(): void { void this.gestes.voter(this.sujet(), Object.entries(this.bulletin()).map(([optionId, valeur]) => ({ optionId, valeur }))); }
  protected peutVoter(): boolean { return Object.keys(this.bulletin()).length > 0; }
}
