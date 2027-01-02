/**
 * Poupées russes de l'exploitation · ce que le cadre commun et les blocs savent montrer. Ces types ne disent que
 * l'affichage : aucun ne nomme une application, un module du serveur ou une règle métier.
 */
import { texteDuSite } from '../../core/textes';

type TextRoot = 'libelle';
/** La clé d'un texte du site : un libellé écrit en toutes lettres ne compile pas. */
export type SuiteText = `${TextRoot}.${string}`;

export type SuiteTone = 'neutral' | 'info' | 'accent' | 'ok' | 'warn' | 'danger';

/** Les cinq teintes du site (`presentation/styles/_tokens.scss`, `$part-keys`). */
export type SuitePartTone = 'quotidien' | 'projets' | 'budget' | 'patrimoine' | 'cycles';

/** L'air de famille transmis par la généalogie au cadre commun : colonne verte (Maintenance), chapelet framboise (MCO), bandeau ambre (Supervision). */
export type SuiteAirDeFamille = 'cadre' | 'colonne' | 'chapelet' | 'bandeau';

/** L'identité de lignée lue dans la généalogie pour l'écran ouvert. */
export interface SuiteLineageInfo {
  readonly familyName: string;
  readonly relation: string;
  readonly air: SuiteAirDeFamille;
  readonly airLabel: string;
}

/** Poupée 3 dans le bandeau : une application de la suite. */
export interface SuiteAppItem {
  readonly id: string;
  readonly label: string;
  readonly link: string;
  readonly active: boolean;
  /** Nom de famille et lien de parenté lus dans la généalogie, affichés au survol. */
  readonly lineage?: string;
  /** Sa teinte, quand elle porte un autre nom que la fratrie : on reconnaît les unions dans le bandeau. */
  readonly teinte?: SuitePartTone;
}

/** Ce qu'un enfant d'une famille a à dire en ce moment : un chiffre, ce qu'il compte, et s'il faut y aller. */
export interface SuiteEnfantEtat {
  readonly value: string | number;
  readonly label: string;
  readonly tone?: SuiteTone;
}

/** Poupée 5 dans la barre d'onglets : un outil de la famille ouverte. */
export interface SuiteNavItem {
  readonly id: string;
  readonly label: string;
  readonly link: string;
  readonly active?: boolean;
  /** À quoi il sert, au survol. */
  readonly help?: string;
  /** L'outil vit dans une autre application : l'onglet le dit et l'ouvre là-bas. */
  readonly linked?: boolean;
  readonly badge?: string | number | null;
  readonly badgeTone?: SuiteTone;
}

/** La pastille d'un outil : un compte ou un état à voir avant d'ouvrir l'onglet. Vide, elle ne se montre pas. */
export interface SuiteToolBadge {
  readonly value: string | number | null | undefined;
  readonly tone?: SuiteTone;
}

/** Poupée 4 dans le bandeau : une famille d'outils. */
export interface SuiteStepItem {
  readonly id: string;
  readonly label: string;
  readonly link: string;
  readonly teinte: SuitePartTone;
  readonly active?: boolean;
  /** Ce que la famille permet, au survol. */
  readonly help?: string;
}

export interface SuiteCreateItem {
  readonly kind: string;
  readonly label: string;
  readonly icon: string;
  readonly key: string;
  readonly teinte: SuitePartTone;
}

export interface SuiteBridgeItem {
  readonly id: string;
  readonly partLabel: string;
  readonly label: string;
  readonly value?: string | number;
  readonly hint?: string;
  readonly link: string;
  readonly teinte: SuitePartTone;
  readonly icon: string;
  readonly state?: 'ok' | 'watch';
}

export interface SuiteBannerAlert {
  readonly title: string;
  readonly text: string;
  readonly link?: string | null;
  readonly linkLabel?: string;
  readonly icon?: string;
}

export interface SuiteToastNotice {
  readonly text: string;
  readonly link?: string | null;
  readonly linkLabel?: string;
}

export interface SuiteRailFocus {
  readonly title: string;
  readonly detail?: string;
  readonly tone?: SuiteTone;
}

export interface SuiteEngineStatus {
  readonly id: string;
  readonly label: string;
  /** null : pas encore mesuré. Un moteur n'est jamais dit en marche sans mesure. */
  readonly ok: boolean | null;
  readonly detail?: string;
}

