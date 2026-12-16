import { ChangeDetectionStrategy, Component, computed, effect, inject, OnInit, signal, TemplateRef, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarteDesReglagesService } from '../../core/carte-des-reglages';
import { RjsfTexte } from '../../core/models';
import { TextePipe } from '../../core/rjsf-texte';
import { reglagesUrl } from '../../platform/reglage-du-site';
import { cleDeLAdresse } from './ciblage';
import { confierRail } from './reglages-rail';
import { cheminDeLaPhrase, phrasesDuTerme, RjsfTexteDonnees } from './rjsf-donnees';
import { UtiliseSur } from './utilise-sur';
import { inputValue } from '../../shared/dom-events';

/** Nombre de phrases montrées pour un terme avant « Voir les N ». */
export const PHRASES_MONTREES = 8;

/** Chiffres de la bande d'en-tête des termes. */
export function chiffresDesTermes(d: RjsfTexte | null) {
  const termes = d?.termes ?? [];
  return {
    termes: termes.length,
    employes: termes.filter((t) => t.emplois > 0).length,
    emplois: termes.reduce((n, t) => n + t.emplois, 0),
    feminins: termes.filter((t) => t.genre === 'f').length,
  };
}

/**
 * Réglages › RJSF TM › Dictionnaire et termes : chaque terme du dictionnaire du socle, ses formes (article, pluriel),
 * les phrases du catalogue qui l'emploient et les pages du site où il apparaît. Le mot se règle dans Vocabulaire.
 */
