import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, OnInit, signal, TemplateRef, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../../core/api.service';
import { DroitsReglagesService } from '../../core/droits-reglages';
import { ETATS_LISIBLES } from '../../core/etat-du-site';
import { CarteDesReglages, FamilleDeLaCarte, PageDeLaCarte } from '../../core/models';
import { FigureLabelPipe } from '../../core/figure-labels';
import { TextePipe } from '../../core/textes';
import { SITE_SECTIONS } from '../../platform/sections';
import { APPLICATIONS, applicationOf } from '../../platform/applications';
import { REGLAGES_LABEL, reglagesUrl, type PageReglagesSlug } from '../../platform/reglage-du-site';
import { confierRail } from './reglages-rail';
import { adresseOuvrable } from './utilise-sur';
import { ChubInterfaceService } from '../../core/chub-interface';
import { CarteDesReglagesService, pageDeLAdresse } from '../../core/carte-des-reglages';
import { cleDeLAdresse } from './ciblage';
import { inputValue } from '../../shared/dom-events';

/** Familles de la carte, dans l'ordre des colonnes, et la page de Réglages où chacune se règle. */
export const FAMILLES_DE_LA_VUE: readonly { cle: FamilleDeLaCarte; page: PageReglagesSlug }[] = [
  { cle: 'calculs', page: 'calculs' },
  { cle: 'textes', page: 'contenus' },
  { cle: 'termes', page: 'vocabulaire' },
  { cle: 'formats', page: 'formats' },
  { cle: 'listes', page: 'formats' },
  { cle: 'seuils', page: 'parametres' },
  { cle: 'parametres', page: 'parametres' },
];

/** Ordre des sections dans la vue : celui du menu, puis chaque interface spécifique inscrite, puis Réglages et le socle système. */
const ORDRE_DES_SECTIONS: readonly string[] = [
  ...SITE_SECTIONS.map((s) => s.key), ...APPLICATIONS.map((a) => a.id), 'reglages', 'systeme',
];

/** L'interface d'une section : Réglages (et le socle système) à part, une interface spécifique pour elle-même, le reste au standard. */
export const interfaceDeLaSection = (cle: string): string =>
  cle === 'reglages' || cle === 'systeme' ? 'reglages' : applicationOf(cle)?.id ?? APPLICATIONS.find((a) => a.role === 'standard')?.id ?? '';

/** Nom d'une section de la carte (Réglages compris) ; une interface qui range toutes ses pages ensemble porte son nom. */
export const nomDeSection = (cle: string | null): string =>
  cle === 'reglages' ? REGLAGES_LABEL : cle ? SITE_SECTIONS.find((s) => s.key === cle)?.label ?? applicationOf(cle)?.zone.label ?? cle : '—';

export { adresseOuvrable };

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Les pages de la carte rangées par section, filtrées par la recherche et la section choisie. */
export function pagesParSection(carte: CarteDesReglages | null, recherche: string, section: string): { section: string; label: string; pages: PageDeLaCarte[] }[] {
  if (!carte) return [];
  const q = sansAccents(recherche.trim());
  const garde = (p: PageDeLaCarte) => (!section || p.section === section) && (!q || sansAccents(`${p.label} ${p.url}`).includes(q));
  return ORDRE_DES_SECTIONS
    .map((s) => ({ section: s, label: nomDeSection(s), pages: carte.pages.filter((p) => p.section === s && garde(p)) }))
    .filter((g) => g.pages.length);
}

/** Chiffres de la bande d'en-tête. */
export function chiffresDeLaVue(carte: CarteDesReglages | null) {
  const t = carte?.totaux;
  return {
    pages: t?.pages ?? 0,
    textes: t?.textes ?? 0,
    termes: t?.termes ?? 0,
    calculs: t?.calculs ?? 0,
    autres: (t?.formats ?? 0) + (t?.listes ?? 0) + (t?.seuils ?? 0) + (t?.parametres ?? 0),
    horsPages: carte?.composantsHorsPages.length ?? 0,
  };
}

/**
 * Réglages › Vue d'ensemble : la carte du site. Chaque page du site, rangée par section, avec le nombre de réglages qui la
 * pilotent par famille ; dépliée, la liste de ces réglages, chacun avec un lien vers la page de Réglages qui le règle.
 * La carte est tirée du dépôt par le serveur (GET /api/admin/reglages/carte).
 */
