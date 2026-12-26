import { DestroyRef, inject, Injectable, signal } from '@angular/core';

/**
 * État réseau navigateur et enregistrement discret du Service Worker statique (`/sw.js`).
 * Ne cache jamais les réponses `/api/*` : garantit uniquement les actifs statiques et un bandeau clair hors ligne.
 */
@Injectable({ providedIn: 'root' })
export class PwaService {
  readonly horsLigne = signal<boolean>(typeof navigator !== 'undefined' && navigator.onLine === false);

  constructor() {
    if (typeof window === 'undefined') return;
    const maj = () => this.horsLigne.set(navigator.onLine === false);
    window.addEventListener('online', maj);
    window.addEventListener('offline', maj);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', maj);
      window.removeEventListener('offline', maj);
    });
  }

  /** Enregistre `/sw.js` dans un vrai navigateur compatible (ignoré en tests unitaires) et aligne `theme-color` sur le thème actif. */
  enregistrerServiceWorker(): void {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    if (typeof document !== 'undefined') {
      const couleur = getComputedStyle(document.documentElement).getPropertyValue('--app-canvas').trim();
      if (couleur) {
        let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
        if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
        meta.content = couleur;
      }
    }
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') return;
    const charger = () => { navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}); };
    if (document.readyState === 'complete') charger();
    else window.addEventListener('load', charger, { once: true });
  }
}
