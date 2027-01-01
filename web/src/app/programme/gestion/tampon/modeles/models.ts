import type { CapLevelThresholds, CenterCapRow, RegisterCaps } from './caps.models';
// Contrats de lecture de Mon projet de vie (`/api/mon-projet-de-vie/*`). Tous les montants `…Cents` sont des centimes entiers ;
// `null` est une valeur inconnue, jamais zéro. Chaque lecture porte son contexte commun.
import { Period } from '../../../../core/models';
import { listeDuSite } from '../../../../core/listes';

export type Direction = 'income' | 'charge';
export type Cadence = 'once' | 'weekly' | 'monthly' | 'yearly';
export type LineStatus = 'settled' | 'due' | 'late' | 'pending' | 'unrealized';
/** État d'une charge spéciale de projet (budget attribué, dépassement) : présentée, jamais totalisée. */
export type RegisterLineStatus = LineStatus | 'project';
export type RegisterScope = 'principal' | 'consolidated' | 'life-with-projects';
export type GoalType = 'etudes' | 'retraite' | 'achat' | 'securite' | 'transmission' | 'autre';
export type CoverageStatus = 'funded' | 'partial' | 'unfunded' | 'outOfHorizon' | 'unknown';

export interface BpmBudgetRef {
  id: string;
  name: string;
  role: 'life' | 'standard';
  coreProjectId: string;
  fundingSource?: 'cycle' | 'patrimoine';
  capsCents: Record<string, number>;
  revision: number;
}

export interface BpmContextInfo {
  user: { id: string; label: string; userType: string };
  scope: RegisterScope | 'budget';
  scopeLabel: string;
  budgets: BpmBudgetRef[];
  period: (Period & { index?: number; endExclusive: string }) | null;
  /** Bornes de navigation : première période du cycle et période courante (seules lisibles). */
  periods?: { firstKey: string; currentKey: string } | null;
  cycleAnchorDay?: number | null;
  calculationDate: string;
  revision: number;
  unit: string;
}

export interface SummaryFigure {
  key: string;
  label: string;
  unit: 'EUR' | '%';
  value: number | null;
  valueCents: number | null;
  status: 'ok' | 'unavailable';
  unavailableReason: string | null;
  recorded: boolean;
  formula: string;
}

export interface BpmSummary {
  context: BpmContextInfo;
  figures: Record<string, SummaryFigure>;
  /** `unit` : EUR ou % ; pour les montants, aussi en centimes (`recordedCents`, `recomputedCents`). */
  comparison: { key: string; label: string; recorded: number | null; recomputed: number | null; currentFormula: string; unit?: string | null; recordedCents?: number | null; recomputedCents?: number | null }[];
  closed: boolean;
}

export interface RegisterLine {
  displayAmountCents?: number;
  id: string;
  kind: 'operation' | 'occurrence' | 'projectAllocation' | 'projectOverrun';
  operationId: string | null;
  recurrenceId: string | null;
  occurrenceDate: string | null;
  occurrenceKey: string | null;
  budgetId: string;
  budgetName: string | null;
  budgetRole: 'life' | 'standard' | null;
  direction: Direction;
  label: string;
  plannedDate: string;
  plannedCents: number;
  realizedDate: string | null;
  accountingDate?: string | null;
  fundingSource?: 'cycle' | 'patrimoine' | null;
  realizedCents: number | null;
  differenceCents: number | null;
  settled: boolean;
  status: RegisterLineStatus;
  statusLabel: string;
  /** Charge spéciale d'un projet de la vie (budget attribué, dépassement) : hors totaux. */
  special?: boolean;
  /** Dépense pas encore payée d'un projet sans enveloppe : listée, hors totaux. */
  awaitingEnvelope?: boolean;
  /** Charge d'un projet de la vie validée comme réglée : comptée dans le budget de vie. */
  projectCharge?: boolean;
  projectPosting?: 'validated' | 'historical' | 'planned';
  /** Nature d'une charge (paramètre `bpm.chargesIndispensables`) ; null pour une entrée. */
  nature?: ChargeNature | null;
  famille?: BudgetFamille;
  project?: { budgetId: string; coreProjectId: string; name: string };
  costCenterRef: string;
  costCenterLabel: string | null;
  centerKnown: boolean;
  cadence: Cadence;
  cadenceLabel: string;
  firstDate: string | null;
  endDate: string | null;
  note: string | null;
  taskId: string | null;
  taskTitle: string | null;
  revision: number | null;
  /** Échéance non validée dans un cycle clôturé : sa marque d'origine (date prévue, cycle) ; elle se revoit ici. */
  carriedFrom?: { lineId: string; date: string; periodKey: string | null; toPeriodKey?: string };
}

export interface RegisterQuery {
  dateBasis?: 'planned' | 'realized';
  period?: string;
  from?: string;
  to?: string;
  q?: string;
  direction?: Direction | '';
  status?: LineStatus | '';
  center?: string;
  taskId?: string;
  budgetId?: string;
  scope?: RegisterScope;
  nature?: ChargeNature | '';
  /** Case du budget (revenus récurrents ou ponctuels, dépenses récurrentes ou non, essentielles ou non). */
  famille?: BudgetFamille | '';
  groupBy?: 'center' | 'project' | 'nature' | 'famille' | 'date' | 'none';
}

/** Nature des charges du projet de vie [P] : indispensables, courantes (vie de tous les jours), projets de la vie. */
export type ChargeNature = 'indispensable' | 'courante' | 'projet';
export const CHARGE_NATURE_LABEL = listeDuSite<ChargeNature>('charges.nature');

