import { inject } from '@angular/core';
import { Router, type RedirectFunction, type Route } from '@angular/router';
import { openAction, type ApplicationActionContext, type ApplicationDeclaration } from '../platform/application';
import type { TabLink } from '../plan/tab-links';
import type { QuickLink } from '../plan/quick-nav';
import type { PlanPage, PlanSection } from '../plan/site-plan';
import { PAGE_GUIDANCE, type PageGuidance } from '../shared/page-guidance';
import { texteDuSite } from '../core/textes';
import { BPM_SCREEN_ROUTES, BPM_SCREEN_SECTIONS, BPM_SCREEN_WORKSPACES } from './bpm/contrat-interface/declaration';
import { BPM_CORE_LINKS, BPM_PAGE_PATH } from './bpm/contrat-interface/declaration';
import { MPV_ECRANS, MPV_FICHES, MPV_ID, MPV_PAGES, mpvAide, mpvEtapeOf, mpvLibelle, mpvNomDEtape, mpvOngletsDe, mpvPagePath, mpvUrl } from './mpv-parcours';
import type { MpvEcranCharge } from './mpv-types';

/**
 * Mon projet de vie : interface spécialisée, avec sa propre copie de BPM (`./bpm/` : connexion au back office et
 * écrans, copiés de BPM-Astra au commit noté dans `origine`), qu'elle fait évoluer seule. Toutes les pages sont rassemblées dans une seule section, « Mon quotidien », et suivent un parcours
 * de bout en bout autour de la page principale. Les pages de Réglages et les Fonctionnalités transverses ne sont pas
 * recréées : le menu latéral y mène (coquille du site, présentation `astra`).
 */
const t = texteDuSite;

/** Une seule section : Mon quotidien. Chaque page porte le nom de son étape (`step`), titre de groupe dans le menu. */
const section: PlanSection = {
  id: 'mpv-quotidien',
  acronym: '1',
  label: t('libelle.mpv.quotidien'),
  intention: t('libelle.mpv.quotidien.role'),
  description: t('libelle.mpv.quotidien.role'),
  tone: 'astra-quotidien',
  space: 'bpm-parcours',
  home: 'direct',
  pages: MPV_PAGES.map((page, i): PlanPage => {
    const etape = mpvEtapeOf(page.slug);
    return {
      id: 'mpv-' + i,
      label: t(page.label),
      link: mpvUrl(page.slug),
      symbol: '◫',
      tone: 'astra-quotidien',
      description: t(etape.role),
      result: t(page.label),
      exact: true,
      ...(etape.numero ? { step: mpvNomDEtape(etape) } : {}),
    };
  }),
};

/** Lecture de chaque page : son titre (le nom de son entrée de menu), sa phrase d'aide et la page qui la suit. */
function guidance(slug: string): PageGuidance {
  const { suivant } = mpvOngletsDe(slug);
  const label = mpvLibelle(slug), aide = mpvAide(slug);
  return {
    ...(slug.includes(':') ? {} : { title: t(label) }),
    lead: aide ? t(aide) : '',
    nextLabel: t('libelle.mpv.cadre.continuer', { page: t(mpvLibelle(suivant)) }),
    nextPath: mpvUrl(suivant),
    ...(slug === 'bilans' ? { periodParam: 'cycle' } : {}),
  };
}

const frame = () => import('./cadre/mpv-cadre').then(m => m.MpvCadre);

/** Une adresse de l'interface : le cadre du parcours, qui affiche l'écran propre ou l'écran métier partagé. */
function screen(slug: string, source: string | undefined, ecran: MpvEcranCharge | undefined, donnees: Readonly<Record<string, unknown>> = {}): Route {
  const providers = [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }, { provide: PAGE_GUIDANCE, useValue: guidance(slug) }];
  const workspace = BPM_SCREEN_WORKSPACES.find(view => view.path === source);
  const route = BPM_SCREEN_ROUTES.find(r => r.path === source);
  const parent = BPM_SCREEN_ROUTES.find(r => '/' + r.path === workspace?.parent);
  const load = ecran ?? (workspace?.loadComponent ?? route?.loadComponent) as MpvEcranCharge | undefined;
  return {
    path: mpvUrl(slug).slice(1), providers, pathMatch: 'full', title: t(mpvLibelle(slug)) + ' · ' + t('libelle.astra.astra-profile.mon-projet-de-vie'),
    loadComponent: frame,
    data: {
      ...parent?.data, ...route?.data,
      mpvSlug: slug, mpvScreen: load,
      ...(workspace ? { workspace: { ...workspace, parent: mpvPagePath(workspace.parent) } } : {}),
      ...donnees,
    },
  };
}

/** Les écrans secondaires, déclarés comme sous-pages (onglets, fil d'Ariane). */
const workspaces = MPV_ECRANS.map(e => {
  const view = BPM_SCREEN_WORKSPACES.find(v => v.path === e.source);
  if (!view) throw new Error('Vue métier BPM introuvable : ' + e.source);
  const label = t(e.label);
  return { ...view, title: label, label, path: mpvUrl(e.slug).slice(1), parent: mpvUrl(e.parent), existing: true };
});

