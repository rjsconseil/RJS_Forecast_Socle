import type { Operation, Period } from '../../../platform/grand-noyau';

/**
 * Entrée de l'application autonome Mes cycles : le comportement financier du quotidien, cycle par cycle. Pour chaque
 * cycle, ce qui a été reçu et dépensé (mouvements réglés du budget de vie, à leur date réelle) et ce qu'il reste en
 * épargne. L'application l'analyse pour améliorer le taux d'épargne à chaque cycle. La sortie reste à définir.
 */
export interface CycleObserve {
  cle: string;
  libelle: string;
  debut: string;
  fin: string;
  recuCents: number;
  depenseCents: number;
  epargneCents: number;
  /** Épargne ÷ reçu, en %, par la formule réglée (calcul aa.cycles.tauxEpargne, voir `avecTauxDEpargne`) ; null sans entrée. */
  tauxEpargnePct: number | null;
  mouvements: number;
}

export function entreeCycles(periodes: Period[], operations: Operation[]): CycleObserve[] {
  const regles = operations.filter((o) => o.status === 'realized' && o.realizedDate);
  return periodes
    .filter((p) => p.status !== 'future')
    .map((p) => {
      const du = regles.filter((o) => o.realizedDate! >= p.start && o.realizedDate! <= p.end);
      const somme = (sens: Operation['direction']) => du.filter((o) => o.direction === sens).reduce((t, o) => t + (o.realizedAmountCents ?? o.amountCents), 0);
      const recuCents = somme('income');
      const depenseCents = somme('charge');
      const epargneCents = recuCents - depenseCents;
      return {
        cle: p.key, libelle: p.label, debut: p.start, fin: p.end, recuCents, depenseCents, epargneCents,
        tauxEpargnePct: null,
        mouvements: du.length,
      };
    })
    .sort((a, b) => a.debut.localeCompare(b.debut));
}

/** Évaluation par le serveur des calculs déclarés par l'application (ReglagesApplicationsService.calculer). */
export type Calculer = (app: string, calculs: { cle: string; entrees: Record<string, number | null> }[]) => Promise<(number | null)[]>;

/** Le taux d'épargne de chaque cycle, par la formule réglée dans Réglages › Calculs de base (une seule demande). */
export async function avecTauxDEpargne(cycles: CycleObserve[], calculer: Calculer): Promise<CycleObserve[]> {
  const avecRecu = cycles.filter((c) => c.recuCents !== 0);
  if (!avecRecu.length) return cycles;
  try {
    const v = await calculer('cycles', avecRecu.map((c) => ({ cle: 'tauxEpargne', entrees: { epargne: c.epargneCents / 100, recu: c.recuCents / 100 } })));
    const taux = new Map(avecRecu.map((c, i) => [c.cle, v[i] ?? null]));
    return cycles.map((c) => ({ ...c, tauxEpargnePct: taux.get(c.cle) ?? null }));
  } catch {
    return cycles;
  }
}
