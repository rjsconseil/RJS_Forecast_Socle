import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { textesALaLecture } from '../../../core/rjsf-texte/textes';
import { TextePipe } from '../../../core/textes';
import { LIFE_PROJECT_CHAIN } from '../../../users/onboarding';
import { BpmPageFrame } from '../ui/page-frame';

const WHY = textesALaLecture([
  { title: 'libelle.bpm.start.il-porte-votre-budget', detail: 'libelle.bpm.start.vos-entrees-et-vos-sorties-vivent' },
  { title: 'libelle.bpm.start.il-finance-vos-projets-de-la', detail: 'libelle.bpm.start.un-voyage-un-equipement-une-formation' },
  { title: 'libelle.bpm.start.il-fait-grandir-votre-patrimoine', detail: 'libelle.bpm.start.le-resultat-de-chaque-periode-cloturee' },
]);

/**
 * Accueil de « Démarrer un projet », réservé au visiteur non connecté : ce qu'est le projet de vie et
 * pourquoi il précède toutes les fonctionnalités. Il se crée une seule fois, avec son user, puis se
 * modifie dans « Gestion du projet de vie ».
 */
@Component({
  selector: 'bpm-start-page',
  imports: [TextePipe, RouterLink, BpmPageFrame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <bpm-page
      [title]="'libelle.bpm.start.demarrer-un-projet' | texte"
      [kicker]="'libelle.bpm.start.votre-point-de-depart' | texte"
      [lead]="'libelle.bpm.start.avant-de-piloter-un-budget-ou-un-projet' | texte"
    >
      <a primary class="app-hero-action" routerLink="/creer/projet-de-vie">{{ 'libelle.bpm.start.creer-mon-projet-de-vie' | texte }}</a>
      <a actions class="btn btn-secondary" routerLink="/utilisateurs">{{ 'libelle.bpm.start.jai-deja-un-projet-de-vie-me-connecter' | texte }}</a>

      <section class="bpm-card st-block" aria-labelledby="st-what">
        <h2 id="st-what">{{ 'libelle.bpm.start.quest-ce-que-le-projet-de-vie' | texte }}</h2>
        <p>
          {{ 'libelle.bpm.start.cest-le-cadre-de-toute-votre-vie-financi' | texte }} <strong>{{ 'libelle.bpm.start.un-seul-par-profil' | texte }}</strong>{{ 'libelle.bpm.start.il-reunit-votre-budget-du-quotidien-votr' | texte }}
        </p>
      </section>

      <section class="st-block" aria-labelledby="st-why">
        <h2 id="st-why">{{ 'libelle.bpm.start.pourquoi-le-creer-en-premier' | texte }}</h2>
        <div class="st-grid">
          @for (w of why; track w.title) {
            <article class="bpm-card"><h3>{{ w.title }}</h3><p>{{ w.detail }}</p></article>
          }
        </div>
        <p class="bpm-help">{{ 'aide.demarrer.sansProjetDeVie' | texte }}</p>
      </section>

      <section class="bpm-card st-block" aria-labelledby="st-chain">
        <h2 id="st-chain">{{ 'libelle.bpm.start.ce-qui-est-cree-une-seule-fois-et-en-une' | texte }}</h2>
        <ol class="st-chain">
          @for (step of chain; track step.title) {
            <li><strong>{{ step.title }}</strong><small>{{ step.detail }}</small></li>
          }
        </ol>
        <p class="bpm-help">
          {{ 'aide.demarrer.ensuite' | texte }} <strong>{{ 'libelle.bpm.start.ma-vision-budgetaire-gestion-du-projet-d' | texte }}</strong> {{ 'libelle.bpm.start.il-nest-supprime-quavec-votre-profil' | texte }}
        </p>
        <div class="bpm-actions"><a class="btn btn-primary" routerLink="/creer/projet-de-vie">{{ 'libelle.bpm.start.creer-mon-projet-de-vie-2' | texte }}</a></div>
      </section>
    </bpm-page>
  `,
  styles: `
    .st-block { display: grid; gap: var(--ecart-12, 12px); margin-top: var(--ecart-24, 24px); }
    .st-block h2, .st-block h3 { margin: 0; }
    .st-block p { margin: 0; }
    .st-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: var(--ecart-12, 12px); }
    .st-grid .bpm-card { display: grid; gap: 6px; }
    .st-chain { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin: 0; padding-left: 1.2em; }
    .st-chain li { display: grid; gap: 2px; }
  `,
})
export class BpmStartPage {
  protected readonly why = WHY;
  protected readonly chain = LIFE_PROJECT_CHAIN;
}
