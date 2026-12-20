// Traduction normalisée de la Classe 4b (RoutageSemantique) au sein de la Zone Tampon :
// consomme les `SemanticTarget` côté tampon et ne livre à la Présentation pure que des callbacks neutres `() => void`.
import { inject } from '@angular/core';
import type { Params } from '@angular/router';
import { TargetNavigation, type ResolvedTarget, type SemanticTarget } from '../target';

export interface RelaisNavigation {
  /** Navigue immédiatement vers une cible sémantique (résolue dans l'interface active). */
  ouvrir(cible: SemanticTarget | null | undefined, lienRepli?: string | null, parametres?: Params): Promise<boolean>;
  /** Fabrique un callback neutre `() => void` injectable dans `DirectivesNeutres.actions`. */
  action(cible: SemanticTarget | null | undefined, lienRepli?: string | null, parametres?: Params): () => void;
  /** Résout la destination sans naviguer (usage interne au tampon uniquement). */
  resoudre(cible: SemanticTarget | null | undefined, lienRepli?: string | null): ResolvedTarget | null;
}

/** À appeler dans un contexte d'injection Angular (relais/contrôleur de la Zone Tampon). */
export function creerRelaisNavigation(): RelaisNavigation {
  const nav = inject(TargetNavigation);
  const ouvrir = (
    cible: SemanticTarget | null | undefined,
    lienRepli?: string | null,
    parametres?: Params,
  ) => nav.navigate(cible, lienRepli, parametres);
  return {
    ouvrir,
    action: (cible, lienRepli, parametres) => () => {
      void ouvrir(cible, lienRepli, parametres);
    },
    resoudre: (cible, lienRepli) => nav.resolve(cible, lienRepli),
  };
}