/** Case du budget [P] : chaque élément du budget dans une case, et une seule. */
export type BudgetFamille = 'revenu.recurrent' | 'revenu.ponctuel' | 'depense.recurrente.essentielle' | 'depense.recurrente.non-essentielle' | 'depense.ponctuelle.essentielle' | 'depense.ponctuelle.non-essentielle';

export interface BpmRegister {
  dateBasis?: 'planned' | 'realized';
  context: BpmContextInfo;
  window: { from: string; to: string; kind: 'period' | 'custom' };
  selection: string;
  filters: Record<string, string | null>;
  totals: {
    followsFilters: true; paidCents: number; toPayCents: number; unrealizedCents: number; plannedCents: number; awaitingEnvelopeCents?: number; lineCount: number; unfilteredCount: number;
    /** Vue « Tout » : entrées et charges séparées, net signé (entrées − charges). */
    byDirection?: Record<Direction, { settledCents: number; openCents: number; plannedCents: number; lineCount: number }>;
    netSettledCents?: number;
    netPlannedCents?: number;
  };
  groups: { key: string; label: string; plannedCents: number; paidCents: number; toPayCents: number; specialCents?: number; awaitingEnvelopeCents?: number; unrealizedCents: number; lineIds: string[] }[];
  /** État des plafonds de la période (budget du projet de vie, période du cycle) ; null sinon. */
  caps?: RegisterCaps | null;
  lines: RegisterLine[];
  /** Paiements de la période imputés à un autre cycle, hors totaux. */
  paymentTrace?: RegisterLine[];
  announcementTrace?: RegisterLine[];
}

export interface Recurrence {
  id: string;
  budgetId: string;
  budgetName: string | null;
  direction: Direction;
  directionLabel: string;
  label: string;
  amountCents: number;
  amount: number;
  cadence: Exclude<Cadence, 'once'>;
  plannedFundingSource?: 'cycle' | 'patrimoine' | null;
  cadenceLabel: string;
  firstDate: string;
  endDate: string | null;
  note: string | null;
  taskId: string | null;
  costCenterRef: string;
  costCenterLabel: string | null;
  settlementIds: string[];
  revision: number;
  monthlyAverageCents?: number;
  /** Budget type : échéances déjà réglées qui comptent dans le cycle en cours (à corriger avec la ligne, sur demande). */
  settledInCycle?: SettledInCycle[];
}

export interface SettledInCycle { operationId: string; label: string; occurrenceDate: string; realizedDate: string; realizedCents: number }

export interface LineDetail {
  context: BpmContextInfo;
  line: RegisterLine;
  definition: Recurrence | null;
  settlements: { operationId: string; occurrenceDate: string | null; plannedCents: number; realizedCents: number; realizedDate: string; outsidePeriod: boolean }[];
  /** Échéances écartées de la définition, rétablissables. */
  skipped?: { operationId: string; occurrenceDate: string; plannedCents: number; reason: string | null; revision: number }[];
  ids: { lineId: string; operationId: string | null; recurrenceId: string | null; budgetId: string; taskId: string | null };
  /** Projet de la vie qui porte l'échéance ; null pour le budget de vie. */
  project?: {
    budgetId: string;
    coreProjectId: string;
    name: string;
    funded: boolean;
    fundingSource?: 'cycle' | 'patrimoine';
    taskFundingRequired?: boolean;
    allocationDate: string | null;
    taskTitle: string | null;
    inclusion?: 'included' | 'before-allocation' | 'unfunded' | 'pending' | 'income';
    envelopeRemainingCents?: number | null;
    envelopeAvailableCents?: number | null;
    taskShareCents?: number | null;
    taskRemainingCents?: number | null;
  } | null;
  timing?: { accountingPeriod?: LinePeriod | null; plannedPeriod: LinePeriod | null; realizedPeriod: LinePeriod | null };
  actions: { canSettle: boolean; canCancelSettlement: boolean; canEdit: boolean; settlementPolicy: string; editReason?: string | null; canCancelEntry?: boolean; canSkipOccurrence?: boolean; canDeleteDefinition?: boolean };
}

export interface LinePeriod {
  key: string;
  label: string;
  start: string;
  end: string;
  status: 'closed' | 'ended' | 'current' | 'future';
}

export interface CenterRow {
  ref: string;
  key: string;
  label: string;
  standard: boolean;
  paidCents: number;
  remainingCents: number;
  capCents: number | null;
  marginCents: number | null;
  sharePct: number | null;
}

export interface BpmCenters {
  context: BpmContextInfo;
  direction: Direction;
  basis: { kind: 'received' | 'spent'; label: string; baseCents: number; receivedCents: number; spentCents: number; restCents: number | null; restSharePct: number | null };
  rows: CenterRow[];
}

export interface BpmCenterBranch {
  budgetId: string;
  name: string;
  role: 'life' | 'standard';
  coreProjectId: string | null;
  lineCount: number;
}

export interface BpmCenterDetail {
  context: BpmContextInfo;
  center: CenterRow & { direction: Direction; directionLabel: string };
  basis: BpmCenters['basis'];
  lines: RegisterLine[];
  /** Paiements par date réelle ; échéances ouvertes/non réalisées par date prévue. */
  settledLines: RegisterLine[];
  pendingLines: RegisterLine[];
  unrealizedLines: RegisterLine[];
  selection: string;
  totals: BpmRegister['totals'];
  /** Branches (budget de vie et projets rattachés) présentes sur ce poste dans la période lue. */
  branches?: BpmCenterBranch[];
  /** Plafond du poste sur la période (charges seulement). */
  cap: CenterCapRow | null;
  /** Seuils des niveaux de consommation (Budget). */
  levels: CapLevelThresholds;
  lifeBudget: { budgetId: string; revision: number };
}
