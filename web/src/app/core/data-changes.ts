import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { tap } from 'rxjs';
import { ChubClient, CHUB_DEMANDE_URL, SILENT_WRITE, estUrlChub, type ChubFluxEvenement } from '../chub/chub-client.service';
import { RecetteContext } from './api.service';
import { reloadForNewBuild } from './chunk-recovery';

export { SILENT_WRITE };

/** Identifiant de cet onglet : le serveur le renvoie avec chaque changement, pour ne pas se relire soi-même. */
export const CLIENT_ID = (() => {
  const c = globalThis.crypto as Crypto | undefined;
  return c?.randomUUID ? c.randomUUID() : `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
})();

export type ServerChange = ChubFluxEvenement;

/**
 * Changements de données du site (Tome 10 P3.2) :
 * - avance après chaque mutation effective via CHUB (hors lectures, aperçus, téléchargements et écritures silencieuses) ;
 * - écoute le flux SSE CHUB (`GET /api/chub/flux`) via `ChubClient.abonnerFlux` ;
 * - coupe immédiatement l'abonnement précédent au changement de profil et ignore tout événement tardif.
 */
@Injectable({ providedIn: 'root' })
export class DataChanges {
  readonly version = signal(0);
  /** Version avancée uniquement par les changements venus d'ailleurs (autre onglet, autre appareil, reconnexion). */
  readonly remoteVersion = signal(0);
  /** Version des seules écritures locales de cet onglet (évite les doubles lectures sur les composants liés à TamponRafraichissement). */
  readonly localVersion = computed(() => this.version() - this.remoteVersion());
  /** Dernière origine d'un changement (intention écrite ou module annoncé), utile au diagnostic. */
  readonly lastWrite = signal<string | null>(null);
  /** Le flux du serveur est ouvert (les écritures faites ailleurs arrivent sans attendre). */
  readonly live = signal(false);
  /** Vrai si le serveur a annoncé un nouvel identifiant de build depuis l'ouverture de l'onglet. */
  readonly staleBuild = signal(false);
  private readonly chub = inject(ChubClient, { optional: true });
  private fermerFlux: (() => void) | null = null;
  private streamToken = 0;
  private knownRevision: number | null = null;
  private knownBuildId: string | null = null;
  /** Surchargeable en test pour observer le déclenchement sans recharger jsdom. */
  onNewBuild: (buildId: string) => void = (buildId) => { reloadForNewBuild(buildId); };

  /** Une saisie est en cours sur la page : un rechargement la perdrait. */
  private saisieEnCours = false;
  /** Nouveau build annoncé pendant une saisie : le rechargement attend le prochain changement de page. */
  private buildEnAttente: string | null = null;

  constructor() {
    this.surveillerLaSaisie();
    const context = inject(RecetteContext, { optional: true });
    if (context && this.chub) {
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
        if (this.saisieEnCours) this.buildEnAttente = buildId;
        else this.onNewBuild(buildId);
        return;
      }
      this.knownBuildId = buildId;
    }
    if (this.knownRevision !== null && revision !== this.knownRevision) this.bumpRemote('flux:reprise');
    this.knownRevision = revision;
  }

  /** Note toute saisie (hors recherche) ; elle prend fin quand on change de page. */
  private surveillerLaSaisie() {
    if (typeof document === 'undefined') return;
    const noter = (e: Event) => {
      if ((e.target as HTMLInputElement | null)?.type !== 'search') this.saisieEnCours = true;
    };
    document.addEventListener('input', noter, true);
    const router = inject(Router, { optional: true });
    const chemin = (url: string) => url.split(/[?#]/)[0];
    let page = chemin(router?.url ?? '');
    const suivi = router?.events?.subscribe((e) => {
      if (!(e instanceof NavigationEnd) || chemin(e.urlAfterRedirects) === page) return;
      page = chemin(e.urlAfterRedirects);
      this.saisieEnCours = false;
      const build = this.buildEnAttente;
      this.buildEnAttente = null;
      if (build) this.onNewBuild(build);
    });
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('input', noter, true);
      suivi?.unsubscribe();
    });
  }

  private listen(userId: string | null) {
    this.close();
    this.knownRevision = null;
    if (!this.chub) return;
    const token = ++this.streamToken;
    this.fermerFlux = this.chub.abonnerFlux({
      userId,
      onReady: (data) => {
        if (token !== this.streamToken) return;
        this.live.set(true);
        this.reconnected(data.revision, data.buildId ?? null);
      },
      onChange: (change) => {
        if (token !== this.streamToken) return;
        this.receive(change);
      },
      onError: () => {
        if (token !== this.streamToken) return;
        this.live.set(false);
      },
    });
  }

  private close() {
    this.streamToken += 1;
    this.fermerFlux?.();
    this.fermerFlux = null;
    this.live.set(false);
  }
}

/** Seules les demandes POST sur le bus CHUB (hors lectures/aperçus/téléchargements) peuvent écrire. */
export const isApiWrite = (method: string, url: string) =>
  method === 'POST' && url.startsWith(CHUB_DEMANDE_URL);

export const dataChangesInterceptor: HttpInterceptorFn = (req, next) => {
  if (!estUrlChub(req.url)) return next(req);
  const tagged = req.clone({ setHeaders: { 'x-client-id': CLIENT_ID } });
  if (!isApiWrite(req.method, req.url) || req.context.get(SILENT_WRITE)) return next(tagged);
  const changes = inject(DataChanges);
  return next(tagged).pipe(tap((event) => {
    if (!(event instanceof HttpResponse) || !event.ok) return;
    // U1 : sur le bus CHUB, une lecture, un aperçu ou une commande sans écriture effective ne fait jamais avancer DataChanges.
    if (event.headers.get('x-chub-written') === '0') return;
    const body = event.body as { demande?: string; effet?: string; pilotage?: { '4d'?: { ecritureEffective?: boolean } } } | null;
    if (body?.effet === 'lecture' || body?.effet === 'apercu' || body?.pilotage?.['4d']?.ecritureEffective === false) return;
    changes.bump(body?.demande ?? req.url);
  }));
};
