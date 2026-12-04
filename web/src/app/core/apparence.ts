import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** Styles de l'interface réglables (paramètre `apparence.style` du grand noyau, portée profil). */
export type StyleDInterface = 'classic' | 'editorial' | 'contraste';
export const STYLES_D_INTERFACE: readonly StyleDInterface[] = ['classic', 'editorial', 'contraste'];

/** L'apparence du site lue au démarrage (GET /api/reglages/apparence) : celle du profil connecté, sinon celle du site. */
export interface Apparence {
  style: StyleDInterface;
  accueil: string;
}

const estStyle = (v: unknown): v is StyleDInterface => STYLES_D_INTERFACE.includes(v as StyleDInterface);

/** Adresse de la page d'accueil choisie (un onglet de BPM-Astra), ou null pour l'accueil par défaut du site. */
export function adresseDAccueil(accueil: string | null | undefined): string | null {
  return accueil && /^[a-z][a-z0-9/-]*$/.test(accueil) ? `/bpm-astra/${accueil}` : null;
}

/**
 * Apparence du site : style de l'interface (classique, sombre éditorial, contrasté) et page d'accueil. Réglée pour
 * tout le site dans Réglages › Paramètres du site, et par chaque profil dans Mon compte › Mes préférences. Sans
 * réponse du serveur, l'apparence d'origine reste en place (style classique, accueil par défaut).
 */
@Injectable({ providedIn: 'root' })
export class ApparenceService {
  private readonly http = inject(HttpClient);
  /** null : rien de lu (pas de profil, serveur absent) ; le site garde alors le choix du navigateur. */
  readonly style = signal<StyleDInterface | null>(null);
  readonly accueil = signal<string | null>(null);

  /**
   * Choisit le style pour le profil connecté (sa préférence `apparence.style`, journalisée comme les autres). Le
   * style est appliqué tout de suite, puis relu du serveur.
   */
  async choisirStyle(style: StyleDInterface): Promise<void> {
    this.style.set(style);
    const r = await firstValueFrom(this.http.get<{ preferences: { key: string; revision: number }[] }>('/api/reglages/preferences'));
    const revision = r.preferences.find((p) => p.key === 'apparence.style')?.revision ?? 0;
    await firstValueFrom(this.http.put('/api/reglages/preferences/apparence.style', { value: style, expectedRevision: revision }));
    await this.load();
  }

  async load(): Promise<void> {
    try {
      const r = await firstValueFrom(this.http.get<Partial<Apparence>>('/api/reglages/apparence'));
      this.style.set(estStyle(r?.style) ? r.style : null);
      this.accueil.set(typeof r?.accueil === 'string' ? r.accueil : null);
    } catch {
      this.style.set(null);
      this.accueil.set(null);
    }
  }
}
