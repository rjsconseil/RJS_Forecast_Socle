import { ChangeDetectionStrategy, Component, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { ControleEcrans } from '../../core/models';
import { PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { confierRail } from './reglages-rail';
import { CalculsDecoupage } from './calculs-decoupage';
import { ReglagesControleEcrans } from './controle-ecrans';
import { inputValue } from '../../shared/dom-events';

/** Réglages › Calculs › Contrôle des écrans : écran par écran, d'où viennent les chiffres affichés. */
@Component({
  selector: 'astra-reglages-calculs-ecrans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, PercentPipe, CalculsDecoupage, ReglagesControleEcrans],
  template: `
    <div class="astra-page astra-reglages-page">
      <astra-calculs-decoupage courante="calculs-ecrans" />
      @let t = controle()?.totaux;
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.calculs-ecrans.chiffres' | texte" [attr.aria-busy]="!controle()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.calculs.conformite-des-ecrans' | texte }}</span><strong>{{ t ? (t.conformite | pct) : '—' }}</strong><small>{{ 'libelle.astra.calculs-ecrans.ecrans-conformes' | texte: { conformes: t?.ecransConformes ?? 0, ecrans: t?.ecrans ?? 0 } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.calculs-ecrans.chiffres-affiches' | texte }}</span><strong>{{ t ? t.affichages : '—' }}</strong><small>{{ 'libelle.astra.calculs-ecrans.dont-registre' | texte: { nombre: t?.registre ?? 0 } }}</small></div>
          <div class="astra-kpi" [attr.data-state]="t?.calculs ? 'warning' : null"><span>{{ 'libelle.astra.calculs-ecrans.calcules-a-lecran' | texte }}</span><strong>{{ t ? t.calculs : '—' }}</strong><small>{{ 'libelle.astra.calculs-ecrans.hors-registre' | texte }}</small></div>
        </div>
      </section>
      @if (controle(); as c) {
        <div class="astra-controle"><astra-controle-ecrans [controle]="c" [recherche]="recherche()" /></div>
      } @else if (erreur()) {
        <p class="astra-calcul-error" role="alert">{{ erreur() }}</p>
      } @else {
        <p class="muted" role="status">{{ 'libelle.astra.calculs-ecrans.chargement' | texte }}</p>
      }
    </div>
    <ng-template #rail>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        <label for="ecrans-recherche">{{ 'libelle.commun.chercher' | texte }}</label>
        <input id="ecrans-recherche" type="search" [placeholder]="'libelle.astra.calculs-ecrans.nom-de-lecran' | texte" [value]="recherche()" (input)="recherche.set(inputValue($event))" />
      </section>
    </ng-template>
  `,
})
export class ReglagesCalculsEcransPage implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly api = inject(Api);
  protected readonly controle = signal<ControleEcrans | null>(null);
  protected readonly erreur = signal<string | null>(null);
  protected readonly recherche = signal('');
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
  }

  async ngOnInit() {
    try {
      this.controle.set(await this.api.controleEcrans());
    } catch (e) {
      this.erreur.set('Le contrôle des écrans n’a pas pu être lu : ' + toApiError(e).message);
    }
  }
}
