// Contrats de projection, directives, historique et démarrage de Mon projet de vie (`/api/mon-projet-de-vie/*`).
// Montants `…Cents` en centimes entiers ; `null` est une valeur inconnue, jamais zéro.
import type { BpmContextInfo, Cadence, CoverageStatus, Direction, GoalType, Recurrence, RegisterLine } from './models';

export interface HistoryRow {
  periodKey: string;
  /** Index de période (mois depuis l'an 0), pour paginer sans reconstruire. */
  index?: number;
  label: string;
  start: string;
  end: string;
  status: 'closed' | 'ended' | 'current' | 'future';
  recorded: boolean;
  receivedCents: number | null;
  spentCents: number | null;
  netCents: number | null;
  expectedCents: number | null;
  patrimoineCents: number | null;
  patrimoineKind: string;
  capitalizedCents: number | null;
  closureId: string | null;
}

export interface BpmHistory {
  context: BpmContextInfo;
  rows: HistoryRow[];
  total: number;
  nextBefore: number | null;
  /** Périodes futures demandées via `?future=N` (strictement additif). */
  futureRows?: HistoryRow[];
}

export interface BpmImpact {
  context: BpmContextInfo;
  rows: { budgetId: string; name: string; role: 'life' | 'standard'; receivedCents: number; spentCents: number; netCents: number; toReceiveCents: number; toPayCents: number; expectedNetCents: number }[];
  consolidated: { status: 'not-defined'; reason: string };
}

export interface BpmBudgetType {
  context: BpmContextInfo;
  label: string;
  lines: Recurrence[];
  averageIncomeCents: number;
  averageChargeCents: number;
  averageNetCents: number;
  empty: boolean;
}

export interface BpmDue {
  context: BpmContextInfo;
  lines: RegisterLine[];
  /** Solde net des seules échéances des périodes ouvertes. */
  totalCents: number;
  /** Échéances restées sans règlement dans des périodes closes (hors solde net). */
  unrealizedCount?: number;
  unrealizedNetCents?: number;
}

export interface DirectiveItem {
  key: 'savings' | 'provisions' | 'cap' | 'available' | 'weekly';
  label: string;
  valueCents: number | null;
  computable: boolean;
  reason: string | null;
  assumptions: string[];
}

export interface SurplusProgress {
  targetCents: number;
  periods: number;
  startKey: string;
  perPeriodCents: number;
  cumulatedCents: number;
  closedPeriods: number;
  progressPct: number | null;
}

export interface BpmDirectives {
  context: BpmContextInfo;
  items: DirectiveItem[];
  surplus: SurplusProgress | null;
}

export interface ProjectionRow {
  date?: string;
  year: number;
  n: number;
  nominalCents: number;
  realCents: number;
  priceIndex: number;
  reservedCents: number;
}

export interface GoalCoverage {
  goalId: string;
  label: string;
  type: GoalType;
  typeLabel: string;
  consumes?: boolean;
  date: string;
  year?: number;
  targetTodayCents: number;
  nominalTargetCents: number | null;
  coveredCents: number | null;
  coveragePct: number | null;
  status: CoverageStatus;
  revised?: boolean;
}

export interface ProjectionHypotheses {
  basis?: 'savings-goal';
  horizonYears: number;
  ratePct: number | null;
  inflationPct: number;
  inflationSource: string;
  contributionCents: number | null;
  contributionSource: string;
  cadence: Exclude<Cadence, 'once'>;
  perYear: number;
  startCents: number | null;
  startDate?: string;
  startPeriodKey?: string | null;
  /** ID_CYCLE du cycle d'où part la projection (celui qui suit le dernier cycle clos) : « Point de départ du cycle <ID> ». */
  startIdCycle?: string | null;
  stockReason: string | null;
  extraCents?: number;
  /** Apport proposé : l'apport retenu plus le supplément essayé (calculé par le serveur). */
  proposedContributionCents?: number;
}

