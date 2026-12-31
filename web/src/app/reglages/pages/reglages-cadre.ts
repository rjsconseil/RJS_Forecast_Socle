import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, type Type, viewChild, ViewEncapsulation } from '@angular/core';
import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { CATEGORIES_REGLAGES, ongletsDe, REGLAGES_LABEL, REGLAGES_PAGES, REGLAGES_ROLE, reglagesUrl, type OngletReglagesCle, type PageReglages, type PageReglagesSlug } from '../../platform/reglage-du-site';
import { DroitsReglagesService } from '../../core/droits-reglages';
import { TextePipe } from '../../core/textes';
import { ReglagesCadre } from './reglages-rail';
import { ciblerLeReglageDeLAdresse } from './ciblage';
import { ForecastStylesHost } from '../../presentation/forecast-styles';

/** Chargement paresseux des pages de Réglages (DEC-04) : chaque page a son propre chunk JS. */
export const REGLAGES_LOADERS: Record<PageReglagesSlug, () => Promise<Type<unknown>>> = {
  ensemble: () => import('./ensemble.page').then((m) => m.ReglagesEnsemblePage),
  calculs: () => import('./calculs.page').then((m) => m.ReglagesCalculsPage),
  'calculs-champs': () => import('./calculs-champs.page').then((m) => m.ReglagesCalculsChampsPage),
  'calculs-saisis': () => import('./calculs-saisis.page').then((m) => m.ReglagesCalculsSaisisPage),
  'calculs-ecrans': () => import('./calculs-ecrans.page').then((m) => m.ReglagesCalculsEcransPage),
  formats: () => import('./formats.page').then((m) => m.ReglagesFormatsPage),
  parametres: () => import('./parametres.page').then((m) => m.ReglagesParametresPage),
  'champs-obligatoires': () => import('./champs-obligatoires.page').then((m) => m.ReglagesChampsObligatoiresPage),
  vocabulaire: () => import('./vocabulaire.page').then((m) => m.ReglagesVocabulairePage),
  historique: () => import('./historique.page').then((m) => m.ReglagesHistoriquePage),
  'etat-du-site': () => import('./etat-du-site.page').then((m) => m.ReglagesEtatDuSitePage),
  droits: () => import('./droits.page').then((m) => m.ReglagesDroitsPage),
  textes: () => import('./textes.page').then((m) => m.ReglagesTextesPage),
  contenus: () => import('./contenus.page').then((m) => m.ReglagesContenusPage),
  'rjsf-sources': () => import('./rjsf-sources.page').then((m) => m.ReglagesRjsfSourcesPage),
  'rjsf-zones': () => import('./rjsf-zones.page').then((m) => m.ReglagesRjsfZonesPage),
  'rjsf-termes': () => import('./rjsf-termes.page').then((m) => m.ReglagesRjsfTermesPage),
  'rjsf-interfaces': () => import('./rjsf-interfaces.page').then((m) => m.ReglagesRjsfInterfacesPage),
  'rjsf-generation': () => import('./rjsf-generation.page').then((m) => m.ReglagesRjsfGenerationPage),
  'rjsf-debug': () => import('./rjsf-debug.page').then((m) => m.ReglagesRjsfDebugPage),
};

const loadedPages = new Map<PageReglagesSlug, Type<unknown>>();

/**
 * Section technique « Réglages » : le cadre commun de ses pages, au format des pages du site (comme Projets de la vie).
 * - le bandeau de section (identité, rôle, parcours des pages) ;
 * - la barre de titre (titre et phrase de la page, « Site entier », accès aux outils), puis les onglets des pages ;
 * - le corps : l'écran de la page chargé à la demande (bande de chiffres puis contenu) et la colonne d'outils à droite,
 *   dont les modules Priorité, Autres actions et Affiner viennent de la page, « Aller vers » du cadre.
 * La teinte est le gris du Réglage du site ; l'ancienne page Réglage du site, retirée, mène ici.
 */