@Component({
  imports: [TextePipe, FigureLabelPipe, RouterLink, NgTemplateOutlet],
  selector: 'astra-reglages-ensemble',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.ensemble.chiffres-de-la-carte' | texte" [attr.aria-busy]="!carte()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.ensemble.pages-du-site' | texte }}</span><strong>{{ carte() ? k.pages : '—' }}</strong><small>{{ 'libelle.astra.ensemble.reliees-a-leurs-reglages' | texte }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.ensemble.textes' | texte }}</span><strong>{{ carte() ? k.textes : '—' }}</strong><small>{{ 'libelle.astra.ensemble.termes-du-dictionnaire' | texte: { nombre: k.termes } }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.ensemble.calculs' | texte }}</span><strong>{{ carte() ? k.calculs : '—' }}</strong><small>{{ 'libelle.astra.ensemble.noms-et-formules' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.ensemble.autres-reglages' | texte }}</span><strong>{{ carte() ? k.autres : '—' }}</strong><small>{{ 'libelle.astra.ensemble.formats-listes-seuils-parametres' | texte }}</small></div>
        </div>
      </section>

      @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
      @if (alerte(); as a) { <p class="astra-calcul-error" role="alert">{{ a }} <a [routerLink]="lienReglages('etat-du-site')">{{ 'libelle.astra.etat-du-site.ouvrir' | texte }}</a></p> }
      <p class="astra-calcul-desc">{{ 'libelle.astra.ensemble.explication' | texte }}</p>
      @if (pageVisee(); as adresse) {
        @if (carte()) {
          <p class="astra-ensemble-cible" role="status">
            @if (cible(); as url) { <span>{{ 'libelle.astra.ensemble.reglages-de-la-page' | texte: { page: libelleDe(url) } }}</span> }
            @else { <span>{{ 'libelle.astra.ensemble.adresse-hors-carte' | texte: { adresse } }}</span> }
            @if (ouvrable(adresse); as href) {
              <a class="btn btn-secondary" [routerLink]="href">{{ 'libelle.astra.ensemble.revenir-a-la-page' | texte }}</a>
              @if (cible()) { <a class="btn btn-secondary" [routerLink]="href" [queryParams]="{ reperes: 'textes' }">{{ 'libelle.astra.ensemble.reperer-ses-textes' | texte }}</a> }
            }
          </p>
        }
      }

      @if (carte()) {
        <div class="astra-reglages-bascule" role="group" [attr.aria-label]="'libelle.astra.ensemble.interface-montree' | texte">
          @for (i of interfaces(); track i) {
            <button type="button" class="btn" [class.btn-primary]="i === interface()" [attr.aria-pressed]="i === interface()" (click)="montrer(i)">{{ nomDeSection(i) }}</button>
          }
        </div>
        @for (g of groupes(); track g.section) {
          <section class="astra-ensemble-section" [attr.aria-labelledby]="'ensemble-' + g.section">
            <h3 class="astra-param-famille" [id]="'ensemble-' + g.section">{{ g.label }}</h3>
            <div class="astra-historique-scroll">
              <table class="astra-historique-table astra-ensemble-table">
                <caption class="visually-hidden">{{ 'libelle.astra.ensemble.reglages-des-pages-de' | texte: { section: g.label } }}</caption>
                <thead><tr>
                  <th scope="col">{{ 'libelle.astra.ensemble.page' | texte }}</th>
                  @for (f of familles; track f.cle) { <th scope="col" class="num"><ng-container *ngTemplateOutlet="nomDeFamille; context: { $implicit: f.cle }" /></th> }
                </tr></thead>
                <tbody>
                  @for (p of g.pages; track p.url) {
                    <tr [class.is-open]="ouverte() === p.url" [class.is-cible]="cible() === p.url" [attr.data-page]="p.url">
                      <th scope="row">
                        <button type="button" class="astra-ensemble-toggle" [attr.aria-expanded]="ouverte() === p.url" (click)="basculer(p.url)">{{ p.label }}</button>
                        <small>@if (ouvrable(p.url); as href) { <a [routerLink]="href">{{ p.url }}</a> } @else { {{ p.url }} }</small>
                      </th>
                      @for (f of familles; track f.cle) { <td class="num">{{ p.totaux[f.cle] || '—' }}</td> }
                    </tr>
                    @if (ouverte() === p.url) {
                      <tr class="astra-ensemble-detail"><td [attr.colspan]="familles.length + 1">
                        @if (ouvrable(p.url); as href) {
                          <p class="astra-ensemble-ouvrir">
                            <a class="btn btn-secondary" [routerLink]="href">{{ 'libelle.astra.ensemble.ouvrir-la-page' | texte }}</a>
                            @if (p.reglages.textes.length) { <a class="btn btn-secondary" [routerLink]="href" [queryParams]="{ reperes: 'textes' }">{{ 'libelle.astra.ensemble.reperer-ses-textes' | texte }}</a> }
                          </p>
                        }
                        <div class="astra-ensemble-familles">
                          @for (f of familles; track f.cle) {
                            @if (p.reglages[f.cle].length) {
                              <div class="astra-ensemble-famille">
                                <h4><a [routerLink]="lienReglages(f.page)"><ng-container *ngTemplateOutlet="nomDeFamille; context: { $implicit: f.cle }" /></a> · {{ p.reglages[f.cle].length }}</h4>
                                <ul>
                                  @for (cle of p.reglages[f.cle].slice(0, limite(f.cle)); track cle) {
                                    <li>
                                      <a [routerLink]="lienReglages(f.page)" [queryParams]="{ cle }">
                                        @switch (f.cle) {
                                          @case ('textes') { {{ cle | texte }} }
                                          @case ('calculs') { {{ cle | chiffre }} }
                                          @default { {{ cle }} }
                                        }
                                      </a>
                                      @if (f.cle !== 'formats' && f.cle !== 'seuils' && f.cle !== 'parametres' && f.cle !== 'listes') { <code>{{ cle }}</code> }
                                    </li>
                                  }
                                </ul>
                                @if (p.reglages[f.cle].length > limite(f.cle)) {
                                  <button type="button" class="btn btn-secondary" (click)="toutVoir(f.cle)">{{ 'libelle.astra.ensemble.voir-les' | texte: { nombre: p.reglages[f.cle].length } }}</button>
                                }
                              </div>
                            }
                          }
                        </div>
                      </td></tr>
                    }
                  }
                </tbody>
              </table>
            </div>
          </section>
        } @empty {
          <p class="muted">{{ 'libelle.astra.ensemble.aucune-page-ne-correspond' | texte }}</p>
        }
      } @else if (!error()) {
        <p class="muted" role="status">{{ 'libelle.astra.ensemble.chargement-de-la-carte' | texte }}</p>
      }
    </div>

    <ng-template #nomDeFamille let-cle>
      @switch (cle) {
        @case ('calculs') { {{ 'libelle.astra.ensemble.famille-calculs' | texte }} }
        @case ('textes') { {{ 'libelle.astra.ensemble.famille-textes' | texte }} }
        @case ('termes') { {{ 'libelle.astra.ensemble.famille-termes' | texte }} }
        @case ('formats') { {{ 'libelle.astra.ensemble.famille-formats' | texte }} }
        @case ('listes') { {{ 'libelle.astra.ensemble.famille-listes' | texte }} }
        @case ('seuils') { {{ 'libelle.astra.ensemble.famille-seuils' | texte }} }
        @case ('parametres') { {{ 'libelle.astra.ensemble.famille-parametres' | texte }} }
      }
    </ng-template>
    <ng-template #rail>
      <section class="astra-mod" data-mod="refine" [attr.aria-label]="'libelle.astra.ensemble.affiner' | texte">
        <h2 class="astra-rail-title">{{ 'libelle.astra.ensemble.affiner' | texte }}</h2>
        <label for="ensemble-section">{{ 'libelle.astra.ensemble.section' | texte }}</label>
        <select id="ensemble-section" (change)="section.set(inputValue($event))">
          <option value="" [selected]="!section()">{{ 'libelle.astra.ensemble.toutes-les-sections' | texte }}</option>
          @for (s of sections(); track s) { <option [value]="s" [selected]="section() === s">{{ nomDeSection(s) }}</option> }
        </select>
        <label for="ensemble-recherche">{{ 'libelle.astra.ensemble.chercher-une-page' | texte }}</label>
        <input id="ensemble-recherche" type="search" [value]="recherche()" (input)="recherche.set(inputValue($event))" />
      </section>
      @if (carte()?.composantsHorsPages?.length) {
        <section class="astra-mod" data-mod="other" [attr.aria-label]="'libelle.astra.ensemble.ecrans-hors-pages' | texte">
          <h2 class="astra-rail-title">{{ 'libelle.astra.ensemble.ecrans-hors-pages' | texte }}</h2>
          <p>{{ 'libelle.astra.ensemble.ecrans-hors-pages-explication' | texte: { nombre: k.horsPages } }}</p>
        </section>
      }
    </ng-template>
  `,
})
export class ReglagesEnsemblePage implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly service = inject(CarteDesReglagesService);
  private readonly chub = inject(ChubInterfaceService);
  protected readonly carte = this.service.carte;
  protected readonly error = signal<string | null>(null);
  protected readonly alerte = signal<string | null>(null);
  private readonly api = inject(Api);
  private readonly droits = inject(DroitsReglagesService);
  protected readonly recherche = signal('');
  protected readonly section = signal('');
  protected readonly ouverte = signal<string | null>(null);
  private readonly toutes = signal<ReadonlySet<FamilleDeLaCarte>>(new Set());
  protected readonly familles = FAMILLES_DE_LA_VUE;
  protected readonly nomDeSection = nomDeSection;
  protected readonly ouvrable = adresseOuvrable;
  protected readonly chiffres = computed(() => chiffresDeLaVue(this.carte()));
  private readonly toutesLesSections = computed(() => ORDRE_DES_SECTIONS.filter((s) => this.carte()?.pages.some((p) => p.section === s)));
  protected readonly interfaces = computed(() => [...new Set(this.toutesLesSections().map(interfaceDeLaSection))]);
  private readonly choisie = signal<string | null>(null);
  /** L'interface montrée : celle choisie ici, sinon l'interface active du site. */
  protected readonly interface = computed(() => {
    const presentes = this.interfaces();
    return [this.choisie(), this.chub.interfaceCode()].find((i) => i && presentes.includes(i)) ?? presentes[0] ?? '';
  });
  protected readonly sections = computed(() => this.toutesLesSections().filter((s) => interfaceDeLaSection(s) === this.interface()));
  /** Une recherche porte sur toutes les interfaces ; sinon, une seule à la fois. */
  protected readonly groupes = computed(() => pagesParSection(this.carte(), this.recherche(), this.section())
    .filter((g) => this.recherche().trim() || interfaceDeLaSection(g.section) === this.interface()));
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');
  private readonly hote = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  /** La page du site d'où l'on vient (`?page=`, bouton « Réglages de cette page ») : sa ligne s'ouvre, à l'écran. */
  protected readonly pageVisee = cleDeLAdresse('page');
  protected readonly cible = computed(() => {
    const adresse = this.pageVisee();
    return adresse ? pageDeLAdresse(this.carte(), adresse) : null;
  });

  constructor() {
    confierRail(this.rail);
    effect(() => {
      const url = this.cible();
      if (!url) return;
      untracked(() => {
        this.montrer(interfaceDeLaSection(this.carte()?.pages.find((p) => p.url === url)?.section ?? ''));
        this.recherche.set('');
        this.ouverte.set(url);
        setTimeout(() => [...this.hote.querySelectorAll<HTMLElement>('tr[data-page]')].find((x) => x.dataset['page'] === url)?.scrollIntoView?.({ block: 'start' }));
      });
    });
  }

  protected libelleDe(url: string): string {
    return this.carte()?.pages.find((p) => p.url === url)?.label ?? url;
  }

  async ngOnInit(): Promise<void> {
    void this.lireLaNuit();
    if (!(await this.service.charger())) this.error.set(toApiError(this.service.erreur()).message);
  }

  /** Des sauvegardes coupées exprès ne sont pas une alerte. Une nuit manquée, en échec ou avec des anomalies se dit dès l'entrée de Réglages, à l'administration seule. */
  private async lireLaNuit(): Promise<void> {
    if (this.droits.niveau('etat-du-site') === 'aucun') return;
    const d = await this.api.etatDuSite().catch(() => null);
    if (d && d.etat !== 'ok' && d.etat !== 'jamais' && d.etat !== 'coupees') this.alerte.set(ETATS_LISIBLES[d.etat].conseil);
  }

  protected lienReglages(slug: PageReglagesSlug): string {
    return reglagesUrl(slug);
  }
  protected montrer(cle: string): void {
    this.choisie.set(cle);
    this.section.set('');
  }
  protected basculer(url: string): void {
    this.ouverte.set(this.ouverte() === url ? null : url);
    this.toutes.set(new Set());
  }
  /** Nombre de réglages montrés d'abord dans une famille dépliée. */
  protected limite(cle: FamilleDeLaCarte): number {
    return this.toutes().has(cle) ? Infinity : 12;
  }
  protected toutVoir(cle: FamilleDeLaCarte): void {
    this.toutes.set(new Set([...this.toutes(), cle]));
  }
}
