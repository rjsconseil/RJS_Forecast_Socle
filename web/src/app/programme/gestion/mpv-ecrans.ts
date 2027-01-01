/**
 * Ce que le site doit savoir des écrans repris avant d'en ouvrir un : leurs données de route, leurs titres de vue et leurs sections
 * de contenu, rangés par adresse dans Programme. Chargé à l'ouverture du site : rien d'autre n'y entre. Les pages, leurs libellés et
 * leurs aides sont dans le parcours (mpv-parcours.ts), chargé avec le premier écran.
 */
import type { Data } from '@angular/router';
import { textesALaLecture } from '../../core/rjsf-texte/textes';
import { contentSections, subpage } from '../../platform/application';
import type { WorkspaceDestination } from '../../plan/page-workspaces';
import { mpvUrl } from './mpv-url';

/** L'adresse métier d'une fiche projet, sous laquelle les écrans publient son nom. */
export const projectLink = (id: string) => `/app/gestion-projet/${id}`;

/** Données de route propres à une page (lues par son écran). */
export const MPV_DONNEES: Record<string, Data> = textesALaLecture({
  previsions: { meteo: 'forecast' },
  // Le registre montre aussi les règlements des projets de la vie : le quotidien porte leur argent.
  mouvements: { registerScope: 'life-with-projects' },
  objectif: { projectionBasis: 'savings-goal' },
  'objectif/echeances': { projectionBasis: 'savings-goal' },
  calendrier: {
    compactCalendar: true,
    calendar: 'budgetPatrimoine',
    eyebrow: 'Budget/Patrimoine · Calendrier',
    title: 'Le budget',
    emphasis: 'libelle.navigation.ecrans.dans-le-temps',
    intro: 'libelle.navigation.ecrans.revenus-et-depenses-attendus-ou-regles',
    groupsTitle: 'libelle.navigation.ecrans.budgets-et-projets-de-la-periode',
    groupKicker: 'Regroupement',
    pageClass: 'bpm-app',
    tone: 'budget',
    // La page propose au branchement les sources du noyau et du patrimoine ; la personne choisit.
    offer: ['noyau', 'patrimoine'],
  },
});

const vue = (path: string, parent: string, key: string, title: string, lead: string) => subpage(path, mpvUrl(parent), key, title, lead);

/** Vue d'un écran : son adresse métier, la page qui l'ouvre, son titre et sa présentation. */
export const MPV_VUES: Record<string, WorkspaceDestination> = textesALaLecture({
  previsions: vue('meteo/previsions', 'previsions', 'meteo-previsions', 'Prévisions', 'libelle.bpm.bpm-screens.les-echeances-et-les-evenements-des'),
  budget: vue('projet-de-vie/budget-type', '', 'life-budget', 'libelle.navigation.ecrans.preparer-le-budget-type', 'libelle.navigation.ecrans.construisez-les-revenus-et-les-charges'),
  mouvements: vue('tableau-de-bord/entrees', '', 'register', 'libelle.navigation.ecrans.registre-de-flux', 'libelle.navigation.ecrans.toutes-les-entrees-et-les-depenses'),
  projets: { ...vue('projet-de-vie/projets', '', 'life-projects', 'libelle.navigation.ecrans.projets-de-la-vie', 'libelle.navigation.ecrans.vos-projets-de-la-vie-par'), page: true as const },
  'projets/:id/budget': { ...vue('app/gestion-projet/:id/budget', 'projets', 'project-budget', 'libelle.navigation.ecrans.budget-du-projet', 'libelle.navigation.ecrans.attribuez-lenveloppe-repartissez-les-parts-et'), tabLabel: 'libelle.navigation.ecrans.budget-et-decisions' },
  'projets/:id/taches': { ...vue('app/gestion-projet/:id/taches', 'projets', 'project-tasks', 'libelle.navigation.ecrans.taches-du-projet', 'libelle.navigation.ecrans.preparez-et-faites-avancer-les-taches'), tabLabel: 'Tâches' },
  reglements: vue('projet-de-vie/projets-finances', 'projets', 'life-projets', 'libelle.navigation.ecrans.projets-finances', 'libelle.navigation.ecrans.retrouvez-projet-par-projet-le-budget'),
  cloture: { ...vue('projet-de-vie/cloture', '', 'life-closing', 'libelle.navigation.ecrans.cloture-du-cycle', 'Le suivi et l’historique de tout ce qui a été fait pour le cycle ; à la fin de son dernier jour, la clôture qui fige le cycle et lance le suivant.'), page: true as const },
  'cloture/reglages': vue('app/reglages/cycle', 'cloture', 'settings-cycle', 'libelle.navigation.ecrans.ancrage-du-cycle', 'libelle.navigation.ecrans.consultez-lancrage-du-cycle-ses-bornes'),
  bilans: vue('projet-de-vie/bilans', 'cloture', 'life-bilans', 'libelle.navigation.ecrans.bilans-des-cycles', 'libelle.navigation.ecrans.lhistorique-de-vos-cycles-entrees-depenses'),
});

