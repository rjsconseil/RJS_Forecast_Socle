import type { PatrimoineRead, ProjectSummary } from '../../../platform/grand-noyau';

/**
 * Entrée de l'application autonome Mon patrimoine : le patrimoine constitué, son objectif, et les projets de la vie
 * qui peuvent porter un but patrimonial (constituer un apport pour un achat immobilier, préparer le budget d'une
 * période de retraite…). L'application planifie le patrimoine sur ces projets. La sortie reste à définir.
 */
export interface ProjetPatrimonial {
  id: string;
  titre: string;
  echeance: string | null;
}

export interface EntreePatrimoine {
  constitueCents: number | null;
  objectifCents: number | null;
  /**
   * Reste à constituer pour atteindre l'objectif (0 s'il est atteint), par la formule réglée (calcul
   * aa.patrimoine.resteAConstituer, voir `avecReste`) ; null sans objectif, sans stock connu ou avant le calcul.
   */
  resteCents: number | null;
  /** Effort mensuel pour atteindre l'objectif dans le délai réglé (calcul aa.patrimoine.effortMensuel) ; null sans reste. */
  effortMensuelCents: number | null;
  projets: ProjetPatrimonial[];
}

export function entreePatrimoine(lecture: PatrimoineRead, projets: ProjectSummary[]): EntreePatrimoine {
  const p = lecture.patrimoine;
  const constitueCents = p.openingStockCents === null ? null : p.openingStockCents + lecture.capitalizations.reduce((t, c) => t + c.amountCents, 0);
  return {
    constitueCents,
    objectifCents: p.objectiveCents,
    resteCents: null,
    effortMensuelCents: null,
    // Le projet racine (« Projet de vie », qui porte budget et patrimoine) n'est pas un projet à planifier.
    projets: projets
      .filter((s) => s.project.id !== p.coreProjectId)
      .map((s) => ({ id: s.project.id, titre: s.project.title, echeance: s.project.dueDate }))
      .sort((a, b) => (a.echeance ?? '9999').localeCompare(b.echeance ?? '9999') || a.titre.localeCompare(b.titre)),
  };
}

/** Évaluation par le serveur des calculs déclarés par l'application (ReglagesApplicationsService.calculer). */
export type Calculer = (app: string, calculs: { cle: string; entrees: Record<string, number | null> }[]) => Promise<(number | null)[]>;
const euros = (cents: number) => cents / 100;
const centimes = (v: number | null) => (v === null ? null : Math.round(v * 100));

/** Constantes de Patrimoine à l'origine (réglables dans Réglages › Paramètres du site, aa.patrimoine.*). */
export const PATRIMOINE_D_ORIGINE = { moisPourObjectif: 60 } as const;

/**
 * Le reste à constituer, puis l'effort mensuel sur le délai réglé, par les formules réglées dans Réglages › Calculs de
 * base ; inconnus si une entrée manque.
 */
export async function avecReste(e: EntreePatrimoine, calculer: Calculer, moisPourObjectif: number = PATRIMOINE_D_ORIGINE.moisPourObjectif): Promise<EntreePatrimoine> {
  if (e.constitueCents === null || e.objectifCents === null) return e;
  try {
    const [v] = await calculer('patrimoine', [{ cle: 'resteAConstituer', entrees: { objectif: euros(e.objectifCents), constitue: euros(e.constitueCents) } }]);
    const resteCents = centimes(v);
    if (resteCents === null) return { ...e, resteCents };
    const [m] = await calculer('patrimoine', [{ cle: 'effortMensuel', entrees: { reste: euros(resteCents), mois: moisPourObjectif } }]);
    return { ...e, resteCents, effortMensuelCents: centimes(m) };
  } catch {
    return e;
  }
}
