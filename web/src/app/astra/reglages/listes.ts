// Réglages › Formats et listes, colonne de droite : l'état des listes du site et les chiffres de sa bande.
import { Api } from '../../core/api.service';
import { CostCenter, EffectiveParameter } from '../../core/models';
import { INDISPENSABLES_PARAMETER, POSTES_PARAMETER, PosteStandard } from '../reglage-du-site/listes-standard';

export interface EtatDesListes {
  postes: EffectiveParameter | null;
  indispensables: EffectiveParameter | null;
  personnels: CostCenter[];
}

/** Chiffres de la bande d'en-tête des listes du site. */
export function chiffresDesListes(e: EtatDesListes | null) {
  const postes = (e?.postes?.value as PosteStandard[] | undefined) ?? [];
  const indispensables = (e?.indispensables?.value as string[] | undefined) ?? [];
  return {
    standard: postes.length,
    entrees: postes.filter((p) => p.direction === 'income').length,
    depenses: postes.filter((p) => p.direction !== 'income').length,
    personnels: e?.personnels.length ?? 0,
    indispensables: indispensables.length,
    regles: [e?.postes, e?.indispensables].filter((p) => p?.origin === 'administration').length,
  };
}

/** Lit l'état des listes du site : la liste standard, les indispensables et les postes personnalisés du profil. */
export async function lireListes(api: Api): Promise<EtatDesListes> {
  const [postes, indispensables, centres] = await Promise.all([
    api.adminParameter(POSTES_PARAMETER).catch(() => null),
    api.adminParameter(INDISPENSABLES_PARAMETER).catch(() => null),
    api.budgetCostCenters().catch(() => [] as CostCenter[]),
  ]);
  return { postes, indispensables, personnels: centres.filter((c) => !c.standard) };
}
