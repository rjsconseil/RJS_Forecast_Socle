/**
 * Catalogue des écrans métier BPM (Budget/Patrimoine Management).
 *
 * BPM n'est plus une application du site : BPM-Astra (`astra/`) est la seule application qui présente ces écrans,
 * dans sa navigation, son cadre et ses adresses (`/bpm-astra/…`). Ce fichier ne déclare donc ni zone, ni menu,
 * ni adresse publique : il décrit chaque écran (comment le charger, ses données de route, son titre et sa
 * présentation) sous une clé stable, l'ancienne adresse BPM, que les écrans utilisent encore pour leurs liens
 * internes. Astra traduit ces clés en adresses Astra (`astraPagePath`) et sert les anciennes adresses en redirection.
 */
import { inject } from '@angular/core';
import { textesALaLecture } from '../../core/rjsf-texte/textes';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { RecetteContext } from '../../core/api.service';
import { contentSections, subpage } from '../../platform/application';
import type { WorkspaceDestination } from '../../plan/page-workspaces';

/** Clés des fiches projet ; les écrans construisent leurs liens avec, Astra les traduit. */
export const PROJECT_HOME = '/app/gestion-projet';
export const PROJECT_LIST = '/projet-de-vie/projets';
export const projectLink = (id: string) => `${PROJECT_HOME}/${id}`;
const loadCalendarPage = () => import('./pages/calendar.page').then(m => m.loadBpmCalendar());
const lifePage = () => import('./life/life-management.page').then(m => m.BpmLifeManagementPage);
const projectPage = () => import('./projects/project.page').then(m => m.BpmProjectPage);
const settingsPage = () => import('./settings').then(m => m.BpmSettings);
const capsPage = () => import('./pages/caps').then(m => m.BpmCapsPage);
const closingPage = () => import('./life/closing.page').then(m => m.BpmClosingPage);
const meteoPage = () => import('./meteo/meteo.page').then(m => m.BpmMeteoPage);

/** « Démarrer un projet » est réservé au visiteur : un user connecté retrouve l'application par défaut (racine du site). */
const visitorOnly: CanActivateFn = () => !inject(RecetteContext).connected() || inject(Router).createUrlTree(['/']);

/** Écrans de premier niveau (et leurs données de route). */
export const BPM_SCREEN_ROUTES: Routes = textesALaLecture([
  ...([['meteo', 'libelle.bpm.meteo.meteo-du-jour', 'home'], ['meteo/projet-de-vie', 'libelle.bpm.meteo.meteo-du-projet-de-vie', 'life'], ['meteo/gestion-de-projet', 'libelle.bpm.meteo.meteo-de-la-gestion-de-projet', 'projects'], ['meteo/patrimoine', 'libelle.bpm.meteo.meteo-du-patrimoine', 'wealth'], ['meteo/previsions', 'Prévisions', 'forecast'], ['meteo/tendances', 'libelle.bpm.meteo.tendances-des-cycles', 'trends']] as const)
    .map(([path, title, view]) => ({ path, title, data: { meteo: view }, loadComponent: meteoPage })),
  { path: 'plafonds', title: 'Plafonds', loadComponent: capsPage },
  { path: 'vision', title: 'libelle.bpm.bpm.screens.patrimoine-et-objectifs', loadComponent: () => import('./objectives/objectives.page').then(m => m.BpmObjectivesPage) },
  { path: 'argent/postes/:poste', title: 'libelle.bpm.bpm.screens.detail-du-poste', loadComponent: () => import('./pages/center').then(m => m.BpmCenterPage) },
  { path: 'app/gestion-projet/:id', title: 'libelle.bpm.bpm.screens.fiche-du-projet', loadComponent: projectPage },
  { path: 'app/taches', title: 'libelle.bpm.bpm.screens.taches-par-statut', loadComponent: () => import('./projects/tasks.page').then(m => m.BpmTasksPage) },
  {
    path: 'calendrier-budget',
    title: 'Calendrier — Budget/Patrimoine',
    data: {
      calendar: 'budgetPatrimoine',
      eyebrow: 'Budget/Patrimoine · Calendrier',
      title: 'Le budget',
      emphasis: 'libelle.bpm.bpm.screens.dans-le-temps',
      intro: 'libelle.bpm.bpm.screens.revenus-et-depenses-attendus-ou-regles',
      groupsTitle: 'libelle.bpm.bpm.screens.budgets-et-projets-de-la-periode',
      groupKicker: 'Regroupement',
      pageClass: 'bpm-app',
      tone: 'budget',
      // La page propose au branchement les sources du noyau et du patrimoine ; la personne choisit.
      offer: ['noyau', 'patrimoine'],
    },
    loadComponent: loadCalendarPage,
  },
]);

