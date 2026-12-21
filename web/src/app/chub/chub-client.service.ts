import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { newRequestKey } from '../core/api.service';

/** Enveloppe de pilotage CHUB (Classe 4 — 4a..4f) séparée des données métier affichées. */
export interface ChubFluxPilotage {
  navigation?: Record<string, unknown>;
  contexteAction?: Record<string, unknown>;
  garde?: Record<string, unknown>;
  diagnostic?: Record<string, unknown>;
  version?: Record<string, unknown>;
  effetDeBord?: Record<string, unknown>;
}

/** Réponse normalisée renvoyée par le bus CHUB (`POST /api/chub/demande`). */
export interface ChubReponse<T = unknown> {
  protocole: string;
  demande: string;
  domaine: string;
  acteur: string;
  exposition: string;
  vueUtilisateur: Record<string, unknown>;
  pilotage: ChubFluxPilotage;
  donnees: T;
}

export interface ChubCatalogueEntree {
  demande: string;
  domaine: string;
  acteur: string;
  methode: string;
  route: string;
  exposition: string;
  paramsChemin: string[];
  idempotence: boolean;
  revision: boolean;
  disponible: boolean;
}

export interface ChubCatalogueReponse {
  protocole: string;
  total: number;
  parDomaine: Record<string, number>;
  parExposition: Record<string, number>;
  demandes: ChubCatalogueEntree[];
}

/**
 * Client Angular typé du bus d'exécution CHUB (Central HUB).
 * Permet à n'importe quelle interface branchée d'exécuter une demande unique normalisée
 * (`CHUB.<DOMAINE>.<ACTION>`) sur `POST /api/chub/demande` sans connaître les routes internes du back-office.
 */
@Injectable({ providedIn: 'root' })
export class ChubClient {
  private readonly http = inject(HttpClient);

  /** Envoie une demande normalisée au bus CHUB (`POST /api/chub/demande`) et renvoie l'enveloppe complète (Classe 1 + Classe 4 + données). */
  demander<T = unknown>(
    demande: string,
    entree?: Record<string, unknown>,
    contexte?: Record<string, unknown>,
  ): Promise<ChubReponse<T>> {
    return firstValueFrom(
      this.http.post<ChubReponse<T>>('/api/chub/demande', {
        demande,
        ...(entree ? { entree } : {}),
        ...(contexte ? { contexte } : {}),
      }),
    );
  }

  /** Lecture typée via le bus CHUB : renvoie directement le champ `donnees` projeté pour la demande. */
  async lire<T = unknown>(demande: string, entree?: Record<string, unknown>): Promise<T> {
    const res = await this.demander<T>(demande, entree);
    return res.donnees;
  }

  /** Commande mutante via le bus CHUB : injecte automatiquement une clé d'idempotence `requestKey` (Classe 3) si absente. */
  executer<T = unknown>(
    demande: string,
    entree?: Record<string, unknown>,
    contexte?: Record<string, unknown>,
  ): Promise<ChubReponse<T>> {
    const ctx = { requestKey: newRequestKey(), ...(contexte ?? {}) };
    return this.demander<T>(demande, entree, ctx);
  }

  /** Consulte le catalogue exécutable exposé par le back-office (`GET /api/chub/catalogue`). */
  catalogue(): Promise<ChubCatalogueReponse> {
    return firstValueFrom(this.http.get<ChubCatalogueReponse>('/api/chub/catalogue'));
  }
}
