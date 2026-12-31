import { DestroyRef, effect, inject, Injectable, signal, TemplateRef, type Signal } from '@angular/core';

/** Ce qu'une page de la section Réglages confie au cadre : ses modules de la colonne d'outils (Priorité, Autres actions, Affiner). */
@Injectable()
export class ReglagesCadre {
  readonly rail = signal<TemplateRef<unknown> | null>(null);
  /** Le compte voit la page sans pouvoir la régler : une page éteint alors les écritures de sa colonne d'outils. */
  readonly lectureSeule = signal(false);
}

/** À appeler dans le constructeur d'une page : son modèle `#rail` va dans la colonne d'outils, et en sort avec elle. */
export function confierRail(template: Signal<TemplateRef<unknown> | undefined>): void {
  const cadre = inject(ReglagesCadre, { optional: true });
  if (!cadre) return;
  effect(() => cadre.rail.set(template() ?? null));
  inject(DestroyRef).onDestroy(() => cadre.rail.set(null));
}
