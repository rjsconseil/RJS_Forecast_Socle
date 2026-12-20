// Contrats de flux côté Zone Tampon (`platform/tampon/`) : types TypeScript stricts des 4 classes de flux
// (Classe 1 VueUtilisateur, Classe 2 CollecteUtilisateur, Classe 3 ContexteTechniqueEntrant, Classe 4
// PilotageInterface en 6 sous-types 4a–4f) alignés sur `shared/contrats-flux/index.mjs`.
import type { Params } from '@angular/router';
import type { SemanticTarget } from '../target';
import {
  CHAMPS_CLASSE_3,
  CLASSES_DE_FLUX,
  SOUS_TYPES_PILOTAGE,
  classerChampReponse,
  estChampTechniqueEntrant,
  estSousTypePilotage,
  separerFluxReponse,
  type ClasseChampReponse,
  type CodeClasseFlux,
  type CodeSousTypePilotage,
} from '../../../../../shared/contrats-flux/index.mjs';

export {
  CHAMPS_CLASSE_3,
  CLASSES_DE_FLUX,
  SOUS_TYPES_PILOTAGE,
  classerChampReponse,
  estChampTechniqueEntrant,
  estSousTypePilotage,
  separerFluxReponse,
  type ClasseChampReponse,
  type CodeClasseFlux,
  type CodeSousTypePilotage,
};

/** Ton neutre projeté vers la Présentation pure (jamais de code interne back-office). */
export type TonNeutre = 'ok' | 'watch' | 'alert' | 'unknown' | 'info';

/**
 * Projection neutre de la Classe 4 autorisée à franchir la Frontière #1 vers la Présentation pure :
 * uniquement des capacités booléennes, un ton visuel, des libellés résolus et des callbacks déjà liés dans le tampon.
 */
export interface DirectivesNeutres {
  readonly capacites: Readonly<Record<string, boolean>>;
  readonly ton?: TonNeutre;
  readonly actions?: Readonly<Record<string, () => void>>;
}

/**
 * CLASSE 1 — VueUtilisateur (Sortant Visible) :
 * Seul flux de données autorisé à entrer dans un composant de Présentation pure.
 */
export interface VueUtilisateur<T> {
  readonly __classe?: 'classe-1';
  readonly donnees: Readonly<T> | null;
  readonly directives: DirectivesNeutres;
  readonly chargement: boolean;
  readonly messageErreur: string | null;
}

/**
 * CLASSE 2 — CollecteUtilisateur (Entrant Visible) :
 * Seul flux autorisé à sortir d'un composant de Présentation pure vers la Zone Tampon.
 */
export interface CollecteUtilisateur<T> {
  readonly __classe?: 'classe-2';
  readonly intention: string;
  readonly saisie: Readonly<T>;
}

/**
 * CLASSE 3 — ContexteTechniqueEntrant (Entrant Invisible) :
 * 100 % produit et injecté par la Zone Tampon et les intercepteurs ; interdit en Présentation pure.
 */
export interface ContexteTechniqueEntrant {
  readonly __classe?: 'classe-3';
  readonly requestKey: string;
  readonly expectedRevision?: number;
  readonly expectedRevisions?: Readonly<Record<string, number>>;
  readonly interfaceId?: string | null;
  readonly clientId?: string | null;
  readonly requestId?: string | null;
  readonly preview?: boolean;
  readonly brouillonPortee?: string | null;
}

/** Classe 4a — Identité & concurrence (conservée dans le tampon, jamais affichée ni exposée brute). */
export interface IdentiteConcurrence {
  readonly id?: string;
  readonly revision?: number;
  readonly partitionRevision?: number;
  readonly references?: Readonly<Record<string, string | null>>;
  readonly revisions?: Readonly<Record<string, number>>;
}

