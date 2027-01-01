import { inject } from '@angular/core';
import { Router, type RedirectFunction, type Route } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../../core/textes';
import type { TabLink } from '../../plan/tab-links';
import type { QuickLink } from '../../plan/quick-nav';
import { openAction, type ApplicationActionContext, type ApplicationDeclaration } from '../../platform/application';
import type { ResolvedTarget, SemanticPage, SemanticTarget } from '../../platform/target';
import { PAGE_GUIDANCE, type PageGuidance } from '../../shared/page-guidance';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BPM_SCREEN_ROUTES, BPM_SCREEN_SECTIONS, BPM_SCREEN_WORKSPACES } from './contrats/declaration';
import { MPV_BASE, MPV_ECRANS, MPV_FICHES, MPV_PAGES, mpvAide, mpvLibelle, mpvOngletsDe, mpvPagePath, mpvUrl } from './mpv-parcours';
import type { MpvEcranSecondaire, MpvPage } from './mpv-types';

/**
 * Les écrans de *Mon projet de vie* repris dans Programme, sur les données de la Jambe 2. Un bloc provisoire : il sert d'appui
 * pendant que les pages de Programme en reprennent les fonctions, puis il s'enlève d'un coup (docs/socle/POUPEES-RUSSES.md,
 * « Un bloc repris »). Programme n'en connaît que ce fichier et les trois familles de sa fiche ; le bloc ne connaît de
 * Programme que son adresse.
 *
 * La fiche (`programme.application.ts`) déclare les familles et les outils ; ce fichier ajoute à leurs adresses ce que les
 * écrans lisent (vue, phrase d'aide, traduction des adresses métier), puis les gestes et les liens du bloc.
 */
const t = texteDuSite;
const PREFIXE = MPV_BASE.slice('/programme/'.length);

/** Lecture de chaque page : son titre (le nom de son entrée de menu), sa phrase d'aide et la page qui la suit. */
function guidance(slug: string): PageGuidance {
  const { suivant } = mpvOngletsDe(slug);
  const suivantCle = mpvLibelle(suivant);
  const out = textesALaLecture({
    ...(slug.includes(':') ? {} : { title: mpvLibelle(slug) }),
    lead: mpvAide(slug) || '',
    nextPath: mpvUrl(suivant),
    ...(slug === 'bilans' ? { periodParam: 'cycle' } : {}),
  }) as PageGuidance;
  Object.defineProperty(out, 'nextLabel', { enumerable: true, get: () => t('libelle.mpv.cadre.continuer', { page: t(suivantCle) }) });
  return out;
}

const ECRANS = new Map<string, MpvPage | MpvEcranSecondaire>([...MPV_PAGES, ...MPV_ECRANS, ...MPV_FICHES].map((e) => [e.slug, e]));

/** L'adresse d'un outil du bloc, avec ce que son écran lit : la vue, ses données et la traduction des adresses métier. */
function completer(route: Route): Route {
  const path = route.path ?? '';
  if (path !== PREFIXE && !path.startsWith(PREFIXE + '/')) return route;
  const slug = path.slice(PREFIXE.length + 1);
  const ecran = ECRANS.get(slug);
  if (!ecran || !route.loadComponent) return route;
  const vue = BPM_SCREEN_WORKSPACES.find((view) => view.path === ecran.source);
  const metier = BPM_SCREEN_ROUTES.find((r) => r.path === ecran.source);
  const parent = BPM_SCREEN_ROUTES.find((r) => '/' + r.path === vue?.parent);
  return {
    ...route,
    providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }, { provide: PAGE_GUIDANCE, useValue: guidance(slug) }],
    data: {
      ...parent?.data, ...metier?.data, mpvSlug: slug, mpvScreen: ecran.ecran,
      ...(vue ? { workspace: { ...vue, parent: mpvPagePath(vue.parent) } } : {}),
      ...ecran.donnees,
    },
  };
}

/** Une ancienne adresse de création mène à la page qui porte la saisie, fenêtre ouverte. */
const ouvrir = (slug: string, extra: Record<string, string>): RedirectFunction => ({ params, queryParams, fragment }) =>
  inject(Router).createUrlTree([mpvUrl(slug)], {
    queryParams: { ...queryParams, ...extra, ...(params['poste'] ? { poste: params['poste'] } : {}) },
    fragment: fragment ?? undefined,
  });
