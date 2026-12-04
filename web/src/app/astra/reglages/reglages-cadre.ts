import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { ReglagesCadre } from './reglages-rail';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { CATEGORIES_REGLAGES, categorieDe, REGLAGE_DU_SITE_URL, REGLAGES_LABEL, REGLAGES_PAGES, REGLAGES_ROLE, reglagesUrl, type PageReglages, type PageReglagesSlug } from '../../platform/reglage-du-site';
import { ReglagesCalculsPage } from './calculs.page';
import { ReglagesFormatsPage } from './formats.page';
import { ReglagesParametresPage } from './parametres.page';
import { ReglagesHistoriquePage } from './historique.page';
import { ReglagesVocabulairePage } from './vocabulaire.page';
import { ReglagesDroitsPage } from './droits.page';
import { ReglagesTextesPage } from './textes.page';
import { DroitsReglagesService } from '../../core/droits-reglages';
import { TextePipe } from '../../core/textes';

/**
 * Section technique « Réglages » : le cadre commun de ses pages, au format des pages du site (comme Projets de la vie).
 * - le bandeau de section (identité, rôle, parcours des pages) ;
 * - la barre de titre (titre et phrase de la page, « Site entier », accès aux outils), puis les onglets des pages ;
 * - le corps : l'écran de la page (bande de chiffres puis contenu) et la colonne d'outils à droite, dont les modules
 *   Priorité, Autres actions et Affiner viennent de la page, « Aller vers » du cadre.
 * La teinte est le gris du Réglage du site ; l'ancienne page reste servie en secours (lien dans « Aller vers »).
 */
