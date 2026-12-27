/**
 * Contrats publics du Cadre 1 (`suite-cadre`) — Poupée Russe générique réutilisable
 * par toutes les suites d'outils autonomes de RJS Forecast (Pilotage Programme, MCO, Observabilité, etc.).
 * Zéro dépendance à un domaine métier particulier.
 */

export type SuiteTone = 'neutral' | 'info' | 'accent' | 'ok' | 'warn' | 'danger';

export interface SuiteNavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly link: string;
  readonly exact?: boolean;
  readonly badge?: string | number | null;
  readonly badgeTone?: SuiteTone;
}

export interface SuiteEngineStatus {
  readonly id: string;
  readonly label: string;
  readonly ok: boolean;
  readonly detail?: string;
}

export interface SuiteKpi {
  readonly id: string;
  readonly label: string;
  readonly value: string | number;
  readonly hint?: string;
  readonly tone?: SuiteTone;
  readonly clickable?: boolean;
}

export interface SuiteTimelineItem {
  readonly id: string;
  readonly at: string;
  readonly title: string;
  readonly detail?: string;
  readonly author?: string;
  readonly badge?: string;
  readonly tone?: SuiteTone;
}