const redirection = (slug: string, vers: string, extra: Record<string, string>): Route =>
  ({ path: `${PREFIXE}/${slug}`, pathMatch: 'full', redirectTo: ouvrir(vers, extra) });
const redirections: Route[] = [
  redirection('plafonds', 'mouvements', { volet: 'plafonds' }),
  redirection('plafonds/postes', 'mouvements', { volet: 'postes' }),
  redirection('plafonds/:poste', 'mouvements', { volet: 'poste' }),
  redirection('nouveau', 'projets', { editProject: 'new' }),
  redirection('taches/nouvelle', 'taches', { editTask: 'new' }),
  redirection('taches/rattacher', 'taches', { project: 'none' }),
];

/** Les créations de la palette (⌘K) : chacune ouvre la page qui porte la saisie. */
const quickActions = (zone: string) => ({ location, reading, tone, connected, objectLabel }: ApplicationActionContext): QuickLink[] => {
  if (!connected) return [];
  const action = (id: string, label: string, slug: string, query: Record<string, string>, hint: string, keywords: string): QuickLink =>
    ({ id, group: 'action', kind: 'action', label: t(label), link: mpvUrl(slug), query: { ...reading, ...query }, carries: !!Object.keys(reading).length, mark: '＋', tone, zone, hint: t(hint), keywords });
  const actions = [
    action('gestion-entry:charge', 'libelle.mpv.actions.saisir-une-depense', 'mouvements', { entry: 'new', entryDirection: 'charge' }, 'libelle.quotidien.apercu.mouvements', 'opération charge ajouter nouveau'),
    action('gestion-entry:income', 'libelle.mpv.actions.saisir-une-entree', 'mouvements', { entry: 'new', entryDirection: 'income' }, 'libelle.quotidien.apercu.mouvements', 'opération revenu ajouter nouveau'),
    action('gestion-create:project', 'libelle.quotidien.indicateurs.creer-un-projet-de-la-vie', 'projets', { editProject: 'new' }, 'libelle.quotidien.gestion.projets-de-la-vie', 'projet nouveau enveloppe'),
    action('gestion-create:task', 'libelle.mpv.actions.creer-une-tache', 'taches', { editTask: 'new' }, 'libelle.site.tasks-board.taches', 'tâche nouvelle'),
    action('gestion-goal:new', 'libelle.quotidien.indicateurs.creer-un-objectif-date', 'objectif', { goal: 'new' }, 'libelle.patrimoine.projection.objectif-et-projection', 'objectif date épargne'),
  ];
  if (location.object) {
    const nom = objectLabel || location.object.fallback;
    actions.push({ ...action('gestion-object-tasks:' + location.object.id, 'libelle.mpv.actions.ouvrir-les-taches-du-projet', 'taches', { project: location.object.id }, 'libelle.site.tasks-board.taches', 'tâches projet'), label: t('libelle.mpv.actions.ouvrir-les-taches-du-projet', { nom }), mark: '☑' });
  }
  return actions;
};

/** Les gestes de chaque page, déclarés au système de navigation (onglets, palette, audit N4). */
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

/** Les vues d'une fiche projet (budget, tâches), déclarées comme sous-pages : onglets et fil d'Ariane. */
const workspaces = textesALaLecture(MPV_ECRANS.filter((e) => e.slug.includes(':')).map((e) => ({
  ...BPM_SCREEN_WORKSPACES.find((v) => v.path === e.source)!,
  title: e.label, label: e.label, path: mpvUrl(e.slug).slice(1), parent: mpvUrl(e.parent), existing: true, menu: false as const,
})));

/** Les sections de contenu des écrans, à leurs adresses dans Programme. */
const destinations = new Set([...ECRANS.keys()].map(mpvUrl));
const contentSections = Object.fromEntries(Object.entries(BPM_SCREEN_SECTIONS)
  .map(([key, sections]): [string, typeof sections] => [key.startsWith('/app/gestion-projet/:id') ? key.replace('/app/gestion-projet/:id', mpvUrl('projets/:id')) : mpvPagePath(key), sections])
  .filter(([link]) => destinations.has(link)));

