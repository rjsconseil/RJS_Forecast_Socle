// Création, rattachement et financement des projets et tâches via les commandes de leurs modules.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { money, oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { PROJECT_KINDS } from '../financement/api.mjs';
import { isAbandoned, standardOfProject } from '../budget/api.mjs';
import { compositionOf, projectBudget, cycleChecks } from './project-figures.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

export function createProjectCommands(socle, projectDetail) {
  const { om } = socle;
  const core = () => socle.modules.core;
  const budgetModule = () => socle.modules.budget;
  const funding = () => socle.modules.budget.funding;

  /** Budget standard du user, enfant de son budget de vie. */
  function standardOf(state, userId, budgetId) {
    const b = om.owned(state, 'budget', budgetId, userId);
    const comp = compositionOf(state, userId);
    if (PREDICATS_ETATS.estBudgetDeVie(b.role) && b.id === comp?.budgetId) fail('FORBIDDEN_BY_RULE', 'Le budget de vie est non standard : ses ressources sont les entrées du cycle et il finance ses projets fils ; il ne reçoit ni enveloppe, ni part de tâche, ni dépassement.', { field: 'budgetId', budgetId, kind: 'life' });
    if (!PREDICATS_ETATS.estBudgetDeProjet(b.role) || b.parentBudgetId !== comp?.budgetId) fail('INCOMPATIBLE_REFERENCE', 'Ce Budget n’est pas un projet standard de votre budget de vie.', { field: 'budgetId', budgetId });
    return b;
  }

  // ---------- commandes ----------

  /** Un projet BPM est toujours associé à son propre Budget standard ; le financement et les tâches peuvent suivre. */
  /** @param {{fundingSource?: string, taskCostMode?: string, hourlyRate?: number|string|null, essential?: boolean, amount?: number|string|null}} [input] */
  async function createProject(ctx, input = {}) {
    const r = await om.command('createBpmProject', ctx, input, (tx) => {
      const comp = compositionOf(tx.draft, tx.userId);
      if (!comp) fail('NOT_FOUND', 'Espace BPM à préparer avant de créer un projet.');
      const projectKind = input.projectKind === undefined ? ETATS.natureProjet.consumption : oneOf('projectKind', input.projectKind, PROJECT_KINDS);
      if (projectKind === ETATS.natureProjet.investment && !socle.modules.financement.modeInvestissementActif(tx.draft)) {
        fail('FORBIDDEN_BY_RULE', 'Le mode investissement sur les projets n’est pas activé pour cette application (réglage financement.modeInvestissementActif).', { field: 'projectKind', parameter: 'financement.modeInvestissementActif' });
      }
      const p = core().buildProject(tx, input, {
        envelope: {
          funderType: 'budget',
          funderId: comp.budgetId,
          fundingSource: input.fundingSource ?? ETATS.source.cycle,
          taskFundingRequired: true,
          taskCostMode: input.taskCostMode ?? ETATS.modeCoutTache.timeLeft,
          hourlyRate: input.hourlyRate,
          essential: input.essential ?? false,
          projectKind,
        },
      });
      // Taux horaire et calcul du budget des tâches, facultatifs dès la création (budget consommé = taux × heures).
      const hourlyRateCents = money('hourlyRate', input.hourlyRate, { nullable: true, positive: input.hourlyRate !== null && input.hourlyRate !== undefined && input.hourlyRate !== '' });
      const b = budgetModule().buildStandardBudget(tx, { coreProjectId: p.id, parentBudgetId: comp.budgetId, name: p.title, hourlyRateCents, taskCostMode: input.taskCostMode ?? null, essential: input.essential ?? false });
      // Les projets historiques restent lisibles ; les nouveaux parcours financent leurs dépenses par tâche.
      funding().startTaskFunding(tx, b, money('amount', input.amount, { nullable: true }), input.fundingSource ?? ETATS.source.cycle);
      return { coreProjectId: p.id, budgetId: b.id };
    }, { creation: true });
    return { ...r, detail: projectDetail(ctx, r.coreProjectId) };
  }

  /** La tâche peut être préparée seule ; le tronc principal n'est pas une destination du parcours BPM. */
  /** @param {{projectId?: string|null}} [input] */
  async function createTask(ctx, input = {}) {
    const r = await om.command('createBpmTask', ctx, input, (tx) => {
      const comp = compositionOf(tx.draft, tx.userId);
      if (!comp) fail('NOT_FOUND', 'Espace BPM à préparer.');
      const projectId = input.projectId || null;
      if (projectId) {
        const b = standardOfProject(tx.draft, projectId);
        if (!b) fail('INCOMPATIBLE_REFERENCE', 'Choisissez un projet de la vie, ou préparez la tâche sans projet.', { field: 'projectId' });
        if (isAbandoned(b, tx.draft)) fail('FORBIDDEN_BY_RULE', `Le projet « ${b.name} » est abandonné : reprenez-le avant d’y créer une tâche.`, { field: 'projectId', reason: 'abandoned' });
        standardOf(tx.draft, tx.userId, b.id);
      }
      return { taskId: core().buildTask(tx, { ...input, projectId }).id };
    }, { creation: true });
    return { ...r, ...core().readTask(ctx, r.taskId) };
  }

  /** Budgéter un projet du noyau : il devient un projet standard du budget de vie (le projet reste celui du noyau). */
  /** @param {{coreProjectId?: string, name?: string}} [input] */
  async function adoptProject(ctx, input = {}) {
    const r = await om.command(
      'adoptProject',
      ctx,
      input,
      (tx) => {
        const comp = compositionOf(tx.draft, tx.userId);
        if (!comp) fail('NOT_FOUND', 'Espace BPM à préparer avant de budgéter un projet.');
        const p = om.owned(tx.draft, 'coreProject', input.coreProjectId, tx.userId);
        if (p.id === comp.coreProjectId) fail('FORBIDDEN_BY_RULE', 'Le projet de vie est la racine du budget de vie : il ne devient pas un projet standard.', { field: 'coreProjectId' });
        if (om.by(tx.draft, 'patrimoine', 'coreProjectId', p.id).length) fail('FORBIDDEN_BY_RULE', 'Ce projet est la racine d’un Patrimoine.', { field: 'coreProjectId' });
        const name = text('name', input.name, { max: 200 }) || p.title;
        const b = budgetModule().buildStandardBudget(tx, { coreProjectId: p.id, parentBudgetId: comp.budgetId, name });
        return { budgetId: b.id, coreProjectId: p.id };
      },
      { creation: true },
    );
    return { ...r, detail: projectDetail(ctx, r.coreProjectId) };
  }

  // ---------- commandes du financement : exécutées par le middleware Budget, rendues avec la fiche du projet ----------

  const detailOf = (ctx, budgetId) => projectDetail(ctx, om.get(socle.stateOf(ctx), 'budget', budgetId).coreProjectId);

  async function requestTaskBudget(ctx, budgetId, taskId, input = {}) {
    return funding().requestTaskBudget(ctx, budgetId, taskId, input);
  }
  async function decideTaskBudget(ctx, id, input = {}) {
    const r = await funding().decideTaskBudget(ctx, id, input);
    return { ...r, detail: detailOf(ctx, r.request.budgetId) };
  }
  async function allocate(ctx, budgetId, input = {}) {
    await funding().allocate(ctx, budgetId, input);
    return detailOf(ctx, budgetId);
  }
  async function setTaskShare(ctx, budgetId, taskId, input = {}) {
    const r = await funding().setTaskShare(ctx, budgetId, taskId, input);
    return { ...detailOf(ctx, budgetId), overrunCents: r.overrunCents };
  }
  async function releaseTaskShare(ctx, budgetId, taskId, input = {}) {
    const r = await funding().releaseTaskShare(ctx, budgetId, taskId, input);
    return { ...detailOf(ctx, budgetId), released: { releasedCents: r.releasedCents, shareCents: r.shareCents, taskTitle: r.taskTitle } };
  }
  async function setTaskCost(ctx, budgetId, input = {}) {
    await funding().setTaskCost(ctx, budgetId, input);
    return detailOf(ctx, budgetId);
  }
  async function setTaskReturn(ctx, budgetId, taskId, input = {}) {
    const r = await funding().setTaskReturn(ctx, budgetId, taskId, input);
    return { ...detailOf(ctx, budgetId), effects: r.effects };
  }
  async function requestOverrun(ctx, budgetId, input = {}) {
    const r = await funding().requestOverrun(ctx, budgetId, input);
    return { ...r, detail: detailOf(ctx, budgetId) };
  }
  async function decideOverrun(ctx, id, input = {}) {
    const r = await funding().decideOverrun(ctx, id, input);
    return { ...r, detail: detailOf(ctx, r.overrun.budgetId) };
  }
  /** Abandon d'un projet de la vie : enveloppe ramenée au réglé, prévu annulé ; rendu avec la fiche à jour. */
  async function abandonProject(ctx, budgetId, input = {}) {
    const r = await funding().abandonProject(ctx, budgetId, input);
    return { abandonment: r.abandonment, detail: detailOf(ctx, budgetId) };
  }
  async function resumeProject(ctx, budgetId, input = {}) {
    await funding().resumeProject(ctx, budgetId, input);
    return { detail: detailOf(ctx, budgetId) };
  }
  /** Fin de cycle : facturation par le middleware, puis contrôles de fin de cycle de chaque projet concerné. */
  async function billOverruns(ctx, input = {}) {
    const r = await funding().billOverruns(ctx, input);
    const state = socle.stateOf(ctx);
    return {
      ...(r.replayed !== undefined ? { replayed: r.replayed } : {}),
      projects: r.budgetIds.map((id) => {
        const b = om.get(state, 'budget', id);
        const fig = projectBudget(state, b);
        return { budgetId: id, name: b.name, coreProjectId: b.coreProjectId, allocationCents: fig.allocationCents, billedOverrunCents: fig.billedOverrunCents, checks: cycleChecks(state, b, fig) };
      }),
    };
  }

  return { createProject, createTask, requestTaskBudget, decideTaskBudget, adoptProject, allocate, setTaskShare, releaseTaskShare, setTaskCost, setTaskReturn, requestOverrun, decideOverrun, billOverruns, abandonProject, resumeProject };
}
