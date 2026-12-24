import { inject } from '@angular/core';
import { Router, type RedirectFunction, type Routes } from '@angular/router';
import { chargerOriginaux, TextesDuSiteService } from '../core/textes';
import { pageDeReglagesVisible } from '../core/droits-reglages';
import { REDIRECTIONS_REGLAGES, REGLAGES_LABEL, REGLAGES_PAGES, reglagesUrl } from '../platform/reglage-du-site';

// Garder la page d’origine (?page=), les clés de contenu (?cle=) et les ancres des anciens favoris.
const redirection = (url: string): RedirectFunction => ({ queryParams, fragment }) =>
  inject(Router).createUrlTree([url], { queryParams, fragment: fragment ?? undefined });

// Pages qui consultent ou comparent le catalogue complet des textes d'origine (418 Ko chargés uniquement ici, REV-07).
const PAGES_ORIGINAUX = new Set([
  'vocabulaire', 'contenus', 'textes',
  'rjsf-sources', 'rjsf-zones', 'rjsf-termes', 'rjsf-interfaces', 'rjsf-generation', 'rjsf-debug',
]);

// Pages qui montrent les textes de toutes les interfaces, tels qu'ils sont en vigueur.
const PAGES_DE_TOUS_LES_TEXTES = new Set([...PAGES_ORIGINAUX, 'ensemble', 'calculs-champs', 'calculs-ecrans']);

export const ROUTES_REGLAGES: Routes = [
  ...REGLAGES_PAGES.map(({ slug, label }) => ({
    path: reglagesUrl(slug).slice(1), pathMatch: 'full' as const, title: label + ' · ' + REGLAGES_LABEL + ' · RJS Forecast',
    canActivate: [pageDeReglagesVisible],
    resolve: {
      ...(PAGES_ORIGINAUX.has(slug) ? { originaux: () => chargerOriginaux() } : {}),
      ...(PAGES_DE_TOUS_LES_TEXTES.has(slug) ? { tousLesTextes: () => inject(TextesDuSiteService).chargerTout() } : {}),
      screen: () => import('./pages/reglages-cadre').then((m) => m.REGLAGES_LOADERS[slug]()),
    },
    data: { reglage: slug },
    loadComponent: () => import('./pages/reglages-cadre').then(m => m.ReglagesPage),
  })),
  ...Object.entries(REDIRECTIONS_REGLAGES).map(([source, url]) => ({
    path: source.slice(1), pathMatch: 'full' as const, redirectTo: redirection(url),
  })),
];
