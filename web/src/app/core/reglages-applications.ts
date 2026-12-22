import { Injectable, inject, signal } from '@angular/core';
import { ChubClient } from '../chub/chub-client.service';

/**
 * Réglages propres aux applications autonomes (section Réglages, clés `aa.<appli>.<clé>` dans REG_parameters) :
 * paramètres, listes et calculs déclarés dans le donnees.json de l'application. Les listes se lisent avec
 * `listeDApplication` (core/listes.ts) ; ce service lit les valeurs des paramètres et fait évaluer les calculs par le
 * serveur (formule réglée dans Réglages › Calculs de base).
 */
export interface ReglagesDApplication {
  application: string;
  libelle: string;
  parametres: Record<string, unknown>;
  listes: Record<string, { cle: string; libelle: string }[]>;
  calculs: { cle: string; key: string; libelle: string; entrees: string[] }[];
}

@Injectable({ providedIn: 'root' })
export class ReglagesApplicationsService {
  private readonly chub = inject(ChubClient);
  /** Réglages en vigueur, par application ; vide tant qu'ils ne sont pas lus. */
  readonly reglages = signal<Record<string, ReglagesDApplication>>({});

  /** Lit les réglages de toutes les applications ; sans réponse, les valeurs d'origine restent servies. */
  async charger(): Promise<void> {
    try {
      const r = await this.chub.lire<{ applications: ReglagesDApplication[] }>('CHUB.AA.REGLAGES.LIRE');
      this.reglages.set(Object.fromEntries(r.applications.map((a) => [a.application, a])));
    } catch {
      /* valeurs d'origine */
    }
  }

  /** Valeur en vigueur d'un paramètre d'application, sinon `origine` (la valeur de son donnees.json). */
  parametre<T>(app: string, cle: string, origine: T): T {
    const v = this.reglages()[app]?.parametres?.[cle];
    return v === undefined ? origine : (v as T);
  }

  /** Fait évaluer des calculs d'une application par le serveur, dans l'ordre demandé (entrée absente : « inconnu »). */
  async calculer(app: string, calculs: { cle: string; entrees: Record<string, number | null> }[]): Promise<(number | null)[]> {
    const r = await this.chub.apercevoir<{ resultats: { cle: string; valeur: number | null }[] }>('CHUB.AA.CALCULS.SIMULER', { app, calculs });
    return r.resultats.map((x) => x.valeur);
  }
}
