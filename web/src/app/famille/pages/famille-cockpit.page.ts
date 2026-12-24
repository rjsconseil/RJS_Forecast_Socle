import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleDelai } from '../composants/famille-delai';
import { FamilleDodos } from '../composants/famille-dodos';
import { FamilleEquipe } from '../composants/famille-equipe';
import { FamilleEtapes } from '../composants/famille-etapes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleEquilibre } from '../composants/famille-listes';
import { FamillePremiersPas } from '../composants/famille-premiers-pas';
import { FamillePriorite } from '../composants/famille-priorite';
import { FamilleReglements } from '../composants/famille-reglements';
import { FamilleSection } from '../composants/famille-section';
import { FamilleAide } from '../composants/famille-vide';
import { familleProjetUrl, familleUrl } from '../famille-parcours';
import { FamilleAccueil, FamilleFoyer, GestesMouvements, GestesProjets, nomDuCycle, reperesDuFoyer } from '../tampon';

const HUMEURS = {
  vide: { signe: '🌱', texte: 'libelle.famille.humeur.vide' },
  bien: { signe: '☀️', texte: 'libelle.famille.humeur.bien' },
  serre: { signe: '⛅', texte: 'libelle.famille.mois.a-surveiller' },
  rouge: { signe: '🌧️', texte: 'libelle.famille.humeur.rouge' },
} as const;

/** L'accueil : l'humeur du mois, ses étapes, ce qu'on attend de toi, ce qui reste à régler, les projets et qui fait quoi. */
@Component({
  selector: 'famille-cockpit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet, RouterLink, TextePipe, CentsPipe, ShortDatePipe, FamilleColonneBloc, FamilleAide, FamilleDelai, FamilleDodos, FamilleEquilibre, FamilleEquipe, FamilleEtapes, FamilleLecture, FamillePremiersPas,
    FamillePriorite, FamilleReglements, FamilleSection,
  ],
  templateUrl: './famille-cockpit.page.html',
})
export class FamilleCockpitPage {
  protected readonly relais = inject(FamilleAccueil).relais;
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly projets = inject(GestesProjets);
  protected readonly mouvements = inject(GestesMouvements);
  protected readonly url = familleUrl;
  protected readonly projetUrl = familleProjetUrl;
  protected readonly nom = nomDuCycle;
  protected readonly humeurs = HUMEURS;
  /** L'argent de poche de la personne, si le foyer en donne. */
  protected readonly poche = computed(() => this.relais.vue().donnees?.comptes.find((c) => c.membreId === this.foyer.moi()?.id && !!c.pocheCents) ?? null);
  /** Les chiffres clés, une fois que le foyer a de l'épargne ou des limites. */
  protected readonly reperes = computed(() => { const lu = this.relais.vue().donnees; return lu ? reperesDuFoyer(lu) : []; });
  /** Les premiers pas restent affichés tant qu'il en manque plus d'un. */
  protected readonly depart = computed(() => { const pas = this.relais.vue().donnees?.premiersPas ?? []; return pas.filter((p) => !p.fait).length > 1 ? pas : []; });
}
