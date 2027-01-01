import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, output, signal, viewChild } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { suiteModal } from './suite-modal';

/**
 * Poupée 6 · le tiroir : un détail ou une saisie, sans quitter l'écran. Échap, la croix et un clic à côté le ferment ;
 * c'est l'écran qui décide (`closed`), pour garder une saisie refusée. Les gestes posés dans `drawerActions` restent visibles
 * en bas du tiroir quand son contenu défile.
 */
@Component({
  selector: 'rjs-suite-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -- clic à côté du tiroir ; au clavier, Échap le ferme -->
    <dialog #dialog class="suite-drawer-panel" [attr.aria-label]="title()" (cancel)="onCancel($event)" (click)="onAside($event)">
      @if (open()) {
        <header class="suite-drawer-head">
          <div class="suite-drawer-titles">
            @if (subtitle()) {
              <span class="suite-drawer-sub">{{ subtitle() }}</span>
            }
            <h2 class="suite-drawer-title">{{ title() }}</h2>
          </div>
          <button type="button" class="suite-drawer-close" [attr.aria-label]="'libelle.commun.fermer' | texte" (click)="closed.emit()">
            <span aria-hidden="true">{{ 'libelle.commun.x' | texte }}</span>
          </button>
        </header>
        <div class="suite-drawer-body">
          <ng-content />
          @if (refusal(); as text) {
            <p class="suite-alert suite-alert-error" role="alert">{{ text }}</p>
          }
        </div>
        <footer class="suite-drawer-foot"><ng-content select="[drawerActions]" /></footer>
      }
    </dialog>
  `,
  styleUrl: './suite-drawer.component.scss',
})
export class SuiteDrawerComponent {
  readonly open = input(false);
  readonly title = input('');
  readonly subtitle = input('');
  /** Le refus du serveur, dit ici : derrière le tiroir, personne ne le lirait. */
  readonly error = input<string | null>(null);
  readonly closed = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** Un refus d'avant l'ouverture ne parle pas de cette saisie : il reste tu jusqu'à ce que l'écran l'efface. */
  private readonly earlier = signal<string | null>(null);
  protected readonly refusal = computed(() => (this.error() === this.earlier() ? null : this.error()));

  constructor() {
    suiteModal(this.dialog, this.open);
    effect(() => {
      if (!this.open() || this.error() === null) this.earlier.set(this.error());
    });
  }

  /** Échap : le navigateur propose de fermer, l'écran tranche. */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this.closed.emit();
  }

  protected onAside(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closed.emit();
  }
}
