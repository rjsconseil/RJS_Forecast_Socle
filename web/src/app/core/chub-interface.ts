import { Injectable, inject, signal } from '@angular/core';
import { SEMANTIC_PAGES } from '../../../../m_moteur/shared/m_targets.mjs';
import { ChubClient, type Jambe } from '../chub/chub-client.service';
import { adresseDAccueil } from './apparence';
import { APPLICATIONS, APPLICATIONS_JAMBE_2, applicationOf, defaultApplicationHome, estDeLaJambe2 } from '../platform/applications';
import { BANDE_APPLICATIONS_AUTONOMES } from '../platform/applications-autonomes';
import { type ApplicationDeclaration } from '../platform/application';
import { FICHES_SEMANTIQUES, type ResolvedTarget, type SemanticPage, type SemanticTarget } from '../platform/target';

export interface ChubInterfaceInfo {
  id: number;
  code: string;
  label: string;
  libelle?: string;
  role: 'standard' | 'specifique';
  basePath: string;
  description: string;
  actif?: boolean;
  parametres?: Record<string, unknown>;
}

export interface ChubInterfaceState {
  activeId?: number | null;
  active: string | null;
  defaultId?: number | null;
  default: string | null;
  origin: string;
  verrouillerInterfacesInactives?: boolean;
  exposerVuesMiddleware?: boolean;
  exposerEspacesAutonomes?: boolean;
  interfaces: ChubInterfaceInfo[];
}

/** Les portes d'entrée neutres : une par jambe. Chacune ouvre l'interface choisie dans la base de sa jambe. */
export const PORTE_JAMBE_1 = 'forecast';
export const PORTE_JAMBE_2 = 'forecast-jambe-2';

const VALID_PAGES = new Set<string>(SEMANTIC_PAGES);

/** Traduit un sous-chemin neutre sous `/forecast/<sous-chemin>` en cible sémantique sans nommer d'interface. */
export function semanticTargetFromSubPath(subPath: string): SemanticTarget | null {
  const clean = subPath.replace(/^\/+|\/+$/g, '');
  if (!clean) return null;
  // Le routeur a déjà décodé l'adresse : un « % » restant fait partie du nom.
  const parts = clean.split('/').map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
  if (parts.length === 1 && VALID_PAGES.has(parts[0])) {
    return { kind: 'page', page: parts[0] as SemanticPage };
  }
  if (parts.length >= 2) {
    const [head, id] = parts;
    if (id && Object.hasOwn(FICHES_SEMANTIQUES, head)) return FICHES_SEMANTIQUES[head](id);
  }
  return null;
}

/**
 * Service front CHUB : interroge le back-office (`CHUB.INTERFACE.RESOUDRE`, également servi dans `CHUB.REGLAGES.BOOTSTRAP.LIRE`)
 * pour connaître l'interface active configurée en base (`M_interfaces`) ou en administration, ainsi que les réglages
 * de verrouillage/débranchement (`chub.verrouillerInterfacesInactives`, `chub.exposerVuesMiddleware`).
 * Aucun nom d'interface n'est codé en dur ici : la résolution s'appuie uniquement sur le registre `APPLICATIONS`.
 */
@Injectable({ providedIn: 'root' })
export class ChubInterfaceService {
  private readonly chub = inject(ChubClient, { optional: true });
  /** La jambe dont on lit le réglage ; absente, la façade sert la Jambe 1. */
  readonly jambe?: Jambe;
  /** Identifiant entier positif (`M_interfaces.id`, >= 1) de l'interface active (nommage canonique Tome 10). */
  readonly interfaceId = signal<number | null>(null);
  /** Code texte canonique de l'interface active (tel que déclaré dans `APPLICATIONS`). */
  readonly interfaceCode = signal<string | null>(null);
  /** Identifiant entier positif de l'interface standard de repli. */
  readonly defaultInterfaceId = signal<number | null>(null);
  /** Code texte de l'interface standard de repli. */
  readonly defaultInterfaceCode = signal<string | null>(null);
  /** @deprecated Préférer `interfaceCode` (alias conservé pour compatibilité). */
  readonly activeId = this.interfaceCode;
  /** @deprecated Préférer `interfaceId` (alias conservé pour compatibilité). */
  readonly activeNumericId = this.interfaceId;
  /** @deprecated Préférer `defaultInterfaceCode`. */
  readonly defaultId = this.defaultInterfaceCode;
  /** @deprecated Préférer `defaultInterfaceId`. */
  readonly defaultNumericId = this.defaultInterfaceId;
  readonly origin = signal<string | null>(null);
  readonly verrouillerInterfacesInactives = signal(false);
  readonly exposerVuesMiddleware = signal(true);
  /** Les applications autonomes sont-elles ouvertes sur le site ? (`applications.activerEspacesAutonomes`) */
  readonly exposerEspacesAutonomes = signal(true);
  readonly interfaces = signal<readonly ChubInterfaceInfo[]>([]);
  readonly loaded = signal(false);

