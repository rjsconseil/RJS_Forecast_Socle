import { Directive, ElementRef, afterRenderEffect, inject, input } from '@angular/core';

/** L'objet d'où l'on vient : entouré, et ramené à l'écran la première fois. `[familleVise]="vise() === t.id"`. */
@Directive({ selector: '[familleVise]', host: { '[class.is-vise]': 'familleVise()' } })
export class FamilleVise {
  readonly familleVise = input(false);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  constructor() { afterRenderEffect(() => { if (this.familleVise()) this.element.scrollIntoView?.({ block: 'center' }); }); }
}