/** Une application vide propose de se remplir : ce que cela crée, puis le bouton. */
export interface SuiteEmptyState {
  readonly title: string;
  readonly text: string;
  readonly action: string;
}

/** Un onglet à l'intérieur d'un outil : son nom vient d'un texte du site (`key`) ou d'une donnée (`label`). */
export interface SuiteTabItem<T extends string = string> {
  readonly id: T;
  readonly key?: SuiteText;
  readonly label?: string;
  readonly count?: number | null;
}

/** Un choix d'une liste (champ, filtre) : son nom vient d'un texte du site (`key`) ou d'une donnée (`label`). */
export interface SuiteOption<T extends string = string> {
  readonly value: T;
  readonly label?: string;
  readonly key?: SuiteText;
}

/** Les choix tels qu'ils s'affichent ; un mot seul se montre tel quel. */
export const suiteChoices = (options: readonly (string | SuiteOption)[]): { readonly value: string; readonly label: string }[] =>
  options.map((option) => (typeof option === 'string'
    ? { value: option, label: option }
    : { value: option.value, label: option.key ? texteDuSite(option.key) : option.label ?? option.value }));

/** Une donnée courte et son nom (bloc `rjs-suite-facts`). */
export interface SuiteFact {
  readonly label: string;
  readonly value: string | number | null | undefined;
  readonly hint?: string;
  readonly tone?: SuiteTone;
}

export interface SuiteKpi {
  readonly id: string;
  readonly label: string;
  readonly value: string | number;
  readonly hint?: string;
  readonly tone?: SuiteTone;
  /** Le nom de l'outil qui explique ce chiffre : la carte y mène. */
  readonly tool?: string;
}

export interface SuiteTimelineItem {
  readonly id: string;
  /** Le moment tel que le serveur l'écrit : le fil le met au format du site. */
  readonly at: string | null;
  readonly title: string;
  readonly detail?: string;
  readonly author?: string;
  readonly badge?: string;
  readonly tone?: SuiteTone;
}

export interface SuiteUptimeDay {
  readonly date: string;
  readonly status: 'ok' | 'warn' | 'fail' | 'empty';
  readonly availabilityPct?: number | null;
  readonly detail?: string;
}

/** Un outil de la suite dans la recherche : trouvé par son nom, sans attendre le serveur. */
export interface SuiteToolEntry {
  readonly id: string;
  readonly label: string;
  readonly help: string;
  /** Où il est rangé : « Exploitation › MCO ». */
  readonly place: string;
  readonly code: string;
  readonly link: string;
  readonly icon: string;
  readonly teinte: SuitePartTone;
}

/** Un objet trouvé par la recherche commune du serveur (`CHUB.OPS.RECHERCHE.LIRE`). */
export interface SuiteSearchResult {
  readonly entityType: string;
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly subtitle: string;
  readonly route: string;
  readonly status: string;
  readonly rank?: number;
}

export interface SuiteGanttItem {
  readonly id: string;
  readonly programId: string;
  readonly projectId: string;
  readonly projectCode: string;
  readonly projectTitle: string;
  readonly streamCode: string;
  readonly code: string;
  readonly title: string;
  readonly owner: string;
  readonly status: string;
  readonly priority: string;
  readonly weight: number;
  readonly isMilestone: boolean;
  readonly dependsOnTaskId: string | null;
  readonly dependsOnCode: string;
  readonly depth: number;
  readonly hasCycle: boolean;
  readonly startDate: string;
  readonly endDate: string;
  readonly durationDays: number;
  readonly isOverdue: boolean;
  readonly isCritical: boolean;
}

/** Ce que l'on signale depuis un outil (bouton « Signaler »). L'origine et l'adresse sont ajoutées par le cadre. */
export interface SuiteOpsEventDraft {
  readonly categorie: 'bug' | 'incident' | 'evolution' | 'preuve_terrain' | 'alerte_mco' | 'demande';
  readonly severite: 'P1' | 'P2' | 'P3' | 'P4';
  readonly titre: string;
  readonly description: string;
  readonly composant: string;
  readonly cleDeduplication: string;
}
