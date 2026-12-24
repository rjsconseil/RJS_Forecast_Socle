import type { Params } from '@angular/router';
import type { FamilleFiche, FamillePage, FamilleRubrique } from './famille-types';
import { RUBRIQUE_ARGENT } from './parcours/argent';
import { RUBRIQUE_EPARGNE } from './parcours/epargne';
import { RUBRIQUE_FOYER } from './parcours/foyer';
import { RUBRIQUE_PROJETS } from './parcours/projets';

// Budget Famille : ses adresses et l'ordre de son menu. Une rubrique par fichier (parcours/) ; ce fichier les assemble.
export const FAMILLE_ID = 'famille';
export const FAMILLE_BASE = '/famille';
export const RUBRIQUES: readonly FamilleRubrique[] = [RUBRIQUE_FOYER, RUBRIQUE_ARGENT, RUBRIQUE_PROJETS, RUBRIQUE_EPARGNE];
export const PAGES: readonly FamillePage[] = RUBRIQUES.flatMap((r) => r.pages);
export const FICHES: readonly FamilleFiche[] = RUBRIQUES.flatMap((r) => r.fiches ?? []);

export const familleUrl = (slug: string): string => (slug ? `${FAMILLE_BASE}/${slug}` : FAMILLE_BASE);
export const familleProjetUrl = (id: string): string => familleUrl('projets/' + encodeURIComponent(id));
export const pageDe = (slug: string): FamillePage => [...PAGES, ...FICHES].find((p) => p.slug === slug) ?? PAGES[0];
export const rubriqueDe = (slug: string): FamilleRubrique => RUBRIQUES.find((r) => [...r.pages, ...(r.fiches ?? [])].some((p) => p.slug === slug)) ?? RUBRIQUES[0];

/** Les pages voisines dans l'ordre du menu, d'une rubrique à l'autre ; une fiche garde la place de sa page. */
export function voisinesDe(slug: string): { avant: FamillePage; apres: FamillePage } {
  const rang = Math.max(PAGES.findIndex((p) => p.slug === (FICHES.find((f) => f.slug === slug)?.parent ?? slug)), 0);
  return { avant: PAGES.at(rang - 1) ?? PAGES[0], apres: PAGES[rang + 1] ?? PAGES[0] };
}

/** Où ouvrir un fait du foyer : la page qui le gère, et ce qu'elle doit montrer. */
export interface LienFamille { lien: string; requete: Params }
export function lienVers(type: string, id: string, projetId?: string | null): LienFamille {
  switch (type) {
    case 'poste': return { lien: familleUrl('plafonds'), requete: { poste: id } };
    case 'cycle': return { lien: familleUrl('cloture'), requete: { cycle: id } };
    case 'objectif': return { lien: familleUrl('objectifs'), requete: {} };
    case 'projet': return { lien: familleProjetUrl(id), requete: {} };
    case 'sujet': return projetId ? { lien: familleProjetUrl(projetId), requete: { onglet: 'votes', sujet: id } } : { lien: familleUrl('votes'), requete: {} };
    case 'jalon': return projetId ? { lien: familleProjetUrl(projetId), requete: {} } : { lien: familleUrl('taches'), requete: {} };
    default: return { lien: familleUrl('mouvements'), requete: { fiche: id } };
  }
}
