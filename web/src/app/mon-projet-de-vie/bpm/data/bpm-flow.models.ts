import { BpmBudgetRef, BpmContextInfo, RegisterLine } from './bpm-models';

export interface ProjectFlowTotals {
  paidCents: number; receivedCents: number; netCents: number; count: number;
  pendingPaidCents: number; pendingReceivedCents: number; pendingCount: number;
}
export interface BpmProjectFlows {
  context: BpmContextInfo;
  source: 'cycle' | 'patrimoine' | 'all';
  from: string | null; to: string; pendingUntil: string;
  totals: ProjectFlowTotals;
  bySource: Record<'cycle' | 'patrimoine', ProjectFlowTotals>;
  projects: (BpmBudgetRef & ProjectFlowTotals)[];
  lines: RegisterLine[]; pending: RegisterLine[]; paymentTrace: RegisterLine[]; announcementTrace: RegisterLine[];
}
interface OutlookPeriod { key: string; label: string; start: string; end: string }
export interface OutlookCycle {
  period: OutlookPeriod;
  actualCents: number | null;
  lifeIncomeCents: number; lifeChargeCents: number;
  projectIncomeCents: number; projectChargeCents: number;
  wealthIncomeCents: number; wealthChargeCents: number;
  expectedCents: number | null; stockBeforeCents: number | null; stockAfterCents: number | null;
  projects: { projectId: string; name: string; cycleCents: number; patrimoineCents: number }[];
}
export interface BpmFinancialOutlook {
  context: BpmContextInfo;
  stockCents: number | null; waitingCents: number | null;
  waiting: { period: OutlookPeriod; resultCents: number | null }[];
  cycles: OutlookCycle[]; pending: RegisterLine[]; reason: string | null;
}

/** Règlements par cycle : un cycle lu (clos, à clôturer, en cours) ou le cycle suivant (prévu). */
export interface ReglementsCycle {
  key: string; idCycle: string; label: string; start: string; end: string; status: string;
  etat: 'clos' | 'a-cloturer' | 'en-cours' | 'prevu';
}
export type SourceDeFinancement = 'cycle' | 'patrimoine';
export interface ReglementsProjet {
  budgetId: string; coreProjectId: string; name: string; fundingSource: SourceDeFinancement;
  allocationCents: number | null; paidCents: number; remainingCents: number | null; depassement: boolean;
  colonnes: ReglementsColonne[];
}
/** Une colonne de cycle : réglé validé (cycles lus) ou échéances planifiées (cycle prévu). */
export interface ReglementsColonne { key: string; etat: ReglementsCycle['etat']; paidCents?: number; pendingPaidCents?: number }
export interface ReglementsTotaux {
  allocationCents: number; paidCents: number; remainingCents: number; colonnes: ReglementsColonne[];
}
export interface BpmReglementsParCycle {
  context: BpmContextInfo;
  cycles: ReglementsCycle[];
  prochain: ReglementsCycle | null;
  sources: { source: SourceDeFinancement; projets: ReglementsProjet[]; totaux: ReglementsTotaux }[];
  totaux: {
    projectCount: number; allocationCents: number; remainingCents: number;
    periodPaidCents: number; wealthChargeCents: number; depassementCents: number;
  } | null;
  reason: string | null;
}
