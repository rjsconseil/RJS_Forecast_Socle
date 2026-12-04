import type { PatrimoineRead } from '../../../platform/grand-noyau';

/**
 * Entrée de l'application autonome Mon budget : le patrimoine DISPONIBLE, celui qui n'est pas déjà dépensé ni engagé
 * pour l'avenir (un projet, une dépense future prévue sur le patrimoine). C'est lui que l'application « manage » :
 * investissements en bourse ou sur des projets à but de rendement.
 *
 *   patrimoine disponible = patrimoine constitué (stock d'ouverture + résultats des cycles capitalisés) − engagements futurs
 *   (formule réglable : calcul aa.budget.disponible, déclaré dans donnees.json, évalué par le serveur)
 *
 * Les engagements futurs ne sont pas encore exposés par le grand noyau (fondation repérée, docs/sections/budget.md §5) :
 * tant qu'ils ne le sont pas, le disponible reste inconnu plutôt que surestimé. La sortie reste à définir.
 */
export interface EntreeBudget {
  constitueCents: number | null;
  /** Montants engagés pour l'avenir sur le patrimoine (projets, dépenses futures) ; null tant qu'ils ne sont pas lus. */
  engagesCents: number | null;
  /** Ce qui entre dans l'application ; null tant que les engagements sont inconnus. */
  disponibleCents: number | null;
  /** Ce que l'application propose d'investir (calcul aa.budget.aInvestir) ; null tant que le disponible est inconnu. */
  aInvestirCents: number | null;
  /** Date à partir de laquelle le patrimoine est suivi. */
  depuis: string | null;
}

export function patrimoineConstitueCents(lecture: PatrimoineRead): number | null {
  const ouverture = lecture.patrimoine.openingStockCents;
  if (ouverture === null) return null;
  return ouverture + lecture.capitalizations.reduce((t, c) => t + c.amountCents, 0);
}


/** Évaluation par le serveur des calculs déclarés par l'application (ReglagesApplicationsService.calculer). */
export type Calculer = (app: string, calculs: { cle: string; entrees: Record<string, number | null> }[]) => Promise<(number | null)[]>;
const euros = (cents: number) => cents / 100;
const centimes = (v: number | null) => (v === null ? null : Math.round(v * 100));

/** L'entrée lue ; le disponible reste à calculer (`avecDisponible`). */
export function entreeBudget(lecture: PatrimoineRead, engagesCents: number | null = null): EntreeBudget {
  return { constitueCents: patrimoineConstitueCents(lecture), engagesCents, disponibleCents: null, aInvestirCents: null, depuis: lecture.patrimoine.openingDate };
}

/** Constantes de Mon budget à l'origine (réglables dans Réglages › Paramètres du site, aa.budget.*). */
export const BUDGET_D_ORIGINE = { reserveSecurite: 0, partInvestie: 100 } as const;
export interface ReglagesBudget { reserveSecurite: number; partInvestie: number }

/**
 * Le disponible puis ce qui est à investir, par les formules réglées dans Réglages › Calculs de base (disponible, puis
 * aInvestir avec la réserve de sécurité et la part investie réglées) ; inconnus si une entrée manque ou sans réponse.
 */
export async function avecDisponible(e: EntreeBudget, calculer: Calculer, reglages: ReglagesBudget = BUDGET_D_ORIGINE): Promise<EntreeBudget> {
  if (e.constitueCents === null || e.engagesCents === null) return e;
  try {
    const [v] = await calculer('budget', [{ cle: 'disponible', entrees: { constitue: euros(e.constitueCents), engages: euros(e.engagesCents) } }]);
    const disponibleCents = centimes(v);
    if (disponibleCents === null) return { ...e, disponibleCents };
    const [a] = await calculer('budget', [{ cle: 'aInvestir', entrees: { disponible: euros(disponibleCents), reserve: reglages.reserveSecurite, part: reglages.partInvestie } }]);
    return { ...e, disponibleCents, aInvestirCents: centimes(a) };
  } catch {
    return e;
  }
}