  apply(data: Partial<ChubInterfaceState> | null | undefined): void {
    this.interfaceCode.set(typeof data?.active === 'string' && data.active ? data.active : null);
    this.interfaceId.set(typeof data?.activeId === 'number' && Number.isInteger(data.activeId) ? data.activeId : null);
    this.defaultInterfaceCode.set(typeof data?.default === 'string' && data.default ? data.default : null);
    this.defaultInterfaceId.set(typeof data?.defaultId === 'number' && Number.isInteger(data.defaultId) ? data.defaultId : null);
    this.origin.set(typeof data?.origin === 'string' ? data.origin : null);
    if (typeof data?.verrouillerInterfacesInactives === 'boolean') {
      this.verrouillerInterfacesInactives.set(data.verrouillerInterfacesInactives);
    }
    if (typeof data?.exposerVuesMiddleware === 'boolean') {
      this.exposerVuesMiddleware.set(data.exposerVuesMiddleware);
    }
    if (typeof data?.exposerEspacesAutonomes === 'boolean') {
      this.exposerEspacesAutonomes.set(data.exposerEspacesAutonomes);
    }
    this.interfaces.set(Array.isArray(data?.interfaces) ? data.interfaces : []);
    this.loaded.set(Boolean(data?.active || data?.default));
  }

  /** Les bandes de l'accueil que l'administration a fermées : vues de test des middlewares, applications autonomes. */
  bandeOuverte(bande: string | null | undefined): boolean {
    if (bande === 'assembled') return this.exposerVuesMiddleware();
    return bande !== BANDE_APPLICATIONS_AUTONOMES.id || this.exposerEspacesAutonomes();
  }

  async load(): Promise<ChubInterfaceState | null> {
    if (!this.chub) return null;
    try {
      const data = await this.chub.lire<ChubInterfaceState>('CHUB.INTERFACE.RESOUDRE', undefined, undefined, { jambe: this.jambe });
      this.apply(data);
      return data;
    } catch {
      return null;
    }
  }

  /** Déclaration d'application de l'interface active (repli sur le rôle `'standard'` si non chargée). */
  activeApplication(): ApplicationDeclaration | null {
    const code = this.interfaceCode() ?? this.defaultInterfaceCode();
    return applicationOf(code) ?? APPLICATIONS.find((a) => a.role === 'standard') ?? APPLICATIONS[0] ?? null;
  }

  /**
   * Calcule l'adresse d'entrée de l'interface active sélectionnée par le back-office.
   * Si l'interface active est l'interface standard et qu'une page d'accueil est réglée, elle est honorée.
   */
  resolveTargetUrl(accueil?: string | null): string {
    const app = this.activeApplication();
    if (!app) return defaultApplicationHome();
    if (app.role === 'standard') {
      const custom = adresseDAccueil(accueil);
      if (custom) return custom;
    }
    return app.zone.home ?? defaultApplicationHome();
  }

  /** Résout un sous-chemin neutre (`/forecast/<subPath>`) vers la route propre de l'interface active. */
  resolveSubPath(subPath: string, accueil?: string | null): ResolvedTarget {
    const target = semanticTargetFromSubPath(subPath);
    if (!target) return { link: this.resolveTargetUrl(accueil) };
    const app = this.activeApplication();
    const resolved = app?.resolveTarget?.(target);
    return resolved ?? { link: this.resolveTargetUrl(accueil) };
  }

  /** Relit en direct le paramètre back-office (`CHUB.INTERFACE.RESOUDRE`) puis résout l'interface à charger. */
  async loadAndResolveUrl(accueil?: string | null): Promise<string> {
    await this.load();
    return this.resolveTargetUrl(accueil);
  }

  /** Relit en direct le back-office puis résout un sous-chemin neutre sous `/forecast/**`. */
  async loadAndResolveSubPath(subPath: string, accueil?: string | null): Promise<ResolvedTarget> {
    await this.load();
    return this.resolveSubPath(subPath, accueil);
  }
}

/**
 * Le même service pour la Jambe 2 : même table, même réglage et même verrou, lus et tenus dans la base de la Jambe 2.
 * Une réponse qui ne vient pas d'elle (site lancé sans façade, avec un seul serveur) est écartée : `loaded` reste faux.
 */
@Injectable({ providedIn: 'root' })
export class Jambe2InterfaceService extends ChubInterfaceService {
  override readonly jambe = 'jambe2';

  override apply(data: Partial<ChubInterfaceState> | null | undefined): void {
    super.apply(estDeLaJambe2(data?.default) ? data : null);
  }

  override activeApplication(): ApplicationDeclaration | null {
    const code = this.interfaceCode();
    return (estDeLaJambe2(code) ? applicationOf(code) : null) ?? APPLICATIONS_JAMBE_2[0] ?? null;
  }
}
