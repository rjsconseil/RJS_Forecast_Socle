import { Injectable, Pipe, PipeTransform, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import catalogue from '../../../../api/src/socle/textes-du-site.json';

/**
 * Textes de l'interface (Réglages › Vocabulaire › Textes de l'interface) : les textes d'aide des écrans, déclarés une
 * fois par une clé dans api/src/socle/textes-du-site.json (lu aussi par le serveur), et réglables par un administrateur.
 * Les textes en vigueur sont lus au démarrage (GET /api/reglages/textes) ; sans réponse, le texte d'origine s'affiche.
 * Un texte peut porter des valeurs `{nom}` remplies à l'affichage.
 */
export const TEXTES_D_ORIGINE: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(catalogue.textes.map((x) => [x.cle, x.texte])),
);

let enVigueur: Record<string, string> = { ...TEXTES_D_ORIGINE };

/** Remplace les textes en vigueur (les clés inconnues sont ignorées ; une clé absente garde son texte d'origine). */
export function appliquerTextes(textes: Record<string, string> | null | undefined) {
  enVigueur = { ...TEXTES_D_ORIGINE };
  for (const [cle, texte] of Object.entries(textes ?? {})) if (cle in TEXTES_D_ORIGINE && typeof texte === 'string' && texte.trim()) enVigueur[cle] = texte;
}

/** Un texte de l'interface en vigueur, ses valeurs `{nom}` remplies. Une clé inconnue s'affiche telle quelle. */
export function texteDuSite(cle: string, valeurs: Record<string, string | number> = {}): string {
  const brut = enVigueur[cle] ?? cle;
  return brut.replace(/\{([A-Za-z]+)\}/g, (m, n: string) => (Object.hasOwn(valeurs, n) ? String(valeurs[n]) : m));
}

@Pipe({ name: 'texte' })
export class TextePipe implements PipeTransform {
  transform(cle: string, valeurs?: Record<string, string | number>): string {
    return texteDuSite(cle, valeurs);
  }
}

@Injectable({ providedIn: 'root' })
export class TextesDuSiteService {
  private readonly http = inject(HttpClient);

  /** Lit les textes en vigueur ; sans réponse, les textes d'origine restent en place. */
  async load(): Promise<void> {
    try {
      const r = await firstValueFrom(this.http.get<{ textes: Record<string, string> }>('/api/reglages/textes'));
      appliquerTextes(r.textes);
    } catch {
      /* textes d'origine */
    }
  }
}
