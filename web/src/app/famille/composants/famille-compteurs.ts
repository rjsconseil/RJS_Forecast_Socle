import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Un groupe compté : son nom, combien il y en a, et la pastille de son statut ou le ton d'un retard. */
export interface Compteur { cle: string; libelle: string; nombre: number; teinte?: 'todo' | 'blocked' | 'doing' | 'done'; ton?: 'danger' | 'attente' }

/** Des compteurs en tête de page : on lit où on en est, un clic ne garde que ce groupe, un second clic remontre tout. */
@Component({
  selector: 'famille-compteurs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fam-compteurs', role: 'group', '[class.is-compact]': 'compact()', '[attr.aria-label]': 'label()' },
  template: `
    @for (c of compteurs(); track c.cle) {
      @let actif = choisi() === c.cle;
      <button type="button" [attr.aria-pressed]="actif" [attr.data-ton]="c.nombre ? c.ton : null" [disabled]="!c.nombre && !actif" (click)="choisir.emit(actif ? null : c.cle)">
        <span>@if (c.teinte) { <i class="status-dot" [attr.data-status]="c.teinte" aria-hidden="true"></i> }{{ c.libelle }}</span><b>{{ c.nombre }}</b>
      </button>
    }
  `,
})
export class FamilleCompteurs {
  readonly compteurs = input.required<readonly Compteur[]>();
  /** Le groupe gardé seul, ou rien. */
  readonly choisi = input('');
  /** Ce que comptent ces nombres, pour un lecteur d'écran. */
  readonly label = input.required<string>();
  /** Sur une ligne, au-dessus d'une liste ; en grand, en tête de page. */
  readonly compact = input(false);
  readonly choisir = output<string | null>();
}
