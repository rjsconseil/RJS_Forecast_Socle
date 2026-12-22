import { HttpContextToken, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { RecetteContext } from './api.service';
import { reloadForNewBuild } from './chunk-recovery';

/**
 * Changements de données du site. Une version avance :
 * - après chaque écriture réussie de cet onglet vers l'API (hors aperçus, qui ne font que lire, et hors
 *   écritures « silencieuses » comme des préférences d'affichage déjà appliquées à l'écran) ;
 * - quand le serveur annonce une écriture faite ailleurs (autre onglet, autre appareil), par son flux
 *   `/api/changes` (Server-Sent Events).
 * Un composant qui affiche des données lues (le calendrier, par exemple) suit cette version et se relit,
 * sans connaître la page, l'application ni l'appareil qui a écrit.
 */

/** Écriture qui ne change pas les données lues (préférences) : elle n'avance pas la version de cet onglet. */
export const SILENT_WRITE = new HttpContextToken<boolean>(() => false);

/** Identifiant de cet onglet : le serveur le renvoie avec chaque changement, pour ne pas se relire soi-même. */
export const CLIENT_ID = (() => {
  const c = globalThis.crypto as Crypto | undefined;
  return c?.randomUUID ? c.randomUUID() : `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
})();

export interface ServerChange {
  revision: number;
  userId: string | null;
  clientId: string | null;
  module?: string;
}

@Injectable({ providedIn: 'root' })
export class DataChanges {
  readonly version = signal(0);
  /** Version avancée uniquement par les changements venus d'ailleurs (autre onglet, autre appareil, reconnexion). */
  readonly remoteVersion = signal(0);
  /** Version des seules écritures locales de cet onglet (évite les doubles GET sur les composants liés à BpmRefresh). */
  readonly localVersion = computed(() => this.version() - this.remoteVersion());
  /** Dernière origine d'un changement (adresse écrite ou module annoncé), utile au diagnostic. */
  readonly lastWrite = signal<string | null>(null);
  /** Le flux du serveur est ouvert (les écritures faites ailleurs arrivent sans attendre). */
  readonly live = signal(false);
  /** Vrai si le serveur a annoncé un nouvel identifiant de build depuis l'ouverture de l'onglet. */
  readonly staleBuild = signal(false);
  private source: EventSource | null = null;
  private knownRevision: number | null = null;
  private knownBuildId: string | null = null;
  /** Surchargeable en test pour observer le déclenchement sans recharger jsdom. */
  onNewBuild: (buildId: string) => void = (buildId) => { reloadForNewBuild(buildId); };

  constructor() {
    const context = inject(RecetteContext, { optional: true });
    if (context && typeof EventSource !== 'undefined') {
      effect(() => this.listen(context.userId()));
      inject(DestroyRef).onDestroy(() => this.close());
    }
  }

  bump(origin: string | null = null) {
    this.lastWrite.set(origin);
    this.version.update((v) => v + 1);
  }

  private bumpRemote(origin: string | null = null) {
    this.lastWrite.set(origin);
    this.version.update((v) => v + 1);
    this.remoteVersion.update((v) => v + 1);
  }

  /** Reçoit une annonce du serveur : une écriture d'un autre onglet (ou d'un autre appareil) relit l'écran. */
  receive(change: ServerChange) {
    if (typeof change.revision === 'number') this.knownRevision = change.revision;
    if (change.clientId !== CLIENT_ID) this.bumpRemote(`flux:${change.module ?? 'serveur'}`);
  }

  /** Reconnexion : si le stockage a avancé pendant la coupure, l'écran se relit ; si le build a changé, on recharge. */
  reconnected(revision: number, buildId: string | null = null) {
    if (buildId) {
      if (this.knownBuildId !== null && buildId !== this.knownBuildId) {
        this.staleBuild.set(true);
        this.knownBuildId = buildId;
        this.onNewBuild(buildId);
        return;
      }
      this.knownBuildId = buildId;
    }
    if (this.knownRevision !== null && revision !== this.knownRevision) this.bumpRemote('flux:reprise');
    this.knownRevision = revision;
  }

  private listen(userId: string | null) {
    this.close();
    const source = new EventSource(`/api/changes${userId ? `?user=${encodeURIComponent(userId)}` : ''}`);
    this.source = source;
    source.addEventListener('ready', (e) => {
      this.live.set(true);
      try {
        const data = JSON.parse((e as MessageEvent).data) as { revision: number; buildId?: string | null };
        this.reconnected(data.revision, data.buildId ?? null);
      } catch { /* annonce illisible : ignorée */ }
    });
    source.addEventListener('change', (e) => {
      try { this.receive(JSON.parse((e as MessageEvent).data)); } catch { /* annonce illisible : ignorée */ }
    });
    source.onerror = () => this.live.set(false);
  }

  private close() {
    this.source?.close();
    this.source = null;
    this.live.set(false);
  }
}

/** Une commande « aperçu » (`…/preview`) calcule sans écrire : elle ne compte pas comme un changement. */
export const isApiWrite = (method: string, url: string) =>
  method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS' && url.startsWith('/api/') && !/\/preview(?:$|\?)/.test(url);

export const dataChangesInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const tagged = req.clone({ setHeaders: { 'x-client-id': CLIENT_ID } });
  if (!isApiWrite(req.method, req.url) || req.context.get(SILENT_WRITE)) return next(tagged);
  const changes = inject(DataChanges);
  return next(tagged).pipe(tap((event) => {
    if (!(event instanceof HttpResponse) || !event.ok) return;
    // U1 : sur le bus CHUB, une lecture, un aperçu ou une commande sans écriture effective ne fait jamais avancer DataChanges.
    if (req.url.startsWith('/api/chub/demande')) {
      if (event.headers.get('x-chub-written') === '0') return;
      const body = event.body as { effet?: string; pilotage?: { '4d'?: { ecritureEffective?: boolean } } } | null;
      if (body?.effet === 'lecture' || body?.effet === 'apercu' || body?.pilotage?.['4d']?.ecritureEffective === false) return;
    }
    changes.bump(req.url);
  }));
};