/** Sections de contenu de chaque écran (ancres de l'écran). */
export const MPV_SECTIONS: Record<string, ReturnType<typeof contentSections>> = textesALaLecture({
  previsions: contentSections(['mpv-meteo-title', 'libelle.mpv.previsions.meteo'], ['mpv-tresorerie-title', 'libelle.mpv.previsions.tresorerie'], ['mpv-directives-title', 'libelle.mpv.previsions.directives']),
  budget: contentSections(['bm-month-title', 'libelle.bpm.bpm-screens.revenus-et-depenses-recurrents']),
  mouvements: contentSections(['life-due-title', 'Échéances à régler']),
  calendrier: contentSections(['calendar-agenda-title', 'libelle.bpm.bpm-screens.evenements-de-la-periode']),
  projets: contentSections(['projects-cockpit-title', 'libelle.bpm.bpm-screens.cockpit-de-gestion'], ['projects-status-title', 'libelle.calendrier.taches.projets-par-statut']),
  'projets/:id/budget': contentSections(['enveloppe', 'libelle.bpm.bpm-screens.enveloppe-et-repartition'], ['project-flow-history-title', 'libelle.bpm.bpm-screens.flux-cycles-et-patrimoine'], ['project-requests-title', 'libelle.bpm.bpm-screens.decisions-des-taches']),
  'projets/:id/taches': contentSections(['shares-title', 'libelle.bpm.bpm-screens.taches-et-avancement']),
  reglements: contentSections(['life-topic-title', 'libelle.navigation.ecrans.projets-finances'], ['life-topic-detail', 'Détail']),
  patrimoine: contentSections(['bc-wealth-title', 'Stock d’ouverture']),
  'objectif/echeances': contentSections(['wealth-project-flows-title', 'libelle.bpm.bpm-screens.mouvements-des-projets'], ['bpm-outlook-title', 'libelle.bpm.bpm-screens.prevision-du-stock'], ['dated-goals-title', 'libelle.bpm.bpm-screens.objectifs-dates']),
  cloture: contentSections(['closing-state-title', 'libelle.bpm.bpm-screens.synthese-du-cycle'], ['closing-path-title', 'À valider'], ['closing-checks-title', 'libelle.bpm.bpm-screens.coherence-du-cycle'], ['closing-result-title', 'libelle.bpm.bpm-screens.resultat-et-cycle-suivant'], ['life-closing-title', 'libelle.bpm.bpm-screens.cloturer-et-lancer-le-cycle-suivant']),
  'cloture/reglages': contentSections(['bc-cycle-title', 'libelle.navigation.ecrans.ancrage-du-cycle'], ['bc-history-title', 'libelle.bpm.bpm-screens.historique-des-clotures']),
  bilans: contentSections(['bl-history-title', 'libelle.quotidien.vues.historique-des-cycles'], ['bl-detail-title', 'libelle.bpm.bpm-screens.resultat-du-cycle'], ['bl-spending-title', 'libelle.bpm.bpm-screens.depenses-du-cycle'], ['bl-projects-title', 'libelle.cycles.bilans.projets-et-decisions'], ['bl-ledger-title', 'libelle.bpm.bpm-screens.tous-les-cycles']),
});
