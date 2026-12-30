import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../contrats/connexion';
import { BPM_GOAL_CREATOR, BpmOperationEditor, BpmProjectEditor, BpmTaskEditor, BpmGoalEditor } from '../contrats/cadre';
import { PAGE_TOOLBAR_SLOT } from '../../shared/page-toolbar.component';
import { MpvActions } from './mpv-actions';
import { ForecastStylesHost } from '../../presentation/forecast-styles';
import { MpvCadreController } from './mpv-cadre.controller';
import { Rjs2iamDirective } from '../../suite-cadre/rjs-2iam.directive';

@Component({
  selector: 'mpv-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, NgComponentOutlet, RouterLink, CentsPipe, BpmOperationEditor, BpmProjectEditor, BpmTaskEditor, BpmGoalEditor, ForecastStylesHost, Rjs2iamDirective],
  providers: [
    TamponContextePage, MpvActions,
    { provide: PAGE_TOOLBAR_SLOT, useFactory: () => inject(MpvCadre).slot },
    { provide: BPM_GOAL_CREATOR, useFactory: () => { const a = inject(MpvActions); return () => a.create('goal'); } },
  ],
  host: {
    'data-interface-frame': '', '[attr.data-part]': 'etape().teinte', '[attr.data-etape]': 'etape().cle', '[attr.data-titled]': 'titled() || null',
    '(document:click)': 'outside($event)', '(calendarlayout)': 'calendarLayout($event)',
  },
  template: `
    <rjs-forecast-styles />
    @let e = etape();
    <div class="astra-part-band mpv-parcours">
      <a class="astra-part-id" rjs2iam="10" attribut="NAV_MPV_ACCUEIL" rjs2iamTarget="1" [routerLink]="url('')" [queryParams]="ctx.carry()">
        <span class="astra-part-mark" data-astra-icon="quotidien" aria-hidden="true"></span>
        <span><b>{{ accueil.label | texte }}</b><small>{{ e.role | texte }}</small></span>
      </a>
      <ol class="astra-part-steps" [attr.aria-label]="'libelle.mpv.cadre.parcours' | texte">
        @for (etape of etapes; track etape.cle) {
          <li [class.is-current]="etape.cle === e.cle" [class.is-before]="etape.numero < e.numero" [attr.data-teinte]="etape.teinte">
            <a [routerLink]="url(etape.pages[0].slug)" [queryParams]="ctx.carry()" [attr.aria-current]="etape.cle === e.cle ? 'step' : null"
               [attr.title]="nomDEtape(etape)"><span class="astra-step-dot" aria-hidden="true"></span><span class="astra-step-label">{{ nomDEtape(etape) }}</span></a>
          </li>
        }
      </ol>
    </div>

    <!-- Barre de titre : le titre de la page, ses outils communs, puis les onglets de la page. -->
    <header class="astra-titlebar" role="toolbar" [attr.aria-label]="'libelle.mpv.cadre.outils-de-la-page' | texte: { page: pageTitle() }">
      <div class="astra-titlebar-head">
        @if (titled()) {
          <div class="astra-titlebar-title"><h1>{{ pageTitle() }}</h1>@if (aide(); as texteEntier) { <p [title]="texteEntier">{{ premierePhrase(texteEntier) }}</p> }</div>
        }
        <div class="astra-tools">
          <div #barSlot class="astra-bar-primary" [attr.aria-label]="'libelle.navigation.cadre.action-principale-de-la-page' | texte"></div>
          <div class="astra-titlebar-commands">
          @if (nav().period && period(); as per) {
            <div class="astra-period" role="group" [attr.aria-label]="'libelle.navigation.cadre.periode-budgetaire' | texte">
              <button type="button" class="astra-tool-icon" rjs2iam="11" attribut="ACT_MPV_PERIODE_PRECEDENTE" [disabled]="per.atFirst" (click)="shift(-1)" [title]="'libelle.navigation.cadre.periode-precedente' | texte" [attr.aria-label]="'libelle.navigation.cadre.periode-precedente-2' | texte"><span data-astra-icon="precedent" aria-hidden="true"></span></button>
              <span class="astra-period-label"><span data-astra-icon="cycle" aria-hidden="true"></span>{{ per.label }}@if (per.idCycle) { <small class="astra-period-id" [title]="'libelle.navigation.cadre.id-cycle' | texte: { idCycle: per.idCycle }" [attr.aria-label]="'libelle.navigation.cadre.id-cycle' | texte: { idCycle: per.idCycle }">{{ per.idCycle }}</small> }</span>
              <button type="button" class="astra-tool-icon" rjs2iam="12" attribut="ACT_MPV_PERIODE_SUIVANTE" [disabled]="per.atCurrent" (click)="shift(1)" [title]="'libelle.navigation.cadre.periode-suivante' | texte" [attr.aria-label]="'libelle.navigation.cadre.periode-suivante-2' | texte"><span data-astra-icon="suivant" aria-hidden="true"></span></button>
              @if (!per.atCurrent) { <button type="button" class="astra-tool-text" rjs2iam="13" attribut="ACT_MPV_PERIODE_AUJOURDHUI" (click)="today()">{{ 'libelle.commun.aujourdhui' | texte }}</button> }
            </div>
          }
          <div class="astra-new">
            <button type="button" class="astra-new-button" rjs2iam="14" attribut="NAV_MPV_MENU_NOUVEAU" aria-haspopup="menu" [attr.aria-expanded]="menu()" (click)="menu.set(!menu()); $event.stopPropagation()">
              <span data-astra-icon="plus" aria-hidden="true"></span>{{ 'libelle.navigation.cadre.nouveau' | texte }}<kbd aria-hidden="true">+</kbd>
            </button>
            @if (menu()) {
              <ul class="astra-new-menu" role="menu" [attr.aria-label]="'libelle.navigation.cadre.creer' | texte">
                @for (item of createMenu(); track item.kind) {
                  <li role="none"><button type="button" role="menuitem" [attr.data-to]="item.teinte" (click)="create(item.kind)">
                    <span class="astra-new-icon" [attr.data-astra-icon]="item.icon" aria-hidden="true"></span>{{ item.label | texte }}<kbd aria-hidden="true">{{ item.key }}</kbd>
                  </button></li>
                }
              </ul>
            }
          </div>
          <button type="button" class="astra-tools-jump" rjs2iam="15" attribut="NAV_MPV_OUTILS_RAIL" (click)="showTools()" aria-controls="mpv-workspace-tools" [attr.aria-label]="'libelle.navigation.cadre.filtres-et-outils-de-la-page' | texte" [title]="'libelle.navigation.cadre.filtres-et-outils-de-la-page' | texte">
            <span data-astra-icon="reglages" aria-hidden="true"></span><span>{{ 'libelle.navigation.cadre.outils' | texte }}</span>
          </button>
          </div>
        </div>
      </div>
      <nav class="astra-tabs" [attr.aria-label]="'libelle.mpv.cadre.pages-de-l-etape' | texte: { etape: nomDEtape(e) }">
        <a class="astra-tab-step" rjs2iam="16" attribut="NAV_MPV_PAGE_PRECEDENTE" [routerLink]="nav().prev.url" [queryParams]="ctx.carry()"
           [attr.aria-label]="'libelle.mpv.cadre.page-precedente' | texte: { page: nav().prev.label }" [attr.title]="nav().prev.label"><span data-astra-icon="precedent" aria-hidden="true"></span></a>
        @for (tab of nav().tabs; track tab.slug) {
          <a [routerLink]="tab.url" [queryParams]="ctx.carry()" [class.is-current]="tab.current" [attr.data-part]="e.teinte"
             [attr.aria-current]="tab.current ? 'page' : null">{{ tab.label }}</a>
        }
        <a class="astra-tab-step" rjs2iam="17" attribut="NAV_MPV_PAGE_SUIVANTE" [routerLink]="nav().next.url" [queryParams]="ctx.carry()"
           [attr.aria-label]="'libelle.mpv.cadre.page-suivante' | texte: { page: nav().next.label }" [attr.title]="nav().next.label"><span data-astra-icon="suivant" aria-hidden="true"></span></a>
        <!-- L'indication de la page ouverte (avancement d'une fiche…), au bout droit de la barre d'onglets. -->
        @if (tabsNote.note(); as note) { <span class="astra-tabs-note" role="status">{{ note }}</span> }
      </nav>
    </header>

    <!-- Mode clôture : visible sur toutes les pages tant que le cycle terminé attend sa clôture. -->
    @if (closingBanner(); as cb) {
      <div class="astra-closing-banner" role="status">
        <span data-astra-icon="cycle" aria-hidden="true"></span>
        <p><b>{{ cb.title }}</b> {{ cb.text }}</p>
        <a rjs2iam="18" attribut="NAV_MPV_FINALISER_CLOTURE" rjs2iamTarget="7" [routerLink]="url('cloture')" [queryParams]="ctx.carry()">{{ 'libelle.navigation.cadre.finaliser-la-cloture' | texte }}</a>
      </div>
    }

    <div class="astra-body">
      <div class="astra-screen">
        @if (screen(); as s) { <ng-container *ngComponentOutlet="s" /> }
      </div>
      <aside #toolsRail id="mpv-workspace-tools" class="astra-rail" tabindex="-1" [attr.aria-label]="'libelle.navigation.cadre.commandes-de-la-page-et-liens-vers-les-a' | texte">
        <!-- Boîte à outils : mêmes modules, même ordre, sur toutes les pages ; chacun s'adapte à la page. -->
        <div #slot class="astra-rail-slot"></div>
        <section class="astra-mod" data-mod="create" [attr.aria-label]="'libelle.navigation.cadre.creer' | texte">
          <h2 class="astra-rail-title">{{ 'libelle.navigation.cadre.creer' | texte }}</h2>
          <div class="astra-rail-create">
            @for (item of createMenu(); track item.kind) {
              <button type="button" [attr.data-to]="item.teinte" [class.is-own]="item.teinte === e.teinte" (click)="create(item.kind)">
                <span class="astra-new-icon" [attr.data-astra-icon]="item.icon" aria-hidden="true"></span>{{ item.label | texte }}
              </button>
            }
          </div>
        </section>
        @if (bridges().length) {
          <nav class="astra-mod astra-bridges" data-mod="go" [attr.aria-label]="'libelle.mpv.cadre.aller-vers-les-autres-etapes' | texte">
            <h2 class="astra-rail-title">{{ 'libelle.navigation.cadre.aller-vers' | texte }}</h2>
            @for (b of bridges(); track b.vers) {
              <a class="astra-bridge" [attr.data-to]="teinteDe(b.vers)" [attr.data-state]="b.state" [routerLink]="url(b.link)" [queryParams]="ctx.carry()">
                <span class="astra-bridge-part"><span [attr.data-astra-icon]="iconeDe(b.vers)" aria-hidden="true"></span>{{ nomDe(b.vers) }}</span>
                <span class="astra-bridge-label">{{ b.label }}</span>
                <strong>{{ b.valueCents | cents:'carte' }}</strong>
                <small>{{ b.note }}</small>
              </a>
            }
          </nav>
        }
      </aside>
    </div>

    @if (actions.creating(); as c) {
      @switch (c.kind) {
        @case ('project') { <bpm-project-editor (closed)="actions.close()" (saved)="projectSaved($event)" /> }
        @case ('task') { <bpm-task-editor [projects]="taskOptions()" [defaultProjectId]="c.projectId ?? ''" (closed)="actions.close()" (saved)="saved($event, 'taches')" /> }
        @case ('goal') { @if (goalTypes(); as types) { <bpm-goal-editor [types]="types" (closed)="actions.close()" (saved)="saved($event, 'objectif/echeances')" /> } }
        @default { @if (budgets().length) { <bpm-operation-editor [budgets]="budgets()" [defaults]="{ direction: direction(c.kind) }" (closed)="actions.close()" (saved)="saved($event, 'mouvements')" /> } }
      }
    }
    @if (actions.toast(); as t) {
      <div class="astra-toast" role="status">
        <span data-astra-icon="continuer" aria-hidden="true"></span><span>{{ t.text }}</span>
        @if (t.link) { <a [routerLink]="t.link" [queryParams]="ctx.carry()" (click)="actions.toast.set(null)">{{ t.linkLabel }}</a> }
        <button type="button" [attr.aria-label]="'libelle.navigation.cadre.fermer-le-message' | texte" (click)="actions.toast.set(null)">{{ 'libelle.commun.x' | texte }}</button>
      </div>
    }
    <nav class="mpv-mobile-quickbar" [attr.aria-label]="'libelle.mpv.quotidien.acces-rapides' | texte">
      <a class="mpv-mobile-quickbar-item" [routerLink]="url('')" [queryParams]="ctx.carry()" [class.is-active]="slug() === ''">
        <span data-astra-icon="quotidien" aria-hidden="true"></span><span>{{ 'libelle.mpv.menu.quotidien' | texte }}</span>
      </a>
      <button type="button" class="mpv-mobile-quickbar-item mpv-mobile-quickbar-primary" rjs2iam="19" attribut="ACT_MPV_CREER_DEPENSE_RAPIDE" rjs2iamKind="back_action" (click)="create('charge')">
        <span data-astra-icon="depense" aria-hidden="true"></span><span>{{ 'libelle.astra.listes-standard.depense' | texte }}</span>
      </button>
      <button type="button" class="mpv-mobile-quickbar-item" rjs2iam="20" attribut="ACT_MPV_CREER_ENTREE_RAPIDE" rjs2iamKind="back_action" (click)="create('income')">
        <span data-astra-icon="entree" aria-hidden="true"></span><span>{{ 'libelle.mpv.cadre.creer-entree' | texte }}</span>
      </button>
    </nav>
  `,
})
export class MpvCadre extends MpvCadreController {}