@Component({
  selector: 'astra-reglages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, NgTemplateOutlet, ReglagesCalculsPage, ReglagesFormatsPage, ReglagesParametresPage, ReglagesVocabulairePage, ReglagesHistoriquePage, ReglagesDroitsPage, ReglagesTextesPage],
  providers: [ReglagesCadre],
  host: { 'data-part': 'reglages', 'data-titled': 'true' },
  template: `
    @let p = page();
    <div class="astra-part-band">
      <a class="astra-part-id" [routerLink]="home()">
        <span class="astra-part-mark" data-astra-icon="reglages" aria-hidden="true"></span>
        <span><b>{{ label }}</b><small>{{ role }}</small></span>
      </a>
      <ol class="astra-part-steps" [attr.aria-label]="'Parcours de ' + label">
        @for (page of visibles(); track page.slug; let i = $index) {
          <li [class.is-current]="page.slug === p.slug" [class.is-before]="i < index()">
            <a [routerLink]="url(page.slug)" [attr.aria-current]="page.slug === p.slug ? 'step' : null" [attr.title]="page.label"
              ><span class="astra-step-dot" aria-hidden="true"></span><span class="astra-step-label">{{ page.label }}</span></a>
          </li>
        }
      </ol>
    </div>

    <header class="astra-titlebar" role="toolbar" [attr.aria-label]="'Outils de ' + label">
      <div class="astra-titlebar-head">
        <div class="astra-titlebar-title"><h1>{{ p.label }}</h1><p>{{ p.lead }}</p></div>
        <div class="astra-tools">
          <span class="astra-reglage-mark"><span data-astra-icon="reglages" aria-hidden="true"></span>{{ 'libelle.astra.reglages-cadre.site-entier' | texte }}</span>
          <button type="button" class="astra-tools-jump" (click)="showTools()" aria-controls="astra-workspace-tools" [attr.aria-label]="'libelle.astra.reglages-cadre.filtres-et-outils-de-la-page' | texte" [title]="'libelle.astra.reglages-cadre.filtres-et-outils-de-la-page' | texte">
            <span data-astra-icon="reglages" aria-hidden="true"></span><span>{{ 'libelle.astra.reglages-cadre.outils' | texte }}</span>
          </button>
        </div>
      </div>
      <nav class="astra-tabs" [attr.aria-label]="'Pages de ' + label">
        <a class="astra-tab-step" [class.is-off]="!prev()" [routerLink]="prev() ? url(prev()!.slug) : null"
           [attr.aria-label]="prev() ? 'Page précédente : ' + prev()!.label : null" [attr.aria-disabled]="!prev() || null" [attr.title]="prev()?.label ?? null"><span data-astra-icon="precedent" aria-hidden="true"></span></a>
        @for (page of visibles(); track page.slug; let i = $index) {
          @if (nouvelleCategorie(i)) { <span class="astra-tabs-categorie" role="separator" [attr.aria-label]="categories[categorieDe(page)]">{{ categories[categorieDe(page)] }}</span> }
          <a [routerLink]="url(page.slug)" [class.is-current]="page.slug === p.slug" [attr.aria-current]="page.slug === p.slug ? 'page' : null"
            ><span [attr.data-astra-icon]="page.slug" aria-hidden="true"></span>{{ page.label }}</a>
        }
        <a class="astra-tab-step" [class.is-off]="!next()" [routerLink]="next() ? url(next()!.slug) : null"
           [attr.aria-label]="next() ? 'Page suivante : ' + next()!.label : null" [attr.aria-disabled]="!next() || null" [attr.title]="next()?.label ?? null"><span data-astra-icon="suivant" aria-hidden="true"></span></a>
      </nav>
    </header>

    <div class="astra-body">
      <div class="astra-screen">
        @if (lectureSeule()) {
          <p class="astra-reglages-lecture-note" role="note">{{ 'libelle.astra.reglages-cadre.lecture-seule-tu-peux-voir-ces-reglages' | texte }}</p>
        }
        <fieldset class="astra-reglages-lecture" [disabled]="lectureSeule()">
          <legend class="astra-visually-hidden">{{ p.label }}</legend>
          @switch (p.slug) {
            @case ('calculs') { <astra-reglages-calculs /> }
            @case ('formats') { <astra-reglages-formats /> }
            @case ('parametres') { <astra-reglages-parametres /> }
            @case ('vocabulaire') { <astra-reglages-vocabulaire /> }
            @case ('historique') { <astra-reglages-historique /> }
            @case ('droits') { <astra-reglages-droits /> }
            @case ('textes') { <astra-reglages-textes /> }
          }
        </fieldset>
      </div>
      <aside #toolsRail id="astra-workspace-tools" class="astra-rail" tabindex="-1" [attr.aria-label]="'libelle.astra.reglages-cadre.outils-de-la-page-et-liens-utiles' | texte">
        @if (cadre.rail(); as rail) { <fieldset class="astra-reglages-lecture" [disabled]="lectureSeule()"><legend class="astra-visually-hidden">{{ 'libelle.astra.reglages-cadre.outils-de-la-page' | texte }}</legend><ng-container *ngTemplateOutlet="rail" /></fieldset> }
        <nav class="astra-mod" data-mod="go" [attr.aria-label]="'libelle.astra.reglages-cadre.aller-vers' | texte">
          <h2 class="astra-rail-title">{{ 'libelle.astra.reglages-cadre.aller-vers' | texte }}</h2>
          <ul class="astra-rail-links">
            <li><a routerLink="/navigation">{{ 'libelle.astra.reglages-cadre.navigation-du-site' | texte }}</a><small>{{ 'libelle.astra.reglages-cadre.presentation-du-menu-et-libelles-des-pag' | texte }}</small></li>
            <li><a routerLink="/admin">{{ 'libelle.astra.reglages-cadre.administration-du-socle' | texte }}</a><small>{{ 'libelle.astra.reglages-cadre.modules-journal-des-ecritures-et-erreurs' | texte }}</small></li>
            <li><a [routerLink]="ancienne">{{ 'libelle.astra.reglages-cadre.ancienne-page-reglage-du-site' | texte }}</a><small>{{ 'libelle.astra.reglages-cadre.gardee-en-secours-telle-quavant-la-secti' | texte }}</small></li>
          </ul>
        </nav>
      </aside>
    </div>
  `,
})
export class ReglagesPage {
  protected readonly cadre = inject(ReglagesCadre);
  private readonly data = toSignal(inject(ActivatedRoute).data, { initialValue: {} as Record<string, unknown> });
  protected readonly label = REGLAGES_LABEL;
  protected readonly role = REGLAGES_ROLE;
  private readonly droits = inject(DroitsReglagesService);
  /** Les pages que le compte peut voir (bandeau, onglets, précédente et suivante). */
  protected readonly visibles = this.droits.pagesVisibles;
  protected readonly home = computed(() => reglagesUrl(this.visibles()[0]?.slug ?? 'calculs'));
  protected readonly ancienne = REGLAGE_DU_SITE_URL;
  protected readonly url = reglagesUrl;
  protected readonly categories = CATEGORIES_REGLAGES;
  protected readonly categorieDe = categorieDe;
  /** Vrai devant la première page d'une catégorie autre que le pilotage (les fonctionnalités transverses). */
  protected nouvelleCategorie(i: number): boolean {
    const pages = this.visibles();
    return categorieDe(pages[i]) !== 'pilotage' && (i === 0 || categorieDe(pages[i - 1]) !== categorieDe(pages[i]));
  }
  protected readonly page = computed(() => REGLAGES_PAGES.find((p) => p.slug === (this.data()['reglage'] as PageReglagesSlug)) ?? REGLAGES_PAGES[0]);
  protected readonly index = computed(() => this.visibles().indexOf(this.page()));
  protected readonly prev = computed<PageReglages | null>(() => (this.index() > 0 ? this.visibles()[this.index() - 1] : null));
  protected readonly next = computed<PageReglages | null>(() => (this.index() >= 0 ? this.visibles()[this.index() + 1] ?? null : null));
  /** Droit « voir » : la page se lit, ses commandes (saisies, boutons) sont désactivées. */
  protected readonly lectureSeule = computed(() => this.droits.niveau(this.page().slug) === 'voir');
  private readonly toolsRail = viewChild.required<ElementRef<HTMLElement>>('toolsRail');

  protected showTools(): void {
    const rail = this.toolsRail().nativeElement;
    rail.scrollIntoView({ block: 'start' });
    rail.focus({ preventScroll: true });
  }
}
