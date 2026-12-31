import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, dateEnClair } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleAccueil, FamilleFoyer, FamilleTextePipe, GestesMouvements, GestesProjets, jourLocal, type EvenementVue, type PeriodeTotalisee } from '../tampon';
import { FamilleDelai } from './famille-delai';
import { FamilleSection } from './famille-section';
import { FamilleEmbleme, FamilleVisage } from './famille-visage';

/** Le jour choisi dans le calendrier : ce qui s'y passe, de quoi le régler, le cocher ou y répondre, et ce qui vient ensuite. */
@Component({
  selector: 'famille-jour',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, FamilleTextePipe, FamilleDelai, FamilleEmbleme, FamilleSection, FamilleVisage],
  templateUrl: './famille-jour.html',
})
export class FamilleJour {
  readonly jour = input.required<string>();
  readonly evenements = input.required<readonly EvenementVue[]>();
  readonly total = input<PeriodeTotalisee | null>(null);
  readonly ensuite = input<readonly EvenementVue[]>([]);
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly mouvements = inject(GestesMouvements);
  protected readonly projets = inject(GestesProjets);
  private readonly attentes = inject(FamilleAccueil).relais;
  protected get aujourdhui(): string { return jourLocal(); }
  protected readonly titre = computed(() => dateEnClair(this.jour(), 'complete', { majuscule: true }));
  protected readonly jourMois = (jour: string): string => dateEnClair(jour, 'jourMois');
  /** Ce que la personne peut faire d'un événement : le régler, le cocher, ou répondre au vote qui l'attend. */
  protected geste(e: EvenementVue): 'regler' | 'cocher' | 'repondre' | null {
    const moi = this.foyer.moi()?.id, { gerer } = this.foyer.droits();
    if (e.fait) return null;
    if (e.genre === 'argent') return gerer || (e.prive && e.membreId === moi) ? 'regler' : null;
    if (e.genre === 'faire') return gerer || e.membreId === moi ? 'cocher' : null;
    return e.genre === 'votes' && this.attentes.vue().donnees?.attentes.some((a) => a.sujetId === e.cibleId) ? 'repondre' : null;
  }
  protected regler(e: EvenementVue): void {
    this.mouvements.regler({ id: e.id, nature: e.type, libelle: e.nom, montantCents: e.montantCents ?? 0, prive: e.prive, payeurId: e.payeurId, revision: e.revision }, this.aujourdhui);
  }
  protected cocher(e: EvenementVue): void { this.projets.avancerJalon({ id: e.cibleId, revision: e.revision ?? 0, statut: e.etat }, 'fait'); }
}