/** Une ancienne adresse de création mène à la page qui porte la saisie, fenêtre ouverte. */
const ouvrir = (slug: string, extra: Record<string, string>): RedirectFunction => ({ queryParams }) =>
  inject(Router).createUrlTree([mpvUrl(slug)], { queryParams: { ...queryParams, ...extra } });

/** Les créations de la palette (⌘K), sur la lecture en cours : chacune ouvre la page qui porte la saisie. */
function quickActions({ location, reading, tone, connected, objectLabel }: ApplicationActionContext): QuickLink[] {
  if (!connected) return [];
  const action = (id: string, label: string, slug: string, query: Record<string, string>, hint: string, keywords: string): QuickLink =>
    ({ id, group: 'action', kind: 'action', label: t(label), link: mpvUrl(slug), query: { ...reading, ...query }, carries: !!Object.keys(reading).length, mark: '＋', tone, zone: MPV_ID, hint: t(hint), keywords });
  const actions = [
    action('mpv-entry:charge', 'libelle.mpv.actions.saisir-une-depense', 'mouvements', { entry: 'new', entryDirection: 'charge' }, 'libelle.astra.astra-overview.mouvements', 'opération charge ajouter nouveau'),
    action('mpv-entry:income', 'libelle.mpv.actions.saisir-une-entree', 'mouvements', { entry: 'new', entryDirection: 'income' }, 'libelle.astra.astra-overview.mouvements', 'opération revenu ajouter nouveau'),
    action('mpv-create:project', 'libelle.bpm.meteo.creer-un-projet-de-la-vie', 'projets', { editProject: 'new' }, 'libelle.bpm.life-management.projets-de-la-vie', 'projet nouveau enveloppe'),
    action('mpv-create:task', 'libelle.mpv.actions.creer-une-tache', 'taches', { editTask: 'new' }, 'libelle.site.tasks-board.taches', 'tâche nouvelle'),
    action('mpv-goal:new', 'libelle.bpm.meteo.creer-un-objectif-date', 'objectif', { goal: 'new' }, 'libelle.astra.astra-goal.objectif-et-projection', 'objectif date épargne'),
  ];
  if (location.object) {
    const name = objectLabel || location.object.fallback;
    actions.push({ ...action('mpv-object-tasks:' + location.object.id, 'libelle.mpv.actions.ouvrir-les-taches-du-projet', 'taches', { project: location.object.id }, 'libelle.site.tasks-board.taches', 'tâches projet'), label: t('libelle.mpv.actions.ouvrir-les-taches-du-projet', { nom: name }), mark: '☑' });
  }
  return actions;
}

/** Les gestes de chaque page du menu, déclarés au Navigation system (onglets, palette, audit N4). */
const saisies = (tab: string, link?: string): TabLink[] => [
  { tab, label: t('libelle.mpv.actions.saisir-une-depense'), query: { entry: 'new', entryDirection: 'charge' }, link },
  { tab, label: t('libelle.mpv.actions.saisir-une-entree'), query: { entry: 'new', entryDirection: 'income' }, link },
];
const actions: TabLink[] = [
  ...saisies(mpvUrl(''), mpvUrl('mouvements')),
  ...saisies(mpvUrl('mouvements')),
  openAction(mpvUrl('budget'), t('libelle.mpv.actions.fixer-les-plafonds'), mpvUrl('plafonds')),
  openAction(mpvUrl('plafonds'), t('libelle.bpm.settings.ajouter-un-poste-personnel'), mpvUrl('plafonds/postes')),
  openAction(mpvUrl('calendrier'), t('libelle.mpv.actions.regler-les-echeances'), mpvUrl('mouvements')),
  { tab: mpvUrl('projets'), label: t('libelle.bpm.meteo.creer-un-projet-de-la-vie'), query: { editProject: 'new' } },
  { tab: mpvUrl('projets'), label: t('libelle.mpv.actions.creer-une-tache'), query: { editTask: 'new' }, link: mpvUrl('taches') },
  { tab: mpvUrl('taches'), label: t('libelle.mpv.actions.creer-une-tache'), query: { editTask: 'new' } },
  openAction(mpvUrl('reglements'), t('libelle.mpv.actions.regler-les-echeances'), mpvUrl('mouvements')),
  openAction(mpvUrl('cloture'), t('libelle.bpm.settings.fixer-le-cycle'), mpvUrl('cloture/reglages')),
  openAction(mpvUrl('bilans'), t('libelle.mpv.actions.cloturer-le-cycle'), mpvUrl('cloture')),
  openAction(mpvUrl('patrimoine'), t('libelle.astra.astra-wealth.regler-mon-objectif'), mpvUrl('objectif')),
  { tab: mpvUrl('objectif'), label: t('libelle.bpm.meteo.creer-un-objectif-date'), query: { goal: 'new' } },
];

