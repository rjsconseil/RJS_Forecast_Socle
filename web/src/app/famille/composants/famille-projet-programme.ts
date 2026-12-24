import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, dateEnClair } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, FamilleTextePipe, GestesProjets, groupeDe, programmeDuProjet, type ProjetVue } from '../tampon';
import { FamilleCoche } from './famille-coche';
import { FamilleDelai } from './famille-delai';
import { FamilleReplis, Replis } from './famille-replis';
import { FamilleSection } from './famille-section';
import { FamilleTacheRapide } from './famille-tache-rapide';
import { FamilleTacheReperes } from './famille-tache-reperes';
import { FamilleVide } from './famille-vide';
import { FamilleVisage } from './famille-visage';

/**
 * Le programme d'un projet, jour par jour : les tâches, les étapes, les activités et ce qui se paie ce jour-là. Chaque jour dit ce
 * qu'il reste à réserver et ce qu'il coûte, d'après la base. « À réserver » ne garde que ce qui n'est pas encore pris.
 */
@Component({
  selector: 'famille-projet-programme',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, FamilleTextePipe, FamilleCoche, FamilleDelai, FamilleReplis, FamilleSection, FamilleTacheRapide, FamilleTacheReperes, FamilleVide, FamilleVisage],
  templateUrl: './famille-projet-programme.html',
})
export class FamilleProjetProgramme {
  readonly vue = input.required<ProjetVue>();
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly ctx = inject(BpmPageContext);
  protected readonly registre = familleUrl('mouvements');
  protected readonly replis = new Replis();
  private readonly gardees = this.ctx.q('garder');
  protected readonly aReserver = computed(() => this.gardees() === 'a-reserver');
  protected readonly ensemble = computed(() => groupeDe(this.vue().groupes, 'ensemble'));
  protected readonly peut = computed(() => { const d = this.vue(); return d.actif && (this.droits().gerer || (d.participe && this.droits().contribuer)); });
  protected readonly jours = computed(() => programmeDuProjet(this.vue(), this.aReserver()));
  protected readonly cles = computed(() => this.jours().map((j) => j.cle));
  protected readonly jour = (j: string) => dateEnClair(j, 'complete', { majuscule: true });
  protected garder(aReserver: boolean): void { void this.ctx.setQuery({ garder: aReserver ? 'a-reserver' : null }); }
  /** La décision d'où vient une étape choisie par vote, pour la relire. */
  protected sujetDe(optionId: string): string | undefined { return this.vue().sujets.find((s) => s.options.some((o) => o.id === optionId))?.id; }
}