/** Démarrer : le visiteur crée son profil et son projet de vie (servi tel quel par Astra). */
export const BPM_START_ROUTES: Routes = textesALaLecture([
  { path: 'creer', title: 'libelle.bpm.bpm-screens.demarrer-un-projet-rjs-forecast', canActivate: [visitorOnly], loadComponent: () => import('./pages/start').then(m => m.BpmStartPage) },
  { path: 'creer/projet-de-vie', title: 'libelle.bpm.bpm.screens.creer-mon-projet-de-vie-rjs', canActivate: [visitorOnly], loadComponent: () => import('./onboarding').then(m => m.BpmOnboarding) },
]);
export const loadBpmOnboarding = () => import('./onboarding').then(m => m.BpmOnboarding);

/** Écrans de second niveau : titre, présentation et écran ; leur parent est l'écran qui les ouvre. */
export const BPM_SCREEN_WORKSPACES: WorkspaceDestination[] = textesALaLecture([
  ...([['meteo/projet-de-vie', 'meteo-vie', 'libelle.bpm.meteo.meteo-du-projet-de-vie', 'libelle.bpm.bpm-screens.chaque-volet-du-projet-de-vie'],
    ['meteo/gestion-de-projet', 'meteo-gestion', 'libelle.bpm.meteo.meteo-de-la-gestion-de-projet', 'libelle.bpm.bpm-screens.les-signaux-des-projets-leurs-taches'],
    ['meteo/patrimoine', 'meteo-patrimoine', 'libelle.bpm.meteo.meteo-du-patrimoine', 'libelle.bpm.bpm-screens.le-stock-les-mouvements-des-projets'],
    ['meteo/previsions', 'meteo-previsions', 'Prévisions', 'libelle.bpm.bpm-screens.les-echeances-et-les-evenements-des'],
    ['meteo/tendances', 'meteo-tendances', 'libelle.bpm.meteo.tendances-des-cycles', 'libelle.bpm.bpm-screens.les-resultats-de-vos-cycles-et'],
    ['meteo/lecture', 'meteo-reading', 'libelle.bpm.meteo.lire-la-meteo-2', 'libelle.bpm.bpm-screens.la-regle-unique-de-la-meteo']] as const)
    .map(([path, id, title, lead]) => subpage(path, '/meteo', id, title, lead, meteoPage)),
  subpage('tableau-de-bord/entrees', '/tableau-de-bord', 'register', 'libelle.bpm.bpm.screens.registre-de-flux', 'libelle.bpm.bpm.screens.toutes-les-entrees-et-les-depenses', () => import('./pages/expenses').then(m => m.BpmExpensesPage)),
  { ...subpage('projet-de-vie/projets', '/projet-de-vie', 'life-projects', 'libelle.bpm.bpm.screens.projets-de-la-vie', 'libelle.bpm.bpm.screens.vos-projets-de-la-vie-par', () => import('./projects/projects.page').then(m => m.BpmProjectsPage)), page: true as const },
  subpage('projet-de-vie/projets-finances', PROJECT_LIST, 'life-projets', 'libelle.bpm.bpm.screens.projets-finances', 'libelle.bpm.bpm.screens.retrouvez-projet-par-projet-le-budget', lifePage),
  subpage('projet-de-vie/echeances', '/projet-de-vie', 'life-due', 'Échéances à traiter', 'libelle.bpm.bpm.screens.les-reglements-a-verifier-dabord-les', lifePage),
  subpage('projet-de-vie/budget-type', '/projet-de-vie', 'life-budget', 'libelle.bpm.bpm.screens.preparer-le-budget-type', 'libelle.bpm.bpm.screens.construisez-les-revenus-et-les-charges', lifePage),
  { ...subpage('projet-de-vie/cloture', '/projet-de-vie', 'life-closing', 'libelle.bpm.bpm.screens.cloture-du-cycle', 'Le suivi et l’historique de tout ce qui a été fait pour le cycle ; à la fin de son dernier jour, la clôture qui fige le cycle et lance le suivant.', closingPage), page: true as const },
  subpage('projet-de-vie/bilans', '/projet-de-vie/cloture', 'life-bilans', 'libelle.bpm.bpm.screens.bilans-des-cycles', 'libelle.bpm.bpm.screens.lhistorique-de-vos-cycles-entrees-depenses', () => import('./life/bilans.page').then(m => m.BpmBilansPage)),
  { ...subpage('app/gestion-projet/:id/budget', PROJECT_LIST, 'project-budget', 'libelle.bpm.bpm.screens.budget-du-projet', 'libelle.bpm.bpm.screens.attribuez-lenveloppe-repartissez-les-parts-et', projectPage), tabLabel: 'libelle.bpm.bpm.screens.budget-et-decisions' },
  { ...subpage('app/gestion-projet/:id/taches', PROJECT_LIST, 'project-tasks', 'libelle.bpm.bpm.screens.taches-du-projet', 'libelle.bpm.bpm.screens.preparez-et-faites-avancer-les-taches', projectPage), tabLabel: 'Tâches' },
  subpage('app/reglages/cycle', '/projet-de-vie/cloture', 'settings-cycle', 'libelle.bpm.bpm.screens.ancrage-du-cycle', 'libelle.bpm.bpm.screens.consultez-lancrage-du-cycle-ses-bornes', settingsPage),
  subpage('app/reglages/patrimoine', '/vision', 'settings-wealth', 'libelle.bpm.bpm.screens.point-de-depart', 'libelle.bpm.bpm.screens.renseignez-le-stock-initial-et-sa', settingsPage),
  subpage('app/reglages/postes', '/plafonds', 'settings-centers', 'libelle.bpm.bpm.screens.postes-et-revenus', 'libelle.bpm.bpm.screens.retrouvez-les-postes-disponibles-et-ajoutez', settingsPage),
  subpage('calendrier-budget/agenda', '/calendrier-budget', 'calendar-agenda', 'libelle.bpm.bpm.screens.agenda-des-evenements', 'libelle.bpm.bpm.screens.parcourez-les-reperes-dates-ouvrez-leur', loadCalendarPage),
]);

