import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, dateEnClair, plageDeDates } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, FamilleTextePipe, GestesProjets, groupeDe, jourLocal, programmeDuProjet, texteDuCode, type PeriodeDuProgramme, type ProjetVue } from '../tampon';
import { FamilleCoche } from './famille-coche';
import { FamilleDelai } from './famille-delai';
import { FamilleReplis, Replis } from './famille-replis';
import { FamilleSection } from './famille-section';
import { FamilleTacheRapide } from './famille-tache-rapide';
import { FamilleTacheQui } from './famille-tache-qui';
import { FamilleTacheReperes } from './famille-tache-reperes';
import { FamilleVide } from './famille-vide';

/**
 * Le programme d'un projet, comme un carnet de route : les préparatifs, les jours du projet, la suite. Chaque jour montre ses tâches,
 * ses étapes, ses activités et ce qui se paie, avec ce qu'il reste à réserver et ce qu'il coûte d'après la base. Ce qui est
 * derrière nous arrive replié ; « À réserver » ne garde que ce qui n'est pas encore pris.
 */
@Component({
  selector: 'famille-projet-programme',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, FamilleTextePipe, FamilleCoche, FamilleDelai, FamilleReplis, FamilleSection, FamilleTacheRapide, FamilleTacheQui, FamilleTacheReperes, FamilleVide],
  templateUrl: './famille-projet-programme.html',
})
export class FamilleProjetProgramme {
  readonly vue = input.required<ProjetVue>();
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly ctx = inject(TamponContextePage);
  protected readonly registre = familleUrl('mouvements');
  protected readonly replis = new Replis();
  /** Le jour où l'on est en train d'ajouter quelque chose. */
  protected readonly ajout = signal('');
  private readonly gardees = this.ctx.q('garder');
  protected readonly aReserver = computed(() => this.gardees() === 'a-reserver');
  protected readonly ensemble = computed(() => groupeDe(this.vue().groupes, 'ensemble'));
  protected readonly peut = computed(() => { const d = this.vue(); return d.actif && (this.droits().gerer || (d.participe && this.droits().contribuer)); });
  protected readonly periodes = computed(() => programmeDuProjet(this.vue(), this.aReserver()));
  protected readonly cles = computed(() => this.periodes().map((p) => p.cle));
  protected get aujourdhui(): string { return jourLocal(); }
  protected readonly equipe = computed(() => ({ lots: this.vue().lots, participantIds: this.vue().projet.participantIds }));
  protected readonly jour = (j: string) => dateEnClair(j, 'complete', { majuscule: true });
  constructor() { this.replis.basculer('passe'); }

  protected nom({ cle }: PeriodeDuProgramme): string { return texteDuCode('periode', cle === 'avant' && !this.vue().projet.debut ? 'a_venir' : cle); }
  /** Les dates du projet, à côté de ses jours. */
  protected dates({ cle }: PeriodeDuProgramme): string { const { debut, fin } = this.vue().projet; return cle === 'pendant' && debut ? plageDeDates(debut, fin ?? debut, 'jourMoisAnnee') : ''; }
  protected garder(aReserver: boolean): void { void this.ctx.setQuery({ garder: aReserver ? 'a-reserver' : null }); }
  /** La décision d'où vient une étape choisie par vote, pour la relire. */
  protected sujetDe(optionId: string): string | undefined { return this.vue().sujets.find((s) => s.options.some((o) => o.id === optionId))?.id; }
}