/** Classe 4b — Routage & cibles sémantiques (résolues dans le tampon en callbacks neutres). */
export interface RoutageSemantique {
  readonly cibles?: Readonly<Record<string, SemanticTarget | null>>;
  readonly liensRepli?: Readonly<Record<string, string | null>>;
  readonly parametres?: Params;
}

/** Classe 4c — Capacités, droits & gardes (traduits en booléens neutres pour la Présentation). */
export interface CapacitesDroits {
  readonly droits?: Readonly<Record<string, boolean>>;
  readonly verrou?: string | null;
  readonly gardes?: Readonly<Record<string, boolean>>;
}

/** Classe 4d — Temps réel & fraîcheur (SSE `/api/changes`, resync, draining). */
export interface TempsReel {
  readonly versionLocale: number;
  readonly versionDistante?: number;
  readonly resync?: boolean;
  readonly draining?: boolean;
}

/** Classe 4e — Paramétrage technique d'affichage (niveaux, formats, clés RJSF TM). */
export interface ParametrageAffichage {
  readonly niveaux?: Readonly<Record<string, number>>;
  readonly clesTexte?: readonly string[];
  readonly provenance?: Readonly<Record<string, string>>;
}

/** Classe 4f — Erreurs structurées & diagnostic (traduites en messages neutres par le tampon). */
export interface DiagnosticErreur {
  readonly code: string;
  readonly message: string;
  readonly champ?: string | null;
  readonly statutHttp?: number | null;
  readonly details?: Readonly<Record<string, unknown>> | null;
  readonly requestId?: string | null;
}

/**
 * CLASSE 4 — PilotageInterface (Sortant Invisible, 6 sous-types 4a–4f) :
 * Consommée exclusivement dans la Zone Tampon ; jamais transmise brute à la Présentation pure.
 */
export interface PilotageInterface {
  readonly __classe?: 'classe-4';
  readonly identite?: IdentiteConcurrence;
  readonly routage?: RoutageSemantique;
  readonly capacites?: CapacitesDroits;
  readonly tempsReel?: TempsReel;
  readonly parametrage?: ParametrageAffichage;
  readonly erreur?: DiagnosticErreur | null;
}

export const DIRECTIVES_VIDES: DirectivesNeutres = Object.freeze({
  capacites: Object.freeze({}),
});

/** Construit une VueUtilisateur initiale (avant la première réponse serveur). */
export function vueInitiale<T>(chargement = true): VueUtilisateur<T> {
  return {
    donnees: null,
    directives: DIRECTIVES_VIDES,
    chargement,
    messageErreur: null,
  };
}

/** Construit une CollecteUtilisateur typée (Classe 2) depuis une intention et une saisie utilisateur. */
export function creerCollecte<T>(intention: string, saisie: T): CollecteUtilisateur<T> {
  return { intention, saisie };
}

/** Projette les capacités et actions du tampon en `DirectivesNeutres` consommables par la Présentation pure. */
export function projeterDirectivesNeutres(options: {
  capacites?: Record<string, boolean>;
  ton?: TonNeutre;
  actions?: Record<string, () => void>;
} = {}): DirectivesNeutres {
  return {
    capacites: Object.freeze({ ...(options.capacites ?? {}) }),
    ...(options.ton ? { ton: options.ton } : {}),
    ...(options.actions ? { actions: Object.freeze({ ...options.actions }) } : {}),
  };
}

type CleSimple<T> = {
  [K in keyof T]-?: T[K] extends string | number | boolean | undefined | null ? K : never;
}[keyof T] & string;

/** Liste positive de champs métier scalaires. Les sous-objets ont leur propre projection. */
export function champsVisibles<T extends object, K extends CleSimple<T>>(source: T, ...champs: K[]): Pick<T, K> {
  return Object.fromEntries(champs.map(cle => {
    if (classerChampReponse(cle) !== '1' || (source[cle] !== null && typeof source[cle] === 'object')) {
      throw new Error(`Champ non affichable : ${cle}`);
    }
    return [cle, source[cle]];
  })) as Pick<T, K>;
}
