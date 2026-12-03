import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/** Seuils et règles de décision réglés côté grand noyau (Réglages › Paramètres du site › Seuils et règles). */
export interface Seuils {
  /** Niveaux des jauges, en % consommé : vert sous `mid`, bleu, jaune dès `high`, orange dès `near`, rouge au-delà de 100. */
  jauges: { mid: number; high: number; near: number };
  meteoOrage: number;
  horizonPrevisions: number;
  horizonObjectifs: number;
  retardEcart: number;
  epargneAtteinte: number;
}

export interface SeuilsResponse {
  seuils: Seuils;
  parameters: { key: string; field: keyof Seuils; label: string; description: string | null; unit: string | null; value: unknown; defaultValue: unknown; revision: number; origin: string }[];
}

/** Valeurs d'origine, en place tant que le serveur n'a pas répondu. */
export const SEUILS_ORIGINE: Seuils = Object.freeze({
  jauges: Object.freeze({ mid: 50, high: 75, near: 90 }),
  meteoOrage: 2,
  horizonPrevisions: 30,
  horizonObjectifs: 365,
  retardEcart: 25,
  epargneAtteinte: 100,
}) as Seuils;

let courants: Seuils = SEUILS_ORIGINE;

/** Les seuils en vigueur pour tout le site. */
export const seuils = (): Seuils => courants;

/** Remplace les seuils en vigueur (au démarrage, puis après un réglage). */
export function applySeuils(s: Partial<Seuils> | null | undefined) {
  courants = { ...SEUILS_ORIGINE, ...(s ?? {}) };
}

/** Une épargne est « atteinte » à partir de la part réglée de l'épargne visée (100 % d'origine). */
export const epargneAtteinte = (resultCents: number, targetCents: number) => resultCents * 100 >= targetCents * courants.epargneAtteinte;

/** Ton d'une jauge de consommation (part consommée en %) : n1 sous le seuil jaune, n2 jaune, n3 orange, n4 au-delà de 100 %. */
export function toneDeConsommation(usedPct: number): 'n1' | 'n2' | 'n3' | 'n4' {
  const { high, near } = courants.jauges;
  return usedPct > 100 ? 'n4' : usedPct >= near ? 'n3' : usedPct >= high ? 'n2' : 'n1';
}

/**
 * Seuils lus au démarrage (avant le premier affichage), sur une route ouverte à tout compte connecté. Sans réponse du
 * serveur, les valeurs d'origine restent en place.
 */
@Injectable({ providedIn: 'root' })
export class SeuilsService {
  private readonly http = inject(HttpClient);

  async load(): Promise<SeuilsResponse | null> {
    try {
      const r = await firstValueFrom(this.http.get<SeuilsResponse>('/api/reglages/seuils'));
      applySeuils(r.seuils);
      return r;
    } catch {
      return null;
    }
  }
}
