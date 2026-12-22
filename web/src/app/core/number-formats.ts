import { Injectable, inject } from '@angular/core';
import { ChubClient } from '../chub/chub-client.service';
import { applyFormats, NumberFormats } from './format';

/** Formats réglés côté grand noyau (GET /api/reglages/formats, lecture ouverte à tout profil connecté), avec les paramètres qui les portent. */
export interface FormatsResponse {
  formats: NumberFormats;
  parameters: { key: string; field: keyof NumberFormats; label: string; description: string | null; value: unknown; defaultValue: unknown; revision: number; origin: string }[];
}

/**
 * Formats des chiffres pour tout le site : lus au démarrage (avant le premier affichage), puis appliqués à tous les
 * montants et pourcentages (core/format.ts). Sans réponse du serveur, les formats d'origine restent en place.
 */
@Injectable({ providedIn: 'root' })
export class NumberFormatsService {
  private readonly chub = inject(ChubClient);

  async load(): Promise<FormatsResponse | null> {
    try {
      const r = await this.chub.lire<FormatsResponse>('CHUB.REGLAGES.FORMATS.LIRE');
      applyFormats(r.formats);
      return r;
    } catch {
      return null;
    }
  }

  /**
   * Les formats du site, sans les préférences du profil (`CHUB.ADMIN.FORMATS.LIRE`) : ce que Réglages montre et règle.
   * Rien n'est appliqué : le site garde les formats du profil.
   */
  async duSite(): Promise<FormatsResponse | null> {
    try {
      return await this.chub.lire<FormatsResponse>('CHUB.ADMIN.FORMATS.LIRE');
    } catch {
      return null;
    }
  }
}
