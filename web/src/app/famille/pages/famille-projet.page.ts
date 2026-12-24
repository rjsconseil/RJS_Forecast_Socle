import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { publishObjectLabel } from '../../plan/plan-context';
import { BpmPageContext } from '../../platform/page-context';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamillePriorite } from '../composants/famille-priorite';
import { FamilleProjetEntete } from '../composants/famille-projet-entete';
import { FamilleProjetFinances } from '../composants/famille-projet-finances';
import { FamilleProjetProgramme } from '../composants/famille-projet-programme';
import { FamilleStatuts } from '../composants/famille-statuts';
import { FamilleSujet } from '../composants/famille-sujet';
import { FamilleTacheCarte } from '../composants/famille-tache-carte';
import { FamilleTacheRapide } from '../composants/famille-tache-rapide';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, GestesDecisions, GestesMouvements, GestesProjets, relaisProjet, statutsDeTache, type ProjetVue } from '../tampon';

const ONGLETS = [
  { cle: 'taches', label: 'libelle.famille.page.taches' },
  { cle: 'finances', label: 'libelle.famille.projet.onglet-finances' },
  { cle: 'votes', label: 'libelle.famille.projet.onglet-votes' },
  { cle: 'programme', label: 'libelle.famille.projet.onglet-programme' },
] as const;

/** Un projet : son état en haut, puis ses tâches par statut, son argent, ses décisions et son programme. L'onglet vit dans l'adresse. */
@Component({
  selector: 'famille-projet-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleColonneBloc, FamilleLecture, FamillePriorite, FamilleProjetEntete, FamilleProjetFinances, FamilleProjetProgramme, FamilleStatuts, FamilleSujet, FamilleTacheCarte, FamilleTacheRapide],
  templateUrl: './famille-projet.page.html',
})
export class FamilleProjetPage {
  protected readonly relais = relaisProjet();
  protected readonly decisions = inject(GestesDecisions);
  protected readonly gestes = inject(GestesProjets);
  private readonly mouvements = inject(GestesMouvements);
  private readonly foyer = inject(FamilleFoyer);
  private readonly ctx = inject(BpmPageContext);
  protected readonly droits = this.foyer.droits;
  protected readonly onglets = ONGLETS;
  protected readonly onglet = computed(() => ONGLETS.find((o) => o.cle === this.ctx.query().get('onglet'))?.cle ?? 'taches');
  protected readonly vise = this.ctx.q('sujet');
  protected readonly possibles = computed(() => (this.relais.vue().donnees?.actif ? statutsDeTache : () => []));
  constructor() {
    publishObjectLabel(() => { const id = this.ctx.params().get('id'); return id ? familleProjetUrl(id) : null; }, () => this.relais.vue().donnees?.projet.titre);
  }
  protected ouvrir(onglet: string, sujet: string | null = null): void { void this.ctx.setQuery({ onglet: onglet === 'taches' ? null : onglet, sujet }); }
  /** Ajouter une tâche ou ouvrir un vote : les parents partout, les autres dans les projets où ils participent. */
  protected peutAgir(d: ProjetVue): boolean { return d.actif && (this.droits().gerer || (d.participe && this.droits().contribuer)); }
  protected depenser(d: ProjetVue, lotId = ''): void { void this.mouvements.saisir({ projetId: d.projet.id, lotId, source: d.projet.enveloppePatrimoineCents > d.projet.enveloppeCycleCents ? 'patrimoine' : 'cycle' }); }
}
