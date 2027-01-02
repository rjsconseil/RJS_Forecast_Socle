// Amène à l'écran un élément de la fiche projet après le rendu : champ à compléter, volet replié, partie d'une fenêtre.
import { afterNextRender, DOCUMENT, inject, Injector } from '@angular/core';

/** À construire dans un contexte d'injection (champ d'un composant). */
export class ProjectReveal {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  /** Contrôle à compléter : au centre de l'écran, avec le focus. */
  control(id: string) {
    this.after(id, (control) => {
      control.scrollIntoView?.({ block: 'center' });
      control.focus({ preventScroll: true });
    });
  }
  /** Section ou volet : déplié et placé en haut. */
  section(id: string) {
    this.after(id, (section) => {
      if (section.tagName === 'DETAILS') (section as HTMLDetailsElement).open = true;
      section.scrollIntoView?.({ block: 'start' });
    });
  }
  private after(id: string, montrer: (element: HTMLElement) => void) {
    afterNextRender(() => {
      const element = this.document.getElementById(id);
      if (element) montrer(element);
    }, { injector: this.injector });
  }
}
