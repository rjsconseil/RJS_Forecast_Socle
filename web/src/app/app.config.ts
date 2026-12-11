import { NAVIGATION_CATALOG } from './navigation/navigation.service';
import { SITE_NAVIGATION } from './plan/navigation-adapter';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { userContextInterceptor } from './core/api.service';
import { dataChangesInterceptor } from './core/data-changes';
import { AuthSession, authRequiredInterceptor } from './core/auth-session';
import { NumberFormatsService } from './core/number-formats';
import { ApparenceService } from './core/apparence';
import { SeuilsService } from './core/seuils';
import { ListesSystemeService } from './core/listes';
import { ReglagesApplicationsService } from './core/reglages-applications';
import { FigureLabels } from './core/figure-labels';
import { CalculsDuSiteService } from './core/calculs-du-site';
import { TextesDuSiteService } from './core/textes';
import { interfaceInterceptor } from './core/rjsf-texte';
import { suivreLInterfaceDuContenu } from './plan/interface-du-contenu';

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: NAVIGATION_CATALOG, useValue: SITE_NAVIGATION },
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([userContextInterceptor, dataChangesInterceptor, authRequiredInterceptor, interfaceInterceptor])),
    // Contenu de l'interface ouverte (standard ou fork d'une interface spécifique), choisi avant chaque page.
    provideAppInitializer(() => suivreLInterfaceDuContenu()),
    // Mode de connexion du serveur : en connexion exigée, le profil actif est celui du compte connecté.
    provideAppInitializer(() => inject(AuthSession).refresh()),
    // Formats des chiffres réglés dans Réglage du site › Formats, appliqués avant le premier affichage.
    provideAppInitializer(() => inject(NumberFormatsService).load()),
    // Style de l'interface et page d'accueil du profil (ou du site).
    provideAppInitializer(() => inject(ApparenceService).load()),
    // Seuils et règles (niveaux des jauges, épargne atteinte…) réglés dans Réglages › Paramètres du site.
    provideAppInitializer(() => inject(SeuilsService).load()),
    // Listes système (statuts, cadences, natures…) : libellés et ordre réglés dans Réglages › Formats et listes.
    provideAppInitializer(() => inject(ListesSystemeService).load()),
    // Réglages des applications autonomes (paramètres aa.<appli>.<clé>), réglés dans Réglages › Paramètres du site.
    provideAppInitializer(() => inject(ReglagesApplicationsService).charger()),
    // Noms des chiffres (métriques, calculs du serveur, champs) réglés dans Réglages › Calculs de base.
    provideAppInitializer(() => inject(FigureLabels).load()),
    // Formules du registre que le site évalue lui-même (saisies, lignes), réglées dans Réglages › Calculs de base.
    provideAppInitializer(() => inject(CalculsDuSiteService).load()),
    // Textes d'aide des écrans réglés dans Réglages › Vocabulaire › Textes de l'interface.
    provideAppInitializer(() => inject(TextesDuSiteService).load()),
  ],
};
