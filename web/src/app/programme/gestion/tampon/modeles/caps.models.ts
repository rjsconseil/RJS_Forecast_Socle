// Plafonds de dépenses (GET /api/mon-projet-de-vie/spending-caps) : un plafond facultatif par poste de dépenses (centre de coût),
// posé sur le budget de vie, jamais bloquant. Montants en centimes ; engagé = réglé dans la période + reste à payer.
import { BpmContextInfo } from './models';

/**
 * Niveau de consommation d'un plafond, rendu par le middleware Budget (seule source des seuils) : none (sans plafond),
 * low, mid, high, near (« proche du plafond », 100 % compris) ou over (dépassé). Il donne la couleur des jauges.
 */
export type CapLevel = 'none' | 'low' | 'mid' | 'high' | 'near' | 'over';
/** Seuils des niveaux, en % du plafond consommé (Budget) ; au-delà de 100 %, le plafond est dépassé. */
export interface CapLevelThresholds {
  mid: number;
  high: number;
  near: number;
}

/** Mesure d'un poste sur la période. */
export interface CapMeasure {
  paidCents: number;
  toPayCents: number;
  engagedCents: number;
  capCents: number | null;
  marginCents: number | null;
  usedPct: number | null;
  over: boolean;
  /** Dépassement constaté : charges payées au-delà du plafond du cycle (0 sans plafond ni dépassement). */
  paidOverCents?: number;
  /** Proche du plafond : règle du middleware Budget, seule source du seuil (audit ARCH-10). */
  near: boolean;
  level: CapLevel;
  lineCount: number;
}

export interface CenterCapRow extends CapMeasure {
  ref: string;
  label: string;
  standard: boolean;
}

/** Plafond de poste dépassé. */
export interface CapAlert {
  level: 'center';
  ref: string;
  id: string | null;
  label: string;
  capCents: number;
  engagedCents: number;
  overCents: number;
}

/** Résumé d'un plafond joint au registre : plafond, engagé, marge, consommation, dépassement. */
export type CapBrief = Pick<CapMeasure, 'capCents' | 'engagedCents' | 'marginCents' | 'usedPct' | 'over' | 'near' | 'level'> & { paidCents?: number; paidOverCents?: number };

export interface RegisterCaps {
  centers: Record<string, CapBrief>;
  overCount: number;
  levels: CapLevelThresholds;
}

export interface SpendingCaps {
  capCents: number;
  engagedCents: number;
  context: BpmContextInfo;
  lifeBudget: { budgetId: string; revision: number; capsCents: Record<string, number> };
  centers: CenterCapRow[];
  overCount: number;
  alerts: CapAlert[];
  levels: CapLevelThresholds;
  /** Totaux des postes plafonnés servis par le moteur (`bpm.plafondsTotal`, `bpm.plafondsEngage`). */
  figures?: Record<string, { value: number | null }>;
}

/** Aperçu sans écriture, sur la période de la dépense. */
export interface CapPreview {
  mutation: false;
  period: { key: string; label: string };
  before: { center: CenterCapRow | null };
  after: { center: CenterCapRow | null };
  alerts: CapAlert[];
  note: string | null;
}
