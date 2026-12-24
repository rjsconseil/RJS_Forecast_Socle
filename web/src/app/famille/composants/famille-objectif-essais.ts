import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { effetDeLEssai, essaisUtiles, sansRythme, type Objectif } from '../tampon';

/** Le premier essai montré : 50 € de plus par cycle. */
const D_ABORD = 5000;

/** « Et si on ajoutait 50 € par cycle ? » : quelques montants à toucher, et le mois où l'objectif serait atteint. Rien ne s'enregistre. */
@Component({
  selector: 'famille-objectif-essais',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CentsPipe, TextePipe],
  template: `
    @if (choisi(); as c) {
      <div class="fam-essai">
        <div role="group" [attr.aria-label]="titre() | texte">
          <b aria-hidden="true">{{ titre() | texte }}</b>
          @for (e of essais(); track e.id) {
            <button type="button" [attr.aria-pressed]="e.id === c.id" (click)="choix.set(e.id)">{{ (depart() ? '' : '+') }}{{ e.plusCents | cents: 'carte' }}@if (e.juste) { <small>{{ 'libelle.famille.objectif.essai.juste' | texte }}</small> }</button>
          }
        </div>
        <p aria-live="polite">{{ effet(objectif(), c) }}</p>
      </div>
    }
  `,
})
export class FamilleObjectifEssais {
  readonly objectif = input.required<Objectif>();
  protected readonly essais = computed(() => essaisUtiles(this.objectif()));
  protected readonly depart = computed(() => sansRythme(this.objectif()));
  protected readonly titre = computed(() => (this.depart() ? 'libelle.famille.objectif.essai.titre-depart' : 'libelle.famille.objectif.essai.titre'));
  protected readonly choix = linkedSignal({ source: () => this.objectif().id, computation: () => '' });
  protected readonly choisi = computed(() => this.essais().find((e) => e.id === this.choix()) ?? this.essais().find((e) => e.plusCents >= D_ABORD) ?? this.essais()[0] ?? null);
  protected readonly effet = effetDeLEssai;
}
