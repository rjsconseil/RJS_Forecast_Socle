import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../../core/textes';
import { PAGE_TOOLBAR_SLOT } from '../../../shared/page-toolbar.component';
import { TamponContextePage } from '../contrats/connexion';
import { BPM_GOAL_CREATOR, BpmGoalEditor, BpmOperationEditor, BpmProjectEditor, BpmTaskEditor } from '../contrats/cadre';
import { MpvActions } from './mpv-actions';
import { LECTURE_DES_ECRANS } from './mpv-lecture';
import { GestionHoteController } from './gestion-hote.controller';

@Component({
  // Le nom du cadre d'origine : les feuilles communes de ces écrans (presentation/styles) s'y accrochent.
  selector: 'mpv-cadre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, NgComponentOutlet, RouterLink, BpmOperationEditor, BpmProjectEditor, BpmTaskEditor, BpmGoalEditor],
  providers: [
    TamponContextePage, MpvActions, LECTURE_DES_ECRANS,
    { provide: PAGE_TOOLBAR_SLOT, useFactory: () => inject(GestionHote).slot },
    { provide: BPM_GOAL_CREATOR, useFactory: () => { const a = inject(MpvActions); return () => a.create('goal'); } },
  ],
  host: { 'data-interface-frame': '', '[attr.data-part]': 'etape().teinte', '[attr.data-titled]': "''", '(calendarlayout)': 'calendarLayout($event)' },
  styleUrl: './gestion-hote.scss',
  template: `
    <ng-template #commandes>
      @if (avecPeriode() && period(); as per) {
            <div class="astra-period" role="group" [attr.aria-label]="'libelle.navigation.cadre.periode-budgetaire' | texte">
              <button type="button" class="astra-tool-icon" [disabled]="per.atFirst" (click)="shift(-1)" [title]="'libelle.navigation.cadre.periode-precedente' | texte" [attr.aria-label]="'libelle.navigation.cadre.periode-precedente-2' | texte"><span data-astra-icon="precedent" aria-hidden="true"></span></button>
              <span class="astra-period-label"><span data-astra-icon="cycle" aria-hidden="true"></span>{{ per.label }}@if (per.idCycle) { <small class="astra-period-id" [title]="'libelle.navigation.cadre.id-cycle' | texte: { idCycle: per.idCycle }" [attr.aria-label]="'libelle.navigation.cadre.id-cycle' | texte: { idCycle: per.idCycle }">{{ per.idCycle }}</small> }</span>
              <button type="button" class="astra-tool-icon" [disabled]="per.atCurrent" (click)="shift(1)" [title]="'libelle.navigation.cadre.periode-suivante' | texte" [attr.aria-label]="'libelle.navigation.cadre.periode-suivante-2' | texte"><span data-astra-icon="suivant" aria-hidden="true"></span></button>
              @if (!per.atCurrent) { <button type="button" class="astra-tool-text" (click)="today()">{{ 'libelle.commun.aujourdhui' | texte }}</button> }
            </div>
      }
    </ng-template>

    <!-- Mode clôture : visible sur toutes les pages tant que le cycle terminé attend sa clôture. -->
    @if (closingBanner(); as cb) {
      <div class="astra-closing-banner" role="status">
        <span data-astra-icon="cycle" aria-hidden="true"></span>
        <p><b>{{ cb.title }}</b> {{ cb.text }}</p>
        <a [routerLink]="url('cloture')" [queryParams]="ctx.carry()">{{ 'libelle.navigation.cadre.finaliser-la-cloture' | texte }}</a>
      </div>
    }

    @if (vues().length) {
      <nav class="gestion-vues" [attr.aria-label]="objectName() || ('libelle.navigation.ecrans.fiche-du-projet' | texte)">
        @for (vue of vues(); track vue.slug) {
          <a [routerLink]="vue.url" [queryParams]="ctx.carry()" [class.is-current]="vue.current" [attr.aria-current]="vue.current ? 'page' : null">{{ vue.label }}</a>
        }
      </nav>
    }

    <div class="astra-screen">
      @if (screen(); as s) { <ng-container *ngComponentOutlet="s" /> }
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
  `,
})
export class GestionHote extends GestionHoteController {}
