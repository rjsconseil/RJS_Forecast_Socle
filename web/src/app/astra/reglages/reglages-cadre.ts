import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { ReglagesCadre } from './reglages-rail';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { REGLAGE_DU_SITE_URL, REGLAGES_LABEL, REGLAGES_PAGES, REGLAGES_ROLE, reglagesUrl, type PageReglages, type PageReglagesSlug } from '../../platform/reglage-du-site';
import { ReglagesCalculsPage } from './calculs.page';
import { ReglagesFormatsPage } from './formats.page';
import { ReglagesParametresPage } from './parametres.page';
import { ReglagesHistoriquePage } from './historique.page';
import { ReglagesVocabulairePage } from './vocabulaire.page';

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
  imports: [RouterLink, NgTemplateOutlet, ReglagesCalculsPage, ReglagesFormatsPage, ReglagesParametresPage, ReglagesVocabulairePage, ReglagesHistoriquePage],
  providers: [ReglagesCadre],
  host: { 'data-part': 'reglages', 'data-titled': 'true' },
  template: `
    @let p = page();
    <div class="astra-part-band">
      <a class="astra-part-id" [routerLink]="home">
        <span class="astra-part-mark" data-astra-icon="reglages" aria-hidden="true"></span>
        <span><b>{{ label }}</b><small>{{ role }}</small></span>
      </a>
      <ol class="astra-part-steps" [attr.aria-label]="'Parcours de ' + label">
        @for (page of pages; track page.slug; let i = $index) {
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
          <span class="astra-reglage-mark"><span data-astra-icon="reglages" aria-hidden="true"></span>Site entier</span>
          <button type="button" class="astra-tools-jump" (click)="showTools()" aria-controls="astra-workspace-tools" aria-label="Filtres et outils de la page" title="Filtres et outils de la page">
            <span data-astra-icon="reglages" aria-hidden="true"></span><span>Outils</span>
          </button>
        </div>
      </div>
      <nav class="astra-tabs" [attr.aria-label]="'Pages de ' + label">
        <a class="astra-tab-step" [class.is-off]="!prev()" [routerLink]="prev() ? url(prev()!.slug) : null"
           [attr.aria-label]="prev() ? 'Page précédente : ' + prev()!.label : null" [attr.aria-disabled]="!prev() || null" [attr.title]="prev()?.label ?? null"><span data-astra-icon="precedent" aria-hidden="true"></span></a>
        @for (page of pages; track page.slug) {
          <a [routerLink]="url(page.slug)" [class.is-current]="page.slug === p.slug" [attr.aria-current]="page.slug === p.slug ? 'page' : null"
            ><span [attr.data-astra-icon]="page.slug" aria-hidden="true"></span>{{ page.label }}</a>
        }
        <a class="astra-tab-step" [class.is-off]="!next()" [routerLink]="next() ? url(next()!.slug) : null"
           [attr.aria-label]="next() ? 'Page suivante : ' + next()!.label : null" [attr.aria-disabled]="!next() || null" [attr.title]="next()?.label ?? null"><span data-astra-icon="suivant" aria-hidden="true"></span></a>
      </nav>
    </header>

    <div class="astra-body">
      <div class="astra-screen">
        @switch (p.slug) {
          @case ('calculs') { <astra-reglages-calculs /> }
          @case ('formats') { <astra-reglages-formats /> }
          @case ('parametres') { <astra-reglages-parametres /> }
          @case ('vocabulaire') { <astra-reglages-vocabulaire /> }
          @case ('historique') { <astra-reglages-historique /> }
        }
      </div>
      <aside #toolsRail id="astra-workspace-tools" class="astra-rail" tabindex="-1" aria-label="Outils de la page et liens utiles">
        @if (cadre.rail(); as rail) { <ng-container *ngTemplateOutlet="rail" /> }
        <nav class="astra-mod" data-mod="go" aria-label="Aller vers">
          <h2 class="astra-rail-title">Aller vers</h2>
          <ul class="astra-rail-links">
            <li><a routerLink="/navigation">Navigation du site</a><small>Présentation du menu et libellés des pages.</small></li>
            <li><a routerLink="/admin">Administration du socle</a><small>Modules, journal des écritures et erreurs.</small></li>
            <li><a [routerLink]="ancienne">Ancienne page Réglage du site</a><small>Gardée en secours, telle qu’avant la section.</small></li>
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
  protected readonly pages = REGLAGES_PAGES;
  protected readonly home = reglagesUrl('calculs');
  protected readonly ancienne = REGLAGE_DU_SITE_URL;
  protected readonly url = reglagesUrl;
  protected readonly page = computed(() => this.pages.find((p) => p.slug === (this.data()['reglage'] as PageReglagesSlug)) ?? this.pages[0]);
  protected readonly index = computed(() => this.pages.indexOf(this.page()));
  protected readonly prev = computed<PageReglages | null>(() => this.pages[this.index() - 1] ?? null);
  protected readonly next = computed<PageReglages | null>(() => this.pages[this.index() + 1] ?? null);
  private readonly toolsRail = viewChild.required<ElementRef<HTMLElement>>('toolsRail');

  protected showTools(): void {
    const rail = this.toolsRail().nativeElement;
    rail.scrollIntoView({ block: 'start' });
    rail.focus({ preventScroll: true });
  }
}