const PAGE_DE: Record<SemanticPage, [slug: string, volet?: string]> = {
  home: [''], mouvements: ['mouvements'], echeances: ['mouvements'], calendrier: ['calendrier'], projets: ['projets'], financement: ['projets'],
  taches: ['taches'], budget: ['budget'], plafonds: ['mouvements', 'plafonds'], patrimoine: ['patrimoine'], objectif: ['objectif'],
  'echeances-objectifs': ['objectif/echeances'], cloture: ['cloture'], 'cloture-reglages': ['cloture/reglages'], bilans: ['bilans'],
  meteo: ['previsions'], 'meteo-projet-de-vie': ['previsions'], 'meteo-gestion-de-projet': ['previsions'], 'meteo-patrimoine': ['previsions'],
};
const projet = (id: string, vue = ''): string => mpvUrl('projets/' + encodeURIComponent(id) + vue);

/** Où s'ouvre, dans Programme, ce que le serveur désigne sans connaître d'adresse. */
export function resoudreCible(target: SemanticTarget): ResolvedTarget | null {
  switch (target.kind) {
    case 'page': {
      const [slug, volet] = PAGE_DE[target.page];
      return { link: mpvUrl(slug), ...(volet ? { query: { volet } } : {}), ...(target.fragment ? { fragment: target.fragment } : {}) };
    }
    case 'line':
      return target.coreProjectId ? { link: projet(target.coreProjectId, '/budget'), query: { ligne: target.id } } : { link: mpvUrl('mouvements'), query: { ligne: target.id } };
    case 'project': {
      if (!target.coreProjectId) return { link: mpvUrl('projets') };
      const query: Record<string, string> = {};
      if (target.lineId) query['ligne'] = target.lineId;
      if (target.taskId) query['task'] = target.taskId;
      return { link: projet(target.coreProjectId, target.tab ? '/' + target.tab : ''), ...(Object.keys(query).length ? { query } : {}) };
    }
    case 'task':
      return { link: target.projectId ? projet(target.projectId) : mpvUrl('taches'), query: { task: target.id } };
    case 'center':
      return { link: mpvUrl('mouvements'), query: { volet: 'poste', poste: target.id } };
    case 'decisions':
      return { link: mpvUrl('projets'), ...(target.fragment ? { fragment: target.fragment } : {}) };
    case 'goal':
      return { link: mpvUrl('objectif/echeances') };
    case 'core-project':
      return { link: projet(target.id) };
    case 'core-tasks':
      return { link: mpvUrl('taches'), ...(target.taskId ? { query: { task: target.taskId } } : {}) };
  }
}

const duProjet = ({ projectId }: { projectId?: string | null }) => ({ link: projectId ? projet(projectId) : mpvUrl('projets') });
const page = (slug: string, query?: Record<string, string>) => () => ({ link: mpvUrl(slug), ...(query ? { query } : {}) });

/** La déclaration de Programme, avec ce que le bloc repris y ajoute. L'enlever rend la déclaration de la fiche. */
export function avecGestion(application: ApplicationDeclaration): ApplicationDeclaration {
  return {
    ...application,
    menuReglages: 'detail',
    routes: application.routes.map((route) => (route.children ? { ...route, children: [...redirections, ...route.children.map(completer)] } : route)),
    quickActions: quickActions(application.id),
    actions, contentSections, workspaces,
    templates: [[mpvUrl('projets/:id'), t('libelle.navigation.ecrans.fiche-du-projet')]],
    objects: [{
      kind: 'project', home: mpvUrl('projets'),
      pattern: /^\/programme\/gestion\/projets\/([^/?#]+)(?:\/|$)/, fallback: t('libelle.navigation.ecrans.fiche-du-projet'),
    }],
    sources: {
      coreProject: ({ id }) => ({ link: projet(id) }),
      task: ({ projectId }) => ({ link: projectId ? projet(projectId, '/taches') : mpvUrl('taches') }),
      projectOverrun: duProjet, taskBudgetRequest: duProjet, envelope: duProjet, envelopeOverrun: duProjet, envelopeRequest: duProjet, envelopeReturn: duProjet,
      operation: page('mouvements'), recurrence: page('budget'), costCenter: page('mouvements', { volet: 'postes' }), lifeGoal: page('objectif/echeances'),
      patrimoine: page('patrimoine'), capitalization: page('patrimoine'), closure: page('bilans'), cycleLink: page('cloture/reglages'),
    },
    resolveTarget: resoudreCible,
  };
}
