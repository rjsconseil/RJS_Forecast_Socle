import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { newRequestKey } from '../core/api.service';
import { SILENT_WRITE } from '../core/data-changes';

export type ChubEffet = 'lecture' | 'apercu' | 'mutation' | 'flux' | 'telechargement';

/** Enveloppe de pilotage CHUB (Classe 4 — sous-types normés `4a`..`4f` de `shared/moteur/m_flux.mjs`). */
export interface ChubFluxPilotage {
  /** 4a — Identité & concurrence (`id`, `revision`, `*Id`, `*Ids`, `*Revision`). */
  '4a'?: Record<string, unknown> | unknown[];
  /** 4b — Routage & cibles sémantiques (`target`, `homeTarget`, `sourceLink`, `link`, `query`, `fragment`, `path`). */
  '4b'?: Record<string, unknown> | unknown[];
  /** 4c — Capacités, droits & gardes (`droits`, `verrou`, `canClose`, `possible`, `blocking`, `funded`, …). */
  '4c'?: Record<string, unknown> | unknown[];
  /** 4d — Temps réel & fraîcheur (`remoteVersion`, `localVersion`, `resync`, `draining`, `replayed`, `snapshotId`, `ecritureEffective`). */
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
  effet?: ChubEffet;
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
  effet?: ChubEffet;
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

/** Déduit si un nom canonique d'intention CHUB est une lecture ou un aperçu sans écriture (U1). */
export const estDemandeSansEcriture = (demande: string): boolean =>
  /\.(LIRE|LISTER|DETAIL|RESOUDRE|CALCULER|SIMULER)$/.test(demande.trim());

/**
 * Client Angular typé du bus d'exécution CHUB (Central HUB).
 * Permet à n'importe quelle interface branchée d'exécuter une demande unique normalisée
 * (`CHUB.<DOMAINE>.<ACTION>`) sur `POST /api/chub/demande` sans connaître les routes internes du back-office.
 */
@Injectable({ providedIn: 'root' })
export class ChubClient {
  private readonly http = inject(HttpClient);
  private readonly effetsConnus = new Map<string, ChubEffet>();

  /** Envoie une demande normalisée au bus CHUB (`POST /api/chub/demande`) et renvoie l'enveloppe complète (Classe 1 + Classe 4 + données). */
  demander<T = unknown>(
    demande: string,
    entree?: Record<string, unknown>,
    contexte?: Record<string, unknown>,
    options?: { silent?: boolean },
  ): Promise<ChubReponse<T>> {
    const effetConnu = this.effetsConnus.get(demande);
    const silent = options?.silent ?? (effetConnu === 'lecture' || effetConnu === 'apercu' || estDemandeSansEcriture(demande));
    const httpOptions = silent ? { context: new HttpContext().set(SILENT_WRITE, true) } : {};
    return firstValueFrom(
      this.http.post<ChubReponse<T>>(
        '/api/chub/demande',
        {
          demande,
          ...(entree ? { entree } : {}),
          ...(contexte ? { contexte } : {}),
        },
        httpOptions,
      ),
    ).then((res) => {
      if (res?.effet) this.effetsConnus.set(demande, res.effet);
      return res;
    });
  }

  /** Lecture typée via le bus CHUB (U1 : SILENT_WRITE garanti) : renvoie directement le champ `donnees`. */
  async lire<T = unknown>(demande: string, entree?: Record<string, unknown>): Promise<T> {
    const res = await this.demander<T>(demande, entree, undefined, { silent: true });
    return res.donnees;
  }

  /** Aperçu / simulation sans persistance via le bus CHUB (U1 : SILENT_WRITE garanti). */
  async apercevoir<T = unknown>(demande: string, entree?: Record<string, unknown>): Promise<T> {
    const res = await this.demander<T>(demande, entree, undefined, { silent: true });
    return res.donnees;
  }

  /** Commande mutante via le bus CHUB : injecte automatiquement une clé d'idempotence `requestKey` (Classe 3) si absente. */
  executer<T = unknown>(
    demande: string,
    entree?: Record<string, unknown>,
    contexte?: Record<string, unknown>,
  ): Promise<ChubReponse<T>> {
    const ctx = { requestKey: newRequestKey(), ...(contexte ?? {}) };
    return this.demander<T>(demande, entree, ctx, { silent: false });
  }

  /** Consulte le catalogue exécutable exposé par le back-office (`GET /api/chub/catalogue`). */
  async catalogue(): Promise<ChubCatalogueReponse> {
    const cat = await firstValueFrom(this.http.get<ChubCatalogueReponse>('/api/chub/catalogue'));
    for (const d of cat?.demandes ?? []) {
      if (d.effet) this.effetsConnus.set(d.demande, d.effet);
    }
    return cat;
  }
}
