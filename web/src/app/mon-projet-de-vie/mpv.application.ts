import { inject } from '@angular/core';
import { type CanActivateFn, Router, type RedirectFunction, type Route } from '@angular/router';
import { RecetteContext } from '../core/api.service';
import { openAction, type ApplicationActionContext, type ApplicationDeclaration } from '../platform/application';
import type { ResolvedTarget, SemanticPage, SemanticTarget } from '../platform/target';
import type { TabLink } from '../plan/tab-links';
import type { QuickLink } from '../plan/quick-nav';
import type { PlanPage, PlanSection } from '../plan/site-plan';
import { PAGE_GUIDANCE, type PageGuidance } from '../shared/page-guidance';
import { texteDuSite, textesALaLecture } from '../core/textes';
import { BPM_SCREEN_ROUTES, BPM_SCREEN_SECTIONS, BPM_SCREEN_WORKSPACES } from './bpm/contrat-interface/declaration';
import { BPM_CORE_LINKS, BPM_PAGE_PATH } from './bpm/contrat-interface/declaration';
import { MPV_ECRANS, MPV_FICHES, MPV_ID, MPV_PAGES, MPV_RUBRIQUES, mpvAide, mpvEtapeOf, mpvLibelle, mpvOngletsDe, mpvPagePath, mpvTeinte, mpvUrl } from './mpv-parcours';
import type { MpvEcranCharge } from './mpv-types';

const t = texteDuSite;

/** Le Navigation system reçoit les pages dans le même ordre que les flèches du cadre (résolu à la lecture, REV-07). */
const sections = textesALaLecture(MPV_RUBRIQUES.map((rubrique, index): PlanSection => {
  const tone = mpvTeinte(rubrique.id);
  const intention = mpvEtapeOf(rubrique.lignes[0][0]).role;
  return {
    id: 'mpv-' + rubrique.id,
    acronym: String(index + 1),
    label: rubrique.label, intention, description: intention, tone,
    space: 'bpm-parcours', home: 'direct',
    pages: rubrique.lignes.flatMap(ligne => ligne.map((slug, i): PlanPage => ({
      id: 'mpv-' + (slug || 'accueil'), label: mpvLibelle(slug), link: mpvUrl(slug),
      symbol: '◫', tone, description: mpvEtapeOf(slug).role, result: mpvLibelle(slug),
      exact: true, ...(i ? { menuParent: mpvUrl(ligne[0]) } : {}),
    }))),
  };
}));

/** Lecture de chaque page : son titre (le nom de son entrée de menu), sa phrase d'aide et la page qui la suit. */
function guidance(slug: string): PageGuidance {
  const { suivant } = mpvOngletsDe(slug);
  const label = mpvLibelle(slug), aide = mpvAide(slug);
  const suivantCle = mpvLibelle(suivant);
  const out = textesALaLecture({
    ...(slug.includes(':') ? {} : { title: label }),
    lead: aide || '',
    nextPath: mpvUrl(suivant),
    ...(slug === 'bilans' ? { periodParam: 'cycle' } : {}),
  }) as PageGuidance;
  Object.defineProperty(out, 'nextLabel', { enumerable: true, get: () => t('libelle.mpv.cadre.continuer', { page: t(suivantCle) }) });
  return out;
}

const frame = () => import('./cadre/mpv-cadre').then(m => m.MpvCadre);

/** Une adresse de l'interface : le cadre du parcours, qui affiche l'écran propre de la page. */
function screen(slug: string, source: string | undefined, ecran: MpvEcranCharge, donnees: Readonly<Record<string, unknown>> = {}): Route {
  const providers = [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }, { provide: PAGE_GUIDANCE, useValue: guidance(slug) }];
  const workspace = BPM_SCREEN_WORKSPACES.find(view => view.path === source);
  const route = BPM_SCREEN_ROUTES.find(r => r.path === source);
  const parent = BPM_SCREEN_ROUTES.find(r => '/' + r.path === workspace?.parent);
  return {
    path: mpvUrl(slug).slice(1), providers, pathMatch: 'full', title: t(mpvLibelle(slug)) + ' · ' + t('libelle.navigation.profil.mon-projet-de-vie'),
    loadComponent: frame,
    data: {
      ...parent?.data, ...route?.data,
      mpvSlug: slug, mpvScreen: ecran,
      ...(workspace ? { workspace: { ...workspace, parent: mpvPagePath(workspace.parent) } } : {}),
      ...donnees,
    },
  };
}

