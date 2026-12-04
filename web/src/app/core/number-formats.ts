import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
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
  private readonly http = inject(HttpClient);

  async load(): Promise<FormatsResponse | null> {
    try {
      const r = await firstValueFrom(this.http.get<FormatsResponse>('/api/reglages/formats'));
      applyFormats(r.formats);
      return r;
    } catch {
      return null;
    }
  }

  /**
   * Les formats du site, sans les préférences du profil (GET /api/admin/formats) : ce que Réglages montre et règle.
   * Rien n'est appliqué : le site garde les formats du profil.
   */
  async duSite(): Promise<FormatsResponse | null> {
    try {
      return await firstValueFrom(this.http.get<FormatsResponse>('/api/admin/formats'));
    } catch {
      return null;
    }
  }
}
