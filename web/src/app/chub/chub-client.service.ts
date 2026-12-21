import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { newRequestKey } from '../core/api.service';

/** Enveloppe de pilotage CHUB (Classe 4 — sous-types normés `4a`..`4f` de `shared/moteur/m_flux.mjs`). */
export interface ChubFluxPilotage {
  /** 4a — Identité & concurrence (`id`, `revision`, `*Id`, `*Ids`, `*Revision`). */
  '4a'?: Record<string, unknown> | unknown[];
  /** 4b — Routage & cibles sémantiques (`target`, `homeTarget`, `sourceLink`, `link`, `query`, `fragment`, `path`). */
  '4b'?: Record<string, unknown> | unknown[];
  /** 4c — Capacités, droits & gardes (`droits`, `verrou`, `canClose`, `possible`, `blocking`, `funded`, …). */
  '4c'?: Record<string, unknown> | unknown[];
  /** 4d — Temps réel & fraîcheur (`remoteVersion`, `localVersion`, `resync`, `draining`, `replayed`, `snapshotId`). */
  '4d'?: Record<string, unknown> | unknown[];
  /** 4e — Paramétrage technique d'affichage (`levels`, `formats`, `reglages`, `termes`, `ton`, `cleTexte`, `provenance`, `health`). */
  '4e'?: Record<string, unknown> | unknown[];
  /** 4f — Erreurs structurées & diagnostic (`code`, `field`, `details`, `anomalies`, `capAlerts`, `error`, `unavailableReason`). */
  '4f'?: Record<string, unknown> | unknown[];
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
