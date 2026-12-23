// Mouvements : lecture du registre reçu du serveur. Bilan affiché de chaque groupe, et raisons pour lesquelles une ligne
// demandée par un lien n'est pas dans la liste. Fonctions pures : le contrôleur (`expenses.controller.ts`) les appelle.
import { shortDate, tone } from '../../../core/format';
import { listeDuSite } from '../../../core/listes';
import { BpmRegister, CHARGE_NATURE_LABEL, Direction, LineStatus, RegisterLine, RegisterQuery } from '../../../platform/connexion';

export const STATUS_LABEL = listeDuSite<LineStatus>('echeances.statut');

type GroupFlowSummary = { plannedCents: number; settledCents: number | null; openCents: number };

/** Entrées, sorties et solde de chaque groupe, au prévu ou au réglé (`null` : un montant réglé manque). */
export function summarizeGroups(groups: BpmRegister['groups'], lines: ReadonlyMap<string, RegisterLine>, realized: boolean) {
  return new Map(groups.map(group => {
    const totals: Record<Direction, GroupFlowSummary> = {
      income: { plannedCents: 0, settledCents: 0, openCents: 0 },
      charge: { plannedCents: 0, settledCents: 0, openCents: 0 },
    };
    for (const id of group.lineIds) {
      const line = lines.get(id);
      if (!line || line.special || line.awaitingEnvelope) continue;
      const flow = totals[line.direction];
      flow.plannedCents += line.plannedCents;
      if (line.settled) {
        flow.settledCents = flow.settledCents === null || line.realizedCents === null
          ? null : flow.settledCents + line.realizedCents;
      }
      if (line.status === 'late' || line.status === 'due' || line.status === 'pending') flow.openCents += line.plannedCents;
    }
    const balanceCents = realized
      ? totals.income.settledCents === null || totals.charge.settledCents === null
        ? null : totals.income.settledCents - totals.charge.settledCents
      : totals.income.plannedCents - totals.charge.plannedCents;
    return [group.key, { ...totals, balanceCents, tone: tone(balanceCents) }] as const;
  }));
}

/** Raisons factuelles de l'absence d'une ligne, déduites des filtres actifs et de la ligne lue. */
export function absenceReasons(l: RegisterLine, r: BpmRegister, q: RegisterQuery): string[] {
  const out: string[] = [];
  const realized = q.dateBasis === 'realized';
  const selectedDate = realized
    ? (r.context.scope === 'principal' ? l.accountingDate ?? l.realizedDate : l.realizedDate)
    : l.plannedDate;
  if (!selectedDate) out.push('aucun règlement n’est enregistré : passez en lecture par dates prévues pour retrouver cette échéance ;');
  else if (selectedDate < r.window.from || selectedDate > r.window.to) out.push(`sa date ${realized ? 'réelle' : 'prévue'} est hors de la fenêtre lue (${shortDate(r.window.from)} – ${shortDate(r.window.to)}) ;`);
  if (q.direction && l.direction !== q.direction) out.push(`le sens affiché est « ${q.direction === 'income' ? 'Entrées' : 'Charges'} » ;`);
  if (q.status && l.status !== q.status) out.push(`le filtre d'état est « ${STATUS_LABEL[q.status as LineStatus]} » ;`);
  if (q.nature && l.nature !== q.nature) out.push(l.nature ? `sa nature est « ${CHARGE_NATURE_LABEL[l.nature]} », le filtre lit « ${CHARGE_NATURE_LABEL[q.nature]} » ;` : 'le filtre de nature ne retient que des charges ;');
  if (q.center && (q.center === '__none__' ? l.centerKnown : l.costCenterRef !== q.center)) out.push('le filtre de centre l’exclut ;');
  if (q.taskId && l.taskId !== q.taskId) out.push('le filtre de tâche l’exclut ;');
  if (q.budgetId && l.budgetId !== q.budgetId) out.push('elle appartient à un autre budget que celui sélectionné ;');
  else if (r.context.scope === 'principal' && l.budgetRole !== 'life' && (l.projectPosting !== 'validated' || l.fundingSource !== 'cycle')) out.push('l’imputation de ce mouvement ne figure pas dans le résultat du cycle ;');
  if (q.q) out.push(`la recherche « ${q.q} » est active ;`);
  return out;
}
