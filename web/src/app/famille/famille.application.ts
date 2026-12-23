import type { Route } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../core/textes';
import type { QuickLink } from '../plan/quick-nav';
import type { PlanPage, PlanSection } from '../plan/site-plan';
import { openAction, type ApplicationActionContext, type ApplicationDeclaration } from '../platform/application';
import type { ResolvedTarget, SemanticPage, SemanticTarget } from '../platform/target';
import { FAMILLE_ID, FICHES, PAGES, RUBRIQUES, familleProjetUrl, familleUrl } from './famille-parcours';
import type { FamillePage } from './famille-types';

const t = texteDuSite;

const sections = textesALaLecture(RUBRIQUES.map((r): PlanSection => ({
  id: 'famille-' + r.cle, acronym: String(r.numero), label: r.label, intention: r.role, description: r.role, tone: r.teinte, space: 'bpm-parcours', home: 'direct',
  pages: r.pages.map((p): PlanPage => ({ id: 'famille-' + (p.slug || 'accueil'), label: p.label, link: familleUrl(p.slug), symbol: '◫', tone: r.teinte, description: p.aide, result: p.label, exact: true })),
})));

const route = (p: FamillePage): Route => ({
  path: familleUrl(p.slug).slice(1), pathMatch: 'full', title: t(p.label) + ' · ' + t('libelle.famille.marque'),
  loadComponent: () => import('./cadre/famille-cadre').then((m) => m.FamilleCadre), data: { familleSlug: p.slug, familleEcran: p.ecran },
});

/** La palette (⌘K) ouvre les pages où l'on agit le plus ; les saisies se font dans la fenêtre du cadre. */
function quickActions({ tone, connected }: ApplicationActionContext): QuickLink[] {
  if (!connected) return [];
  const aller = (id: string, label: string, slug: string, keywords: string): QuickLink => ({ id: 'famille:' + id, group: 'action', kind: 'action', label: t(label), link: familleUrl(slug), query: {}, mark: '→', tone, zone: FAMILLE_ID, hint: t('libelle.famille.marque'), keywords });
  return [
    aller('point', 'libelle.famille.action.faire-le-point', 'recapitulatif', 'récapitulatif bilan date'),
    aller('mouvements', 'libelle.famille.action.voir-les-mouvements', 'mouvements', 'dépense revenu régler'),
    aller('projets', 'libelle.famille.action.voir-tous-les-projets', 'projets', 'projet vote voyage'),
  ];
}

/** Les cibles neutres de l'API, dans les pages de Budget Famille. */
const PAGE_DE_LA_CIBLE: Record<SemanticPage, string> = {
  home: '', mouvements: 'mouvements', echeances: 'mouvements', calendrier: 'calendrier', projets: 'projets', financement: 'projets', taches: 'taches', budget: 'budget', plafonds: 'plafonds',
  patrimoine: 'patrimoine', objectif: 'objectifs', 'echeances-objectifs': 'objectifs', cloture: 'cloture', 'cloture-reglages': 'reglages', bilans: 'bilans',
  meteo: '', 'meteo-projet-de-vie': '', 'meteo-gestion-de-projet': '', 'meteo-patrimoine': '',
};
export function resolveFamilleTarget(target: SemanticTarget): ResolvedTarget | null {
  switch (target.kind) {
    case 'page': return { link: familleUrl(PAGE_DE_LA_CIBLE[target.page]) };
    case 'line': return { link: familleUrl('mouvements'), query: { fiche: target.id } };
    case 'project': return { link: target.coreProjectId ? familleProjetUrl(target.coreProjectId) : familleUrl('projets') };
    case 'task': return { link: target.projectId ? familleProjetUrl(target.projectId) : familleUrl('projets') };
    case 'center': return { link: familleUrl('budget'), query: { poste: target.id } };
    case 'goal': return { link: familleUrl('objectifs') };
    case 'core-project': return { link: familleProjetUrl(target.id) };
    case 'decisions': return { link: familleUrl('votes') };
    case 'core-tasks': return { link: familleUrl('taches') };
  }
}

/** Budget Famille : application métier de niveau 3, avec son propre module serveur et ses propres écrans. */
export const FAMILLE_APPLICATION: ApplicationDeclaration = {
  id: FAMILLE_ID,
  role: 'specifique',
  presentation: 'forecast',
  menuReglages: 'detail',
  marque: { cle: 'libelle.famille.marque', aide: 'libelle.famille.marque.aide' },
  tones: RUBRIQUES.map((r) => r.teinte),
  quickActions,
  actions: [
    openAction(familleUrl(''), t('libelle.famille.action.faire-le-point'), familleUrl('recapitulatif')),
    openAction(familleUrl('budget'), t('libelle.famille.action.voir-les-mouvements'), familleUrl('mouvements')),
    openAction(familleUrl('bilans'), t('libelle.cycles.cloture.v2.cloturer-le-cycle'), familleUrl('cloture')),
  ],
  zone: textesALaLecture({
    id: FAMILLE_ID, kind: 'zone', numbered: true, label: 'libelle.famille.marque', acronym: 'libelle.famille.zone.sigle', eyebrow: 'libelle.famille.zone.surtitre', mission: 'libelle.famille.zone.mission',
    home: familleUrl(''), band: 'flagship', size: 'feature', tone: 'budget', module: 'famille', sections,
  }),
  routes: [...PAGES, ...FICHES].map(route),
  templates: [[familleUrl('projets/:id'), t('libelle.commun.projet')]],
  objects: [{ kind: 'projet-famille', home: familleUrl('projets'), pattern: /^\/famille\/projets\/([^/?#]+)$/, fallback: t('libelle.commun.projet') }],
  resolveTarget: resolveFamilleTarget,
};
