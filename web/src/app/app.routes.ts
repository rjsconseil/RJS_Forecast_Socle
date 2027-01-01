import { ApparenceService, adresseDAccueil } from './core/apparence';
import { ChubInterfaceService } from './core/chub-interface';
import { chubInterfaceGuard, chubMiddlewareGuard, espacesAutonomesGuard, forecastMatcher } from './chub/chub-route.guard';
import { navigationSettingsGuard } from './navigation/navigation-settings.guard';
import { inject } from '@angular/core';
import { ResolveFn, Route, Router, Routes } from '@angular/router';
import { loadCalendarPage } from './calendar/calendar.route';
import { textesDeLaPage } from './plan/interface-du-contenu';
import { planTitle } from './plan/site-plan';
import { ROUTES_REGLAGES } from './reglages/reglages.routes';
import { PAGE_WORKSPACES } from './plan/page-workspaces';
import { APPLICATIONS, defaultApplicationHome, ESPACES_AUTONOMES } from './platform/applications';
import { routesAutonomes } from './platform/applications-autonomes';

/** Titre des accueils génériques du plan : « Section · Zone · RJS Forecast ». */
const planRouteTitle: ResolveFn<string> = (route) => planTitle(route.paramMap.get('zone'), route.paramMap.get('section'));

const mainRoutes: Routes = [
  // Connexion et inscription (connexion exigée par le serveur, SOCLE_AUTH=required).
  { path: 'connexion', title: 'Connexion · RJS Forecast', loadComponent: () => import('./core/login.page').then(m => m.LoginPage) },
  // Mon compte : adresse e-mail et mot de passe du profil actif (et déconnexion de toutes les sessions).
  { path: 'compte', title: 'Mon compte · RJS Forecast', loadComponent: () => import('./core/account.page').then(m => m.AccountPage) },
  { path: 'navigation', canDeactivate: [navigationSettingsGuard], title: 'Navigation system — RJS Forecast', loadComponent: () => import('./navigation/navigation-settings.page').then(m => m.NavigationSettingsPage) },
  // Porte d'entrée neutre (coquille vide CHUB — `/forecast`, `/forecast-jambe-2` et leurs sous-chemins) : consulte le back-office pour charger
  // l'interface active configurée en base (`M_interfaces`) ou en administration (repli automatique sur l'interface standard).
  { matcher: forecastMatcher, title: 'RJS Forecast', loadComponent: () => import('./chub/forecast-host.page').then((m) => m.ForecastHostPage) },
  // Racine du site : ouvre l'interface active résolue via CHUB (défaut back-office : interface standard) en gardant la lecture.
  {
    path: '',
    pathMatch: 'full',
    redirectTo: ({ queryParams }) => {
      const chub = inject(ChubInterfaceService);
      const accueil = inject(ApparenceService).accueil();
      const target = chub.loaded()
        ? chub.resolveTargetUrl(accueil)
        : (adresseDAccueil(accueil) ?? defaultApplicationHome());
      return inject(Router).createUrlTree([target], { queryParams });
    },
  },
  // Tous les modules : le portail des zones (applications, Budget, Patrimoine, Noyau transverse, Administration).
  { path: 'modules', pathMatch: 'full', title: 'Tous les modules · RJS Forecast', loadComponent: () => import('./home/home').then((m) => m.HomePage) },
  // ---------- Utilisateurs (distinct de l'Administration) ----------
  { path: 'utilisateurs', title: 'Utilisateurs — RJS Forecast', loadComponent: () => import('./users/onboarding').then((m) => m.UsersOnboarding) },

  // ---------- Socle : niveau 1 (noyau) ----------
  { path: 'projects', title: 'Projets — Noyau', loadComponent: () => import('./projects/projects-board').then((m) => m.ProjectsBoard) },
  { path: 'projects/new', title: 'Nouveau projet — Noyau', loadComponent: () => import('./projects/project-form').then((m) => m.ProjectForm) },
  { path: 'projects/:id', title: 'Détail projet — Noyau', loadComponent: () => import('./projects/project-detail').then((m) => m.ProjectDetailPage) },
  { path: 'projects/:id/edit', title: 'Modifier le projet — Noyau', loadComponent: () => import('./projects/project-form').then((m) => m.ProjectForm) },
  // ---------- Applications autonomes qui reposent sur le noyau, chacune dans son espace ----------
  ...routesAutonomes(ESPACES_AUTONOMES).map((route) => ({ ...route, canActivate: [espacesAutonomesGuard] })),
  { path: 'tasks', title: 'Tâches — Noyau', loadComponent: () => import('./tasks/tasks-board').then((m) => m.TasksBoard) },
  { path: 'tasks/new', title: 'Nouvelle tâche — Noyau', loadComponent: () => import('./tasks/task-form').then((m) => m.TaskForm) },
  { path: 'tasks/:id/edit', title: 'Modifier la tâche — Noyau', loadComponent: () => import('./tasks/task-form').then((m) => m.TaskForm) },

  // ---------- Module transverse Calendrier : un même code, une configuration par page (paramètre `calendrier.<id>`) ----------
  {
    path: 'calendrier',
    title: 'Calendrier — Noyau',
    data: {
      calendar: 'noyau',
      offer: ['patrimoine'],
      eyebrow: 'Noyau transverse · Calendrier',
      title: 'Voir le travail',
      emphasis: 'dans son temps.',
      intro: 'Parcourez les projets, leurs tâches et leurs échéances dans une même période. Choisissez la semaine, le mois ou l’année ; survolez un jour pour lire ses repères.',
      groupsTitle: 'Projets de la période',
      groupKicker: 'Projet',
    },
    loadComponent: loadCalendarPage,
  },
  {
    path: 'patrimoine/calendrier',
    title: 'Calendrier — Patrimoine',
    data: {
      calendar: 'patrimoine',
      offer: ['noyau'],
      eyebrow: 'Patrimoine · Calendrier',
      title: 'Le patrimoine',
      emphasis: 'dans la durée.',
      intro: 'L’ouverture du patrimoine, les résultats de période qui l’alimentent et vos objectifs de vie datés.',
      groupsTitle: 'Patrimoine de la période',
      groupKicker: 'Patrimoine',
    },
    loadComponent: loadCalendarPage,
  },

  // ---------- Socle : niveau 2 (middlewares, interfaces de test — débranchables via chub.exposerVuesMiddleware) ----------
  { path: 'socle/budget', canActivate: [chubMiddlewareGuard], title: 'Budget (test) — Middleware', loadComponent: () => import('./middleware/budget-test').then((m) => m.BudgetTest) },
  { path: 'socle/cycle', canActivate: [chubMiddlewareGuard], title: 'Cycle et temps (test) — Middleware technique', loadComponent: () => import('./middleware/cycle-test').then((m) => m.CycleTest) },
  { path: 'socle/patrimoine', canActivate: [chubMiddlewareGuard], title: 'Patrimoine (test) — Middleware', loadComponent: () => import('./middleware/patrimoine-test').then((m) => m.PatrimoineTest) },

  // ---------- Socle : transverse ----------
  ...ROUTES_REGLAGES,
  { path: 'object-management', title: 'Object Management — Socle', loadComponent: () => import('./object-management/object-management').then((m) => m.ObjectManagement) },
  { path: 'admin', title: 'Administration — Socle', loadComponent: () => import('./admin/admin').then((m) => m.AdminPage) },
  { path: 'admin/calculs', title: 'Calculs — Administration', loadComponent: () => import('./admin/metrics').then((m) => m.AdminMetrics) },
  { path: 'admin/calculs/:key', title: 'Formule — Administration', loadComponent: () => import('./admin/metric-editor').then((m) => m.MetricEditor) },
  { path: 'admin/interfaces', title: 'Interfaces Forecast — Administration', loadComponent: () => import('./admin/admin-interfaces.page').then((m) => m.AdminInterfacesPage) },
  // Le même choix pour la Jambe 2, tenu dans sa base.
  { path: 'admin/interfaces-jambe-2', title: 'Interfaces Forecast_Jambe_2 — Administration', data: { jambe2: true }, loadComponent: () => import('./admin/admin-interfaces.page').then((m) => m.AdminInterfacesPage) },
  { path: 'admin/chub-api', title: 'Contrat CHUB OpenAPI — Administration', loadComponent: () => import('./admin/admin-chub-api.page').then((m) => m.AdminChubApiPage) },
  // La page de chaque module, par son identifiant, son nom ou un alias : après toutes les autres adresses de /admin.
  { path: 'admin/:module', title: 'Module — Administration', loadComponent: () => import('./admin/admin-module.page').then((m) => m.AdminModulePage) },
  // ---------- Applications : chaque déclaration apporte ses adresses (`platform/applications.ts`) ----------
  ...APPLICATIONS.flatMap((application) => {
    if (!application.role) return application.routes;
    const guard = chubInterfaceGuard(application.id);
    return application.routes.map((r) => (
      !r.redirectTo && typeof r.path === 'string' && (r.path === application.id || r.path.startsWith(application.id + '/'))
        ? { ...r, canActivate: [...(r.canActivate ?? []), guard] }
        : r
    ));
  }),
  // Accueils génériques du plan du site (`plan/site-plan.ts`) : accueil de zone, accueil de section.
  { path: 'zones/:zone', title: planRouteTitle, loadComponent: () => import('./home/zone-home').then((m) => m.ZoneHomePage) },
  { path: 'zones/:zone/:section', title: planRouteTitle, loadComponent: () => import('./home/section-landing').then((m) => m.SectionLandingPage) },

  { path: '**', redirectTo: '' },
];