export interface BpmProjection {
  context: BpmContextInfo;
  hypotheses: ProjectionHypotheses;
  status: 'estimate' | 'unknown' | 'missing-hypothesis';
  reason?: string;
  label?: string;
  realReturnPct?: number;
  annualContributionCents?: number;
  rows: ProjectionRow[];
  goals: GoalCoverage[];
  /** Cibles en euros actuels : somme des montants visés par les objectifs datés (registre : patrimoine.ciblesDesObjectifs). */
  goalsTargetTodayCents?: number;
  keyFigures?: { nominalAtHorizonCents: number; realAtHorizonCents: number; realReturnPct: number; erosionWithoutReturnCents: number };
  baseline?: { rows: ProjectionRow[]; keyFigures: BpmProjection['keyFigures'] };
  difference?: { year: number; nominalCents: number; realCents: number }[];
  comparison?: { label: string; reason?: string; contributionCents?: number; closures?: number; rows?: ProjectionRow[]; keyFigures?: BpmProjection['keyFigures'] };
}

export interface EntryPreview {
  context: BpmContextInfo;
  mutation: false;
  source?: 'cycle' | 'patrimoine';
  accountingDate?: string;
  before: { netCents: number | null; expectedCents: number | null; stockCents?: number | null; stockEstimateCents: number | null };
  after: { netCents: number | null; expectedCents: number | null; stockCents?: number | null; stockEstimateCents: number | null };
  note: string | null;
}

export interface Vision {
  horizonYears: number;
  annualReturnPct: number | null;
  inflationPct: number;
  inflationSource: string;
  contributionCents: number | null;
  contributionCadence: Exclude<Cadence, 'once'>;
  savingsTargetCents: number | null;
  surplus: { targetCents: number; periods: number; startKey: string } | null;
}

export interface LifeGoal {
  id: string;
  label: string;
  type: GoalType;
  typeLabel?: string;
  date: string;
  targetTodayCents: number;
  removed: boolean;
  revision: number;
}

/** Saisie de l'éditeur partagé (euros en nombre à la frontière ; l'API convertit en centimes). */
export interface EntryInput {
  /** Règlement financé atomiquement par le middleware Budget après décision explicite. */
  fund?: boolean;
  requestKey?: string;
  budgetId?: string;
  direction: Direction;
  label: string;
  amount: number;
  costCenterRef: string;
  cadence: Cadence;
  date?: string;
  firstDate?: string;
  endDate?: string | null;
  status?: 'planned' | 'realized';
  realizedDate?: string;
  accountingDate?: string;
  fundingSource?: 'cycle' | 'patrimoine';
  realizedAmount?: number;
  note?: string | null;
  taskId?: string | null;
}

export interface SetupProfile {
  user: { id: string; label: string; userType: string; userTypeLabel?: string };
  /** Des périodes closes figent l'ancrage et la date de début du cycle [P]. */
  cycleState?: { closedPeriods: number; frozen: boolean };
  principal: {
    budgetId: string;
    coreProjectId: string;
    project: { id: string; title: string; description: string };
    patrimoine: { id: string; openingStockCents: number | null; openingDate: string | null; objectiveCents: number | null; revision: number };
    cycle: { id: string; anchorDay: number | null; startDate: string | null; state: 'active' | 'to_configure'; revision: number };
    vision: Vision;
    revision: number;
  };
  budgetType: BpmBudgetType;
  suggestions: { direction: Direction; label: string; costCenterRef: string; amount: null; cadence: Cadence }[];
  goals: LifeGoal[];
  goalTypes: { key: GoalType; label: string; consumes: boolean }[];
  centers: { ref: string; label: string; direction: Direction; standard: boolean }[];
  note: string;
}

export interface SetupInput {
  requestKey: string;
  mode: 'principal' | 'branch';
  project?: { name?: string; description?: string };
  tasks?: { title: string; description?: string; plannedHours?: number | null }[];
  customCenters?: { tempRef: string; label: string; direction: Direction }[];
  entries?: (Partial<EntryInput> & { recurrenceId?: string })[];
  caps?: Record<string, number | null>;
  patrimoine?: { openingStock?: number | null; openingDate?: string | null; objective?: number | null };
  cycle?: { anchorDay: number | null; startDate?: string | null };
  vision?: Partial<{ horizonYears: number; annualReturnPct: number | null; inflationPct: number; inflationSource: string; contribution: number | null; contributionCadence: string; savingsTarget: number | null; surplus: { target: number; periods: number; startKey: string } | null }>;
  goals?: { goalId?: string; label: string; type: GoalType; date: string; targetToday: number }[];
}

export interface SetupResult {
  replayed: boolean;
  mode: 'principal' | 'branch';
  bpmCompositionId: string;
  created: string[];
  updated: string[];
  budgetId?: string;
  coreProjectId?: string;
  taskIds?: string[];
}
