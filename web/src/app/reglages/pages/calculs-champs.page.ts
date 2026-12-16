import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { ControleEcrans } from '../../core/models';
import { PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { confierRail } from './reglages-rail';
import { CalculsDecoupage } from './calculs-decoupage';
import { ReglagesDictionnaireDesChamps } from './controle-ecrans';
import { inputValue } from '../../shared/dom-events';

/** Chiffres de la bande d'en-tête des champs calculés. */
export function chiffresDesChamps(c: ControleEcrans | null) {
  const champs = c?.champs ?? [];
  return {
    champs: champs.length,
    regles: champs.filter((f) => f.nomDOrigine && f.nom !== f.nomDOrigine).length,
    sansNom: c?.totaux.champsSansNom ?? 0,
    sansSource: c?.totaux.champsSansSource ?? 0,
    couverture: c?.totaux.couverture ?? 0,
  };
}

/** Réglages › Calculs › Champs calculés : le dictionnaire des champs, sorti de la page des formules. */
@Component({
  selector: 'astra-reglages-calculs-champs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, PercentPipe, CalculsDecoupage, ReglagesDictionnaireDesChamps],
  template: `
    <div class="astra-page astra-reglages-page">
      <astra-calculs-decoupage courante="calculs-champs" />
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.calculs-champs.chiffres' | texte" [attr.aria-busy]="!controle()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.calculs-champs.champs' | texte }}</span><strong>{{ controle() ? k.champs : '—' }}</strong><small>{{ 'libelle.astra.calculs-champs.au-dictionnaire' | texte }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.calculs-champs.couverture' | texte }}</span><strong>{{ controle() ? (k.couverture | pct) : '—' }}</strong><small>{{ 'libelle.astra.calculs-champs.chiffres-a-source-nommee' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.regles ? 'set' : null"><span>{{ 'libelle.commun.regles-ici' | texte }}</span><strong>{{ controle() ? k.regles : '—' }}</strong><small>{{ 'libelle.astra.calculs-champs.noms-changes' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.sansNom || k.sansSource ? 'warning' : null"><span>{{ 'libelle.astra.calculs-champs.a-completer' | texte }}</span><strong>{{ controle() ? k.sansNom + k.sansSource : '—' }}</strong><small>{{ 'libelle.astra.calculs-champs.sans-nom-ou-sans-source' | texte }}</small></div>
        </div>
      </section>
      @if (controle(); as c) {
        <div class="astra-controle"><astra-dictionnaire-des-champs [controle]="c" [recherche]="recherche()" /></div>
      } @else if (erreur()) {
        <p class="astra-calcul-error" role="alert">{{ erreur() }}</p>
      } @else {
        <p class="muted" role="status">{{ 'libelle.astra.calculs-champs.chargement' | texte }}</p>
      }
    </div>
    <ng-template #rail>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        <label for="champs-recherche">{{ 'libelle.commun.chercher' | texte }}</label>
        <input id="champs-recherche" type="search" [placeholder]="'libelle.astra.calculs-champs.nom-champ-ou-ecran' | texte" [value]="recherche()" (input)="recherche.set(inputValue($event))" />
      </section>
    </ng-template>
  `,
})
export class ReglagesCalculsChampsPage implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly api = inject(Api);
  protected readonly controle = signal<ControleEcrans | null>(null);
  protected readonly erreur = signal<string | null>(null);
  protected readonly recherche = signal('');
  protected readonly chiffres = computed(() => chiffresDesChamps(this.controle()));
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
  }

  async ngOnInit() {
    try {
      this.controle.set(await this.api.controleEcrans());
    } catch (e) {
      this.erreur.set('Le dictionnaire des champs n’a pas pu être lu : ' + toApiError(e).message);
    }
  }
}
