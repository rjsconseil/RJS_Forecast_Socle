import { afterRenderEffect, type ElementRef, type Signal } from '@angular/core';

/**
 * Ouvre et ferme une fenêtre native (`<dialog>`) au rythme d'un signal. Le navigateur y garde le clavier, rend le reste de
 * la page inerte et rend le focus à la fermeture. Le premier champ de saisie reçoit le focus ; une fenêtre sans champ
 * laisse le choix au navigateur. À appeler dans un constructeur.
 */
export function suiteModal(dialog: Signal<ElementRef<HTMLDialogElement>>, open: Signal<boolean>): void {
  afterRenderEffect(() => {
    const element = dialog().nativeElement;
    if (open() && !element.open) {
      // Les environnements sans fenêtre modale native (essais jsdom) gardent l'attribut `open`.
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', '');
      element.querySelector<HTMLElement>(':is(input, select, textarea):not(:disabled)')?.focus();
    } else if (!open() && element.open) {
      if (typeof element.close === 'function') element.close();
      else element.removeAttribute('open');
    }
  });
}
