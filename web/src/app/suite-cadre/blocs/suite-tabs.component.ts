import { ChangeDetectionStrategy, Component, ElementRef, inject, input, model } from '@angular/core';
import { TextePipe } from '../../core/textes';
import type { SuiteTabItem } from '../contrat/suite-display';

/**
 * Poupée 6 · les onglets à l'intérieur d'un outil : des vues d'un même sujet, qui ne changent pas d'adresse. Au clavier,
 * les flèches, Début et Fin passent de l'un à l'autre. Un écran qui a sa propre adresse est un outil, pas un onglet : il se
 * déclare dans la fiche.
 *
 *     readonly vues: readonly SuiteTabItem<Vue>[] = [{ id: 'liste', key: 'libelle.…' }, { id: 'frise', key: 'libelle.…' }];
 *     <rjs-suite-tabs [tabs]="vues" [(active)]="vue" />
 */
@Component({
  selector: 'rjs-suite-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  host: { class: 'suite-tabs', role: 'tablist', '[attr.aria-label]': 'label() || null', '(keydown)': 'onKey($event)' },
  template: `
    @for (tab of tabs(); track tab.id) {
      <button
        type="button"
        role="tab"
        class="suite-tab"
        [class.suite-tab-active]="tab.id === active()"
        [attr.aria-selected]="tab.id === active()"
        [attr.tabindex]="tab.id === active() ? 0 : -1"
        (click)="active.set(tab.id)"
      >
        {{ tab.key ? (tab.key | texte) : tab.label }}
        @if (tab.count !== undefined && tab.count !== null) {
          <span class="suite-tab-count">{{ tab.count }}</span>
        }
      </button>
    }
  `,
})
export class SuiteTabsComponent<T extends string = string> {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly tabs = input.required<readonly SuiteTabItem<T>[]>();
  readonly active = model.required<T>();
  readonly label = input('');

  protected onKey(event: KeyboardEvent): void {
    const tabs = this.tabs();
    const at = tabs.findIndex((tab) => tab.id === this.active());
    const to = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
    if (to === null || tabs.length === 0) return;
    event.preventDefault();
    const index = (to + tabs.length) % tabs.length;
    this.active.set(tabs[index].id);
    this.host.nativeElement.querySelectorAll<HTMLElement>('[role="tab"]')[index]?.focus();
  }
}
