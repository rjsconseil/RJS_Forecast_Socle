import { computed, inject, Injectable, signal } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { Api } from './api.service';
import { AuthSession } from './auth-session';
import { DroitsReglages, FamilleApplication, FamillePageReglages, FamilleReglages, NiveauReglages } from './models';
import { REGLAGES_PAGES, reglagesUrl, type PageReglages, type PageReglagesSlug } from '../platform/reglage-du-site';

/** Droits de qui n'a pas pu les lire : aucun (le serveur refuse de toute façon ce qu'il ne permet pas). */
const AUCUN: DroitsReglages = { calculs: 'aucun', formats: 'aucun', parametres: 'aucun', vocabulaire: 'aucun', historique: 'aucun' };

/** Famille de réglages d'une page de la section (null : page de l'administration seule). */
export const familleDeLaPage = (page: PageReglages): FamillePageReglages | null => (page.administration || page.touteLaSection ? null : (page.famille ?? (page.slug as FamillePageReglages)));

/** Famille d'un réglage d'après sa clé : celle de son application autonome (`aa.<appli>.*`), sinon Paramètres du site. */
export function familleDuReglage(key: string): FamilleReglages {
  const app = /^(?:[a-z-]+\.)?aa\.([a-z][a-z0-9-]*)\./.exec(key)?.[1];
  return app ? (`aa.${app}` as FamilleApplication) : 'parametres';
}

const RANG: Record<NiveauReglages, number> = { aucun: 0, voir: 1, regler: 2 };
const plusHaut = (a: NiveauReglages, b: NiveauReglages): NiveauReglages => (RANG[b] > RANG[a] ? b : a);

/**
 * Niveau d'un compte sur une page : la page des droits est à l'administration seule. La page Paramètres du site porte
 * aussi les réglages des applications autonomes : elle s'ouvre au plus haut des niveaux de ces familles.
 */
export function niveauSurLaPage(page: PageReglages, droits: DroitsReglages, administrateur: boolean): NiveauReglages {
  // Vue d'ensemble : se lit dès qu'une famille se voit, ne règle rien elle-même.
  if (page.touteLaSection) return administrateur || Object.values(droits).some((n) => n !== 'aucun') ? 'voir' : 'aucun';
  const famille = familleDeLaPage(page);
  if (!famille) return administrateur ? 'regler' : 'aucun';
  let niveau = droits[famille] ?? 'aucun';
  if (famille === 'parametres') for (const [f, n] of Object.entries(droits)) if (f.startsWith('aa.')) niveau = plusHaut(niveau, n);
  return niveau;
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
      .then((d) => { this.droits.set(d); return d; })
      // Une panne n'est pas un refus : rien n'est retenu, la prochaine page relira.
      .catch(() => AUCUN)
      .finally(() => { this.pending = null; });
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
  return router.createUrlTree([premiere ? reglagesUrl(premiere.slug) : '/modules']);
};
