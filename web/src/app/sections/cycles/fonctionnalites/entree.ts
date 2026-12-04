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
  /** Reçu − dépensé, par la formule réglée (calcul aa.cycles.epargne, voir `avecTauxDEpargne`). */
  epargneCents: number;
  /** Épargne ÷ reçu, en %, par la formule réglée (calcul aa.cycles.tauxEpargne, voir `avecTauxDEpargne`) ; null sans entrée. */
  tauxEpargnePct: number | null;
  mouvements: number;
  /** Taux d'épargne sous le taux visé (paramètre aa.cycles.tauxVise) ; null tant que le taux est inconnu. */
  sousLeTauxVise: boolean | null;
}

/** Réglages d'origine de Mes cycles (son donnees.json) ; Réglages › Paramètres du site les remplace. */
export const CYCLES_D_ORIGINE = { cyclesAnalyses: 12, tauxVise: 20 } as const;

/**
 * Les cycles commencés (en cours compris), les `derniers` plus récents (paramètre aa.cycles.cyclesAnalyses), du plus
 * ancien au plus récent. L'épargne y est provisoire (reçu − dépensé) jusqu'au calcul réglé (`avecTauxDEpargne`).
 */
export function entreeCycles(periodes: Period[], operations: Operation[], derniers: number = CYCLES_D_ORIGINE.cyclesAnalyses): CycleObserve[] {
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
        sousLeTauxVise: null,
      };
    })
    .sort((a, b) => a.debut.localeCompare(b.debut))
    .slice(-Math.max(1, derniers));
}

/** Évaluation par le serveur des calculs déclarés par l'application (ReglagesApplicationsService.calculer). */
export type Calculer = (app: string, calculs: { cle: string; entrees: Record<string, number | null> }[]) => Promise<(number | null)[]>;

/**
 * L'épargne puis le taux d'épargne de chaque cycle, par les formules réglées dans Réglages › Calculs de base
 * (aa.cycles.epargne, aa.cycles.tauxEpargne : une demande chacune), et chaque cycle sous le taux visé.
 */
export async function avecTauxDEpargne(cycles: CycleObserve[], calculer: Calculer, tauxVise: number = CYCLES_D_ORIGINE.tauxVise): Promise<CycleObserve[]> {
  if (!cycles.length) return cycles;
  try {
    const e = await calculer('cycles', cycles.map((c) => ({ cle: 'epargne', entrees: { recu: c.recuCents / 100, depense: c.depenseCents / 100 } })));
    const avecEpargne = cycles.map((c, i) => ({ ...c, epargneCents: e[i] === null || e[i] === undefined ? c.epargneCents : Math.round(e[i]! * 100) }));
    const avecRecu = avecEpargne.filter((c) => c.recuCents !== 0);
    if (!avecRecu.length) return avecEpargne;
    const v = await calculer('cycles', avecRecu.map((c) => ({ cle: 'tauxEpargne', entrees: { epargne: c.epargneCents / 100, recu: c.recuCents / 100 } })));
    const taux = new Map(avecRecu.map((c, i) => [c.cle, v[i] ?? null]));
    return avecEpargne.map((c) => {
      const t = taux.get(c.cle) ?? null;
      return { ...c, tauxEpargnePct: t, sousLeTauxVise: t === null ? null : t < tauxVise };
    });
  } catch {
    return cycles;
  }
}