/**
 * Anciennes adresses publiques de BPM (pages, sous-pages, fiches et anciens alias). Astra les sert toutes en
 * redirection vers son équivalent, en gardant la lecture (période, filtres, fragment).
 */
export const BPM_LEGACY_PATHS: string[] = [
  ...BPM_SCREEN_ROUTES.map(r => r.path!), ...BPM_SCREEN_WORKSPACES.map(w => w.path),
  'tableau-de-bord', 'projet-de-vie', 'projet-de-vie/cycle', 'projet-de-vie/charges-indispensables', 'projet-de-vie/charges-courantes',
  'projet-de-vie/financement', 'projet-de-vie/patrimoine', 'projet-de-vie/pilotage', 'vision/projection', 'vision/reperes',
  'zones/bpm', 'zones/bpm/ensemble', 'zones/bpm/vision', 'zones/bpm/projets-vie', 'zones/bpm/calendrier', 'zones/bpm/gestion', 'zones/bpm/patrimoine',
  'depenses', 'depenses/registre', 'piloter', 'piloter/agir', 'argent/entrees', 'argent/reste', 'argent/postes',
  // Rapprochement bancaire, étape « Vérifier le compte » retirée le 28 nov. 2026.
  'tableau-de-bord/rapprochement',
  'app', 'app/operations', 'app/bienvenue', 'app/projets', 'app/projets/suivi', 'app/projets/:id', 'projet-de-la-vie',
  'app/gestion-projet', 'app/gestion-projet/nouveau', 'app/gestion-projet/decisions', 'app/gestion-projet/financement',
  'app/gestion-projet/cycle', 'app/gestion-projet/cycle/echeances', 'app/gestion-projet/cycle/cloture',
  'app/gestion-projet/planning', 'app/gestion-projet/planning/agenda', 'app/taches/nouvelle', 'app/taches/rattacher',
  'app/reglages', 'bpm/espaces', 'bpm/structure', 'calendrier-budget/sources',
  // Réglage des limites et catégories : une seule page Plafonds depuis le 22 nov. 2026.
  'plafonds/reglages', 'plafonds/categories',
];

