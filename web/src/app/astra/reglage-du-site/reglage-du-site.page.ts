import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CalculsDeBaseList } from './calculs-de-base';
import { FormatsSettings } from './formats';
import { ListesStandardSettings } from './listes-standard';
import { ParametresDuSiteSettings } from './parametres-du-site';
import { REGLAGE_DU_SITE_ONGLETS, REGLAGE_DU_SITE_URL } from '../../platform/reglage-du-site';
import { TextePipe } from '../../core/textes';

/**
 * Réglage du site : le point de contrôle du site entier, hors contenu. Couleur grise, même barre de titre et
 * mêmes onglets que les pages de BPM-Astra (styles du cadre, `_tokens.scss` › `$frame`).
 * Onglets : vue d'ensemble, calculs de base (route `…/calculs`), formats (route `…/formats`), listes standard (route `…/listes`), paramètres du site (route `…/parametres`), puis les onglets à venir, visibles mais inactifs
 * tant que leur contenu n'existe pas.
 */
@Component({
  selector: 'astra-reglage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, CalculsDeBaseList, FormatsSettings, ListesStandardSettings, ParametresDuSiteSettings],
  host: { 'data-part': 'reglage', 'data-titled': 'true' },
  template: `
    <header class="astra-titlebar" role="toolbar" [attr.aria-label]="'libelle.astra.reglage-du-site.outils-du-reglage-du-site' | texte">
      <div class="astra-titlebar-head">
        <div class="astra-titlebar-title">
          <h1>{{ 'libelle.astra.reglage-du-site.reglage-du-site' | texte }}</h1>
          <p>{{ 'libelle.astra.reglage-du-site.le-point-de-controle-des-donnees-cles-du' | texte }}</p>
        </div>
        <div class="astra-tools"><span class="astra-reglage-mark"><span data-astra-icon="reglages" aria-hidden="true"></span>{{ 'libelle.astra.reglage-du-site.site-entier' | texte }}</span></div>
      </div>
      <nav class="astra-tabs" [attr.aria-label]="'libelle.astra.reglage-du-site.pages-du-reglage-du-site' | texte">
        @for (tab of onglets; track tab.slug) {
          @if (tab.pret) {
            <a [routerLink]="url + (tab.slug ? '/' + tab.slug : '')" [class.is-current]="tab.slug === onglet" [attr.aria-current]="tab.slug === onglet ? 'page' : null">{{ tab.label }}</a>
          } @else {
            <a class="is-soon" aria-disabled="true" [attr.title]="tab.label + ' : à venir'">{{ tab.label }}<small>{{ 'libelle.astra.reglage-du-site.a-venir' | texte }}</small></a>
          }
        }
      </nav>
    </header>

    <div class="astra-body astra-reglage-body">
      @if (onglet === 'calculs') {
        <astra-calculs-de-base />
      } @else if (onglet === 'formats') {
        <astra-formats />
      } @else if (onglet === 'listes') {
        <astra-listes-standard />
      } @else if (onglet === 'parametres') {
        <astra-parametres-du-site />

      } @else {
      <section class="astra-reglage-intro" aria-labelledby="reglage-role">
        <h2 id="reglage-role">{{ 'libelle.astra.reglage-du-site.a-quoi-sert-cette-page' | texte }}</h2>
        <p>{{ 'libelle.astra.reglage-du-site.le-site-part-du-budget-recurrent-ajuste' | texte }}</p>
      </section>
      <ul class="astra-reglage-cards" [attr.aria-label]="'libelle.astra.reglage-du-site.ce-que-reunit-le-reglage-du-site' | texte">
        @for (tab of onglets.slice(1); track tab.slug) {
          <li class="astra-reglage-card">
            <h3>{{ tab.label }} @if (!tab.pret) { <span class="astra-reglage-soon">{{ 'libelle.astra.reglage-du-site.a-venir' | texte }}</span> }</h3>
            <p>{{ tab.role }}</p>
            @if (tab.pret) { <a [routerLink]="url + '/' + tab.slug">{{ 'libelle.astra.reglage-du-site.ouvrir' | texte }} {{ tab.label.toLowerCase() }} →</a> }
          </li>
        }
        <li class="astra-reglage-card">
          <h3>{{ 'libelle.astra.reglage-du-site.navigation-du-site' | texte }}</h3>
          <p>{{ 'libelle.astra.reglage-du-site.presentation-du-menu-et-libelles-des-pag' | texte }}</p>
          <a routerLink="/navigation">{{ 'libelle.astra.reglage-du-site.ouvrir-les-reglages-de-navigation' | texte }}</a>
        </li>
      </ul>
      }
    </div>
  `,
})
export class ReglageDuSitePage {
  protected readonly url = REGLAGE_DU_SITE_URL;
  protected readonly onglets = REGLAGE_DU_SITE_ONGLETS;
  /** Onglet ouvert, donné par la route ('' : vue d'ensemble). */
  protected readonly onglet: string = inject(ActivatedRoute).snapshot.data['onglet'] ?? '';
}
