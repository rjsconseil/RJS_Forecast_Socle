import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleTextePipe, nomDeLEtape, phraseDeLEtape, tonDeLEtape, type LectureCloture } from '../tampon';

/**
 * Une étape numérotée de la clôture : son nom, où elle en est, son geste (`<div actions>`) et son contenu à déplier.
 * Repliée, elle garde sa phrase : on sait quoi faire sans l'ouvrir.
 */
@Component({
  selector: 'famille-cloture-etape',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleTextePipe],
  host: { class: 'astra-card fam-cloture-etape', role: 'region', '[id]': "'etape-' + cle()", '[attr.aria-labelledby]': "'fam-etape-' + cle()", '[attr.data-ton]': 'ton()', '[class.is-repliee]': '!ouverte()' },
  template: `
    @if (etape(); as e) {
      <header>
        <span class="fam-numero" aria-hidden="true">@if (e.etat === 'a_jour') { <i data-astra-icon="cloture"></i> } @else { {{ numero() }} }</span>
        <div>
          <h2 [id]="'fam-etape-' + cle()"><button type="button" class="fam-section-bascule" [attr.aria-expanded]="ouverte()" (click)="basculer.emit()">{{ titre() }}<span data-astra-icon="suivant" aria-hidden="true"></span></button></h2>
          <p>{{ phrase() }}</p>
        </div>
        @if (!lecture().cycle.clos) { <span class="fam-etat" [attr.data-ton]="ton()">{{ e.etat | familleTexte: 'etatEtape' }}@if (e.nombre) { · {{ e.nombre }}<span class="visually-hidden">{{ 'libelle.famille.cloture.etape.points' | texte }}</span> }</span> }
        <ng-content select="[actions]" />
      </header>
      @if (ouverte()) { <div class="fam-etape-contenu"><ng-content /></div> }
    }
  `,
})
export class FamilleClotureEtape {
  readonly lecture = input.required<LectureCloture>();
  readonly cle = input.required<string>();
  readonly ouverte = input(true);
  readonly basculer = output<void>();
  private readonly rang = computed(() => this.lecture().etapes.findIndex((e) => e.cle === this.cle()));
  protected readonly etape = computed(() => this.lecture().etapes[this.rang()] ?? null);
  protected readonly numero = computed(() => this.rang() + 1);
  protected readonly titre = computed(() => nomDeLEtape(this.cle(), this.lecture().cycle.cle));
  protected readonly phrase = computed(() => { const e = this.etape(); return e ? phraseDeLEtape(this.lecture(), e) : ''; });
  protected readonly ton = computed(() => tonDeLEtape(this.etape()?.etat ?? ''));
}