/** Sections de contenu de chaque écran (ancres de l'écran), sous la clé de l'écran. Astra les sert à ses adresses. */
export const BPM_SCREEN_SECTIONS: Record<string, ReturnType<typeof contentSections>> = textesALaLecture({
  '/meteo/projet-de-vie': contentSections(['mt-life-title', 'libelle.bpm.bpm-screens.etat-du-projet-de-vie'], ['mt-life-signals', 'libelle.bpm.bpm-screens.les-volets-du-projet-de-vie']),
  '/meteo/gestion-de-projet': contentSections(['mt-pm-title', 'libelle.bpm.bpm-screens.etat-de-la-gestion-de-projet'], ['mt-pm-signals', 'libelle.bpm.bpm-screens.les-signaux'], ['mt-pm-projects', 'libelle.bpm.bpm-screens.la-meteo-de-chaque-projet']),
  '/meteo/patrimoine': contentSections(['mt-wealth-signals', 'libelle.bpm.bpm-screens.stock-mouvements-et-cap']),
  '/meteo/previsions': contentSections(['bpm-outlook-title', 'libelle.bpm.bpm-screens.budget-et-patrimoine-previsionnels'], ['mt-fc-title', 'libelle.bpm.bpm-screens.les-evenements-a-venir'], ['mt-goals-title', 'libelle.bpm.bpm-screens.objectifs-dates']),
  '/meteo/tendances': contentSections(['mt-tr-title', 'libelle.bpm.bpm-screens.le-sens-des-resultats'], ['mt-cycles-title', 'libelle.bpm.bpm-screens.la-meteo-de-chaque-cycle']),
  '/meteo/lecture': contentSections(['mt-rule-title', 'libelle.bpm.bpm-screens.la-regle-de-la-meteo'], ['mt-health-title', 'L’état d’un signal'], ['mt-sources-title', 'libelle.bpm.meteo.ce-que-lit-chaque-signal']),
  '/projet-de-vie/budget-type': contentSections(['bm-month-title', 'libelle.bpm.bpm-screens.revenus-et-depenses-recurrents']),
  '/plafonds': contentSections(['caps-board-title', 'libelle.bpm.bpm-screens.postes-de-depenses']),
  '/app/gestion-projet/:id/budget': contentSections(['enveloppe', 'libelle.bpm.bpm-screens.enveloppe-et-repartition'], ['project-flow-history-title', 'libelle.bpm.bpm-screens.flux-cycles-et-patrimoine'], ['project-requests-title', 'libelle.bpm.bpm-screens.decisions-des-taches']),
  '/app/gestion-projet/:id/taches': contentSections(['shares-title', 'libelle.bpm.bpm-screens.taches-et-avancement']),
  '/calendrier-budget/agenda': contentSections(['calendar-agenda-title', 'libelle.bpm.bpm-screens.evenements-de-la-periode']),
  '/tableau-de-bord/entrees': contentSections(['flows-title', 'libelle.bpm.bpm-screens.synthese-des-flux'], ['expense-overview-title', 'libelle.bpm.bpm-screens.etat-des-echeances'], ['register-details', 'libelle.bpm.bpm-screens.registre-detaille']),
  '/vision': contentSections(['wealth-project-flows-title', 'libelle.bpm.bpm-screens.mouvements-des-projets'], ['bpm-outlook-title', 'libelle.bpm.bpm-screens.prevision-du-stock'], ['dated-goals-title', 'libelle.bpm.bpm-screens.objectifs-dates']),
  '/app/reglages/cycle': contentSections(['bc-cycle-title', 'libelle.bpm.bpm.screens.ancrage-du-cycle'], ['bc-history-title', 'libelle.bpm.bpm-screens.historique-des-clotures']),
  '/app/reglages/patrimoine': contentSections(['bc-wealth-title', 'Stock d’ouverture']),
  '/app/reglages/postes': contentSections(['bc-centers-title', 'libelle.bpm.bpm.screens.postes-et-revenus']),
  '/projet-de-vie/projets': contentSections(['projects-cockpit-title', 'libelle.bpm.bpm-screens.cockpit-de-gestion'], ['projects-status-title', 'libelle.bpm.tasks.projets-par-statut']),
  '/projet-de-vie/projets-finances': contentSections(['life-topic-title', 'libelle.bpm.bpm.screens.projets-finances'], ['life-topic-detail', 'Détail']),
  '/projet-de-vie/echeances': contentSections(['life-due-title', 'Échéances à régler']),
  '/projet-de-vie/bilans': contentSections(['bl-history-title', 'libelle.bpm.life-volets.historique-des-cycles'], ['bl-detail-title', 'libelle.bpm.bpm-screens.resultat-du-cycle'], ['bl-spending-title', 'libelle.bpm.bpm-screens.depenses-du-cycle'], ['bl-projects-title', 'libelle.bpm.bilans.projets-et-decisions'], ['bl-ledger-title', 'libelle.bpm.bpm-screens.tous-les-cycles']),
  '/projet-de-vie/cloture': contentSections(['closing-state-title', 'libelle.bpm.bpm-screens.synthese-du-cycle'], ['closing-path-title', 'À valider'], ['closing-checks-title', 'libelle.bpm.bpm-screens.coherence-du-cycle'], ['closing-result-title', 'libelle.bpm.bpm-screens.resultat-et-cycle-suivant'], ['life-closing-title', 'libelle.bpm.bpm-screens.cloturer-et-lancer-le-cycle-suivant']),
});
