import { HttpClient, HttpContext, HttpContextToken, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, tap } from 'rxjs';
import { ApiError, newRequestKey, toApiError } from '../core/api-error';
import { texteDuSite } from '../core/rjsf-texte/textes';
import { CHUB_RESPONSE_HEADER, ChubContextService, PRINCIPAL_CHUB_ID } from './chub-context.service';
import { ChubFileHorsLigneService } from './chub-file-hors-ligne.service';

/** Écriture qui ne change pas les données lues (lecture, aperçu, préférences déjà appliquées) : n'avance pas DataChanges. */
export const SILENT_WRITE = new HttpContextToken<boolean>(() => false);
/** Préfixe canonique unique des transports CHUB côté navigateur (seul fichier autorisé à porter `/api/chub/*`). */
export const CHUB_URL_PREFIX = '/api/chub/';
export const CHUB_DEMANDE_URL = '/api/chub/demande';
/** Le site ne lit que `donnees` : il demande l'enveloppe sans la copie des mêmes données en `vueUtilisateur` et `pilotage`. */
export const CHUB_ENTETES = { 'x-chub-enveloppe': 'compacte' } as const;
export const estUrlChub = (url: string): boolean => url.startsWith(CHUB_URL_PREFIX);
import {
  CHUB_CONTRATS,
  estDemandeSansEcritureContrat,
  resoudreDemandeDepuisRoute,
  type ChubDemande,
  type ChubEffet,
  type ChubTransport,
} from './chub-contrats.gen';

export type { ChubDemande, ChubEffet, ChubTransport };
export { resoudreDemandeDepuisRoute };

/** Clés techniques de Classe 3 reconnues par le bus CHUB (alignées avec `CHUB_CONTEXTE_CLES_AUTORISEES` serveur). */
const CLES_CONTEXTE_CHUB = new Set([
  'requestKey',
  'expectedRevision',
  'expectedRevisions',
  'expectedBudgetRevision',
  'expectedEnvelopeRevision',
  'expectedResultCents',
  'targetUserId',
  'preview',
]);

export interface ChubContexte {
  requestKey?: string;
  expectedRevision?: number;
  expectedRevisions?: Record<string, number>;
  expectedBudgetRevision?: number;
  expectedEnvelopeRevision?: number;
  expectedResultCents?: number;
  targetUserId?: string;
  preview?: boolean;
  [cle: string]: unknown;
}

/** Enveloppe de pilotage CHUB (Classe 4 — sous-types normés `4a`..`4f` de `m_moteur/shared/m_flows.mjs`). */
export interface ChubFluxPilotage {
  '4a'?: Record<string, unknown> | unknown[];
  '4b'?: Record<string, unknown> | unknown[];
  '4c'?: Record<string, unknown> | unknown[];
  '4d'?: Record<string, unknown> | unknown[];
  '4e'?: Record<string, unknown> | unknown[];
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
  transport?: ChubTransport;
  /** Absente de l'enveloppe compacte, que le site demande : lire `donnees`. */
  vueUtilisateur?: Record<string, unknown>;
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
  transport?: ChubTransport;
  publique?: boolean;
  paramsChemin: string[];
  idempotence: boolean;
  idempotenceEtat?: boolean;
  revision: boolean;
  disponible: boolean;
}

export interface ChubCatalogueReponse {
  protocole: string;
  total: number;
  parDomaine: Record<string, number>;
  parExposition: Record<string, number>;
  parTransport?: Record<string, number>;
  demandes: ChubCatalogueEntree[];
}

export interface ChubFluxEvenement {
  revision: number;
  userId: string | null;
  clientId: string | null;
  module?: string;
}

export interface ChubAbonnementFluxOptions {
  userId?: string | null;
  onReady: (data: { revision: number; buildId?: string | null }) => void;
  onChange: (change: ChubFluxEvenement) => void;
  onError?: () => void;
}

export interface ChubTelechargementResultat {
  blob: Blob;
  filename: string;
  contentType: string;
}

/** Le serveur visé quand la demande existe sur les deux jambes ; absent, la façade choisit d'après la demande. */
export type Jambe = 'jambe1' | 'jambe2';
const ENTETE_JAMBE = 'x-rjs-jambe';

