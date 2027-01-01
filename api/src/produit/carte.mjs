// Déclaration des interfaces Angular RJS Forecast pour le scanner moteur `m_settings_map.mjs` (D1).
import { CHUB_INTERFACES, CHUB_STANDARD_INTERFACE_ID } from './chub-interfaces.mjs';
import { m_registerMapSources } from '../../../m_moteur/api/m_services/m_introspection/m_settings_map.mjs';

m_registerMapSources({
  basePrincipale: CHUB_INTERFACES.find((i) => i.id === CHUB_STANDARD_INTERFACE_ID).basePath,
  fichierParties: null,
  // Chaque interface à parcours range ses pages dans `web/src/app/<code>/parcours/` : rien à ajouter ici.
  parcoursInterfaces: CHUB_INTERFACES
    .map((i) => ({ base: i.basePath, section: i.code, parcours: `${i.code}/parcours` })),
  fichierReglages: 'platform/reglage-du-site.ts',
  // Pages routées hors dossier parcours/ : application Financement, Administration, Noyau, Middlewares, Portail et Coquille.
  pagesSupplementaires: [
    { url: '/financement', label: 'Financement', section: 'financement', ecran: 'financement/financer.page.ts' },
    { url: '/forecast', label: 'Porte d’entrée Forecast', section: 'systeme', ecran: 'chub/forecast-host.page.ts' },
    { url: '/forecast-jambe-2', label: 'Porte d’entrée Forecast_Jambe_2', section: 'systeme', ecran: 'chub/forecast-host.page.ts' },
    { url: '/modules', label: 'Tous les modules', section: 'systeme', ecran: 'home/home.ts' },
    { url: '/zones/:zone', label: 'Accueil de zone', section: 'systeme', ecran: 'home/zone-home.ts' },
    { url: '/zones/:zone/:section', label: 'Accueil de section', section: 'systeme', ecran: 'home/section-landing.ts' },
    { url: '/connexion', label: 'Connexion', section: 'systeme', ecran: 'core/login.page.ts' },
    { url: '/compte', label: 'Mon compte', section: 'systeme', ecran: 'core/account.page.ts' },
    { url: '/utilisateurs', label: 'Utilisateurs', section: 'systeme', ecran: 'users/onboarding.ts' },
    { url: '/admin', label: 'Administration', section: 'systeme', ecran: 'admin/admin.ts' },
    { url: '/admin/interfaces', label: 'Interfaces Forecast', section: 'systeme', ecran: 'admin/admin-interfaces.page.ts' },
    { url: '/admin/interfaces-jambe-2', label: 'Interfaces Forecast_Jambe_2', section: 'systeme', ecran: 'admin/admin-interfaces.page.ts' },
    { url: '/admin/chub-api', label: 'Contrat CHUB (OpenAPI)', section: 'systeme', ecran: 'admin/admin-chub-api.page.ts' },
    { url: '/admin/:module', label: 'Module', section: 'systeme', ecran: 'admin/admin-module.page.ts' },
    { url: '/admin/calculs', label: 'Calculs (Administration)', section: 'systeme', ecran: 'admin/metrics.ts' },
    { url: '/admin/calculs/:key', label: 'Formule (Administration)', section: 'systeme', ecran: 'admin/metric-editor.ts' },
    { url: '/navigation', label: 'Navigation system', section: 'systeme', ecran: 'navigation/navigation-settings.page.ts' },
    { url: '/object-management', label: 'Object Management', section: 'systeme', ecran: 'object-management/object-management.ts' },
    { url: '/projects', label: 'Projets (Noyau)', section: 'projets', ecran: 'projects/projects-board.ts' },
    { url: '/projects/new', label: 'Nouveau projet (Noyau)', section: 'projets', ecran: 'projects/project-form.ts' },
    { url: '/projects/:id', label: 'Détail projet (Noyau)', section: 'projets', ecran: 'projects/project-detail.ts' },
    { url: '/tasks', label: 'Tâches (Noyau)', section: 'projets', ecran: 'tasks/tasks-board.ts' },
    { url: '/tasks/new', label: 'Nouvelle tâche (Noyau)', section: 'projets', ecran: 'tasks/task-form.ts' },
    { url: '/socle/budget', label: 'Budget (test middleware)', section: 'budget', ecran: 'middleware/budget-test.ts' },
    { url: '/socle/cycle', label: 'Cycle et temps (test middleware)', section: 'cycles', ecran: 'middleware/cycle-test.ts' },
    { url: '/socle/patrimoine', label: 'Patrimoine (test middleware)', section: 'patrimoine', ecran: 'middleware/patrimoine-test.ts' },
    { url: '/quotidien', label: 'Espace Mon quotidien', section: 'quotidien', ecran: 'sections/quotidien/application/accueil.page.ts', application: true },
    { url: '/gestion-projet', label: 'Espace Gestion de projet', section: 'projets', ecran: 'sections/projets/application/gestion-projet.page.ts', application: true },
    { url: '/gestion-projet/registre', label: 'Registre projet', section: 'projets', ecran: 'sections/projets/application/registre-projet.ts', application: true },
    { url: '/budget', label: 'Espace Mon budget', section: 'budget', ecran: 'sections/budget/application/accueil.page.ts', application: true },
    { url: '/patrimoine', label: 'Espace Patrimoine', section: 'patrimoine', ecran: 'sections/patrimoine/application/accueil.page.ts', application: true },
    { url: '/cycles', label: 'Espace Cycles', section: 'cycles', ecran: 'sections/cycles/application/accueil.page.ts', application: true },
  ],
  cadresParSection: {
    systeme: ['app.ts', 'calendar/calendar-settings-editor.component.ts', 'calendar/mini-calendar.ts'],
    'mon-projet-de-vie': ['mon-projet-de-vie/cadre/mpv-cadre.ts', 'mon-projet-de-vie/cadre/mpv-profil.ts', 'mon-projet-de-vie/ui/profile-picker.ts', 'mon-projet-de-vie/vues/start.ts'],
    famille: ['famille/cadre/famille-cadre.ts'],
    reglages: ['reglages/pages/reglages-cadre.ts'],
  },
});
