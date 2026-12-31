import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { SignedCentsPipe, dateEnClair } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { jourLocal, joursAvant, type GroupeDeLignes, type PosteAuChoix, type ProjetAuChoix } from '../tampon';
import { FamilleLigne } from './famille-ligne';
import { FamilleRegroupement } from './famille-regroupement';
import { Replis } from './famille-replis';

const LIGNES_PAR_PAGE = 20;
const JOURS_PROCHES: Record<string, string> = { '-1': 'libelle.famille.mouvement.hier', '0': 'libelle.commun.aujourdhui', '1': 'libelle.famille.mouvement.demain' };

/** Le registre d'un cycle, réuni par jour, poste, personne ou projet. Les jours se lisent d'affilée ; les autres groupes se replient. */
@Component({
  selector: 'famille-registre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SignedCentsPipe, FamilleLigne, FamilleRegroupement],
  template: `
    @if (parJour()) {
      @for (s of sections(); track s.cle) {
        @if (sections().length > 1) { <h3 class="fam-registre-temps">{{ s.titre | texte }}</h3> }
        @for (g of s.groupes; track g.id) {
          <div class="fam-registre-jour">
            @let jour = dateDe(g.cle!);
            <h4 [attr.title]="jour.complete"><b>{{ jour.court }}</b><span>{{ jour.nom }}</span>@if (g.nombre > 1 && g.chiffres) { <small>{{ g.chiffres.soldeProjeteCents | signedCents }}</small> }</h4>
            <ul class="fam-lignes" [class.a-gestes]="gestes()">@for (m of g.lignes; track m.id) { <li><famille-ligne [m]="m" [gestes]="gestes()" [surPlace]="true" sans="date" /></li> }</ul>
          </div>
        }
      }
      @for (g of prives(); track g.id) { <famille-regroupement class="fam-registre-prive" [groupe]="g" [gestes]="gestes()" [ouvert]="replis().estOuvert(g.id)" [pages]="pagesDe()[g.id] ?? 1" (basculer)="replis().basculer(g.id)" (suite)="avancer(g.id)" /> }
      @if (reste()) { <button type="button" class="btn btn-secondary fam-registre-suite" (click)="pages.set(pages() + 1)">{{ 'libelle.famille.mouvement.voir-la-suite' | texte }}</button> }
    } @else {
      @for (g of groupes(); track g.id) {
        <famille-regroupement [groupe]="g" [postes]="postes()" [projets]="projets()" [vue]="vue()" [gestes]="gestes()" [ouvert]="replis().estOuvert(g.id)" [pages]="pagesDe()[g.id] ?? 1" (basculer)="replis().basculer(g.id)" (suite)="avancer(g.id)" (expliquer)="expliquer.emit($event)" />
      }
    }
  `,
})
export class FamilleRegistre {
  readonly groupes = input.required<readonly GroupeDeLignes[]>();
  readonly postes = input<readonly PosteAuChoix[]>([]);
  readonly projets = input<readonly ProjetAuChoix[]>([]);
  readonly gestes = input(false);
  readonly vue = input('tous');
  /** Les groupes ouverts appartiennent à la page, pour que « Tout déplier » agisse sur eux. */
  readonly replis = input.required<Replis>();
  readonly expliquer = output<string>();
  private get aujourdhui(): string { return jourLocal(); }
  protected readonly parJour = computed(() => this.groupes().some((g) => g.axe === 'date'));
  /** Combien de pages de vingt lignes : pour les jours pris ensemble, et pour chaque groupe. Changer de liste revient à la première. */
  protected readonly pages = linkedSignal<string, number>({ source: () => this.groupes().map((g) => g.id).join(), computation: () => 1 });
  protected readonly pagesDe = linkedSignal<string, Record<string, number>>({ source: () => this.groupes().map((g) => g.id).join(), computation: () => ({}) });

  /** Les jours montrés : des jours entiers, jusqu'à la page demandée ; le groupe privé, lui, est toujours là. */
  private readonly jours = computed(() => {
    let lues = 0;
    return this.groupes().filter((g) => g.axe === 'date').filter((g) => { const montre = lues < this.pages() * LIGNES_PAR_PAGE; lues += g.nombre; return montre; });
  });
  protected readonly prives = computed(() => this.groupes().filter((g) => g.axe === 'prive'));
  protected readonly reste = computed(() => this.jours().length < this.groupes().filter((g) => g.axe === 'date').length);
  protected readonly sections = computed(() => [
    { cle: 'a-venir', titre: 'libelle.famille.mouvement.a-venir', groupes: this.jours().filter((g) => (g.cle ?? '') >= this.aujourdhui) },
    { cle: 'passes', titre: 'libelle.famille.mouvement.deja-passes', groupes: this.jours().filter((g) => (g.cle ?? '') < this.aujourdhui) },
  ].filter((s) => s.groupes.length));

  protected avancer(id: string): void { this.pagesDe.update((p) => ({ ...p, [id]: (p[id] ?? 1) + 1 })); }
  /** « 24 déc. », puis « Aujourd'hui », « Demain », « Hier » ou le jour de la semaine. */
  protected dateDe(jour: string): { court: string; nom: string; complete: string } {
    const complete = dateEnClair(jour, 'complete');
    const proche = JOURS_PROCHES[String(joursAvant(jour))];
    return { court: dateEnClair(jour, 'jourMois'), nom: proche ? texteDuSite(proche) : complete.split(' ')[0], complete };
  }
}
