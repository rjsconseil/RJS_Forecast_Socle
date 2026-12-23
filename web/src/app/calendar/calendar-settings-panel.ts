// Calendrier : le volet « Sources et affichage », ouvert ou refermé. L'ouverture à l'arrivée vient de la
// configuration, ou d'une adresse qui vise l'ancre du volet ; ensuite la personne et la page hôte décident.
import { afterNextRender, computed, effect, Injector, Signal, signal, untracked } from '@angular/core';
import { CalendarData } from './calendar.models';

/** Ce que le volet lit du composant. */
export interface SettingsHost {
  readonly injector: Injector;
  readonly element: HTMLElement;
  readonly fragment: Signal<string | null>;
  data(): CalendarData | null;
}

/** À créer dans un contexte d'injection (champ du composant) : l'ouverture à l'arrivée est un effet. */
export class CalendarSettingsPanel {
  /** Ancre du volet : un lien `#sources-et-affichage` l'ouvre et l'amène à l'écran. */
  readonly anchor = 'sources-et-affichage';
  readonly open = signal(false);
  readonly available = computed(() => !!this.host.data() && this.host.data()!.interaction?.access !== 'hidden');
  private identity = '';
  private handledFragment: string | null | undefined = undefined;

  constructor(private readonly host: SettingsHost) {
    effect(() => {
      const data = host.data();
      const fragment = host.fragment();
      if (!data) return;
      const identity = JSON.stringify([data.calendar.id, data.parameter?.revision]);
      untracked(() => {
        if (identity !== this.identity) {
          this.identity = identity;
          this.open.set(data.interaction?.access === 'expanded');
        }
        if (fragment !== this.handledFragment) {
          this.handledFragment = fragment;
          if (fragment === this.anchor && data.interaction?.access !== 'hidden') this.toggle(true);
        }
      });
    });
  }

  /** Ouvre ou referme le volet (bouton de la page hôte), et l'amène à l'écran à l'ouverture. */
  toggle(open = !this.open()) {
    this.open.set(open);
    if (open) afterNextRender(() => {
      const settings = this.host.element.querySelector<HTMLElement>('.calendar-360-settings');
      settings?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      settings?.querySelector('summary')?.focus({ preventScroll: true });
    }, { injector: this.host.injector });
  }
}