@Component({
  selector: 'astra-reglages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['./reglages-site.scss', './reglages-site-editeurs.scss', './reglages-site-vues.scss', './reglages-site-calculs.scss'],
  imports: [TextePipe, RouterLink, NgComponentOutlet, NgTemplateOutlet, ForecastStylesHost],
  providers: [ReglagesCadre],
  host: { 'data-interface-frame': '', 'data-part': 'reglages', 'data-titled': 'true' },
  template: `
    <rjs-forecast-styles />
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
        @for (o of onglets(); track o.onglet.cle; let i = $index) {
          @if (nouvelleCategorie(i)) { <span class="astra-tabs-categorie" role="separator" [attr.aria-label]="categories[o.onglet.categorie]">{{ categories[o.onglet.categorie] }}</span> }
          @let courant = o.onglet.cle === p.onglet;
          @if (o.pages.length > 1) {
            <!-- Un onglet de plusieurs pages : il ouvre la première, et dessous la liste verticale de ses pages. -->
            <span class="astra-tab-avec-sous" (mouseenter)="ouvrirSous(o.onglet.cle, $event)" (focusin)="ouvrirSous(o.onglet.cle, $event)"
                  (mouseleave)="fermerSous()" (focusout)="fermerSous($event)">
              <a [routerLink]="url(o.pages[0].slug)" [class.is-current]="courant" [attr.aria-current]="courant ? 'true' : null" [attr.title]="o.onglet.role"
                ><span [attr.data-astra-icon]="o.onglet.icone" aria-hidden="true"></span>{{ o.onglet.label }} <span class="astra-tab-chevron" aria-hidden="true">▾</span></a>
              <!-- Position fixe sous l'onglet, comptée depuis la barre de titre (son flou en fait le repère des positions fixes). -->
              <span class="astra-tab-sous" role="list" [attr.aria-label]="'Pages de ' + o.onglet.label" [class.is-open]="sousOuvert()?.cle === o.onglet.cle"
                    [style.top.px]="sousOuvert()?.top" [style.left.px]="sousOuvert()?.left">
                @for (sub of o.pages; track sub.slug) {
                  <a role="listitem" [routerLink]="url(sub.slug)" [class.is-current]="sub.slug === p.slug" [attr.aria-current]="sub.slug === p.slug ? 'page' : null">{{ sub.label }}</a>
                }
              </span>
            </span>
          } @else {
            <a [routerLink]="url(o.pages[0].slug)" [class.is-current]="courant" [attr.aria-current]="courant ? 'page' : null" [attr.title]="o.onglet.role"
              ><span [attr.data-astra-icon]="o.onglet.icone" aria-hidden="true"></span>{{ o.onglet.label }}</a>
          }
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
          @if (screenComponent(); as cmp) {
            <ng-container *ngComponentOutlet="cmp" />
          }
        </fieldset>
      </div>
      <aside #toolsRail id="astra-workspace-tools" class="astra-rail" tabindex="-1" [attr.aria-label]="'libelle.astra.reglages-cadre.outils-de-la-page-et-liens-utiles' | texte">
        @if (cadre.rail(); as rail) { <fieldset class="astra-reglages-lecture"><legend class="astra-visually-hidden">{{ 'libelle.astra.reglages-cadre.outils-de-la-page' | texte }}</legend><ng-container *ngTemplateOutlet="rail" /></fieldset> }
        <nav class="astra-mod" data-mod="go" [attr.aria-label]="'libelle.astra.reglages-cadre.aller-vers' | texte">
          <h2 class="astra-rail-title">{{ 'libelle.astra.reglages-cadre.aller-vers' | texte }}</h2>
          <ul class="astra-rail-links">
            <li><a routerLink="/navigation">{{ 'libelle.astra.reglages-cadre.navigation-du-site' | texte }}</a><small>{{ 'libelle.astra.reglages-cadre.presentation-du-menu-et-libelles-des-pag' | texte }}</small></li>
            <li><a routerLink="/admin">{{ 'libelle.astra.reglages-cadre.administration-du-socle' | texte }}</a><small>{{ 'libelle.astra.reglages-cadre.modules-journal-des-ecritures-et-erreurs' | texte }}</small></li>
          </ul>
        </nav>
      </aside>
    </div>
  `,
})
export class ReglagesPage {
  protected readonly cadre = inject(ReglagesCadre);
  /** Le réglage visé par l'adresse (`?cle=`) : la page l'amène à l'écran et le met en évidence. */
  protected readonly cible = ciblerLeReglageDeLAdresse();
  private readonly data = toSignal(inject(ActivatedRoute).data, { initialValue: {} as Record<string, unknown> });
  protected readonly label = REGLAGES_LABEL;
  protected readonly role = REGLAGES_ROLE;
  private readonly droits = inject(DroitsReglagesService);
  /** Les pages que le compte peut voir (bandeau, onglets, précédente et suivante). */
  protected readonly visibles = this.droits.pagesVisibles;
  /** Les onglets que le compte peut voir, chacun avec ses pages visibles. */
  protected readonly onglets = computed(() => ongletsDe(this.visibles()));
  /** La liste verticale des pages d'un onglet, ouverte sous l'onglet survolé ou qui a le focus. */
  protected readonly sousOuvert = signal<{ cle: OngletReglagesCle; top: number; left: number } | null>(null);
  protected readonly screenComponent = signal<Type<unknown> | null>(null);

