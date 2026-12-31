// BPM — l'ensemble principal d'un user : vision et objectifs, préparation et profil de départ, tableau de bord, cycle
// (périodes, configuration, clôture comptable), projets de la vie de l'ensemble.
import { closuresOf, cycleFields, periodContaining } from '../budget/api.mjs';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { date, entierBorne, expectedRevisionOf, nombreDAdresse, oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { euros } from './format.mjs';
import { CADENCES } from '../budget/api.mjs';
import { compositionOf, cycleOf } from './composition.mjs';
import { GOAL_TYPES, openingStockCentsOf } from '../patrimoine/api.mjs';
import { today } from '../budget/api.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { preparationOf, cycleState as cycleStateCalcule, metricContext, closingContract } from './cycle-state.mjs';

const cycleView = (cycle, comp) => {
  if (!cycle) return null;
  const { budgetId: _budgetId, ...rest } = cycle;
  return { ...rest, bpmCompositionId: comp.id };
};

/** Commandes et lectures de l'ensemble principal ; `kit` : la portée de BPM et ses services assemblés (index.mjs). */
export function principalCommands(socle, kit) {
  // État du cycle : identifiants et ouverture des périodes lus dans la lecture `periodes` quand la base l'a préparée.
  const cycleState = (state, cycle) => cycleStateCalcule(state, cycle, undefined, { periodes: socle.lecture(state, 'periodes') });
  const { om, parameters, requireComposition, lifeProjects, closureView, figuresFor, evaluateFigure, closingOf, reads, recordClosure, closing, applyVision } = kit;
  return {
    async updateVision(ctx, input = {}) {
      let compId = null;
      await om.M_EXT_L_mutate('updateVision', ctx, input, {
        kind: 'bpmComposition',
        target: (tx) => {
          const comp = compositionOf(tx.draft, tx.userId) ?? fail('NOT_FOUND', 'Ce user n’a pas de composition BPM.');
          compId = comp.id;
          return comp;
        },
        expectedRevision: (inp) => {
          const raw = inp.expectedRevision !== undefined ? inp.expectedRevision : inp.expectedRevisions?.[compId];
          return expectedRevisionOf({ expectedRevision: raw });
        },
        fields: (tx, comp) => {
          // U5 : vérification homogène de toutes les révisions multi-objets déclarées dans expectedRevisions.
          if (input.expectedRevisions && typeof input.expectedRevisions === 'object') {
            for (const [id, rev] of Object.entries(input.expectedRevisions)) {
              if (id === comp.id) continue;
              om.checkRevision(om.owned(tx.draft, socle.registry.kindOfId(id), id, tx.userId), rev);
            }
          }
          applyVision(tx, comp, input, { touch: false });
          return {};
        },
        apres: (_tx, comp) => ({ bpmCompositionId: comp.id }),
      });
      const state = socle.stateOf(ctx);
      const comp = compositionOf(state, ctx.userId);
      return { revision: comp.revision, vision: reads.visionOf(state, comp) };
    },

    goals: (ctx) => socle.modules.patrimoine.goals(ctx),
    createGoal: (ctx, input) => socle.modules.patrimoine.createGoal(ctx, input),
    updateGoal: (ctx, id, input) => socle.modules.patrimoine.updateGoal(ctx, id, input),
    removeGoal: (ctx, id, input) => socle.modules.patrimoine.removeGoal(ctx, id, input),

    // ---------- Actifs patrimoniaux et détail Liquidités vs Actifs (Évolution A) ----------
    wealthDetail: (ctx) => socle.modules.patrimoine.readWealthDetail(ctx),
    assets: (ctx) => socle.modules.patrimoine.listAssets(ctx),
    readAsset: (ctx, id) => socle.modules.patrimoine.readAsset(ctx, id),
    /**
     * Crée un actif patrimonial en une transaction atomique selon l'un des 3 modes de financement :
     *  - Patrimoine seul (`P > 0, B = 0`) : prélèvement liquidités `−P` + actif `+P` (opération blanche à `t0`).
     *  - Budget seul (`P = 0, B > 0`) : dépense budgétaire `MQ_operations.assetId` de `B` + actif `+B`.
     *  - Mixte (`P > 0, B > 0`) : prélèvement liquidités `−P` + dépense budgétaire `B` sur l'actif + actif `+(P + B)`.
     */
    async createAsset(ctx, input = {}) {
      const r = await om.command('createBpmAsset', ctx, input, (tx) => {
        const comp = compositionOf(tx.draft, tx.userId);
        if (!comp) fail('NOT_FOUND', 'Espace BPM à préparer avant de créer un actif.');
        const built = socle.modules.patrimoine.buildAsset(tx, input);
        let operationId = null;
        if (built.budgetContributionCents > 0) {
          const targetBudgetId = input.budgetId || comp.budgetId;
          const op = socle.modules.budget.buildOperation(tx, {
            budgetId: targetBudgetId,
            direction: ETATS.sens.charge,
            label: `Contribution actif : ${built.asset.label}`,
            amount: euros(built.budgetContributionCents),
            date: built.asset.acquisitionDate,
            realizedDate: built.asset.acquisitionDate,
            realizedAmount: euros(built.budgetContributionCents),
            status: ETATS.statutMouvement.realized,
            costCenterRef: input.costCenterRef || 'std:divers',
            assetId: built.asset.id,
            ...(input.taskId ? { taskId: input.taskId } : {}),
            ...(input.fund ? { fund: input.fund } : {}),
            ...(input.note ? { note: input.note } : {}),
          });
          operationId = op.id;
        }
        return {
          assetId: built.asset.id,
          capitalizationId: built.capitalization?.id ?? null,
          operationId,
          fundingMode: built.fundingMode,
        };
      }, { creation: true });
      const state = socle.stateOf(ctx);
      return {
        replayed: r.replayed,
        fundingMode: r.fundingMode,
        capitalizationId: r.capitalizationId,
        operationId: r.operationId,
        asset: socle.modules.patrimoine.assetView(state, om.owned(state, 'asset', r.assetId, ctx.userId), { withValuations: true }),
      };
    },
    updateAsset: (ctx, id, input) => socle.modules.patrimoine.updateAsset(ctx, id, input),
    revalueAsset: (ctx, id, input) => socle.modules.patrimoine.revalueAsset(ctx, id, input),
    disposeAsset: (ctx, id, input) => socle.modules.patrimoine.disposeAsset(ctx, id, input),

    /**
     * Partir de zéro (assistant en 7 étapes), en UNE commande rejouable :
     * - `principal` configure l'ensemble existant (aucun deuxième projet de vie ni Patrimoine) ;
     * - `branch` crée un projet de la vie (Budget standard, racine noyau, ≥ 1 tâche), sans Patrimoine.
     * Les lignes du budget type portant un `recurrenceId` sont mises à jour, jamais recréées.
     * `expectedRevisions` ({ id: révision }) protège les objets modifiés contre une écriture concurrente.
     */
    async setupProject(ctx, input = {}) {
      const r = await om.command(
        'setupProject',
        ctx,
        input,
        (tx) => {
          const comp = compositionOf(tx.draft, tx.userId);
          if (!comp) fail('NOT_FOUND', 'Espace BPM à préparer avant de démarrer un projet.');
          const { core, budget } = socle.modules;
          const mode = oneOf('mode', input.mode, ['principal', 'branch']);
          const project = input.project ?? {};
          let budgetId = comp.budgetId;
          const out = { mode, bpmCompositionId: comp.id, created: [], updated: [] };
          // Révisions des objets que le formulaire modifie (audit ARCH-03) : même contrôle que les éditeurs directs.
          for (const [id, revision] of Object.entries(input.expectedRevisions ?? {})) {
            om.checkRevision(om.owned(tx.draft, socle.registry.kindOfId(id), id, tx.userId), revision);
          }

          if (mode === 'principal') {
            const patch = {};
            if ('name' in project) patch.title = project.name;
            if ('description' in project) patch.description = project.description;
            if (Object.keys(patch).length) core.patchProject(tx, comp.coreProjectId, patch);
            if (input.patrimoine) {
              const fields = { ...input.patrimoine };
              const p = om.get(tx.draft, 'patrimoine', comp.patrimoineId);
              if (fields.openingStock != null && !fields.openingDate && !p.openingDate) fields.openingDate = today();
              socle.modules.patrimoine.patchPatrimoine(tx, comp.patrimoineId, fields);
            }
            if (input.cycle) {
              const cycle = cycleOf(tx.draft, comp.id);
              const defaultFrequency = socle.profilApplication(tx.draft).cycle['cycle.cadenceCycleDefaut'] ?? 'monthly';
              const next = cycleFields({ anchorDay: input.cycle.anchorDay, startDate: input.cycle.startDate ?? cycle.startDate, frequency: input.cycle.frequency ?? cycle.frequency }, 'cycle.startDate', { defaultFrequency });
              budget.cycles.regler(tx, cycle, next, 'cycle.anchorDay');
              budget.cycles.ouvrirPeriodes(tx, cycle);
            }
          } else {
            const tasks = input.tasks;
            if (!Array.isArray(tasks) || !tasks.length) fail('VALIDATION', 'Un projet de la vie se crée avec au moins une tâche.', { field: 'tasks' });
            const root = core.buildProject(tx, { title: text('project.name', project.name, { required: true, max: 200 }), description: project.description });
            const b = budget.buildStandardBudget(tx, { coreProjectId: root.id, parentBudgetId: comp.budgetId, name: project.name });
            budgetId = b.id;
            out.budgetId = b.id;
            out.coreProjectId = root.id;
            out.taskIds = tasks.map((t, i) => {
              if (t?.projectId !== undefined) fail('VALIDATION', 'Les tâches initiales sont reliées à la racine du projet.', { field: `tasks[${i}].projectId` });
              return core.buildTask(tx, { ...t, projectId: root.id }).id;
            });
          }

          // Centres personnalisés propres au user (jamais ajoutés au catalogue global).
          const tempRefs = {};
          for (const [i, c] of (input.customCenters ?? []).entries()) {
            const cc = budget.buildCostCenter(tx, c);
            tempRefs[`new:${c.tempRef ?? i}`] = cc.id;
            out.created.push(cc.id);
          }
          const refOf = (ref) => tempRefs[ref] ?? ref;

          // Le plafond se calcule au terme de la saisie, quel que soit l'ordre des entrées et des charges.
          const newCharges = [];
          for (const [i, e] of (input.entries ?? []).entries()) {
            const initialTask = mode === 'branch' && out.taskIds?.length ? (e.taskIndex === undefined && out.taskIds.length === 1 ? out.taskIds[0] : out.taskIds[e.taskIndex]) : undefined;
            const entry = { ...e, taskId: e.taskId ?? initialTask, budgetId, costCenterRef: refOf(e.costCenterRef) };
            if (e.recurrenceId) {
              // Même validation et garde de révision que l'édition directe, sans écrire hors du budget du parcours.
              if (e.expectedRevision !== undefined) {
                om.checkRevision(om.owned(tx.draft, 'recurrence', e.recurrenceId, tx.userId), e.expectedRevision);
              }
              const champsEditables = ['label', 'amount', 'cadence', 'firstDate', 'endDate', 'costCenterRef', 'categoryId', 'note', 'alsoSettled', 'fundingSource', 'taskId'];
              const fields = Object.fromEntries(
                champsEditables
                  .filter((k) => k in e)
                  .map((k) => [k, k === 'costCenterRef' ? refOf(e[k]) : e[k]]),
              );
              const { recurrence: rec } = budget.patchRecurrence(tx, e.recurrenceId, fields, { budgetId, deferCaps: true });
              out.updated.push(rec.id);
              continue;
            }
            const ponctuelle = ETATS.cadenceRetour.once;
            const cadence = oneOf(`entries[${i}].cadence`, e.cadence, [ponctuelle, ...CADENCES], ponctuelle);
            let made;
            try {
              made = cadence === ponctuelle ? budget.buildOperation(tx, entry) : budget.buildRecurrence(tx, entry, { deferCaps: true });
              if (cadence !== ponctuelle && made.direction === ETATS.sens.charge) newCharges.push(made);
            } catch (err) {
              // Les champs d'erreur désignent la ligne de l'assistant : entries[i].amount, entries[i].date…
              if (err?.details?.field && !String(err.details.field).startsWith('entries[')) err.details = { ...err.details, field: `entries[${i}].${err.details.field}`, entryIndex: i };
              throw err;
            }
            out.created.push(made.id);
          }

          if (input.entries?.length) budget.initRecurringCaps(tx, budgetId, newCharges);
          // La saisie explicite du même lot est prioritaire, y compris le retrait d'un plafond.
          if (input.caps) {
            budget.patchCaps(tx, budgetId, { merge: true, caps: Object.fromEntries(Object.entries(input.caps).map(([ref, amount]) => [refOf(ref), amount])) });
          }
          if (input.vision) applyVision(tx, comp, input.vision);
          for (const g of input.goals ?? []) {
            if (g.goalId) {
              const goal = om.owned(tx.draft, 'lifeGoal', g.goalId, tx.userId);
              socle.modules.patrimoine.patchGoal(tx, goal.id, g);
              out.updated.push(goal.id);
            } else {
              out.created.push(socle.modules.patrimoine.buildGoal(tx, g).id);
            }
          }
          return out;
        },
        { creation: true },
      );
      return r;
    },

    /** Profil de départ : lignes existantes et suggestions de libellés (sans montant inventé). */
    setupProfile(ctx) {
      const state = socle.stateOf(ctx);
      const { userId, comp } = requireComposition(state, ctx);
      const user = om.get(state, 'user', userId);
      const centers = socle.modules.budget.costCentersOf(state, userId);
      const suggestions = centers.filter((c) => c.standard).map((c) => ({ direction: c.direction, label: c.label, costCenterRef: c.ref, amount: null, cadence: ETATS.cadence.monthly }));
      const cycle = cycleOf(state, comp.id);
      const closedPeriods = cycle ? closuresOf(state, cycle.id).length : 0;
      const userTypeLabel = socle.modules.users.userSummary(userId)?.userTypeLabel ?? user.userType;
      return {
        user: { id: user.id, label: user.label, userType: user.userType, userTypeLabel },
        // Des périodes closes figent le jour d'ancrage et la date de début du cycle [P].
        cycleState: { closedPeriods, frozen: closedPeriods > 0 },
        principal: { budgetId: comp.budgetId, coreProjectId: comp.coreProjectId, project: om.get(state, 'coreProject', comp.coreProjectId), patrimoine: om.get(state, 'patrimoine', comp.patrimoineId), cycle: cycleView(cycleOf(state, comp.id), comp), vision: reads.visionOf(state, comp), revision: comp.revision },
        budgetType: reads.budgetType(ctx),
        suggestions,
        goals: reads.goalsOf(state, userId),
        goalTypes: Object.entries(GOAL_TYPES).map(([key, t]) => ({ key, label: t.label, consumes: t.consumes })),
        centers,
        note: 'Les suggestions sont des libellés à compléter ; aucun montant n’est proposé à votre place.',
      };
    },

    dashboard(ctx, { periodKey } = {}) {
      const state = socle.stateOf(ctx);
      const { userId, comp, cycle } = requireComposition(state, ctx);
      const user = socle.modules.users.userSummary(userId);
      const mctx = metricContext(state, userId, socle, { periodKey });
      const cs = cycleState(state, cycle);
      const sections = parameters.value(state, 'bpm.tableauDeBord');
      const keys = [...new Set(sections.flatMap((s) => s.metrics))];
      const period = mctx.period;
      const closure = period?.closureId ? om.get(state, 'closure', period.closureId) : null;
      const { figures, comparison } = figuresFor(state, userId, keys, { periodKey: period?.key });
      const page = cs ? cs.page({ limit: 24 }) : { periods: [], total: 0, nextBefore: null };
      if (period && !page.periods.some((p) => p.key === period.key)) page.periods.push(period);
      const pat = om.get(state, 'patrimoine', comp.patrimoineId);
      const autorisees = String(socle.profilApplication(state).cycle['cycle.cadencesAutorisees'] ?? 'monthly')
        .split(',').map((s) => s.trim()).filter(Boolean);
      return {
        user: { id: user.id, label: user.label, userType: user.userType, userTypeLabel: user.userTypeLabel },
        composition: { id: comp.id, budgetId: comp.budgetId, patrimoineId: comp.patrimoineId, coreProjectId: comp.coreProjectId },
        cycle: cycle
          ? {
              ...cycleView(cycle, comp),
              ...(autorisees.length > 1 ? { availableFrequencies: autorisees } : {}),
              periods: page.periods,
              periodsTotal: page.total,
              nextBefore: page.nextBefore,
              currentKey: cs?.current.key ?? null,
              firstOpenKey: cs?.firstOpen.key ?? null,
            }
          : null,
        period,
        closure: closure ? closureView(closure, state) : null,
        closing: closingOf(state, userId, period, cs),
        sections,
        figures,
        comparison,
        operations: period ? socle.modules.budget.operationsOf(state, comp.budgetId, { from: period.start, to: period.end }) : [],
        lifeProjects: lifeProjects(state, comp),
        patrimoine: { id: pat.id, revision: pat.revision, openingStock: euros(openingStockCentsOf(pat)), openingDate: pat.openingDate, objective: euros(pat.objectiveCents) },
      };
    },

    /** Historique des périodes par pages (C10), du plus récent au plus ancien. */
    periods(ctx, { before, limit } = {}) {
      const state = socle.stateOf(ctx);
      const { cycle } = requireComposition(state, ctx);
      const cs = cycleState(state, cycle);
      if (!cs) return { periods: [], total: 0, nextBefore: null };
      return cs.page({ before: nombreDAdresse(before, undefined), limit: entierBorne(limit, 24, 1, 240) });
    },

    /** Lecture légère : la période du cycle contenant une date donnée (sans charger l'historique). */
    periodOfDate(ctx, rawDate) {
      const ymd = rawDate ? date('date', rawDate, { required: true }) : today();
      const state = socle.stateOf(ctx);
      const { cycle } = requireComposition(state, ctx);
      const cs = cycleState(state, cycle);
      if (!cs) return { date: ymd, configured: false, inCycle: false, period: null };
      const raw = periodContaining(ymd, cycle.anchorDay, cycle.frequency);
      const period = cs.decorate(raw);
      return {
        date: ymd,
        configured: true,
        inCycle: raw.index >= cs.first.index && raw.index <= cs.current.index,
        period,
      };
    },

    /** Aperçu de clôture (C02) : même contrat que la commande. */
    closingPreview(ctx, periodKey) {
      const state = socle.stateOf(ctx);
      return closingContract(state, om.requireUser(state, ctx), socle, periodKey).preview;
    },

    figure: evaluateFigure,

    preparation(ctx) {
      const state = socle.stateOf(ctx);
      return preparationOf(state, om.requireUser(state, ctx));
    },

    /**
     * Préparation explicite (C06) d'un user créé avant l'activation de BPM : complète uniquement ce
     * qui manque, réutilise l'existant, en une écriture rejouable (requestKey). Un doublon n'est jamais réparé ici.
     */
    async prepareComposition(ctx, input = {}) {
      const r = await om.command(
        'prepareComposition',
        ctx,
        input,
        (tx) => {
          const prep = preparationOf(tx.draft, tx.userId);
          if (prep.status === 'inconsistent') fail('FORBIDDEN_BY_RULE', 'Espace BPM incohérent : correction manuelle requise.', { preparation: prep });
          if (prep.status === 'ready') return { bpmCompositionId: compositionOf(tx.draft, tx.userId).id, created: [] };
          const { core, budget, patrimoine } = socle.modules;
          const created = [];
          let life = budget.lifeBudgetOf(tx.draft, tx.userId);
          let pat = patrimoine.patrimoineOf(tx.draft, tx.userId);
          const rootId =
            life?.coreProjectId ??
            pat?.coreProjectId ??
            (created.push('coreProject'), core.buildProject(tx, { title: 'Projet de vie', description: 'Racine noyau commune au Budget « Projet de vie » et au Patrimoine.' }).id);
          if (!life) {
            life = budget.buildLifeBudget(tx, { coreProjectId: rootId });
            created.push('lifeBudget');
          }
          if (!pat) {
            pat = patrimoine.buildPatrimoine(tx, { coreProjectId: rootId, principalBudgetId: life.id, openingStock: input.openingStock, openingDate: input.openingDate ?? (input.openingStock === null || input.openingStock === undefined ? null : today()), objective: input.objective });
            created.push('patrimoine');
          }
          let comp = compositionOf(tx.draft, tx.userId);
          if (!comp) {
            comp = om.create(tx, 'bpmComposition', { label: `BPM de ${om.get(tx.draft, 'user', tx.userId).label}`, budgetId: life.id, patrimoineId: pat.id, coreProjectId: rootId });
            created.push('bpmComposition');
          }
          if (!cycleOf(tx.draft, comp.id)) {
            const defaultFrequency = socle.profilApplication(tx.draft).cycle['cycle.cadenceCycleDefaut'] ?? 'monthly';
            const cycle = budget.cycles.lier(tx, life.id, cycleFields({ anchorDay: input.anchorDay ?? null, startDate: input.cycleStartDate ?? null, frequency: input.frequency }, 'cycleStartDate', { defaultFrequency }));
            created.push('cycleLink');
            budget.cycles.ouvrirPeriodes(tx, cycle);
          }
          return { bpmCompositionId: comp.id, created };
        },
        { creation: true },
      );
      return { replayed: r.replayed, created: r.created, preparation: preparationOf(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'bpmComposition', r.bpmCompositionId).userId) };
    },

    async configureCycle(ctx, input = {}) {
      const { cycles } = socle.modules.budget;
      await om.command('configureCycle', ctx, input, (tx) => {
        const comp = compositionOf(tx.draft, tx.userId);
        if (!comp) fail('NOT_FOUND', 'Ce user n’a pas de composition BPM.');
        const cycle = cycleOf(tx.draft, comp.id);
        if (!cycle) fail('NOT_FOUND', 'Liaison de cycle introuvable.', { kind: 'cycleLink', id: null });
        om.checkRevision(cycle, expectedRevisionOf(input));
        const defaultFrequency = socle.profilApplication(tx.draft).cycle['cycle.cadenceCycleDefaut'] ?? 'monthly';
        cycles.regler(tx, cycle, cycleFields({ anchorDay: input.anchorDay, startDate: input.startDate ?? cycle.startDate, frequency: input.frequency ?? cycle.frequency }, 'startDate', { defaultFrequency }));
        cycles.ouvrirPeriodes(tx, cycle);
        return { cycleLinkId: cycle.id };
      });
      return this.dashboard(ctx);
    },

    /**
     * Clôture d'une période terminée [P] (C07) : le résultat signé, calculé par la métrique
     * administrée `bpm.resultatPeriode`, est transféré une seule fois au Patrimoine.
     * Un résultat nul clôt aussi la période ; le stock peut devenir négatif.
     * `expectedResultCents` (montant affiché à la confirmation) protège d'une donnée périmée.
     */
    async closePeriod(ctx, input = {}) {
      const r = await om.command('closePeriod', ctx, input, (tx) => {
        closing.assertDirectClosureCoherence(tx.before, tx.userId, input.periodKey);
        return recordClosure(tx, input);
      }, { creation: true });
      return { replayed: r.replayed, closure: closureView(om.get(socle.stateOf(ctx), 'closure', r.closureId), socle.stateOf(ctx)) };
    },

    // Parcours de clôture de la page « Clôture du cycle » (voir closing.mjs).
    closingJourney: (ctx) => closing.journey(ctx),
    closingBrief: (ctx) => closing.brief(ctx),
    closingDecision: (ctx, input) => closing.decide(ctx, input),
    finalizeClosing: (ctx, input) => closing.finalize(ctx, input),

    closures(ctx) {
      const state = socle.stateOf(ctx);
      const { cycle } = requireComposition(state, ctx);
      return closuresOf(state, cycle?.id).reverse().map((c) => closureView(c, state));
    },

    /**
     * Ouverture des cycles : enregistre avec leur ID_CYCLE (CL_cycles) les cycles ouverts qui ne le sont pas encore —
     * ceux que le temps a ouverts depuis la dernière écriture. Sans effet (aucune écriture) si tout est enregistré.
     */
    async openCycles(ctx, input = {}) {
      const r = await om.command('openCycles', ctx, input, (tx) => {
        const comp = compositionOf(tx.draft, tx.userId);
        const cycle = comp ? cycleOf(tx.draft, comp.id) : null;
        const opened = socle.modules.budget.cycles.ouvrirPeriodes(tx, cycle);
        if (!opened) tx.unchanged = true;
        return { opened };
      });
      return { opened: r.opened ?? 0, clock: this.cycleClock(ctx) };
    },

    /** Projet de la vie : Budget standard enfant du « Projet de vie », racine noyau propre, ≥ 1 tâche. */
    async createLifeProject(ctx, input = {}) {
      const r = await om.command(
        'createLifeProject',
        ctx,
        input,
        (tx) => {
          const comp = compositionOf(tx.draft, tx.userId);
          if (!comp) fail('NOT_FOUND', 'Ce user n’a pas de composition BPM.');
          const { core, budget } = socle.modules;
          const tasks = input.tasks;
          if (!Array.isArray(tasks) || !tasks.length) fail('VALIDATION', 'Un projet de la vie se crée avec au moins une tâche.', { field: 'tasks' });
          const project = input.project ?? {};
          const root = core.buildProject(tx, { ...project, title: project.title ?? input.name });
          const b = budget.buildStandardBudget(tx, { coreProjectId: root.id, parentBudgetId: comp.budgetId, name: input.name ?? root.title });
          const taskIds = tasks.map((t, i) => {
            if (t?.projectId !== undefined) fail('VALIDATION', 'Les tâches initiales sont reliées à la racine du projet.', { field: `tasks[${i}].projectId` });
            return core.buildTask(tx, { ...t, projectId: root.id }).id;
          });
          return { budgetId: b.id, coreProjectId: root.id, parentBudgetId: comp.budgetId, taskIds };
        },
        { creation: true },
      );
      return r;
    },

    lifeProjects(ctx) {
      const state = socle.stateOf(ctx);
      return lifeProjects(state, requireComposition(state, ctx).comp);
    },
  };
}
