import { DestroyRef, effect, ElementRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

/** Le réglage visé par l'adresse (`?cle=…`), par exemple depuis la Vue d'ensemble. */
export function cleDeLAdresse(nom = 'cle'): ReturnType<typeof signal<string | null>> {
  const router = inject(Router);
  const lire = () => router.parseUrl(router.url).queryParamMap.get(nom);
  const cle = signal<string | null>(lire());
  const abonnement = router.events.subscribe((e) => { if (e instanceof NavigationEnd) cle.set(lire()); });
  inject(DestroyRef).onDestroy(() => abonnement.unsubscribe());
  return cle;
}

/** Trouve l'élément d'un réglage (`data-reglage`), ouvre ses blocs repliés, l'amène à l'écran et le met en évidence. */
export function marquerLeReglage(hote: HTMLElement, cle: string): HTMLElement | null {
  const el = [...hote.querySelectorAll<HTMLElement>('[data-reglage]')].find((x) => x.dataset['reglage'] === cle) ?? null;
  if (!el) return null;
  hote.querySelectorAll('.is-cible').forEach((x) => x.classList.remove('is-cible'));
  for (let d = el.parentElement?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
  el.classList.add('is-cible');
  el.scrollIntoView?.({ block: 'center' });
  return el;
}

/**
 * À appeler dans le cadre : quand l'adresse vise un réglage, le marque dès que la page l'a affiché
 * (les pages lisent leurs données après leur ouverture, d'où quelques essais espacés).
 */
export function ciblerLeReglageDeLAdresse(): ReturnType<typeof cleDeLAdresse> {
  const hote = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  const cle = cleDeLAdresse();
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  effect(() => {
    const c = cle();
    clearTimeout(minuterie);
    if (!c) return;
    let essais = 0;
    const essayer = () => {
      if (marquerLeReglage(hote, c) || ++essais >= 30) return;
      minuterie = setTimeout(essayer, 100);
    };
    minuterie = setTimeout(essayer, 0);
  });
  inject(DestroyRef).onDestroy(() => clearTimeout(minuterie));
  return cle;
}
