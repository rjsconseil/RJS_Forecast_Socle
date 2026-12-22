export type CodeClasseFlux = 'classe-1' | 'classe-2' | 'classe-3' | 'classe-4';
export type CodeSousTypePilotage = '4a' | '4b' | '4c' | '4d' | '4e' | '4f';
export type ClasseChampReponse = '1' | '3' | CodeSousTypePilotage;

export interface DefinitionClasseFlux {
  readonly id: CodeClasseFlux;
  readonly nom: 'VueUtilisateur' | 'CollecteUtilisateur' | 'ContexteTechniqueEntrant' | 'PilotageInterface';
  readonly sens: string;
  readonly visibilite: 'visible' | 'invisible';
  readonly autoriseEnPresentationPure: boolean;
  readonly role: string;
}

export interface DefinitionSousTypePilotage {
  readonly code: CodeSousTypePilotage;
  readonly nom:
    | 'IdentiteConcurrence'
    | 'RoutageSemantique'
    | 'CapacitesDroits'
    | 'TempsReel'
    | 'ParametrageAffichage'
    | 'DiagnosticErreur';
  readonly label: string;
  readonly champs: readonly string[];
}

export declare const CLASSES_DE_FLUX: Readonly<Record<CodeClasseFlux, DefinitionClasseFlux>>;
export declare const SOUS_TYPES_PILOTAGE: Readonly<Record<CodeSousTypePilotage, DefinitionSousTypePilotage>>;
export declare const CHAMPS_CLASSE_3: readonly string[];
export declare const IMPORTS_INTERDITS_PRESENTATION_PURE: readonly string[];
export declare const TYPES_INVISIBLES: readonly string[];
export declare const SYMBOLES_INTERDITS_PRESENTATION_PURE: readonly string[];

export declare function estChampTechniqueEntrant(nomChamp: string): boolean;
export declare function estSousTypePilotage(code: string): code is CodeSousTypePilotage;
export declare function classerChampReponse(nomChamp: string): ClasseChampReponse;
export interface DescripteurProjectionFlux {
  readonly conserverClasse1?: readonly string[];
  readonly dupliquerClasse1?: readonly string[];
}

export declare function separerFluxReponse(
  objet: readonly unknown[],
  descripteur?: DescripteurProjectionFlux | null,
): {
  vueUtilisateur: unknown[];
  pilotage: Record<CodeSousTypePilotage, unknown[]>;
};
export declare function separerFluxReponse<T extends Record<string, unknown>>(
  objet: T | null | undefined,
  descripteur?: DescripteurProjectionFlux | null,
): {
  vueUtilisateur: Record<string, unknown>;
  pilotage: Record<CodeSousTypePilotage, Record<string, unknown>>;
};