/** Déduit si un nom canonique d'intention CHUB est une lecture ou un aperçu sans écriture (U1). */
export const estDemandeSansEcriture = (demande: string): boolean => estDemandeSansEcritureContrat(demande);

/**
 * Sépare proprement un objet de commande en `{ entree, contexte }` sans jamais dupliquer une clé (Tome 10 U2).
 * Les clés techniques Classe 3 (`requestKey`, `expectedRevision`, `expectedRevisions`, `expectedResultCents`…)
 * vont exclusivement dans `contexte`, le reste dans `entree`.
 */
export function separerEntreeContexte(
  brut?: Record<string, unknown> | object | null,
  extraContexte?: ChubContexte,
): { entree?: Record<string, unknown>; contexte?: ChubContexte } {
  const entree: Record<string, unknown> = {};
  const contexte: ChubContexte = {};
  if (brut && typeof brut === 'object') {
    for (const [k, v] of Object.entries(brut as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (CLES_CONTEXTE_CHUB.has(k)) contexte[k] = v;
      else entree[k] = v;
    }
  }
  if (extraContexte) {
    for (const [k, v] of Object.entries(extraContexte)) {
      if (v !== undefined) contexte[k] = v;
    }
  }
  return {
    ...(Object.keys(entree).length ? { entree } : {}),
    ...(Object.keys(contexte).length ? { contexte } : {}),
  };
}

function nettoyerEntree(entree?: Record<string, unknown> | null): Record<string, unknown> | undefined {
  if (!entree) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(entree)) {
    if (v !== undefined) out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

function cleEnVol(chubId: string, demande: string, entree?: Record<string, unknown>, contexte?: ChubContexte): string {
  return `${chubId}|${demande}|${JSON.stringify(entree ?? null)}|${JSON.stringify(contexte ?? null)}`;
}

function nomFichierDisposition(disposition: string | null, secours: string): string {
  if (!disposition) return secours;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (utf8?.[1]) {
    try { return decodeURIComponent(utf8[1]); } catch { /* ignore */ }
  }
  const simple = /filename="?([^";]+)"?/i.exec(disposition);
  return simple?.[1]?.trim() || secours;
}

/**
 * Porte réseau unique CHUB côté navigateur (Central HUB — Tome 10 §15 P3.1).
 * Expose les 5 primitives normées (`lire`, `apercevoir`, `executer`, `abonnerFlux`, `telecharger`),
 * gère la déduplication des lectures simultanées et l'état d'indisponibilité sans aucun repli hors CHUB.
 */
@Injectable({ providedIn: 'root' })
export class ChubClient {
  private readonly http = inject(HttpClient);
  private readonly chubContext = inject(ChubContextService);
  private readonly fileHorsLigne = inject(ChubFileHorsLigneService);
  private readonly effetsConnus = new Map<string, ChubEffet>();
  private readonly lecturesEnVol = new Map<string, Promise<unknown>>();

  /** Vrai lorsque la dernière tentative CHUB a rencontré une indisponibilité réseau/serveur (0 repli hors CHUB). */
  readonly indisponible = signal(false);
  /** Dernière erreur d'indisponibilité CHUB observée (pour bannière / reprise maîtrisée). */
  readonly derniereIndisponibilite = signal<ApiError | null>(null);
  /** Nombre de mutations idempotentes mises en file hors-ligne dans IndexedDB. */
  readonly mutationsEnAttente = this.fileHorsLigne.enAttente;
  /** Vrai pendant la synchronisation FIFO des mutations hors-ligne. */
  readonly synchronisationEnCours = this.fileHorsLigne.rejeuEnCours;

  /** Les services qu'un écran ouvert fait servir par l'autre jambe ; le dernier écran ouvert l'emporte. */
  private orientations: readonly { readonly jambe: Jambe; readonly acteurs: ReadonlySet<string> }[] = [];