/** L'application qui déclare une page, par ses routes ou ses sous-pages. */
const applicationDe = (path?: string) => APPLICATIONS.find((a) => a.routes.some((r) => r.path === path) || a.workspaces?.some((w) => w.path === path))?.id;
/** Aucune page ne s'ouvre avant ses textes ; une redirection n'affiche rien. */
const avecSesTextes = (route: Route): Route =>
  route.redirectTo === undefined ? { ...route, canActivate: [...(route.canActivate ?? []), textesDeLaPage(applicationDe(route.path))] } : route;

// Les destinations spécialisées précèdent les identifiants dynamiques et partagent leur module.
export const routes: Routes = ([
  ...PAGE_WORKSPACES.filter(view => !view.existing).map(view => {
    const parent = mainRoutes.find(route => route.path === view.parent.slice(1));
    return {
      path: view.path,
      title: `${view.title} — RJS Forecast`,
      loadComponent: view.loadComponent,
      canActivate: parent?.canActivate,
      data: { ...parent?.data, workspace: view },
    };
  }),
  ...mainRoutes.map(route => {
    const workspace = PAGE_WORKSPACES.find(view => view.existing && view.path === route.path);
    return workspace ? { ...route, data: { ...route.data, workspace } } : route;
  }),
] as Routes).map(avecSesTextes);
