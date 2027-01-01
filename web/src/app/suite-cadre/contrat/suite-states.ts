/**
 * Poupées russes de l'exploitation · les états. Le serveur écrit une valeur (`en_cours`) ; la personne lit un mot et voit une
 * teinte (« En cours », en bleu). Chaque application les écrit une seule fois, dans `<application>.etats.ts` : la pastille, le
 * filtre et le champ qui montrent un même état disent alors le même mot, et aucun écran ne montre une valeur du serveur.
 *
 *     export const PROGRAMME_ETATS = {
 *       article: {
 *         brouillon: { key: 'libelle.navigation.navigation-settings.brouillon', tone: 'warn' },
 *         publie: { key: 'libelle.programme.etat.article.publie', tone: 'ok' },
 *       },
 *     } as const satisfies Record<string, SuiteStates>;
 *
 *     <rjs-suite-state [of]="etats.article" [value]="article.status" />        une pastille
 *     {{ article.status | suiteState: etats.article }}                          le mot seul
 *     readonly statuts = suiteStateOptions(PROGRAMME_ETATS.article);            les choix d'un filtre ou d'un champ
 */
import { texteDuSite } from '../../core/textes';
import type { SuiteOption, SuiteText, SuiteTone } from './suite-display';

export interface SuiteState {
  /** Son nom ; sans lui, la valeur se montre telle quelle (« P1 »). */
  readonly key?: SuiteText;
  readonly tone?: SuiteTone;
}

/** Les états d'un objet, un par valeur du serveur : en oublier un ne compile pas là où l'écran le montre. */
export type SuiteStates<V extends string = string> = Readonly<Record<V, SuiteState>>;

/** Comment un état se dit et se colore. Une valeur que la liste ne connaît pas se montre telle quelle, sans teinte. */
export function suiteState<V extends string>(states: SuiteStates<V>, value: V | null | undefined): { readonly label: string; readonly tone: SuiteTone } {
  const state: SuiteState | undefined = value ? states[value] : undefined;
  return { label: state?.key ? texteDuSite(state.key) : value || '—', tone: state?.tone ?? 'neutral' };
}

/** Les mêmes états, comme choix d'une liste. */
export const suiteStateOptions = <V extends string>(states: SuiteStates<V>): SuiteOption<V>[] =>
  (Object.entries(states) as [V, SuiteState][]).map(([value, { key }]) => ({ value, key }));

// Ce que plusieurs applications montrent se dit ici, dans la poupée qui les contient toutes.

/** La gravité d'un ticket ou d'un incident (`protocole-ops-event.mjs`). */
export const SUITE_SEVERITIES = {
  P1: { tone: 'danger' },
  P2: { tone: 'warn' },
  P3: { tone: 'info' },
  P4: { tone: 'neutral' },
} as const satisfies SuiteStates;

/** Un jour de service, mesuré par les sondes. */
export const SUITE_DAYS = {
  ok: { key: 'libelle.suite.jour.ok', tone: 'ok' },
  warn: { key: 'libelle.suite.jour.partiel', tone: 'warn' },
  fail: { key: 'libelle.suite.jour.coupure', tone: 'danger' },
  empty: { key: 'libelle.suite.jour.vide', tone: 'neutral' },
} as const satisfies SuiteStates;

/** Le moteur sur lequel tourne l'écran, dans la boîte à outils. */
export const SUITE_ENGINES = {
  ok: { key: 'libelle.suite.moteur.ok', tone: 'ok' },
  arret: { key: 'libelle.suite.moteur.arret', tone: 'danger' },
  attente: { key: 'libelle.suite.moteur.attente', tone: 'neutral' },
} as const satisfies SuiteStates;

/** Le bilan d'une nuit de travaux automatiques. */
export const SUITE_NIGHTS = {
  ok: { key: 'libelle.suite.nuit.conforme', tone: 'ok' },
  anomalies: { key: 'libelle.suite.nuit.anomalies', tone: 'warn' },
  echec: { key: 'libelle.suite.nuit.echec', tone: 'danger' },
  inconnu: { key: 'libelle.suite.nuit.inconnue', tone: 'neutral' },
} as const satisfies SuiteStates;
