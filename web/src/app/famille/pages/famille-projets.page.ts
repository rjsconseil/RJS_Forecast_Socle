import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { PercentPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamillePriorite } from '../composants/famille-priorite';
import { FamilleProjetAction } from '../composants/famille-projet-action';
import { FamilleProjetCarte } from '../composants/famille-projet-carte';
import { FamilleProjetsResume } from '../composants/famille-projets-resume';
import { FamilleSection } from '../composants/famille-section';
import { FamilleStatuts } from '../composants/famille-statuts';
import { FamilleVide } from '../composants/famille-vide';
import { FamilleVoirPour } from '../composants/famille-visage';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, GestesDecisions, GestesProjets, relaisProjets, type Projet } from '../tampon';

const QUAND = [
  { cle: '', label: 'libelle.famille.projets.quand-tous' },
  { cle: 'proche', label: 'libelle.famille.projets.quand-proche' },
  { cle: 'loin', label: 'libelle.famille.projets.quand-loin' },
  { cle: 'sans_date', label: 'libelle.famille.programme.sans-date' },
] as const;

/** Les projets du foyer : où ils en sont, ce qui attend chacun, puis les cartes rangées par statut ou en grand. */
@Component({
  selector: 'famille-projets-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, PercentPipe, FamilleColonneBloc, FamilleLecture, FamillePriorite, FamilleProjetAction, FamilleProjetCarte, FamilleProjetsResume, FamilleSection, FamilleStatuts, FamilleVide, FamilleVoirPour],
  templateUrl: './famille-projets.page.html',
})
export class FamilleProjetsPage {
  protected readonly p = relaisProjets();
  protected readonly gestes = inject(GestesProjets);
  protected readonly decisions = inject(GestesDecisions);
  private readonly foyer = inject(FamilleFoyer);
  private readonly ctx = inject(TamponContextePage);
  private readonly routeur = inject(Router);
  protected readonly droits = this.foyer.droits;
  protected readonly quand = QUAND;
  protected readonly compteurs = computed(() => (this.p.vue()?.parStatut ?? []).filter((s) => s.nombre || s.cle !== 'abandonne').map((s) => ({ ...s, libelle: this.foyer.libelle('familleStatutProjet', s.cle) })));
  protected readonly titre = computed(() => (this.p.statut() ? this.foyer.libelle('familleStatutProjet', this.p.statut()) : texteDuSite(this.p.enCartes() ? 'libelle.famille.projets.en-vie' : 'libelle.projets.liste.projets-par-statut')));
  /** Le serveur dit où un projet peut aller ; seuls les parents le déplacent. */
  protected readonly possibles = (p: Projet): readonly string[] => (this.droits().gerer ? p.statutsPossibles : []);
  protected creer(): void { this.gestes.creer((id) => void this.routeur.navigateByUrl(familleProjetUrl(id))); }
  protected filtrer(choix: Record<string, string | null>): void { void this.ctx.setQuery(Object.fromEntries(Object.entries(choix).map(([cle, valeur]) => [cle, valeur || null]))); }
  protected effacer(): void { void this.ctx.setQuery({ statut: null, membre: null, quand: null }); }
}
