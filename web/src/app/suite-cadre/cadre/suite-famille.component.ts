import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe, texteDuSite } from '../../core/textes';
import { SuiteBadgeComponent } from '../blocs/suite-badge.component';
import { SuitePanelComponent } from '../blocs/suite-panel.component';
import { suiteToolCard } from '../contrat/suite-application';
import type { SuiteEnfantEtat } from '../contrat/suite-display';
import { suiteAscendance, suiteLigneeDuMembre, suiteMembre, suiteParente, suitePlaceFamiliale, type SuiteMembre } from '../contrat/suite-genealogie';
import { SuiteLinks } from './suite-links';

/**
 * Poupée 2 · une famille sur son accueil : d'où elle vient, de l'interface mère jusqu'à elle, puis ses enfants dans l'ordre des
 * naissances, même ceux qui vivent dans une autre application. Tout vient de l'arbre : un enfant de plus s'y montre sans rien écrire.
 *
 *     <rjs-suite-famille membre="mco" [etats]="enfants()" />     `etats` : le chiffre du moment de chaque enfant, par son id
 */
@Component({
  selector: 'rjs-suite-famille',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, SuiteBadgeComponent, SuitePanelComponent],
  template: `
    <rjs-suite-panel [title]="'libelle.suite.famille.titre' | texte: { nom: personne()?.nom ?? '' }" accent>
      <ol panelActions class="suite-ascendance" [attr.aria-label]="'libelle.suite.famille.ascendance' | texte">
        @for (ancetre of ascendance(); track ancetre.id) {
          <li [attr.title]="ancetre.place" [attr.aria-current]="ancetre.id === membre() ? 'true' : null">
            @if (ancetre.link && ancetre.id !== membre()) {
              <a [routerLink]="ancetre.link">{{ ancetre.prenom }}</a>
            } @else {
              {{ ancetre.prenom }}
            }
          </li>
        }
      </ol>
      <div class="suite-grid-cards">
        @for (enfant of enfants(); track enfant.id) {
          <article class="suite-card" [attr.data-hue]="teinte()" [attr.data-enfant]="enfant.id">
            <div class="suite-panel-head">
              <h3 class="suite-subtitle">{{ enfant.prenom }}</h3>
              @if (enfant.code) {
                <span class="suite-code" [attr.title]="'libelle.suite.cadre.code-outil' | texte">{{ enfant.code }}</span>
              }
            </div>
            <p class="suite-muted">{{ enfant.aide }}</p>
            @if (enfant.etat; as etat) {
              <p class="suite-enfant-etat"><rjs-suite-badge [label]="'' + etat.value" [tone]="etat.tone ?? 'neutral'" /> {{ etat.label }}</p>
            }
            <div class="suite-actions">
              <a class="suite-btn" [routerLink]="enfant.link" [attr.aria-label]="'libelle.suite.famille.ouvrir-enfant' | texte: { prenom: enfant.prenom }">
                {{ 'libelle.site.calendar.ouvrir' | texte }}
              </a>
              @if (enfant.ailleurs) {
                <rjs-suite-badge [label]="'libelle.suite.cadre.outil-ailleurs' | texte" />
              }
            </div>
          </article>
        }
      </div>
    </rjs-suite-panel>
  `,
  styles: [`
    .suite-ascendance {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ecart-6);
      margin: 0;
      padding: 0;
      list-style: none;
      color: var(--bpm-muted);
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
    }
    .suite-ascendance li + li::before {
      content: '›';
      margin-inline-end: var(--ecart-6);
    }
    .suite-enfant-etat { margin: 0; font-size: var(--fs-sm); }
    .suite-ascendance a { color: var(--astra-link); }
    .suite-ascendance [aria-current] { color: var(--bpm-text); }
  `],
})
export class SuiteFamilleComponent {
  private readonly links = inject(SuiteLinks);

  /** L'id de la famille dans l'arbre. */
  readonly membre = input.required<string>();
  readonly etats = input<Readonly<Record<string, SuiteEnfantEtat | null | undefined>>>({});

  protected readonly personne = computed(() => suiteMembre(this.membre()));
  protected readonly teinte = computed(() => {
    const personne = this.personne();
    return personne && suiteLigneeDuMembre(personne).teinte;
  });
  protected readonly ascendance = computed(() => {
    const personne = this.personne();
    return personne ? suiteAscendance(personne).map((ancetre) => ({
      id: ancetre.id, prenom: ancetre.prenom, place: suitePlaceFamiliale(ancetre), link: ancetre.ecran && this.links.link(ancetre.ecran),
    })) : [];
  });
  protected readonly enfants = computed(() => {
    const personne = this.personne();
    return personne ? suiteParente(personne).enfants.map((enfant) => this.carte(personne, enfant)) : [];
  });

  private carte(personne: SuiteMembre, enfant: SuiteMembre) {
    const outil = suiteToolCard(enfant.ecran ?? enfant.id);
    return {
      id: enfant.id, prenom: enfant.prenom, code: enfant.code, aide: outil ? texteDuSite(outil.help) : '',
      link: this.links.link(enfant.ecran ?? enfant.id), ailleurs: enfant.application !== personne.application, etat: this.etats()[enfant.id],
    };
  }
}
