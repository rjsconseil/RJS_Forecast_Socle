import { inject, Injectable } from '@angular/core';
import { Router, type Params } from '@angular/router';
import type { SemanticPage, SemanticTarget } from '../../../../m_moteur/shared/m_targets.mjs';
import { ChubContextService } from '../chub/chub-context.service';
import type { ApplicationDeclaration } from './application';
import { APPLICATIONS } from './applications';

export type { SemanticPage, SemanticTarget };

/** Destination résolue dans une interface du site (chemin, query params, fragment). */
export interface ResolvedTarget {
  link: string;
  query?: Params;
  fragment?: string;
}

/** Les fiches d'une adresse neutre (`/forecast/<tête>/<id>`) : la tête du chemin et la cible qu'elle ouvre. */
export const FICHES_SEMANTIQUES: Readonly<Record<string, (id: string) => SemanticTarget>> = {
  projets: (id) => ({ kind: 'project', coreProjectId: id }),
  plafonds: (id) => ({ kind: 'center', id }),
  postes: (id) => ({ kind: 'center', id }),
  mouvements: (id) => ({ kind: 'line', id }),
  taches: (id) => ({ kind: 'task', id }),
};

export type TargetResolver = (target: SemanticTarget) => ResolvedTarget | null;

/** Résout une cible sémantique dans l'application active (ou la première qui la connaît). */
export function resolveSemanticTarget(
  target: SemanticTarget | null | undefined,
  applicationId?: string | null,
  apps: readonly ApplicationDeclaration[] = APPLICATIONS,
): ResolvedTarget | null {
  if (!target) return null;
  const preferred = applicationId ? apps.filter((a) => a.id === applicationId) : [];
  const ordered = [...preferred, ...apps.filter((a) => a.id !== applicationId)];
  for (const app of ordered) {
    const resolved = app.resolveTarget?.(target);
    if (resolved) return resolved;
  }
  return null;
}

/** Découpe une adresse historique (`/chemin?a=1#ancre`) en `ResolvedTarget`. */
export function parseFallbackLink(fallbackLink: string | null | undefined): ResolvedTarget | null {
  if (!fallbackLink) return null;
  const [pathAndQuery, fragment] = fallbackLink.split('#');
  const [link, search] = pathAndQuery.split('?');
  if (!link) return null;
  const query = search ? Object.fromEntries(new URLSearchParams(search)) : undefined;
  return { link, ...(query && Object.keys(query).length ? { query } : {}), ...(fragment ? { fragment } : {}) };
}

/**
 * Résolution et navigation par cible sémantique neutre (DEC-03) :
 * traduit une `SemanticTarget` renvoyée par l'API vers la route réelle de l'interface active
 * (`bpm-astra`, `mon-projet-de-vie`, etc.), avec repli sur `fallbackLink` si la cible est absente.
 */
@Injectable({ providedIn: 'root' })
export class TargetNavigation {
  private readonly router = inject(Router);
  private readonly chub = inject(ChubContextService);

  activeApplicationId(url = this.router.url): string | null {
    const clean = url.split(/[?#]/)[0];
    for (const app of APPLICATIONS) {
      const home = app.zone.home?.replace(/\/+$/, '');
      if (home && (clean === home || clean.startsWith(home + '/'))) return app.id;
    }
    // Depuis une section partagée (/reglages/*, /projects/*), suivre l'interface active mémorisée par le menu (REV-06).
    if (typeof sessionStorage !== 'undefined') {
      try {
        const stored = sessionStorage.getItem(this.chub.storageKey('rjs.menu.interface'));
        if (stored && APPLICATIONS.some((a) => a.id === stored)) return stored;
      } catch { /* sessionStorage indisponible */ }
    }
    return null;
  }

  resolve(
    target: SemanticTarget | null | undefined,
    fallbackLink?: string | null,
    applicationId?: string | null,
  ): ResolvedTarget | null {
    return resolveSemanticTarget(target, applicationId ?? this.activeApplicationId()) ?? parseFallbackLink(fallbackLink);
  }

  navigate(target: SemanticTarget | null | undefined, fallbackLink?: string | null, extraQuery?: Params): Promise<boolean> {
    const resolved = this.resolve(target, fallbackLink);
    if (!resolved) return Promise.resolve(false);
    const queryParams = resolved.query || extraQuery ? { ...resolved.query, ...extraQuery } : undefined;
    return this.router.navigate([resolved.link], { queryParams, fragment: resolved.fragment });
  }
}
