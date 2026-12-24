import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, ViewEncapsulation, computed, effect, inject, signal, type Type } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CentsPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import { PageObjectLabels, injectCurrentUrl } from '../../plan/plan-context';
import { BpmPageContext } from '../../platform/page-context';
import { ForecastStylesHost } from '../../presentation/forecast-styles';
import { FamilleAnnonce } from '../composants/famille-annonce';
import { FamilleBienvenue } from '../composants/famille-bienvenue';
import { FamilleDialogue } from '../composants/famille-dialogue';
import { FamilleLecture } from '../composants/famille-lecture';
import { RUBRIQUES, familleProjetUrl, familleUrl, pageDe, rubriqueDe } from '../famille-parcours';
import type { FamilleEcran, FamilleRubrique } from '../famille-types';
import { FamilleAccueil, FamilleCodePipe, FamilleFoyer, FamilleGestes, FamilleTextePipe, GestesDecisions, GestesMouvements, GestesProjets, moisDuCycle, nomDuCycle } from '../tampon';
import { FamilleColonne } from './famille-colonne';

/** Une création proposée par « Nouveau » et par la colonne de droite. */
interface Creation { cle: string; label: string; icone: string; partie: FamilleRubrique['partie']; faire: () => void }

/**
 * Le cadre de Budget Famille : les quatre rubriques, le titre et les onglets de la page, « Nouveau », l'écran, puis la
 * colonne de droite (priorité, actions, filtres, créations, liens vers les autres rubriques).
 * Il lit le foyer une fois pour toutes les pages et porte la fenêtre des gestes. Sans foyer, il propose les premiers pas.
 */
@Component({
  selector: 'famille-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [NgComponentOutlet, NgTemplateOutlet, RouterLink, CentsPipe, TextePipe, FamilleCodePipe, FamilleTextePipe, ForecastStylesHost, FamilleAnnonce, FamilleBienvenue, FamilleDialogue, FamilleLecture],
  providers: [BpmPageContext, FamilleAccueil],
  styleUrls: ['./famille-cadre.scss', './famille-pages.scss', './famille-projets.scss'],
  host: { 'data-interface-frame': '', '(document:click)': 'menu.set(false)', '(document:keydown.escape)': 'menu.set(false)' },
  templateUrl: './famille-cadre.html',
})
export class FamilleCadre {
  private readonly route = inject(ActivatedRoute);
  private readonly routeur = inject(Router);
  private readonly noms = inject(PageObjectLabels);
  private readonly adresse = injectCurrentUrl();
  private readonly donnees = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly gestes = inject(FamilleGestes);
  protected readonly accueil = inject(FamilleAccueil);
  protected readonly colonne = inject(FamilleColonne);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly mouvements = inject(GestesMouvements);
  private readonly decisions = inject(GestesDecisions);
  private readonly projets = inject(GestesProjets);

  protected readonly rubriques = RUBRIQUES;
  protected readonly url = familleUrl;
  protected readonly nom = nomDuCycle;
  protected readonly mois = moisDuCycle;
  protected readonly slug = computed(() => String(this.donnees()['familleSlug'] ?? ''));
  protected readonly page = computed(() => pageDe(this.slug()));
  protected readonly rubrique = computed<FamilleRubrique>(() => rubriqueDe(this.slug()));
  protected readonly titre = computed(() => (this.slug().includes(':') ? this.noms.labelFor(this.adresse()) : null) ?? texteDuSite(this.page().label));
  protected readonly ecran = signal<Type<unknown> | null>(null);
  protected readonly menu = signal(false);
  /** Ce que la personne peut créer, selon ses droits ; la dépense d'abord, c'est la saisie de tous les jours. */
  protected readonly creations = computed<Creation[]>(() => {
    const { gerer, contribuer } = this.foyer.droits();
    const creations: (Creation & { ouverte: boolean })[] = [
      { cle: 'depense', label: 'libelle.famille.nouveau.depense', icone: 'depense', partie: 'budget', ouverte: gerer || (contribuer && !!this.foyer.foyer()?.argentDePoche), faire: () => void this.mouvements.saisir() },
      { cle: 'revenu', label: 'libelle.famille.nouveau.revenu', icone: 'entree', partie: 'quotidien', ouverte: gerer, faire: () => void this.mouvements.saisir({ nature: 'recette' }) },
      { cle: 'versement', label: 'libelle.famille.nouveau.versement', icone: 'membres', partie: 'patrimoine', ouverte: gerer, faire: () => void this.mouvements.saisir({ nature: 'versement', payeurId: this.foyer.moi()?.id ?? '' }) },
      { cle: 'projet', label: 'libelle.commun.projet', icone: 'projets', partie: 'projets', ouverte: gerer, faire: () => this.nouveauProjet() },
      { cle: 'tache', label: 'libelle.famille.evenement.tache', icone: 'taches', partie: 'projets', ouverte: gerer || contribuer, faire: () => void this.projets.ajouterTache() },
      { cle: 'vote', label: 'libelle.famille.nouveau.vote', icone: 'votes', partie: 'projets', ouverte: gerer || contribuer, faire: () => void this.decisions.ouvrirVote() },
    ];
    return creations.filter((c) => c.ouverte);
  });

  constructor() {
    inject(DestroyRef).onDestroy(this.foyer.suivre());
    effect((nettoyer) => {
      const charger = this.donnees()['familleEcran'] as FamilleEcran | undefined;
      let actif = true;
      nettoyer(() => { actif = false; });
      void charger?.().then((type) => { if (actif) this.ecran.set(type); });
    });
  }

  protected estOuverte(slug: string): boolean { return slug === this.slug() || (!!slug && this.slug().startsWith(slug + '/')); }
  /** Sur un écran étroit, la colonne de droite passe sous la page : ce bouton y mène. */
  protected montrerColonne(): void {
    const colonne = this.element.nativeElement.querySelector<HTMLElement>('#astra-workspace-tools');
    colonne?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    colonne?.focus({ preventScroll: true });
  }
  private nouveauProjet(): void { this.projets.creer((id) => void this.routeur.navigateByUrl(familleProjetUrl(id))); }
}
