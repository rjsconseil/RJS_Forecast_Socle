import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { adresseDAccueil } from './apparence';
import { APPLICATIONS, applicationOf, defaultApplicationHome } from '../platform/applications';

export interface ChubInterfaceInfo {
  id: string;
  label: string;
  role: 'standard' | 'specifique';
  basePath: string;
  description: string;
}

export interface ChubInterfaceState {
  active: string | null;
  default: string | null;
  origin: string;
  interfaces: ChubInterfaceInfo[];
}

/**
 * Service front CHUB : interroge le back-office (`GET /api/chub/interface`, également servi dans `/api/reglages/bootstrap`)
 * pour connaître l'interface active configurée en administration (repli garanti côté back-office sur l'interface standard).
 * Aucun identifiant d'interface n'est codé en dur ici : la résolution s'appuie uniquement sur le registre `APPLICATIONS`.
 */
@Injectable({ providedIn: 'root' })
export class ChubInterfaceService {
  private readonly http = inject(HttpClient, { optional: true });
  readonly activeId = signal<string | null>(null);
  readonly defaultId = signal<string | null>(null);
  readonly origin = signal<string | null>(null);
  readonly interfaces = signal<readonly ChubInterfaceInfo[]>([]);
  readonly loaded = signal(false);

  apply(data: Partial<ChubInterfaceState> | null | undefined): void {
    this.activeId.set(typeof data?.active === 'string' && data.active ? data.active : null);
    this.defaultId.set(typeof data?.default === 'string' && data.default ? data.default : null);
    this.origin.set(typeof data?.origin === 'string' ? data.origin : null);
    this.interfaces.set(Array.isArray(data?.interfaces) ? data.interfaces : []);
    this.loaded.set(Boolean(data?.active || data?.default));
  }

  async load(): Promise<ChubInterfaceState | null> {
    if (!this.http) return null;
    try {
      const data = await firstValueFrom(this.http.get<ChubInterfaceState>('/api/chub/interface'));
      this.apply(data);
      return data;
    } catch {
      return null;
    }
  }

  /**
   * Calcule l'adresse d'entrée de l'interface active sélectionnée par le back-office.
   * Si l'interface active est l'interface standard et qu'une page d'accueil est réglée, elle est honorée.
   */
  resolveTargetUrl(accueil?: string | null): string {
    const id = this.activeId() ?? this.defaultId();
    const app = applicationOf(id) ?? APPLICATIONS.find((a) => a.role === 'standard') ?? APPLICATIONS[0] ?? null;
    if (!app) return defaultApplicationHome();
    if (app.role === 'standard') {
      const custom = adresseDAccueil(accueil);
      if (custom) return custom;
    }
    return app.zone.home ?? defaultApplicationHome();
  }

  /** Relit en direct le paramètre back-office (`GET /api/chub/interface`) puis résout l'interface à charger. */
  async loadAndResolveUrl(accueil?: string | null): Promise<string> {
    await this.load();
    return this.resolveTargetUrl(accueil);
  }
}
