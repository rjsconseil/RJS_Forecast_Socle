import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { NavigationEnd, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom, map } from 'rxjs';
import {
  NavigationConfiguration,
  NavigationContext,
  NavigationEntry,
  NavigationNode,
  effectiveLabel,
} from './navigation-model';
import { AppNavigation } from './navigation-engine';
export interface NavigationCatalog {
  entries: NavigationEntry[];
  /** Les liens rangés par partie du site (accueil, puis chaque module) et par niveau. */
  tree: NavigationNode[];
  modules: { id: string; label: string }[];
  context(url: string): NavigationContext;
  /** Navigation system v2 : la navigation de chaque module applicatif, contrôlée par le moteur. */
  applications?: () => AppNavigation[];
  /**
   * La navigation d'UNE interface (module applicatif), pour un public connecté ou visiteur. Chaque interface, standard
   * ou spécifique, la demande ici : la coquille ne lit jamais le plan elle-même pour son menu.
   */
  navigationOf?: (id: string, connected: boolean) => AppNavigation | null;
}
export const NAVIGATION_CATALOG = new InjectionToken<NavigationCatalog>('Navigation catalog', {
  providedIn: 'root',
  factory: () => ({
    entries: [],
    tree: [],
    modules: [],
    context: (url) => ({ page: url.split(/[?#]/)[0] }),
  }),
});
interface Parameter {
  value: NavigationConfiguration;
  revision: number;
}
@Injectable({ providedIn: 'root' })
export class NavigationSystem {
  readonly catalog = inject(NAVIGATION_CATALOG);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  /** Adresse courante, partagée : libellés et styles se recalculent à chaque navigation aboutie. */
  readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  readonly configuration = signal<NavigationConfiguration>({ version: 1, scopes: {} });
  readonly error = signal('');
  readonly ready = signal(false);
  private revision = 0;
  private readonly endpoint = '/api/navigation/settings';
  constructor() { void this.reload(); }
  /** La navigation de l'interface `id` (sections, pages, sous-pages), telle que le moteur la sert ; null si inconnue. */
  navigationOf(id: string, connected = true): AppNavigation | null {
    return this.catalog.navigationOf?.(id, connected) ?? null;
  }
  async reload() {
    try {
      const result = await firstValueFrom(this.http.get<Parameter>(this.endpoint));
      this.configuration.set(result.value);
      this.revision = result.revision;
      this.error.set('');
      this.ready.set(true);
    } catch {
      this.error.set(
        'Les réglages de navigation ne sont pas disponibles. Les valeurs par défaut restent utilisables.',
      );
    }
  }
  async save(value: NavigationConfiguration) {
    const result = await firstValueFrom(
      this.http.put<{ parameter: Parameter }>(this.endpoint, {
        value,
        expectedRevision: this.revision,
      }),
    );
    this.configuration.set(result.parameter.value);
    this.revision = result.parameter.revision;
  }
  /**
   * Les entrées du catalogue par clé et par lien (la première l'emporte, comme une recherche dans la liste), construites
   * une fois : chaque libellé de navigation est relu à chaque rendu.
   */
  private index: { byKey: Map<string, NavigationEntry>; byLink: Map<string, NavigationEntry> } | null = null;
  private entriesIndex() {
    if (!this.index) {
      const byKey = new Map<string, NavigationEntry>();
      const byLink = new Map<string, NavigationEntry>();
      for (const e of this.catalog.entries) {
        if (!byKey.has(e.key)) byKey.set(e.key, e);
        if (!byLink.has(e.link)) byLink.set(e.link, e);
      }
      this.index = { byKey, byLink };
    }
    return this.index;
  }
  label(key: string, fallback: string, url: string) {
    const path = key.split(/[?#]/)[0];
    const page = this.catalog.context(path).page;
    const modelKey = page + (key.includes('#') ? '#' + key.split('#')[1] : '');
    const { byKey, byLink } = this.entriesIndex();
    const entry = byKey.get(key) ?? byKey.get(path) ?? byLink.get(path) ?? byKey.get(page);
    return effectiveLabel(
      this.configuration(),
      this.catalog.context(url),
      key.includes('#') ? modelKey : (entry?.key ?? key),
      fallback,
    );
  }
}
