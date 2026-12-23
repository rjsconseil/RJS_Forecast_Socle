import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ViewEncapsulation, computed, effect, inject, signal, type Type } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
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
import { FamilleCodePipe, FamilleFoyer, FamilleGestes, GestesMouvements, GestesProjets } from '../tampon';

/**
 * Le cadre de Budget Famille : les quatre rubriques, le titre et les onglets de la page, « Nouveau », puis l'écran.
 * Il lit le foyer une fois pour toutes les pages et porte la fenêtre des gestes. Sans foyer, il propose les premiers pas.
 */
@Component({
  selector: 'famille-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [NgComponentOutlet, RouterLink, TextePipe, FamilleCodePipe, ForecastStylesHost, FamilleAnnonce, FamilleBienvenue, FamilleDialogue, FamilleLecture],
  providers: [BpmPageContext],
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
  protected readonly mouvements = inject(GestesMouvements);
  private readonly projets = inject(GestesProjets);

  protected readonly rubriques = RUBRIQUES;
  protected readonly url = familleUrl;
  protected readonly slug = computed(() => String(this.donnees()['familleSlug'] ?? ''));
  protected readonly page = computed(() => pageDe(this.slug()));
  protected readonly rubrique = computed<FamilleRubrique>(() => rubriqueDe(this.slug()));
  protected readonly titre = computed(() => (this.slug().includes(':') ? this.noms.labelFor(this.adresse()) : null) ?? texteDuSite(this.page().label));
  protected readonly ecran = signal<Type<unknown> | null>(null);
  protected readonly menu = signal(false);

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
  protected nouveauProjet(): void { this.projets.creer((id) => void this.routeur.navigateByUrl(familleProjetUrl(id))); }
}
