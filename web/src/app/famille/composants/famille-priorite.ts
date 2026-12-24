import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';

export type TonDePriorite = 'danger' | 'attente' | 'succes' | 'info';
const SIGNES: Record<TonDePriorite, string> = { danger: 'echeance', attente: 'echeance', succes: 'cloture', info: 'objectifs' };

/**
 * Ce qui compte d'abord sur la page ouverte, dans la colonne de droite. Avec `lien`, tout le bloc mène à la page qui règle
 * le point ; avec `action`, un bouton fait le geste ici ; sans l'un ni l'autre, c'est une simple nouvelle.
 */
@Component({
  selector: 'famille-priorite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'fam-priorite', '[attr.data-ton]': 'ton()' },
  template: `
    <span class="fam-priorite-signe" [attr.data-astra-icon]="signe()" aria-hidden="true"></span>
    <div>
      @if (lien(); as adresse) { <a [routerLink]="adresse" [queryParams]="requete()"><b>{{ titre() }}</b></a> } @else { <b>{{ titre() }}</b> }
      @if (detail()) { <small>{{ detail() }}</small> }
      @if (action() && !lien()) { <button type="button" class="btn btn-secondary fam-petit" (click)="agir.emit()">{{ action() }}</button> }
    </div>
  `,
})
export class FamillePriorite {
  readonly ton = input<TonDePriorite>('info');
  /** Textes déjà traduits : ils nomment l'objet concerné. */
  readonly titre = input.required<string>();
  readonly detail = input<string | null | undefined>(null);
  readonly lien = input<string | null | undefined>(null);
  readonly requete = input<Params | null | undefined>(null);
  readonly action = input<string | null | undefined>(null);
  readonly agir = output<void>();
  protected readonly signe = computed(() => SIGNES[this.ton()]);
}