  constructor() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', () => {
        void this.rejouerFileHorsLigne();
      });
    }
  }

  /**
   * Un même service peut tourner sur les deux jambes, chacune avec ses données. Tant qu'un écran de la Jambe 2 est ouvert,
   * il fait partir vers elle les demandes des services nommés, y compris celles des composants communs qu'il emploie
   * (calendrier, tâches). Une demande qui nomme sa jambe garde la sienne. Rend la fonction qui y met fin.
   */
  orienter(jambe: Jambe, acteurs: readonly string[]): () => void {
    const orientation = { jambe, acteurs: new Set(acteurs) };
    this.orientations = [...this.orientations, orientation];
    return () => { this.orientations = this.orientations.filter((o) => o !== orientation); };
  }

  private jambeDe(demande: string, nommee?: Jambe): Jambe | undefined {
    const orientation = this.orientations.at(-1);
    if (nommee || !orientation) return nommee;
    const acteur = (CHUB_CONTRATS as Record<string, { acteur: string } | undefined>)[demande]?.acteur;
    return acteur && orientation.acteurs.has(acteur) ? orientation.jambe : undefined;
  }

  /** Rejoue dans l'ordre FIFO les mutations idempotentes stockées hors-ligne dans IndexedDB. */
  rejouerFileHorsLigne(): Promise<{ synchronisees: number; ecartees: number; restantes: number }> {
    return this.fileHorsLigne.rejouer((item) =>
      this.demander(item.demande, item.entree, item.contexte as ChubContexte, { silent: false, chubId: item.chubId || PRINCIPAL_CHUB_ID }),
    );
  }

  private synchroniserChub(headers?: HttpHeaders | null): void {
    const chub = headers?.get(CHUB_RESPONSE_HEADER)?.trim();
    if (chub) this.chubContext.setChubId(chub);
  }

  /** Envoie une demande normalisée au bus CHUB (`POST /api/chub/demande`) et renvoie l'enveloppe complète. */
  async demander<T = unknown>(
    demande: ChubDemande | string,
    entree?: Record<string, unknown>,
    contexte?: ChubContexte,
    options?: { silent?: boolean; chubId?: string; jambe?: Jambe },
  ): Promise<ChubReponse<T>> {
    const cleanEntree = nettoyerEntree(entree);
    const cleanContexte = nettoyerEntree(contexte) as ChubContexte | undefined;
    const effetConnu = this.effetsConnus.get(demande);
    const silent = options?.silent ?? (effetConnu === 'lecture' || effetConnu === 'apercu' || estDemandeSansEcriture(demande));
    // Une lecture partie avant une écriture montrerait l'état d'avant : on ne la partage plus.
    const oublierLesLectures = () => { if (!silent) this.lecturesEnVol.clear(); };
    oublierLesLectures();
    // Chaque demande nomme son CHUB : la porte ouverte dans un autre onglet ne la détourne pas.
    const chubVise = options?.chubId ?? this.chubContext.chubId();
    const jambe = this.jambeDe(demande, options?.jambe);
    const httpOptions = {
      observe: 'response' as const,
      headers: { ...CHUB_ENTETES, [CHUB_RESPONSE_HEADER]: chubVise, ...(jambe ? { [ENTETE_JAMBE]: jambe } : {}) },
      ...(silent ? { context: new HttpContext().set(SILENT_WRITE, true) } : {}),
    };
    try {
      const response = await firstValueFrom(
        this.http.post<ChubReponse<T>>(
          '/api/chub/demande',
          {
            demande,
            ...(cleanEntree ? { entree: cleanEntree } : {}),
            ...(cleanContexte ? { contexte: cleanContexte } : {}),
          },
          httpOptions,
        ).pipe(tap(oublierLesLectures)),
      );
      this.synchroniserChub(response?.headers);
      const res = response.body as ChubReponse<T>;
      if (res?.effet) this.effetsConnus.set(demande, res.effet);
      if (this.indisponible()) {
        this.indisponible.set(false);
        this.derniereIndisponibilite.set(null);
      }
      return res;
    } catch (err) {
      if (err instanceof HttpErrorResponse) this.synchroniserChub(err.headers);
      const apiErr = toApiError(err);
      if (apiErr.isNetwork) {
        this.indisponible.set(true);
        this.derniereIndisponibilite.set(apiErr);
      }
      throw err;
    }
  }

  /** Primitive #1 — Lecture typée via CHUB (`SILENT_WRITE` garanti + déduplication des lectures simultanées). */
  lire<T = unknown>(
    demande: ChubDemande | string,
    entree?: Record<string, unknown>,
    contexte?: ChubContexte,
    options?: { jambe?: Jambe },
  ): Promise<T> {
    const cleanEntree = nettoyerEntree(entree);
    const cleanContexte = nettoyerEntree(contexte) as ChubContexte | undefined;
    const jambe = this.jambeDe(demande, options?.jambe);
    const key = cleEnVol(`${this.chubContext.chubId()}${jambe ?? ''}`, demande, cleanEntree, cleanContexte);
    const active = this.lecturesEnVol.get(key) as Promise<T> | undefined;
    if (active) return active;
    const promise = this.demander<T>(demande, cleanEntree, cleanContexte, { silent: true, jambe })
      .then((res) => (res && typeof res === 'object' && 'donnees' in res ? res.donnees : (res as unknown as T)))
      .finally(() => {
        if (this.lecturesEnVol.get(key) === promise) this.lecturesEnVol.delete(key);
      });
    this.lecturesEnVol.set(key, promise);
    return promise;
  }

  /** Primitive #2 — Aperçu / simulation sans persistance via CHUB (`SILENT_WRITE` garanti). */
  async apercevoir<T = unknown>(
    demande: ChubDemande | string,
    entree?: Record<string, unknown>,
    contexte?: ChubContexte,
  ): Promise<T> {
    const res = await this.demander<T>(demande, entree, contexte, { silent: true });
    return res && typeof res === 'object' && 'donnees' in res ? res.donnees : (res as unknown as T);
  }

  /**
   * Primitive #3 — Commande mutante via CHUB : injecte automatiquement une clé d'idempotence `requestKey` (Classe 3)
   * si elle est absente et requise/compatible (ou demandée).
   */
  executer<T = unknown>(
    demande: ChubDemande | string,
    entree?: Record<string, unknown>,
    contexte?: ChubContexte,
    options?: { silent?: boolean; autoKey?: boolean; enfilerSiHorsLigne?: boolean; jambe?: Jambe },
  ): Promise<ChubReponse<T>> {
    const meta = (CHUB_CONTRATS as Record<string, { idempotence?: boolean } | undefined>)[demande];
    const injectKey = options?.autoKey ?? (meta ? Boolean(meta.idempotence) : true);
    const ctx: ChubContexte | undefined = injectKey
      ? { requestKey: newRequestKey(), ...(contexte ?? {}) }
      : (contexte ? { ...contexte } : undefined);
    const jambe = this.jambeDe(demande, options?.jambe);
    return this.demander<T>(demande, entree, ctx, { silent: options?.silent ?? false, jambe }).catch(async (err) => {
      const apiErr = toApiError(err);
      const horsLigne = typeof navigator !== 'undefined' && navigator.onLine === false;
      const eligible = Boolean(ctx?.requestKey) && !jambe && !demande.startsWith('CHUB.SESSION.') && (options?.enfilerSiHorsLigne || horsLigne);
      if (apiErr.isNetwork && eligible) {
        await this.fileHorsLigne.enfiler({ demande, entree, contexte: ctx });
        throw new ApiError(0, { code: 'NETWORK', action: null, message: texteDuSite('libelle.site.app.saisie-gardee-hors-ligne') });
      }
      throw err;
    });
  }

  /** Variante pratique d'exécution qui renvoie directement `donnees` et normalise les erreurs en `ApiError`. */
  async executerDonnees<T = unknown>(
    demande: ChubDemande | string,
    entree?: Record<string, unknown>,
    contexte?: ChubContexte,
    options?: { silent?: boolean; autoKey?: boolean; jambe?: Jambe },
  ): Promise<T> {
    try {
      const res = await this.executer<T>(demande, entree, contexte, options);
      return res && typeof res === 'object' && 'donnees' in res ? res.donnees : (res as unknown as T);
    } catch (err) {
      throw toApiError(err);
    }
  }

  /** Lecture avec normalisation `ApiError` (utilisée par les façades `Api` et `MpvAcces`). */
  async lireDonnees<T = unknown>(
    demande: ChubDemande | string,
    entree?: Record<string, unknown>,
    contexte?: ChubContexte,
    options?: { jambe?: Jambe },
  ): Promise<T> {
    try {
      return await this.lire<T>(demande, entree, contexte, options);
    } catch (err) {
      throw toApiError(err);
    }
  }

  /** Aperçu avec normalisation `ApiError`. */
  async apercevoirDonnees<T = unknown>(
    demande: ChubDemande | string,
    entree?: Record<string, unknown>,
    contexte?: ChubContexte,
  ): Promise<T> {
    try {
      return await this.apercevoir<T>(demande, entree, contexte);
    } catch (err) {
      throw toApiError(err);
    }
  }

  /**
   * Primitive #4 — Abonnement au flux temps réel SSE CHUB (`GET /api/chub/flux` · `CHUB.TEMPS_REEL.ABONNER`).
   * Retourne une fonction de fermeture immédiate (utilisée au changement de profil ou à la destruction).
   */
  abonnerFlux(options: ChubAbonnementFluxOptions): () => void {
    if (typeof EventSource === 'undefined') return () => undefined;
    const url = `/api/chub/flux${options.userId ? `?user=${encodeURIComponent(options.userId)}` : ''}`;
    const source = new EventSource(url);
    let closed = false;
    source.addEventListener('ready', (e) => {
      if (closed) return;
      try {
        const data = JSON.parse((e as MessageEvent).data) as { revision: number; buildId?: string | null };
        options.onReady(data);
      } catch { /* annonce illisible : ignorée */ }
    });
    source.addEventListener('change', (e) => {
      if (closed) return;
      try {
        options.onChange(JSON.parse((e as MessageEvent).data) as ChubFluxEvenement);
      } catch { /* annonce illisible : ignorée */ }
    });
    source.onerror = () => {
      if (!closed) options.onError?.();
    };
    return () => {
      closed = true;
      source.close();
    };
  }

  /** Primitive #5 — Téléchargement binaire via CHUB (`POST /api/chub/telecharger`, ex. CSV / ZIP). */
  async telecharger(
    demande: ChubDemande | string,
    entree?: Record<string, unknown>,
    contexte?: ChubContexte,
  ): Promise<ChubTelechargementResultat> {
    const cleanEntree = nettoyerEntree(entree);
    const cleanContexte = nettoyerEntree(contexte) as ChubContexte | undefined;
    const jambe = this.jambeDe(demande);
    try {
      const response = await firstValueFrom(
        this.http.post(
          '/api/chub/telecharger',
          {
            demande,
            ...(cleanEntree ? { entree: cleanEntree } : {}),
            ...(cleanContexte ? { contexte: cleanContexte } : {}),
          },
          {
            observe: 'response',
            responseType: 'blob',
            ...(jambe ? { headers: { [ENTETE_JAMBE]: jambe } } : {}),
            context: new HttpContext().set(SILENT_WRITE, true),
          },
        ),
      );
      this.synchroniserChub(response?.headers);
      const blob = response.body ?? new Blob();
      const contentType = response.headers.get('content-type') || blob.type || 'application/octet-stream';
      const fallback = typeof cleanEntree?.['file'] === 'string' ? cleanEntree['file'] : 'export-chub.bin';
      const filename = nomFichierDisposition(response.headers.get('content-disposition'), fallback);
      return { blob, filename, contentType };
    } catch (err) {
      if (err instanceof HttpErrorResponse) this.synchroniserChub(err.headers);
      throw toApiError(err);
    }
  }

  /** Déclenche l'enregistrement navigateur d'un fichier téléchargé via `telecharger()`. */
  declencherTelechargement(resultat: ChubTelechargementResultat): void {
    const url = URL.createObjectURL(resultat.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = resultat.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Consulte le catalogue exécutable exposé par le back-office via `CHUB.CATALOGUE.LIRE`. */
  async catalogue(): Promise<ChubCatalogueReponse> {
    const cat = await this.lire<ChubCatalogueReponse>('CHUB.CATALOGUE.LIRE');
    for (const d of cat?.demandes ?? []) {
      if (d.effet) this.effetsConnus.set(d.demande, d.effet);
    }
    return cat;
  }
}
