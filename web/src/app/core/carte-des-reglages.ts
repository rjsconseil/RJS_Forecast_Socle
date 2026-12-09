import { inject, Injectable, signal } from '@angular/core';
import { Api } from './api.service';
import { CarteDesReglages, FamilleDeLaCarte } from './models';

/** Une page du site où agit un réglage. */
export interface PageDuReglage { url: string; label: string; section: string | null }

/**
 * Les pages du site où agit un réglage, toutes familles confondues. Les pages de Réglages, qui le montrent pour le
 * régler, ne comptent pas : on cherche où il change le contenu du site.
 */
export function pagesDuReglage(carte: CarteDesReglages | null, cle: string): PageDuReglage[] {
  if (!carte) return [];
  const urls = new Set<string>();
  for (const famille of Object.keys(carte.reglages) as FamilleDeLaCarte[]) for (const u of carte.reglages[famille]?.[cle] ?? []) urls.add(u);
  return carte.pages.filter((p) => urls.has(p.url) && p.section !== 'reglages').map((p) => ({ url: p.url, label: p.label, section: p.section }));
}

/**
 * La carte des réglages (GET /api/admin/reglages/carte), lue une seule fois par visite de la section Réglages :
 * chaque page de Réglages s'en sert pour dire, sous chaque réglage, sur quelles pages du site il agit.
 */
@Injectable({ providedIn: 'root' })
export class CarteDesReglagesService {
  private readonly api = inject(Api);
  readonly carte = signal<CarteDesReglages | null>(null);
  readonly erreur = signal<unknown>(null);
  private lecture: Promise<CarteDesReglages | null> | null = null;

  /** Lit la carte si elle ne l'est pas encore ; une erreur la laisse vide (les pages restent utilisables sans elle). */
  charger(): Promise<CarteDesReglages | null> {
    this.lecture ??= Promise.resolve().then(() => this.api.carteDesReglages()).then(
      (c) => { this.carte.set(c); return c; },
      (e) => { this.erreur.set(e); this.lecture = null; return null; },
    );
    return this.lecture;
  }

  pagesDe(cle: string): PageDuReglage[] {
    return pagesDuReglage(this.carte(), cle);
  }
}