  constructor() {
    effect(() => this.cadre.lectureSeule.set(this.lectureSeule()));
    let ticket = 0;
    effect(() => {
      const slug = this.page().slug;
      const resolved = this.data()['screen'] as Type<unknown> | undefined;
      if (resolved) {
        loadedPages.set(slug, resolved);
        this.screenComponent.set(resolved);
        return;
      }
      const cached = loadedPages.get(slug);
      if (cached) {
        this.screenComponent.set(cached);
        return;
      }
      const current = ++ticket;
      this.screenComponent.set(null);
      void REGLAGES_LOADERS[slug]().then((cmp) => {
        loadedPages.set(slug, cmp);
        if (current === ticket) this.screenComponent.set(cmp);
      });
    });
  }

  protected ouvrirSous(cle: OngletReglagesCle, e: Event) {
    const onglet = e.currentTarget as HTMLElement;
    const r = onglet.getBoundingClientRect();
    // La barre de titre a un flou d'arrière-plan : elle devient le repère des positions fixes de ses descendants.
    const repere = onglet.closest('.astra-titlebar')?.getBoundingClientRect() ?? { top: 0, left: 0 };
    this.sousOuvert.set({ cle, top: r.bottom - repere.top, left: r.left - repere.left });
  }
  protected fermerSous(e?: FocusEvent) {
    if (e && (e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) return;
    this.sousOuvert.set(null);
  }
  protected readonly home = computed(() => reglagesUrl(this.visibles()[0]?.slug ?? 'ensemble'));
  protected readonly url = reglagesUrl;
  protected readonly categories = CATEGORIES_REGLAGES;
  /** Vrai devant le premier onglet d'une catégorie autre que le pilotage (les fonctionnalités transverses). */
  protected nouvelleCategorie(i: number): boolean {
    const o = this.onglets();
    return o[i].onglet.categorie !== 'pilotage' && (i === 0 || o[i - 1].onglet.categorie !== o[i].onglet.categorie);
  }
  protected readonly page = computed(() => REGLAGES_PAGES.find((p) => p.slug === (this.data()['reglage'] as PageReglagesSlug)) ?? REGLAGES_PAGES[0]);
  protected readonly index = computed(() => this.visibles().indexOf(this.page()));
  protected readonly prev = computed<PageReglages | null>(() => (this.index() > 0 ? this.visibles()[this.index() - 1] : null));
  protected readonly next = computed<PageReglages | null>(() => (this.index() >= 0 ? this.visibles()[this.index() + 1] ?? null : null));
  /** Droit « voir » : la page se lit, ses commandes (saisies, boutons) sont désactivées. */
  protected readonly lectureSeule = computed(() => !this.page().touteLaSection && this.droits.niveau(this.page().slug) === 'voir');
  private readonly toolsRail = viewChild.required<ElementRef<HTMLElement>>('toolsRail');

  protected showTools(): void {
    const rail = this.toolsRail().nativeElement;
    rail.scrollIntoView({ block: 'start' });
    rail.focus({ preventScroll: true });
  }
}
