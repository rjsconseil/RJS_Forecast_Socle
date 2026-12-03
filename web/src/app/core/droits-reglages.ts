import { computed, inject, Injectable, signal } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { Api } from './api.service';
import { AuthSession } from './auth-session';
import { DroitsReglages, FamilleReglages, NiveauReglages } from './models';
import { REGLAGES_PAGES, reglagesUrl, type PageReglages, type PageReglagesSlug } from '../platform/reglage-du-site';

/** Droits de qui n'a pas pu les lire : aucun (le serveur refuse de toute façon ce qu'il ne permet pas). */
const AUCUN: DroitsReglages = { calculs: 'aucun', formats: 'aucun', parametres: 'aucun', vocabulaire: 'aucun', historique: 'aucun' };

/** Famille de réglages d'une page de la section (null : page de l'administration seule). */
export const familleDeLaPage = (page: PageReglages): FamilleReglages | null => (page.administration ? null : (page.slug as FamilleReglages));

/** Niveau d'un compte sur une page : la page des droits est à l'administration seule. */
export function niveauSurLaPage(page: PageReglages, droits: DroitsReglages, administrateur: boolean): NiveauReglages {
  const famille = familleDeLaPage(page);
  if (!famille) return administrateur ? 'regler' : 'aucun';
  return droits[famille] ?? 'aucun';
}

/**
 * Droits du compte sur la section Réglages, famille par famille (voir / régler), lus une fois puis gardés. Le menu ne
 * propose que les pages visibles, chaque page passe en lecture seule quand le compte peut la voir sans la régler.
 */
@Injectable({ providedIn: 'root' })
export class DroitsReglagesService {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthSession);
  readonly droits = signal<DroitsReglages | null>(null);
  private pending: Promise<DroitsReglages> | null = null;

  /** Pages de la section que le compte peut voir, dans leur ordre. Avant lecture : celles d'un administrateur. */
  readonly pagesVisibles = computed(() => {
    const admin = this.auth.administrateur();
    const d = this.droits();
    if (!d) return admin ? REGLAGES_PAGES : [];
    return REGLAGES_PAGES.filter((p) => niveauSurLaPage(p, d, admin) !== 'aucun');
  });

  niveau(slug: PageReglagesSlug): NiveauReglages {
    const page = REGLAGES_PAGES.find((p) => p.slug === slug);
    const d = this.droits();
    if (!page) return 'aucun';
    if (!d) return this.auth.administrateur() ? 'regler' : 'aucun';
    return niveauSurLaPage(page, d, this.auth.administrateur());
  }

  /** Lit les droits (une seule lecture en cours à la fois) ; `force` : relire (après une connexion). */
  charger(force = false): Promise<DroitsReglages> {
    const s = this.auth.status();
    // Connexion exigée et personne de connecté : aucun droit, sans appel (il mènerait à la page de connexion).
    if (s?.mode === 'required' && !s.account) { this.droits.set(AUCUN); return Promise.resolve(AUCUN); }
    if (this.droits() && !force) return Promise.resolve(this.droits()!);
    this.pending ??= this.api.mesDroitsReglages()
      .then((r) => r.droits)
      .catch(() => AUCUN)
      .then((d) => { this.droits.set(d); this.pending = null; return d; });
    return this.pending;
  }
}

/** Garde d'une page de Réglages : sans droit de la voir, le compte va à la première page qu'il peut voir, sinon à l'accueil. */
export const pageDeReglagesVisible: CanActivateFn = async (route: ActivatedRouteSnapshot) => {
  const service = inject(DroitsReglagesService);
  const router = inject(Router);
  await service.charger();
  const slug = route.data['reglage'] as PageReglagesSlug;
  if (service.niveau(slug) !== 'aucun') return true;
  const premiere = service.pagesVisibles()[0];
  return router.createUrlTree([premiere ? reglagesUrl(premiere.slug) : '/bpm-astra']);
};
