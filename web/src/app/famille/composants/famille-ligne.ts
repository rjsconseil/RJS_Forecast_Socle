import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, SignedCentsPipe, dateEnClair, shortDate } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, GestesMouvements, jourLocal, type Mouvement } from '../tampon';
import { FamilleDelai } from './famille-delai';
import { FamilleMenu } from './famille-menu';
import { FamilleVisage } from './famille-visage';

const SIGNES: Record<string, string> = { recette: 'entree', depense: 'depense' };

/**
 * Un mouvement, partout la même ligne : son sens, son objet, qui paie, quand, combien, et le seul geste utile maintenant.
 * Le reste est dans « Autres actions ». `sans` tait ce que le titre du groupe dit déjà.
 */
@Component({
  selector: 'famille-ligne',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, SignedCentsPipe, FamilleDelai, FamilleMenu, FamilleVisage],
  host: { class: 'fam-ligne', '[attr.data-nature]': 'm().nature', '[attr.data-etat]': 'm().retard ? "retard" : m().etat' },
  templateUrl: './famille-ligne.html',
})
export class FamilleLigne {
  readonly m = input.required<Mouvement>();
  readonly gestes = input(false);
  readonly liens = input(true);
  /** La ligne est dans le registre : ouvrir sa fiche garde les filtres de la page. */
  readonly surPlace = input(false);
  readonly sans = input<string | null>(null);
  protected readonly actions = inject(GestesMouvements);
  private readonly foyer = inject(FamilleFoyer);
  protected readonly registre = familleUrl('mouvements');
  protected get aujourdhui(): string { return jourLocal(); }
  protected readonly signe = computed(() => SIGNES[this.m().nature] ?? 'cycle');
  protected readonly fait = computed(() => this.m().etat === 'regle');
  protected readonly revenu = computed(() => this.m().nature === 'recette');
  protected readonly qui = computed(() => { const m = this.m(); return this.revenu() ? { id: m.beneficiaireId, nom: m.beneficiaire } : { id: m.payeurId, nom: m.payeur }; });
  /** Dans le registre d'un cycle, l'année va de soi. */
  protected readonly jour = computed(() => { const jour = this.m().dateCompte; return this.surPlace() ? dateEnClair(jour, 'jourMois') : shortDate(jour); });
  protected readonly details = computed(() => {
    const m = this.m(), sans = this.sans();
    return [
      ['recette', 'depense'].includes(m.nature) ? null : this.foyer.libelle('familleNature', m.nature),
      sans === 'poste' ? null : m.posteNom,
      sans === 'projet' ? null : m.projetTitre, m.lotNom,
      m.source === 'cycle' ? null : this.foyer.libelle('familleSource', m.source),
      m.prive && sans !== 'prive' ? texteDuSite('libelle.famille.mouvement.prive') : null,
    ].filter(Boolean).join(' · ');
  });
  protected readonly peut = computed(() => this.gestes() && (this.foyer.droits().gerer || (this.m().prive && this.m().membreId === this.foyer.moi()?.id)));
}
