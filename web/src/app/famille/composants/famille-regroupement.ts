import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { CentsPipe, PercentPipe, SignedCentsPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { FamilleFoyer, personnesDe, type GroupeDeLignes, type PosteAuChoix, type ProjetAuChoix } from '../tampon';
import { FamilleImagePoste } from './famille-image-poste';
import { FamilleJauge } from './famille-jauge';
import { FamilleLigne } from './famille-ligne';
import { FamilleEmbleme, FamilleVisage, FamilleVisages } from './famille-visage';

const LIGNES_PAR_PAGE = 20;
const CHIFFRES_DE_LA_VUE: Record<string, readonly string[]> = { entrees: ['recu', 'a-recevoir'], depenses: ['paye', 'a-payer', 'hors-cycle'], retards: ['en-retard'], a_payer: ['a-payer'] };
const SANS_NOM: Record<string, string> = { poste: 'libelle.famille.vide.sans-poste', personne: 'libelle.famille.vide.pot-commun', projet: 'libelle.famille.mouvement.hors-projet', prive: 'libelle.famille.mouvement.rien-que-pour-toi' };

/** Les mouvements d'un poste, d'une personne ou d'un projet : le total de la base sur une ligne, et le détail quand on l'ouvre. */
@Component({
  selector: 'famille-regroupement',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, PercentPipe, SignedCentsPipe, FamilleEmbleme, FamilleImagePoste, FamilleJauge, FamilleLigne, FamilleVisage, FamilleVisages],
  host: { class: 'fam-regroupement', '[class.is-ouvert]': 'ouvert()', '[attr.data-sens]': 'poste()?.sens' },
  templateUrl: './famille-regroupement.html',
})
export class FamilleRegroupement {
  readonly groupe = input.required<GroupeDeLignes>();
  readonly postes = input<readonly PosteAuChoix[]>([]);
  readonly projets = input<readonly ProjetAuChoix[]>([]);
  readonly gestes = input(false);
  /** La sorte de lignes choisie : tous, entrées, dépenses, retards ou à payer. */
  readonly vue = input('tous');
  readonly ouvert = input(false);
  /** Combien de lignes le groupe montre ; « Voir la suite » en demande vingt de plus. */
  readonly pages = input(1);
  readonly basculer = output<void>();
  readonly suite = output<void>();
  readonly expliquer = output<string>();
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly poste = computed(() => (this.groupe().axe === 'poste' ? this.postes().find((p) => p.id === this.groupe().cle) : undefined));
  protected readonly gabarit = computed(() => this.projets().find((p) => p.id === this.groupe().cle)?.gabarit);
  protected readonly nom = computed(() => { const g = this.groupe(); return g.libelle ?? texteDuSite(SANS_NOM[g.axe]); });
  /** Les personnes du groupe, pour leurs visages ; un groupe d'une personne n'a pas besoin de la redire. */
  protected readonly personnes = computed(() => (['personne', 'prive'].includes(this.groupe().axe) ? [] : personnesDe(this.groupe().lignes)));
  protected readonly montrees = computed(() => this.groupe().lignes.slice(0, this.pages() * LIGNES_PAR_PAGE));
  /** Les montants du groupe qui disent quelque chose, dans l'ordre où l'argent bouge ; seulement ceux des lignes montrées. */
  protected readonly chiffres = computed(() => {
    const c = this.groupe().chiffres, gardes = CHIFFRES_DE_LA_VUE[this.vue()];
    if (!c) return [];
    return [
      { cle: 'recu', label: 'libelle.quotidien.indicateurs.recu', cents: c.revenusRecusCents }, { cle: 'a-recevoir', label: 'libelle.famille.mouvement.a-recevoir', cents: c.aRecevoirCents },
      { cle: 'paye', label: 'libelle.famille.mouvement.paye-titre', cents: c.depensesRegleesCents }, { cle: 'a-payer', label: 'libelle.quotidien.gestion.a-payer', cents: c.aReglerCents },
      { cle: 'hors-cycle', label: 'libelle.famille.mouvement.par-l-epargne', cents: c.horsCycleCents }, { cle: 'internes', label: 'libelle.famille.mouvement.entre-nous', cents: c.internesCents },
      { cle: 'en-retard', label: 'libelle.site.calendar.en-retard', cents: this.vue() === 'retards' ? c.retardsCents : 0 },
    ].filter((x) => x.cents && (!gardes || gardes.includes(x.cle)));
  });
  /** Toutes ses dépenses sont là : le total du groupe, son plafond et son explication parlent bien de ces lignes. */
  protected readonly entier = computed(() => ['tous', 'depenses'].includes(this.vue()));
  protected readonly explicable = computed(() => this.entier() && this.poste()?.sens === 'depense' && !!this.groupe().chiffres);
  /** Le total à droite : ce que le poste ajoute ou retire au budget, ou ce que la personne ou le projet dépense. */
  protected readonly total = computed(() => {
    const c = this.groupe().chiffres;
    if (!c || !this.entier() || this.groupe().axe === 'prive') return null;
    return (this.groupe().axe === 'poste' ? c.soldeProjeteCents : c.depensesTotalCents) || null;
  });
}
