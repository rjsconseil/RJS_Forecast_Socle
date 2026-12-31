// Lectures BPM par projet ou par tâche. Les montants proviennent du middleware Budget.
import {
  CADENCE_LABEL,
  abandonPlan,
  abandonPreview,
  allocationDateOf,
  inRegime,
  isAbandoned,
  isValidatedMove,
  openRequest,
  overrunsOf,
  overrunView,
  requestsOf,
  requestView,
  taskFunding,
  addDays,
  operationAccountingDateOf,
  operationRealizedDateOf,
  today } from '../budget/api.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import { objectsWith, tous } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import {
  accorde, enAttente, facturable,
  cycleOf, projectBudget, LIFE_BUDGET_KEYS, lifeProjectBudget, cycleChecks, lifeChecks, lifeFunding,
} from './project-figures.mjs';

export function createProjectReads(socle, h) {
  const { om } = socle;
  const core = () => socle.modules.core;
  const budgetModule = () => socle.modules.budget;

  function contextOf(state, userId, comp) {
    const user = om.get(state, 'user', userId);
    const cs = h.cycleState(state, cycleOf(state, comp.id));
    return {
      user: { id: user.id, label: user.label, userType: user.userType },
      lifeBudget: { budgetId: comp.budgetId, name: 'Budget du projet de vie', coreProjectId: comp.coreProjectId },
      period: cs ? { key: cs.current.key, label: cs.current.label, start: cs.current.start, end: cs.current.end } : null,
      cycleState: cs ? 'active' : 'to_configure',
      calculationDate: today(),
      revision: state.revision,
      unit: 'centimes (EUR)',
    };
  }

  /** Projets du budget de vie : le projet de vie (racine) et ses projets standards, seulement ceux du user. */
  function budgetedProjects(state, comp) {
    const standards = om
      .list(state, 'budget', (b) => PREDICATS_ETATS.estBudgetDeProjet(b.role) && b.parentBudgetId === comp.budgetId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return { standards, projectIds: new Set([comp.coreProjectId, ...standards.map((b) => b.coreProjectId)]) };
  }

  function lifeSummary(state, comp, standards, now) {
    const figs = standards.map((b) => projectBudget(state, b, now));
    const overruns = standards.flatMap((b) => overrunsOf(state, b.id));
    const billable = overruns.filter((x) => facturable(x, now));
    // Sommes des projets de la vie : calculées par la base (15-projets-finances.sql, lecture `vieSynthese`).
    const t = socle.lecture(state, 'vieSynthese').get(comp.budgetId) ?? null;
    return {
      budgetId: comp.budgetId,
      projectCount: standards.length,
      fundedCount: figs.filter((f) => f.regime).length,
      allocatedCents: t?.allocatedCents ?? 0,
      paidCents: t?.paidCents ?? 0,
      approvedOverrunCents: t?.approvedOverrunCents ?? 0,
      sharesCents: t?.sharesCents ?? 0,
      availableCents: t?.availableCents ?? 0,
      remainingCents: t?.remainingCents ?? 0,
      periodPaidCents: t ? t.periodPaidCents : null,
      taskRequests: standards.flatMap((b) => requestsOf(state, b.id).filter(openRequest).map((x) => requestView(state, x))),
      deficitCount: figs.filter((f) => f.deficit).length,
      pendingRequests: overruns.filter((x) => enAttente(x.status)).map((x) => overrunView(state, x)),
      billable: billable.map((x) => overrunView(state, x)),
      billableCents: t?.billableCents ?? 0,
      nextBillingDate: overruns.filter((x) => accorde(x.status) && x.billingDate > now).map((x) => x.billingDate).sort()[0] ?? null,
    };
  }

  /** Chiffres du budget de vie dans l'interface d'un projet (variante non standard), sur le cycle en cours. */
  function lifeFigures(state, comp, standards, now) {
    const cs = h.cycleState(state, cycleOf(state, comp.id));
    const { figures } = h.figuresFor(state, comp.userId, LIFE_BUDGET_KEYS, {});
    const children = standards.map((b) => projectBudget(state, b, now));
    const overruns = standards.flatMap((b) => overrunsOf(state, b.id));
    const synthese = socle.lecture(state, 'vieSynthese').get(comp.budgetId) ?? null;
    const fig = lifeProjectBudget(state, comp, { figures, period: cs?.current ?? null, children, overruns, synthese, funding: lifeFunding(state, children, cs, { lecture: socle.lecture, vie: comp.budgetId }), now });
    return { fig, cs, synthese };
  }

  const projectCard = (state, projectId, role, fig) => ({ ...core().projectSummary(state, projectId), role, budget: fig });

  /** Tableau des projets BPM : projet de vie et projets standards du user, avec leur budget. */
  function overview(ctx) {
    const state = socle.stateOf(ctx);
    const { userId, comp } = h.requireComposition(state, ctx);
    const now = today();
    const { standards, projectIds } = budgetedProjects(state, comp);
    const roots = new Set([...tous(state.budgets).map((b) => b.coreProjectId), ...tous(state.patrimoines).map((p) => p.coreProjectId)]);
    return {
      context: contextOf(state, userId, comp),
      lifeProject: projectCard(state, comp.coreProjectId, ETATS.roleBudget.life, lifeFigures(state, comp, standards, now).fig),
      life: lifeSummary(state, comp, standards, now),
      projects: standards.map((b) => projectCard(state, b.coreProjectId, ETATS.roleBudget.standard, projectBudget(state, b, now))),
      // Projets du noyau que le budget de vie peut financer : ni racine d'un Budget ou d'un Patrimoine, ni déjà budgétés.
      candidates: om
        .list(state, 'coreProject', (p) => p.userId === userId && !roots.has(p.id) && !projectIds.has(p.id))
        .sort((a, b) => a.title.localeCompare(b.title, 'fr'))
        .map((p) => ({ projectId: p.id, title: p.title, taskCount: objectsWith(state.tasks, 'projectId', p.id).length })),
    };
  }

  /** Vue d'une tâche pour BPM : vue du noyau, projet, part, engagé, réglé et retour. */
  function taskCard(state, t, figsByProject) {
    const view = core().readTask({ userId: t.userId }, t.id);
    const fig = t.projectId ? figsByProject.byProject.get(t.projectId) : null;
    const f = fig ? taskFunding(state, fig, t.id) : null;
    const ret = fig?.returns[t.id] ?? null;
    return {
      ...view,
      projectRole: fig ? ETATS.roleBudget.standard : t.projectId && figsByProject.lifeRoot === t.projectId ? ETATS.roleBudget.life : null,
      budgetId: fig?.budgetId ?? null,
      budget: fig
        ? {
            ...f,
            return: ret ? { ...ret, cadenceLabel: CADENCE_LABEL[ret.cadence] } : null,
            request: requestsOf(state, fig.budgetId).filter((x) => x.requesterId === t.id && openRequest(x)).map((x) => requestView(state, x))[0] ?? null,
          }
        : null,
    };
  }

  function figuresByProject(state, standards, comp, now) {
    const m = new Map(standards.map((b) => [b.coreProjectId, projectBudget(state, b, now)]));
    return { byProject: m, lifeRoot: comp.coreProjectId };
  }

  /** Tâches des projets du budget de vie, et tâches du noyau qu'on peut y rattacher. */
  function tasksOverview(ctx) {
    const state = socle.stateOf(ctx);
    const { userId, comp } = h.requireComposition(state, ctx);
    const now = today();
    const { standards, projectIds } = budgetedProjects(state, comp);
    const figs = figuresByProject(state, standards, comp, now);
    const mine = om.list(state, 'task', (t) => t.userId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return {
      context: contextOf(state, userId, comp),
      projects: [
        { projectId: comp.coreProjectId, title: om.get(state, 'coreProject', comp.coreProjectId)?.title ?? 'Projet de vie', role: ETATS.roleBudget.life, budgetId: comp.budgetId },
        ...standards.map((b) => ({ projectId: b.coreProjectId, title: om.get(state, 'coreProject', b.coreProjectId)?.title ?? b.name, role: ETATS.roleBudget.standard, budgetId: b.id })),
      ],
      tasks: mine.filter((t) => projectIds.has(t.projectId)).map((t) => taskCard(state, t, figs)),
      attachable: mine.filter((t) => !projectIds.has(t.projectId)).map((t) => taskCard(state, t, figs)),
    };
  }

  /** Fiche BPM d'un projet : projet du noyau, budget, tâches, charges, dépassements et contrôles de fin de cycle. */
  function projectDetail(ctx, coreProjectId) {
    const state = socle.stateOf(ctx);
    const { userId, comp } = h.requireComposition(state, ctx);
    const now = today();
    om.owned(state, 'coreProject', coreProjectId, userId);
    const { standards, projectIds } = budgetedProjects(state, comp);
    if (!projectIds.has(coreProjectId)) fail('NOT_FOUND', 'Ce projet n’appartient pas à votre budget de vie : budgétez-le d’abord depuis Projets.', { coreProjectId });
    const figs = figuresByProject(state, standards, comp, now);
    const b = standards.find((x) => x.coreProjectId === coreProjectId) ?? null;
    // Même interface pour les deux variantes : `budget.kind` dit si le projet est standard ou le projet de vie (non standard).
    const lf = b ? null : lifeFigures(state, comp, standards, now);
    const fig = b ? figs.byProject.get(coreProjectId) : lf.fig;
    const tasks = om.list(state, 'task', (t) => t.projectId === coreProjectId).sort((a, c) => a.createdAt.localeCompare(c.createdAt));
    const out = {
      context: contextOf(state, userId, comp),
      role: b ? ETATS.roleBudget.standard : ETATS.roleBudget.life,
      project: core().projectSummary(state, coreProjectId),
      budget: b && socle.modules.financement.etalementActif(state) ? { ...fig, etalementActif: true } : fig,
      tasks: tasks.map((t) => taskCard(state, t, figs)),
      attachable: om
        .list(state, 'task', (t) => t.userId === userId && !projectIds.has(t.projectId))
        .sort((a, c) => a.createdAt.localeCompare(c.createdAt))
        .map((t) => taskCard(state, t, figs)),
      // Projet de vie : il porte les dépassements et les demandes de tous ses projets fils, qu'il décide.
      overruns: (b ? overrunsOf(state, b.id) : standards.flatMap((x) => overrunsOf(state, x.id))).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).map((x) => overrunView(state, x)),
      checks: b ? cycleChecks(state, b, fig) : lifeChecks(state, fig, { toCloseCount: lf.cs ? lf.cs.current.index - lf.cs.firstOpen.index : 0, billableCents: lf.synthese?.billableCents ?? 0, now }),
      requests: (b ? requestsOf(state, b.id) : standards.flatMap((x) => requestsOf(state, x.id))).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).map((x) => requestView(state, x)),
      charges: [],
      // Ce qu'un abandon changerait, présenté avant confirmation ; null pour le projet de vie ou un projet déjà abandonné.
      abandon: b && !isAbandoned(b, state) ? abandonPreview(abandonPlan(state, b, now)) : null,
      life: null,
    };
    if (b) {
      const lines = budgetModule().budgetLines(state, [b.id], { from: addDays(now, -365), to: addDays(now, 365), by: 'planned' });
      const allocDate = allocationDateOf(state, b);
      const bInRegime = inRegime(b, state);
      // Les remboursements reçus figurent avec les dépenses de leur tâche : ils s'en déduisent (`refund`).
      out.charges = lines
        .filter((l) => l.direction === ETATS.sens.charge || (l.direction === ETATS.sens.income && l.kind === 'operation'))
        .map((l) => {
          const v = budgetModule().lineView(state, l);
          const validated = l.operationId ? isValidatedMove(om.get(state, 'operation', l.operationId), b, state) : false;
          return { ...v, refund: l.direction === ETATS.sens.income, validated, beforeAllocation: l.settled && !validated && bInRegime && allocDate != null && (operationAccountingDateOf(l) ?? operationRealizedDateOf(l)) < allocDate };
        });
    } else {
      // Charges propres du budget de vie sur le cycle en cours (les projets fils gardent les leurs).
      const p = lf.cs?.current;
      if (p) out.charges = budgetModule().budgetLines(state, [comp.budgetId], { from: p.start, to: p.end, by: 'planned' }).filter((l) => l.direction === ETATS.sens.charge).map((l) => ({ ...budgetModule().lineView(state, l), validated: l.settled, beforeAllocation: false }));
      out.life = {
        ...lifeSummary(state, comp, standards, now),
        projects: standards.map((x) => ({ projectId: x.coreProjectId, title: om.get(state, 'coreProject', x.coreProjectId)?.title ?? x.name, budget: figs.byProject.get(x.coreProjectId) })),
      };
    }
    return out;
  }

  return { overview, tasksOverview, projectDetail };
}
