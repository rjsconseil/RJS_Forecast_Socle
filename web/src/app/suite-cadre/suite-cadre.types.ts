/**
 * Contrats publics du Cadre 1 (`suite-cadre`) — Poupée Russe générique réutilisable
 * alignée sur la grammaire visuelle Forecast (*Mon projet de vie* / `data-interface-frame`).
 * Zéro dépendance à un domaine métier particulier.
 */

export type SuiteTone = 'neutral' | 'info' | 'accent' | 'ok' | 'warn' | 'danger';

/** Les 5 teintes natives définies dans `web/src/app/presentation/styles/_tokens.scss` (`$part-keys`). */
export type SuitePartTone = 'quotidien' | 'projets' | 'budget' | 'patrimoine' | 'cycles';

export interface SuiteNavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly link: string;
  readonly exact?: boolean;
  readonly badge?: string | number | null;
  readonly badgeTone?: SuiteTone;
  readonly teinte?: SuitePartTone;
}

export interface SuiteStepItem {
  readonly id: string;
  readonly label: string;
  readonly link: string;
  readonly teinte: SuitePartTone;
  readonly active?: boolean;
  readonly before?: boolean;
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
  readonly value: string | number;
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
  readonly tone?: 'info' | 'success' | 'warning' | 'danger';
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

export interface SuiteUptimeDay {
  readonly date: string;
  readonly status: 'ok' | 'warn' | 'fail' | 'empty';
  readonly availabilityPct?: number | null;
  readonly detail?: string;
}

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

export interface SuiteOpsEventDraft {
  readonly categorie: 'bug' | 'incident' | 'evolution' | 'preuve_terrain' | 'alerte_mco' | 'demande';
  readonly severite: 'P1' | 'P2' | 'P3' | 'P4';
  readonly titre: string;
  readonly description: string;
  readonly composant: string;
  readonly cleDeduplication: string;
}