@Component({
  selector: 'astra-reglages-rjsf-termes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, UtiliseSur],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.rjsf-tm.chiffres-des-termes' | texte" [attr.aria-busy]="!donnees.donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.rjsf-texte.termes-du-dictionnaire' | texte }}</span><strong>{{ donnees.donnees() ? k.termes : '—' }}</strong><small>{{ 'libelle.astra.rjsf-texte.n-employes' | texte: { nombre: k.employes } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-tm.emplois-dans-les-phrases' | texte }}</span><strong>{{ donnees.donnees() ? k.emplois : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.trous-terme' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-tm.termes-feminins' | texte }}</span><strong>{{ donnees.donnees() ? k.feminins : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.articles-accordes' | texte }}</small></div>
        </div>
      </section>

      @if (donnees.erreur(); as e) { <p class="astra-calcul-error" role="alert">{{ e }}</p> }
      @if (!donnees.donnees() && !donnees.erreur()) { <p class="muted" role="status">{{ 'libelle.astra.rjsf-texte.chargement' | texte }}</p> }

      @if (donnees.donnees(); as d) {
        <section class="astra-rjsf-explication" aria-labelledby="termes-quoi">
          <h2 id="termes-quoi" class="astra-reglages-colonne-titre">{{ 'libelle.astra.rjsf-tm.comment-un-terme-secrit' | texte }}</h2>
          <p>{{ 'libelle.astra.rjsf-tm.terme-explication' | texte }}</p>
          <p class="muted">{{ 'libelle.astra.rjsf-texte.lead-dictionnaire' | texte }} <a [routerLink]="vocabulaireUrl">{{ 'libelle.astra.rjsf-texte.ouvrir-le-vocabulaire' | texte }}</a></p>
        </section>

        <table class="astra-table astra-calculs-table astra-rjsf-termes" [attr.aria-label]="'libelle.astra.rjsf-texte.dictionnaire-du-socle' | texte">
          <thead><tr>
            <th scope="col">{{ 'libelle.astra.rjsf-texte.terme' | texte }}</th>
            <th scope="col">{{ 'libelle.astra.rjsf-texte.trou' | texte }}</th>
            <th scope="col">{{ 'libelle.astra.rjsf-texte.formes' | texte }}</th>
            <th scope="col" class="num">{{ 'libelle.astra.rjsf-texte.phrases' | texte }}</th>
          </tr></thead>
          <tbody>
            @for (t of termes(); track t.cle) {
              <tr [attr.data-terme]="t.cle" [attr.data-reglage]="t.cle" [class.is-open]="ouvert() === t.cle">
                <th scope="row"><button type="button" class="astra-ensemble-toggle" [attr.aria-expanded]="ouvert() === t.cle" (click)="basculer(t.cle)">{{ t.mot }}</button></th>
                <td><code>{{ trou(t.cle) }}</code></td>
                <td>{{ t.formes.le }} · {{ t.formes.un }} · {{ t.formes.pluriel }}</td>
                <td class="num">{{ t.emplois || '—' }}</td>
              </tr>
              @if (ouvert() === t.cle) {
                @let phrases = phrasesDe(t.cle);
                <tr class="astra-calculs-fiche"><td colspan="4">
                  <astra-utilise-sur [cle]="t.cle" />
                  @if (phrases.length) {
                    <p><b>{{ 'libelle.astra.rjsf-tm.phrases-qui-lemploient' | texte: { nombre: phrases.length } }}</b></p>
                    <ul class="astra-rjsf-phrases">
                      @for (p of phrases.slice(0, toutes() ? phrases.length : limite); track p.cle) {
                        <li><q>{{ p.rendu }}</q> <small class="muted"><code>{{ p.cle }}</code></small></li>
                      }
                    </ul>
                    @if (!toutes() && phrases.length > limite) {
                      <button type="button" class="btn btn-secondary" (click)="toutes.set(true)">{{ 'libelle.astra.ensemble.voir-les' | texte: { nombre: phrases.length } }}</button>
                    }
                  } @else {
                    <p class="muted">{{ 'libelle.astra.rjsf-tm.aucune-phrase' | texte }}</p>
                  }
                  <p><a [routerLink]="vocabulaireUrl" [queryParams]="{ cle: t.cle }">{{ 'libelle.astra.rjsf-tm.regler-le-mot' | texte }}</a></p>
                </td></tr>
              }
            }
          </tbody>
        </table>
      }
    </div>

    <ng-template #rail>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        <label for="termes-recherche">{{ 'libelle.astra.rjsf-tm.chercher-un-terme' | texte }}</label>
        <input id="termes-recherche" type="search" [value]="recherche()" (input)="recherche.set(inputValue($event))" />
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p><a [routerLink]="vocabulaireUrl">{{ 'libelle.astra.rjsf-texte.ouvrir-le-vocabulaire' | texte }}</a></p>
      </section>
    </ng-template>
  `,
})
export class ReglagesRjsfTermesPage implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly donnees = inject(RjsfTexteDonnees);
  private readonly carte = inject(CarteDesReglagesService);
  protected readonly vocabulaireUrl = reglagesUrl('vocabulaire');
  protected readonly limite = PHRASES_MONTREES;
  protected readonly recherche = signal('');
  protected readonly ouvert = signal<string | null>(null);
  protected readonly toutes = signal(false);
  protected readonly chiffres = computed(() => chiffresDesTermes(this.donnees.donnees()));
  protected readonly termes = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return (this.donnees.donnees()?.termes ?? []).filter((t) => !q || t.mot.toLowerCase().includes(q) || t.cle.toLowerCase().includes(q))
      .sort((a, b) => b.emplois - a.emplois || a.mot.localeCompare(b.mot, 'fr'));
  });
  private readonly cible = cleDeLAdresse();
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
    effect(() => {
      const cle = this.cible();
      if (cle && this.donnees.donnees()?.termes.some((t) => t.cle === cle)) untracked(() => this.ouvert.set(cle));
    });
  }

  ngOnInit(): void {
    void this.donnees.charger();
    void this.carte.charger();
  }

  protected trou(cle: string): string {
    return `{terme:${cle}}`;
  }

  protected phrasesDe(cle: string) {
    return phrasesDuTerme(this.donnees.donnees()?.textesDeLInterface.textes ?? [], cle).map(cheminDeLaPhrase);
  }

  protected basculer(cle: string): void {
    this.ouvert.set(this.ouvert() === cle ? null : cle);
    this.toutes.set(false);
  }
}
