import { Injectable, inject, signal } from '@angular/core';
import { ChubClient } from '../chub/chub-client.service';

/** Styles de l'interface réglables (paramètre `apparence.style` du grand noyau, portée profil). */
export type StyleDInterface = 'classic' | 'editorial' | 'contraste' | 'auto';
export const STYLES_D_INTERFACE: readonly StyleDInterface[] = ['classic', 'editorial', 'contraste', 'auto'];

/** Style réellement appliqué : « Automatique » suit l'appareil (sombre éditorial s'il est en mode sombre, sinon classique). */
export const styleApplique = (style: StyleDInterface, appareilSombre: boolean): Exclude<StyleDInterface, 'auto'> =>
  style === 'auto' ? (appareilSombre ? 'editorial' : 'classic') : style;

/** Vrai quand l'appareil est réglé en mode sombre ; suit ses changements (un signal relu à chaque bascule). */
export function appareilEnModeSombre(): () => boolean {
  const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const sombre = signal(mq?.matches ?? false);
  mq?.addEventListener?.('change', (e) => sombre.set(e.matches));
  return sombre.asReadonly();
}

/** L'apparence du site lue au démarrage (GET /api/reglages/apparence) : celle du profil connecté, sinon celle du site. */
export interface Apparence {
  style: StyleDInterface;
  accueil: string;
}

const estStyle = (v: unknown): v is StyleDInterface => STYLES_D_INTERFACE.includes(v as StyleDInterface);

/** Adresse de la page d'accueil choisie (un onglet de l'interface standard), ou null pour l'accueil par défaut du site. */
export function adresseDAccueil(accueil: string | null | undefined): string | null {
  if (!accueil || accueil === 'accueil') return null;
  return /^[a-z][a-z0-9/-]*$/.test(accueil) ? `/mon-projet-de-vie/${accueil}` : null;
}

/**
 * Apparence du site : style de l'interface (classique, sombre éditorial, contrasté, automatique) et page d'accueil. Réglée pour
 * tout le site dans Réglages › Paramètres du site, et par chaque profil dans Mon compte › Mes préférences. Sans
 * réponse du serveur, l'apparence d'origine reste en place (style classique, accueil par défaut).
 */
@Injectable({ providedIn: 'root' })
export class ApparenceService {
  private readonly chub = inject(ChubClient);
  /** null : rien de lu (pas de profil, serveur absent) ; le site garde alors le choix du navigateur. */
  readonly style = signal<StyleDInterface | null>(null);
  readonly accueil = signal<string | null>(null);

  /**
   * Choisit le style pour le profil connecté (sa préférence `apparence.style`, journalisée comme les autres). Le
   * style est appliqué tout de suite, puis relu du serveur.
   */
  async choisirStyle(style: StyleDInterface): Promise<void> {
    this.style.set(style);
    const r = await this.chub.lire<{ preferences: { key: string; revision: number }[] }>('CHUB.REGLAGES.PREFERENCES.LIRE');
    const revision = r.preferences.find((p) => p.key === 'apparence.style')?.revision ?? 0;
    await this.chub.executer('CHUB.REGLAGES.PREFERENCES.MODIFIER', { key: 'apparence.style', value: style }, { expectedRevision: revision });
    await this.load();
  }

  apply(r: Partial<Apparence> | null | undefined): void {
    this.style.set(estStyle(r?.style) ? r.style : null);
    this.accueil.set(typeof r?.accueil === 'string' ? r.accueil : null);
  }

  async load(): Promise<void> {
    try {
      const r = await this.chub.lire<Partial<Apparence>>('CHUB.REGLAGES.APPARENCE.LIRE');
      this.apply(r);
    } catch {
      this.apply(null);
    }
  }
}