/** Les sections de contenu des écrans métier, servies à leurs adresses dans l'interface (pages et sous-pages). */
const destinations = new Set([...MPV_PAGES.map(p => mpvUrl(p.slug)), ...workspaces.map(w => '/' + w.path)]);
const contentSections = Object.fromEntries(Object.entries(BPM_SCREEN_SECTIONS)
  .map(([key, sections]): [string, typeof sections] => [key.startsWith('/app/gestion-projet/:id') ? key.replace('/app/gestion-projet/:id', mpvUrl('projets/:id')) : mpvPagePath(key), sections])
  .filter(([link]) => destinations.has(link)));

export const MPV_APPLICATION: ApplicationDeclaration = {
  id: MPV_ID,
  // Comme BPM-Astra : les écrans métier et les fonctions de BPM sont partagés ; c'est la seule dépendance admise.
  builtOn: 'bpm',
  // Une interface spécifique : elle n'atteint le back office que par le contrat d'interface de l'interface standard.
  role: 'specifique',
  origine: { interface: 'bpm-astra', commit: '7f80f4490916' },
  presentation: 'astra',
  marque: { cle: 'libelle.astra.astra-profile.mon-projet-de-vie', aide: 'libelle.mpv.marque.aide' },
  tones: ['astra-quotidien'],
  profilePicker: () => import('./cadre/mpv-profil').then(m => m.MpvProfil),
  quickActions,
  actions,
  contentSections,
  zone: {
    id: MPV_ID,
    kind: 'zone',
    numbered: true,
    label: t('libelle.astra.astra-profile.mon-projet-de-vie'),
    acronym: t('libelle.mpv.zone.sigle'),
    eyebrow: t('libelle.mpv.zone.surtitre'),
    mission: t('libelle.mpv.zone.mission'),
    home: mpvUrl(''),
    band: 'flagship',
    size: 'feature',
    tone: 'budget',
    module: 'bpm',
    sections: [section],
  },
  routes: [
    // Créer se fait là où l'on voit déjà les projets et les tâches : les adresses de création y mènent, fenêtre ouverte.
    { path: mpvUrl('nouveau').slice(1), pathMatch: 'full', redirectTo: ouvrir('projets', { editProject: 'new' }) },
    { path: mpvUrl('taches/nouvelle').slice(1), pathMatch: 'full', redirectTo: ouvrir('taches', { editTask: 'new' }) },
    { path: mpvUrl('taches/rattacher').slice(1), pathMatch: 'full', redirectTo: ouvrir('taches', { project: 'none' }) },
    ...MPV_PAGES.map(p => screen(p.slug, p.source, p.ecran, p.donnees)),
    ...MPV_ECRANS.map(e => screen(e.slug, e.source, e.ecran, e.donnees)),
    ...MPV_FICHES.map(f => screen(f.slug, f.source, f.ecran, f.donnees)),
  ],
  templates: [[mpvUrl('projets/:id'), t('libelle.bpm.bpm.screens.fiche-du-projet')], [mpvUrl('plafonds/:poste'), t('libelle.mpv.preparer.detail-du-poste')]],
  objects: [{
    kind: 'project', home: mpvUrl('projets'),
    pattern: /^\/mon-projet-de-vie\/projets\/([^/?#]+)(?:\/|$)/, fallback: t('libelle.bpm.bpm.screens.fiche-du-projet'),
  }],
  workspaces,
  // Un fait, une section propriétaire : la page de l'interface qui gère chaque nature d'objet (lue quand une page
  // de Mon projet de vie demande la source d'un objet à son application).
  sources: {
    coreProject: ({ id }) => ({ link: mpvUrl('projets') + '/' + encodeURIComponent(id) }),
    task: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) + '/taches' } : { link: mpvUrl('taches') },
    projectOverrun: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) } : { link: mpvUrl('projets') },
    taskBudgetRequest: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) } : { link: mpvUrl('projets') },
    operation: () => ({ link: mpvUrl('mouvements') }),
    recurrence: () => ({ link: mpvUrl('budget') }),
    costCenter: () => ({ link: mpvUrl('plafonds/postes') }),
    lifeGoal: () => ({ link: mpvUrl('objectif/echeances') }),
    patrimoine: () => ({ link: mpvUrl('patrimoine') }),
    capitalization: () => ({ link: mpvUrl('patrimoine') }),
    closure: () => ({ link: mpvUrl('bilans') }),
    cycleLink: () => ({ link: mpvUrl('cloture/reglages') }),
  },
  details: MPV_FICHES.filter(f => !f.slug.includes(':id')).map(f => ({
    pattern: new RegExp('^' + mpvUrl(f.slug).replace(/\//g, '\\/').replace(/:[a-z]+/g, '[^/]+') + '$'),
    section: section.id, parent: mpvUrl(f.parent), label: t(f.label),
  })),
};

