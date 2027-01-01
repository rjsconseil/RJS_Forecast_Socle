import { Directive, ElementRef, inject, output } from '@angular/core';

/** Ce qui a déjà son propre geste dans la ligne : un bouton ou un lien y fait ce qu'il dit, sans ouvrir la ligne. */
const OWN_GESTURE = 'a, button, input, select, textarea, label';

/**
 * Poupée 6 · la ligne ou la carte qui s'ouvre : à la souris en cliquant dessus, au clavier avec Entrée. Les boutons et les
 * liens qu'elle contient gardent leur geste.
 *
 *     <tr (suiteOpen)="ouvrir(ticket.id)">…</tr>
 */
@Directive({
  selector: '[suiteOpen]',
  host: {
    class: 'suite-row-click',
    tabindex: '0',
    '[attr.role]': 'role',
    '(click)': 'onClick($event)',
    '(keydown.enter)': 'onEnter($event)',
  },
})
export class SuiteOpenDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** Une ligne de tableau reste une ligne pour la lecture d'écran. */
  protected readonly role = this.host.tagName === 'TR' ? null : 'button';
  readonly suiteOpen = output<void>();

  protected onClick(event: Event): void {
    const gesture = (event.target as Element).closest(OWN_GESTURE);
    if (!gesture || gesture === this.host || !this.host.contains(gesture)) this.suiteOpen.emit();
  }

  protected onEnter(event: Event): void {
    if (event.target === this.host) this.suiteOpen.emit();
  }
}
