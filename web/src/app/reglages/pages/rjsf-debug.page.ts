import { ChangeDetectionStrategy, Component, computed, inject, OnInit, TemplateRef, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/rjsf-texte';
import { reglagesUrl } from '../../platform/reglage-du-site';
import { confierRail } from './reglages-rail';
import { RjsfTexteDonnees } from './rjsf-donnees';
import { debugParRaison } from './textes.page';

/**
 * Réglages › RJSF TM › Débug : les emplois des termes du dictionnaire à relire (mots à plusieurs sens, mots qui ne
 * suivent pas le genre, affichages changés par le remplacement), relevés par `npm run rjsf:termes`.
 */
@Component({
  selector: 'astra-reglages-rjsf-debug',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink],
  template: `
    <div class="astra-page astra-reglages-page">
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.rjsf-tm.chiffres-du-debug' | texte" [attr.aria-busy]="!donnees.donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.rjsf-tm.emplois-a-relire' | texte }}</span><strong>{{ donnees.donnees() ? total() : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.n-raisons' | texte: { nombre: debug().length } }}</small></div>
        </div>
      </section>
      @if (donnees.erreur(); as e) { <p class="astra-calcul-error" role="alert">{{ e }}</p> }
      @if (!donnees.donnees() && !donnees.erreur()) { <p class="muted" role="status">{{ 'libelle.astra.rjsf-texte.chargement' | texte }}</p> }
      @if (donnees.donnees()) {
      <section class="astra-rjsf-debug" aria-labelledby="rjsf-debug">
        <h2 class="astra-reglages-colonne-titre" id="rjsf-debug">{{ 'libelle.astra.rjsf-texte.debug' | texte }}</h2>
        <p class="astra-controle-lead">{{ 'libelle.astra.rjsf-texte.lead-debug' | texte }}</p>
        @for (g of debug(); track g.raison) {
          @switch (g.raison) {
            @case ('affichage') {
              <h3 class="astra-param-famille" data-raison="affichage">{{ 'libelle.astra.rjsf-texte.debug-affichage' | texte }} <small class="muted">{{ g.total }}</small></h3>
              <p class="muted">{{ 'libelle.astra.rjsf-texte.debug-affichage-lead' | texte }}</p>
            }
            @case ('genre') {
              <h3 class="astra-param-famille" data-raison="genre">{{ 'libelle.astra.rjsf-texte.debug-genre' | texte }} <small class="muted">{{ g.total }}</small></h3>
              <p class="muted">{{ 'libelle.astra.rjsf-texte.debug-genre-lead' | texte }}</p>
            }
            @default {
              <h3 class="astra-param-famille" data-raison="sens">{{ 'libelle.astra.rjsf-texte.debug-sens' | texte }} <small class="muted">{{ g.total }}</small></h3>
              <p class="muted">{{ 'libelle.astra.rjsf-texte.debug-sens-lead' | texte }}</p>
            }
          }
          @for (x of g.termes; track x.terme) {
            <details class="astra-textes-famille" [attr.data-debug-terme]="x.terme">
              <summary><h4 class="astra-param-famille">{{ x.mot }} <small class="muted">{{ 'libelle.astra.rjsf-texte.n-emplois' | texte: { nombre: x.cas.length } }}</small></h4></summary>
              @if (g.raison === 'sens') { <p class="muted">{{ x.cas[0].detail }}</p> }
              <ul class="astra-rjsf-debug-cas">
                @for (a of x.cas; track a.cle) {
                  <li>
                    <code>{{ a.cle }}</code>
                    <q>{{ a.cle | texte }}</q>
                    @if (g.raison === 'genre') { <small class="muted">{{ a.detail }}</small> }
                    @if (g.raison === 'affichage') { <small class="astra-vocabulaire-refus">{{ 'libelle.astra.rjsf-texte.avant' | texte: { avant: a.avant } }}</small> }
                  </li>
                }
              </ul>
            </details>
          }
        } @empty {
          <p class="muted">{{ 'libelle.astra.rjsf-texte.debug-vide' | texte }}</p>
        }
      </section>
      }
    </div>

    <ng-template #rail>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p><a [routerLink]="termesUrl">{{ 'libelle.astra.rjsf-tm.voir-les-termes' | texte }}</a></p>
        <p><a [routerLink]="vocabulaireUrl">{{ 'libelle.astra.rjsf-texte.ouvrir-le-vocabulaire' | texte }}</a></p>
      </section>
    </ng-template>
  `,
})
export class ReglagesRjsfDebugPage implements OnInit {
  protected readonly donnees = inject(RjsfTexteDonnees);
  protected readonly termesUrl = reglagesUrl('rjsf-termes');
  protected readonly vocabulaireUrl = reglagesUrl('vocabulaire');
  protected readonly debug = computed(() => {
    const d = this.donnees.donnees();
    return debugParRaison(d?.debug ?? [], Object.fromEntries((d?.termes ?? []).map((t) => [t.cle, t.mot])));
  });
  protected readonly total = computed(() => this.debug().reduce((n, g) => n + g.total, 0));
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
  }

  ngOnInit(): void {
    void this.donnees.charger();
  }
}