/** Les écrans secondaires, déclarés comme sous-pages (onglets, fil d'Ariane). */
const workspaces = textesALaLecture(MPV_ECRANS.map(e => {
  const view = BPM_SCREEN_WORKSPACES.find(v => v.path === e.source);
  if (!view) throw new Error('Vue métier BPM introuvable : ' + e.source);
  return { ...view, title: e.label, label: e.label, path: mpvUrl(e.slug).slice(1), parent: mpvUrl(e.parent), existing: true, menu: false as const };
}));

/** Une ancienne adresse de création mène à la page qui porte la saisie, fenêtre ouverte. */
const ouvrir = (slug: string, extra: Record<string, string>): RedirectFunction => ({ params, queryParams, fragment }) =>
  inject(Router).createUrlTree([mpvUrl(slug)], {
    queryParams: { ...queryParams, ...extra, ...(params['poste'] ? { poste: params['poste'] } : {}) },
    fragment: fragment ?? undefined,
  });

/** Les créations de la palette (⌘K), sur la lecture en cours : chacune ouvre la page qui porte la saisie. */
function quickActions({ location, reading, tone, connected, objectLabel }: ApplicationActionContext): QuickLink[] {
  if (!connected) return [];
  const action = (id: string, label: string, slug: string, query: Record<string, string>, hint: string, keywords: string): QuickLink =>
    ({ id, group: 'action', kind: 'action', label: t(label), link: mpvUrl(slug), query: { ...reading, ...query }, carries: !!Object.keys(reading).length, mark: '＋', tone, zone: MPV_ID, hint: t(hint), keywords });
  const actions = [
    action('mpv-entry:charge', 'libelle.mpv.actions.saisir-une-depense', 'mouvements', { entry: 'new', entryDirection: 'charge' }, 'libelle.quotidien.apercu.mouvements', 'opération charge ajouter nouveau'),
    action('mpv-entry:income', 'libelle.mpv.actions.saisir-une-entree', 'mouvements', { entry: 'new', entryDirection: 'income' }, 'libelle.quotidien.apercu.mouvements', 'opération revenu ajouter nouveau'),
    action('mpv-create:project', 'libelle.quotidien.indicateurs.creer-un-projet-de-la-vie', 'projets', { editProject: 'new' }, 'libelle.quotidien.gestion.projets-de-la-vie', 'projet nouveau enveloppe'),
    action('mpv-create:task', 'libelle.mpv.actions.creer-une-tache', 'taches', { editTask: 'new' }, 'libelle.site.tasks-board.taches', 'tâche nouvelle'),
    action('mpv-goal:new', 'libelle.quotidien.indicateurs.creer-un-objectif-date', 'objectif', { goal: 'new' }, 'libelle.patrimoine.projection.objectif-et-projection', 'objectif date épargne'),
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
  { tab: mpvUrl('budget'), label: t('libelle.mpv.actions.fixer-les-plafonds'), link: mpvUrl('mouvements'), query: { volet: 'plafonds' } },
  { tab: mpvUrl('mouvements'), label: t('libelle.budget.parametres.ajouter-un-poste-personnel'), query: { volet: 'postes' } },
  openAction(mpvUrl('calendrier'), t('libelle.mpv.actions.regler-les-echeances'), mpvUrl('mouvements')),
  { tab: mpvUrl('projets'), label: t('libelle.quotidien.indicateurs.creer-un-projet-de-la-vie'), query: { editProject: 'new' } },
  { tab: mpvUrl('projets'), label: t('libelle.mpv.actions.creer-une-tache'), query: { editTask: 'new' }, link: mpvUrl('taches') },
  { tab: mpvUrl('taches'), label: t('libelle.mpv.actions.creer-une-tache'), query: { editTask: 'new' } },
  openAction(mpvUrl('projets'), t('libelle.mpv.actions.regler-les-echeances'), mpvUrl('mouvements')),
  openAction(mpvUrl('cloture'), t('libelle.budget.parametres.fixer-le-cycle'), mpvUrl('cloture/reglages')),
  openAction(mpvUrl('bilans'), t('libelle.mpv.actions.cloturer-le-cycle'), mpvUrl('cloture')),
  openAction(mpvUrl('patrimoine'), t('libelle.patrimoine.situation.regler-mon-objectif'), mpvUrl('objectif')),
  { tab: mpvUrl('objectif'), label: t('libelle.quotidien.indicateurs.creer-un-objectif-date'), query: { goal: 'new' } },
];

/** Les sections de contenu des écrans métier, servies à leurs adresses dans l'interface (pages et sous-pages). */
const destinations = new Set([...MPV_PAGES.map(p => mpvUrl(p.slug)), ...workspaces.map(w => '/' + w.path)]);
const contentSections = Object.fromEntries(Object.entries(BPM_SCREEN_SECTIONS)
  .map(([key, sections]): [string, typeof sections] => [key.startsWith('/app/gestion-projet/:id') ? key.replace('/app/gestion-projet/:id', mpvUrl('projets/:id')) : mpvPagePath(key), sections])
  .filter(([link]) => destinations.has(link)));

export function resolveMpvTarget(target: SemanticTarget): ResolvedTarget | null {
  const pageRoute: Record<SemanticPage, ResolvedTarget> = {
    home: { link: mpvUrl('') },
    mouvements: { link: mpvUrl('mouvements') },
    echeances: { link: mpvUrl('mouvements') },
    calendrier: { link: mpvUrl('calendrier') },
    projets: { link: mpvUrl('projets') },
    financement: { link: mpvUrl('projets') },
    taches: { link: mpvUrl('taches') },
    budget: { link: mpvUrl('budget') },
    plafonds: { link: mpvUrl('mouvements'), query: { volet: 'plafonds' } },
    patrimoine: { link: mpvUrl('patrimoine') },
    objectif: { link: mpvUrl('objectif') },
    'echeances-objectifs': { link: mpvUrl('objectif/echeances') },
    cloture: { link: mpvUrl('cloture') },
    'cloture-reglages': { link: mpvUrl('cloture/reglages') },
    bilans: { link: mpvUrl('bilans') },
    meteo: { link: mpvUrl('previsions') },
    'meteo-projet-de-vie': { link: mpvUrl('previsions') },
    'meteo-gestion-de-projet': { link: mpvUrl('previsions') },
    'meteo-patrimoine': { link: mpvUrl('previsions') },
  };
  switch (target.kind) {
    case 'page': {
      const base = pageRoute[target.page];
      return { ...base, ...(target.fragment ? { fragment: target.fragment } : {}) };
    }
    case 'line':
      return target.coreProjectId
        ? { link: mpvUrl('projets/' + encodeURIComponent(target.coreProjectId) + '/budget'), query: { ligne: target.id } }
        : { link: mpvUrl('mouvements'), query: { ligne: target.id } };
    case 'project': {
      if (!target.coreProjectId) return { link: mpvUrl('projets') };
      const tab = target.tab ? '/' + target.tab : '';
      const query: Record<string, string> = {};
      if (target.lineId) query['ligne'] = target.lineId;
      if (target.taskId) query['task'] = target.taskId;
      return { link: mpvUrl('projets/' + encodeURIComponent(target.coreProjectId) + tab), ...(Object.keys(query).length ? { query } : {}) };
    }
    case 'task':
      return target.projectId
        ? { link: mpvUrl('projets/' + encodeURIComponent(target.projectId)), query: { task: target.id } }
        : { link: mpvUrl('taches'), query: { task: target.id } };
    case 'center':
      return { link: mpvUrl('mouvements'), query: { volet: 'poste', poste: target.id } };
    case 'decisions':
      return { link: mpvUrl('projets'), ...(target.fragment ? { fragment: target.fragment } : {}) };
    case 'goal':
      return { link: mpvUrl('objectif/echeances') };
    case 'core-project':
      return { link: mpvUrl('projets/' + encodeURIComponent(target.id)) };
    case 'core-tasks':
      return { link: mpvUrl('taches'), ...(target.taskId ? { query: { task: target.taskId } } : {}) };
  }
}

export const MPV_APPLICATION: ApplicationDeclaration = {
  id: MPV_ID,
  builtOn: 'bpm',
  // Interface standard de RJS Forecast, avec ses propres écrans BPM (`./bpm/`), partie de l'ancienne interface
  // BPM-Astra au commit noté ici ; elle n'atteint le back office que par CHUB (/api/chub/demande).
  role: 'standard',
  origine: { interface: 'bpm-astra', commit: '4780bd1983d2' },
  presentation: 'forecast',
  menuReglages: 'detail',
  marque: { cle: 'libelle.navigation.profil.mon-projet-de-vie', aide: 'libelle.mpv.marque.aide' },
  tones: MPV_RUBRIQUES.map(r => mpvTeinte(r.id)),
  profilePicker: () => import('./cadre/mpv-profil').then(m => m.MpvProfil),
  quickActions,
  actions,
  contentSections,
  zone: textesALaLecture({
    id: MPV_ID,
    kind: 'zone',
    numbered: true,
    label: 'libelle.navigation.profil.mon-projet-de-vie',
    acronym: 'libelle.mpv.zone.sigle',
    eyebrow: 'libelle.mpv.zone.surtitre',
    mission: 'libelle.mpv.zone.mission',
    home: mpvUrl(''),
    band: 'flagship',
    size: 'feature',
    tone: 'budget',
    module: 'bpm',
    sections,
  }),
  routes: [
    // Démarrer un projet : réservé au visiteur non connecté ; un profil actif retourne à la racine du site.
    ...textesALaLecture([
      { path: 'creer', title: 'libelle.bpm.bpm-screens.demarrer-un-projet-rjs-forecast', canActivate: [(() => !inject(RecetteContext).connected() || inject(Router).createUrlTree(['/'])) as CanActivateFn], loadComponent: () => import('./bpm/pages/start').then(m => m.BpmStartPage) },
      { path: 'creer/projet-de-vie', title: 'libelle.navigation.ecrans.creer-mon-projet-de-vie-rjs', canActivate: [(() => !inject(RecetteContext).connected() || inject(Router).createUrlTree(['/'])) as CanActivateFn], loadComponent: () => import('../users/onboarding').then(m => m.UsersOnboarding) },
    ]),
    // Anciens favoris, y compris les liens vers un poste précis avec un cycle sélectionné.
    { path: mpvUrl('plafonds').slice(1), pathMatch: 'full', redirectTo: ouvrir('mouvements', { volet: 'plafonds' }) },
    { path: mpvUrl('plafonds/postes').slice(1), pathMatch: 'full', redirectTo: ouvrir('mouvements', { volet: 'postes' }) },
    { path: mpvUrl('plafonds/:poste').slice(1), pathMatch: 'full', redirectTo: ouvrir('mouvements', { volet: 'poste' }) },
    // Créer se fait là où l'on voit déjà les projets et les tâches : les adresses de création y mènent, fenêtre ouverte.
    { path: mpvUrl('nouveau').slice(1), pathMatch: 'full', redirectTo: ouvrir('projets', { editProject: 'new' }) },
    { path: mpvUrl('taches/nouvelle').slice(1), pathMatch: 'full', redirectTo: ouvrir('taches', { editTask: 'new' }) },
    { path: mpvUrl('taches/rattacher').slice(1), pathMatch: 'full', redirectTo: ouvrir('taches', { project: 'none' }) },
    ...MPV_PAGES.map(p => screen(p.slug, p.source, p.ecran, p.donnees)),
    ...MPV_ECRANS.map(e => screen(e.slug, e.source, e.ecran, e.donnees)),
    ...MPV_FICHES.map(f => screen(f.slug, f.source, f.ecran, f.donnees)),
  ],
  templates: [[mpvUrl('projets/:id'), t('libelle.navigation.ecrans.fiche-du-projet')]],
  objects: [{
    kind: 'project', home: mpvUrl('projets'),
    pattern: /^\/mon-projet-de-vie\/projets\/([^/?#]+)(?:\/|$)/, fallback: t('libelle.navigation.ecrans.fiche-du-projet'),
  }],
  workspaces,
  // Un fait, une section propriétaire : la page de l'interface qui gère chaque nature d'objet (lue quand une page
  // de Mon projet de vie demande la source d'un objet à son application).
  sources: {
    coreProject: ({ id }) => ({ link: mpvUrl('projets') + '/' + encodeURIComponent(id) }),
    task: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) + '/taches' } : { link: mpvUrl('taches') },
    projectOverrun: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) } : { link: mpvUrl('projets') },
    taskBudgetRequest: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) } : { link: mpvUrl('projets') },
    envelope: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) } : { link: mpvUrl('projets') },
    envelopeOverrun: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) } : { link: mpvUrl('projets') },
    envelopeRequest: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) } : { link: mpvUrl('projets') },
    envelopeReturn: ({ projectId }) => projectId ? { link: mpvUrl('projets') + '/' + encodeURIComponent(projectId) } : { link: mpvUrl('projets') },
    operation: () => ({ link: mpvUrl('mouvements') }),
    recurrence: () => ({ link: mpvUrl('budget') }),
    costCenter: () => ({ link: mpvUrl('mouvements'), query: { volet: 'postes' } }),
    lifeGoal: () => ({ link: mpvUrl('objectif/echeances') }),
    patrimoine: () => ({ link: mpvUrl('patrimoine') }),
    capitalization: () => ({ link: mpvUrl('patrimoine') }),
    closure: () => ({ link: mpvUrl('bilans') }),
    cycleLink: () => ({ link: mpvUrl('cloture/reglages') }),
  },
  resolveTarget: resolveMpvTarget,
  details: MPV_FICHES.filter(f => !f.slug.includes(':id')).map(f => ({
    pattern: new RegExp('^' + mpvUrl(f.slug).replace(/\//g, '\\/').replace(/:[a-z]+/g, '[^/]+') + '$'),
    section: sections.find(s => s.pages.some(p => p.link === mpvUrl(f.parent)))!.id, parent: mpvUrl(f.parent), label: t(f.label),
  })),
};

