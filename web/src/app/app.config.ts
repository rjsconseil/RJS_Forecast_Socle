import { NAVIGATION_CATALOG } from './navigation/navigation.service';
import { SITE_NAVIGATION } from './plan/navigation-adapter';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withNavigationErrorHandler } from '@angular/router';
import { routes } from './app.routes';
import { userContextInterceptor } from './core/api.service';
import { dataChangesInterceptor } from './core/data-changes';
import { AuthSession, authRequiredInterceptor } from './core/auth-session';
import { ReglagesApplicationsService } from './core/reglages-applications';
import { SiteBootstrapService } from './core/site-bootstrap';
import { interfaceInterceptor } from './core/rjsf-texte';
import { interfaceAuDemarrage, suivreLInterfaceDuContenu } from './plan/interface-du-contenu';
import { recoverFromChunkError } from './core/chunk-recovery';
import { PwaService } from './core/pwa';

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: NAVIGATION_CATALOG, useValue: SITE_NAVIGATION },
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withNavigationErrorHandler((e) => { recoverFromChunkError(e.error, e.url); }),
    ),
    provideHttpClient(withInterceptors([userContextInterceptor, dataChangesInterceptor, authRequiredInterceptor, interfaceInterceptor])),
    // Contenu de l'interface ouverte (standard ou fork d'une interface spécifique), choisi avant chaque page.
    provideAppInitializer(() => suivreLInterfaceDuContenu()),
    // Mode de connexion du serveur : en connexion exigée, le profil actif est celui du compte connecté.
    provideAppInitializer(() => inject(AuthSession).refresh()),
    // Réglages globaux du site (formats, apparence, seuils, listes, noms, calculs, textes de l'interface ouverte) en une seule requête (REV-07).
    provideAppInitializer(() => inject(SiteBootstrapService).load(interfaceAuDemarrage())),
    // Réglages des applications autonomes (paramètres aa.<appli>.<clé>), réglés dans Réglages › Paramètres du site.
    provideAppInitializer(() => inject(ReglagesApplicationsService).charger()),
    // Service Worker statique (actifs hashés uniquement, jamais `/api/*`) et état réseau navigateur.
    provideAppInitializer(() => inject(PwaService).enregistrerServiceWorker()),
  ],
};
