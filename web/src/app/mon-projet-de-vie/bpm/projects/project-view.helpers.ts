import { listeDuSite } from '../../../core/listes';
import { COLUMNS, type TaskStatus } from '../../../core/models';
import type { BpmTaskCard, ReturnCadence } from '../../../platform/connexion';
import { normalizeSearch } from '../../../projects/workspace-parts';

export type ProjectTaskAttention = 'all' | 'active' | 'blocked' | 'late' | 'funding' | 'release' | 'done';

const CADENCES = listeDuSite<ReturnCadence>('recurrences.cadence');

/** Cadences d'un retour au budget de vie : libellés de la liste système des cadences. */
export const RETURN_CADENCES: { readonly id: ReturnCadence; readonly label: string }[] = (
  ['once', 'weekly', 'monthly', 'yearly'] as const
).map((id) => ({
  id,
  get label() { return CADENCES[id] ?? id; },
}));

export function isProjectTaskLate(t: BpmTaskCard, referenceDate: string): boolean {
  return t.task.status !== 'done' && !!t.task.dueDate && t.task.dueDate < referenceDate;
}

export function matchesProjectTaskAttention(
  t: BpmTaskCard,
  mode: string,
  referenceDate: string,
): boolean {
  if (mode === 'active') return t.task.status !== 'done';
  if (mode === 'blocked') return t.task.status === 'blocked';
  if (mode === 'late') return isProjectTaskLate(t, referenceDate);
  if (mode === 'funding') {
    return !!t.budget?.over || ['pending', 'awaiting-life'].includes(t.budget?.request?.status ?? '');
  }
  if (mode === 'release') return t.task.status === 'done' && (t.budget?.unusedCents ?? 0) > 0;
  if (mode === 'done') return t.task.status === 'done';
  return true;
}

export function filterProjectTasks(
  tasks: readonly BpmTaskCard[],
  rawQuery: string,
  attention: string,
  referenceDate: string,
): BpmTaskCard[] {
  const q = normalizeSearch(rawQuery.trim());
  return tasks.filter(
    (t) =>
      (!q || normalizeSearch(`${t.task.title} ${t.task.description} ${t.task.id}`).includes(q)) &&
      matchesProjectTaskAttention(t, attention, referenceDate),
  );
}

export function groupProjectTasksByColumn(tasks: readonly BpmTaskCard[]): Record<TaskStatus, BpmTaskCard[]> {
  return Object.fromEntries(
    COLUMNS.map((c) => [c.id, tasks.filter((t) => t.task.status === c.id)]),
  ) as Record<TaskStatus, BpmTaskCard[]>;
}

export function projectTaskProgressPct(doneCount: number, totalCount: number): number {
  return totalCount ? Math.round((100 * doneCount) / totalCount) : 0;
}

export function projectTaskTimeWidth(t: BpmTaskCard): number | null {
  const p = t.budget?.timeConsumptionPercent;
  return p === null || p === undefined ? null : Math.min(100, Math.max(0, p));
}
