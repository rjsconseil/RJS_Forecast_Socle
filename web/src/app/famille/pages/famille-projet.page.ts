import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { publishObjectLabel } from '../../plan/plan-context';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleProjetAction } from '../composants/famille-projet-action';
import { FamilleProjetEntete } from '../composants/famille-projet-entete';
import { FamilleProjetFinances } from '../composants/famille-projet-finances';
import { FamilleProjetPriorites } from '../composants/famille-projet-priorites';
import { FamilleProjetProgramme } from '../composants/famille-projet-programme';
import { FamilleSujets } from '../composants/famille-sujets';
import { FamilleTaches } from '../composants/famille-taches';
import { FamilleVide } from '../composants/famille-vide';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, FamilleGestes, GestesDecisions, GestesMouvements, GestesProjets, actionDuProjet, presse, relaisProjet, type AxeDeTaches, type ProjetDeLaTache, type ProjetVue, type VoteVu } from '../tampon';

const DU_PROJET = 'libelle.navigation.ecrans.taches-du-projet';

/** Un projet : son état en haut, puis ses tâches, son argent, ses votes et son programme. L'onglet et les filtres vivent dans l'adresse. */
@Component({
  selector: 'famille-projet-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, PercentPipe, FamilleColonneBloc, FamilleLecture, FamilleProjetAction, FamilleProjetEntete, FamilleProjetFinances, FamilleProjetPriorites, FamilleProjetProgramme, FamilleSujets, FamilleTaches, FamilleVide],
  templateUrl: './famille-projet.page.html',
})
export class FamilleProjetPage {
  protected readonly relais = relaisProjet();
  protected readonly decisions = inject(GestesDecisions);
  protected readonly gestes = inject(GestesProjets);
  private readonly mouvements = inject(GestesMouvements);
  private readonly foyer = inject(FamilleFoyer);
  private readonly telechargements = inject(FamilleGestes);
  private readonly ctx = inject(TamponContextePage);
  protected readonly droits = this.foyer.droits;
  protected readonly axes: readonly AxeDeTaches[] = ['statut', 'echeance', 'personne', 'lot'];
  protected readonly titres: Record<AxeDeTaches, string> = { statut: DU_PROJET, echeance: DU_PROJET, personne: DU_PROJET, lot: DU_PROJET, projet: DU_PROJET };
  /** Chaque onglet dit combien de choses y attendent ; le chiffre s'explique au survol. */
  protected readonly onglets = computed(() => {
    const d = this.relais.vue().donnees;
    const suivi = d?.projet.suivi, demandes = this.droits().gerer ? (d?.demandes.length ?? 0) : 0;
    return [
      { cle: 'taches', label: 'libelle.famille.page.taches', icone: 'taches', nombre: suivi?.ouvertes, ton: suivi?.enRetard ? 'danger' : null, detail: texteDuSite('libelle.famille.taches.reste', { nombre: suivi?.ouvertes ?? 0 }) },
      { cle: 'finances', label: 'libelle.famille.projet.onglet-finances', icone: 'budget', nombre: demandes, ton: 'attente', detail: texteDuSite('libelle.famille.projet.demandes', { nombre: demandes }) },
      { cle: 'votes', label: 'libelle.famille.projet.onglet-votes', icone: 'votes', nombre: d?.votes.ouverts.length, ton: d?.attendus.length ? 'attente' : null, detail: texteDuSite('libelle.famille.projet.votes-ouverts', { nombre: d?.votes.ouverts.length ?? 0 }) },
      { cle: 'programme', label: 'libelle.famille.projet.onglet-programme', icone: 'calendrier', nombre: suivi?.aReserver, ton: 'attente', detail: texteDuSite('libelle.famille.taches.a-reserver', { nombre: suivi?.aReserver ?? 0 }) },
    ];
  });
  protected readonly onglet = computed(() => this.onglets().find((o) => o.cle === this.ctx.query().get('onglet'))?.cle ?? 'taches');
  protected readonly vise = this.ctx.q('sujet');
  protected readonly votes = computed((): VoteVu[] => { const d = this.relais.vue().donnees; return d?.sujets.map((sujet) => ({ sujet, participe: d.participe, lots: d.lots })) ?? []; });
  protected readonly urgent = computed(() => { const p = this.relais.vue().donnees?.projet, a = p && actionDuProjet(p); return a && presse(a) ? a : null; });
  private readonly equipe = computed((): ProjetDeLaTache => { const d = this.relais.vue().donnees; return { lots: d?.lots ?? [], participantIds: d?.projet.participantIds ?? [] }; });
  protected readonly projetDe = () => this.equipe();
  constructor() {
    publishObjectLabel(() => { const id = this.ctx.params().get('id'); return id ? familleProjetUrl(id) : null; }, () => this.relais.vue().donnees?.projet.titre);
  }
  protected ouvrir(onglet: string): void { void this.ctx.setQuery({ onglet: onglet === 'taches' ? null : onglet, sujet: null, tache: null, echeance: null, garder: null }); }
  /** Ajouter une tâche ou ouvrir un vote : les parents partout, les autres dans les projets où ils participent. */
  protected peutAgir(d: ProjetVue): boolean { return d.actif && (this.droits().gerer || (d.participe && this.droits().contribuer)); }
  protected depenser(d: ProjetVue, lotId = ''): void { void this.mouvements.saisir({ projetId: d.projet.id, lotId, source: (d.projet.enveloppePatrimoineCents ?? 0) > (d.projet.enveloppeCycleCents ?? 0) ? 'patrimoine' : 'cycle' }); }
  protected exporterDossier(id: string): void { void this.telechargements.telecharger('CHUB.FAMILLE.PROJETS.EXPORTER_MARKDOWN', { id }); }
}
