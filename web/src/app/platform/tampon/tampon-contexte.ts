// Contexte d'écran, rafraîchissement SSE CHUB et état lié à l'URL — Zone Tampon neutre (`platform/tampon/`).
// Utilisable par toute interface (Mon projet de vie, Budget Famille, Financement et futures interfaces).
import { computed, DestroyRef, effect, inject, Injectable, linkedSignal, signal, untracked, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, convertToParamMap, type Params, Router } from '@angular/router';
import { ApiError, RecetteContext, toApiError } from '../../core/api.service';
import { DataChanges } from '../../core/data-changes';

const REMOTE_REFRESH_DEBOUNCE_MS = 250;
/** Attente la plus longue quand les changements se suivent sans pause. */
const REMOTE_REFRESH_MAX_MS = 2000;

/** Version partagée des lectures : incrémentée après chaque écriture locale ou changement distant reçu par le flux SSE CHUB. */
@Injectable({ providedIn: 'root' })
export class TamponRafraichissement {
  readonly version = signal(0);
  private readonly changes = inject(DataChanges, { optional: true });
  private pendingRemote = false;
  private premiereDemande: number | null = null;
  private remoteTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (this.changes) {
      effect(() => {
        const remote = this.changes!.remoteVersion();
        if (remote === 0) return;
        untracked(() => this.scheduleRemoteRefresh());
      });
      const onVisible = () => {
        if (typeof document !== 'undefined' && !document.hidden && this.pendingRemote) {
          this.pendingRemote = false;
          this.bump();
        }
      };
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
      inject(DestroyRef).onDestroy(() => {
        if (this.remoteTimer !== null) clearTimeout(this.remoteTimer);
        if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
      });
    }
  }

  private scheduleRemoteRefresh() {
    if (typeof document !== 'undefined' && document.hidden) {
      this.pendingRemote = true;
      return;
    }
    if (this.remoteTimer !== null) clearTimeout(this.remoteTimer);
    this.premiereDemande ??= Date.now();
    const reste = Math.max(0, this.premiereDemande + REMOTE_REFRESH_MAX_MS - Date.now());
    this.remoteTimer = setTimeout(() => {
      this.remoteTimer = null;
      this.premiereDemande = null;
      this.bump();
    }, Math.min(REMOTE_REFRESH_DEBOUNCE_MS, reste));
  }

  bump() {
    this.version.update((v) => v + 1);
  }
}

/**
 * Contexte neutre d'une page : utilisateur actif, paramètres d'URL (période, filtres, sélection) et mise à jour
 * non destructive de ces paramètres (le retour arrière retrouve la sélection).
 * À fournir au niveau du composant de page : `providers: [TamponContextePage]`.
 */
@Injectable()
export class TamponContextePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly userId = inject(RecetteContext).userId;
  readonly refresh = inject(TamponRafraichissement);
  readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot?.queryParamMap ?? convertToParamMap({}) });
  readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot?.paramMap ?? convertToParamMap({}) });
  /** Ancre de l'URL (#…) permettant d'ouvrir un tiroir ou de rejoindre une section. */
  readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot?.fragment ?? null });
  /** Période lue (clé AAAA-MM) ; absente = période courante calculée par le serveur. */
  readonly period = computed(() => this.query().get('period') || undefined);

  q(name: string) {
    return computed(() => this.query().get(name) ?? '');
  }

  private pendingQuery: Params = {};

  /** Fusionne des paramètres d'URL ; `null` ou '' retire le paramètre. */
  setQuery(patch: Params, opts: { replace?: boolean } = {}) {
    const clean: Params = {};
    for (const [k, v] of Object.entries(patch)) clean[k] = v === '' || v === undefined ? null : v;
    Object.assign(this.pendingQuery, clean);
    const next = { ...this.route.snapshot?.queryParams, ...this.pendingQuery };
    const request = this.router.navigate([], { relativeTo: this.route, queryParams: next, replaceUrl: opts.replace ?? false });
    void request.finally(() => { if (Object.entries(this.pendingQuery).every(([k, v]) => next[k] === v)) this.pendingQuery = {}; });
    return request;
  }

  /** Paramètres à transmettre à un lien de détail pour garder le contexte de lecture. */
  readonly carry = computed<Params>(() => (this.period() ? { period: this.period() } : {}));
}

/** Même contrat qu'un signal de formulaire, avec l'URL comme source pour les retours et reprises. */
export function etatRequeteUrl<T = string>(
  name: string,
  fallback: T,
  options: {
    parse?: (value: string) => T;
    format?: (value: T) => string;
    replace?: boolean;
    overlay?: boolean;
    context?: TamponContextePage;
  } = {},
): Signal<T> & { set(value: T): void; update(change: (value: T) => T): void; sync(): void } {
  const context = options.context ?? inject(TamponContextePage);
  const parse = (raw: string | null): T =>
    raw === null ? fallback : options.parse ? options.parse(raw) : (raw as T);
  const value = linkedSignal(() => parse(context.query().get(name)));
  const set = (next: T) => {
    value.set(next);
    void context.setQuery(
      { [name]: next === fallback ? null : options.format ? options.format(next) : String(next) },
      { replace: options.replace || (options.overlay && next === fallback) },
    );
  };
  return Object.assign(value.asReadonly(), {
    set,
    sync: () => value.set(parse(context.query().get(name))),
    update: (change: (value: T) => T) => set(change(value())),
  });
}

export interface ChargeurTampon<T> {
  readonly data: () => T | null;
  readonly error: () => ApiError | null;
  readonly loading: () => boolean;
  reload(): void;
}

/**
 * Lecture réactive protégée contre les réponses périmées : seule la réponse de la dernière
 * demande (même utilisateur, même clé, même version) est retenue. Les données précédentes restent
 * affichées pendant le rechargement. À appeler dans un contexte d'injection.
 */
export function creerChargeurTampon<K, T>(key: () => K, charger: (key: K) => Promise<T>): ChargeurTampon<T> {
  const userId = inject(RecetteContext).userId;
  const refresh = inject(TamponRafraichissement);
  const data = signal<T | null>(null);
  const error = signal<ApiError | null>(null);
  const loading = signal(true);
  const manual = signal(0);
  let token = 0;
  let lastUser: string | null | undefined;
  effect(() => {
    const k = key();
    const user = userId();
    refresh.version();
    manual();
    const mine = ++token;
    untracked(() => {
      if (user !== lastUser) data.set(null);
      lastUser = user;
      loading.set(true);
      error.set(null);
    });
    charger(k).then(
      (value) => {
        if (mine !== token) return;
        data.set(value);
        loading.set(false);
      },
      (err) => {
        if (mine !== token) return;
        error.set(toApiError(err));
        loading.set(false);
      },
    );
  });
  return { data: data.asReadonly(), error: error.asReadonly(), loading: loading.asReadonly(), reload: () => manual.update((v) => v + 1) };
}
