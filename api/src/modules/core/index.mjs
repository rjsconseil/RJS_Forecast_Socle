import { coreLectures } from './lectures.mjs';
import { tous } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
// Noyau transverse (niveau 1) : projets et tâches, états dérivés, complétude et temps.
// Le noyau ignore les niveaux supérieurs : ils l'enrichissent par extensions
// (`coreProjectContext` pour l'enrichissement et les parcours, `taskContext` pour la qualification).
import { CALENDAR_NOYAU } from './calendar-default.mjs';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { date, dateOrder, hours, oneOf, pick, text } from '../../../../m_moteur/api/m_validation.mjs';
import { PRIORITIES, TASK_STATUSES, TASK_STATUS_LABEL, projectView } from './rules.mjs';

/** Statut d'une tâche créée sans en préciser un. */
const STATUT_INITIAL_PARAMETER = 'core.statutInitialTache';

const PROJECT_FIELDS = ['title', 'description', 'priority', 'startDate', 'dueDate'];
const TASK_FIELDS = ['title', 'description', 'status', 'plannedHours', 'spentHours', 'startDate', 'dueDate'];

const GENERIC_PATHWAYS = { canAddTask: true, isTaskDestination: true, tasksCanChangeProject: true, note: null };

function projectFields(input) {
  const startDate = date('startDate', input.startDate);
  const dueDate = date('dueDate', input.dueDate);
  dateOrder(startDate, dueDate, 'la date de début', "L'échéance");
  return {
    title: text('title', input.title, { required: true, max: 200 }),
    description: text('description', input.description),
    priority: oneOf('priority', input.priority, PRIORITIES, 'medium'),
    startDate,
    dueDate,
  };
}

function taskFields(input, statutInitial = 'todo') {
  const startDate = date('startDate', input.startDate);
  const dueDate = date('dueDate', input.dueDate);
  dateOrder(startDate, dueDate, 'la date prévue', "L'échéance");
  return {
    title: text('title', input.title, { required: true, max: 200 }),
    description: text('description', input.description),
    status: oneOf('status', input.status, TASK_STATUSES, statutInitial),
    plannedHours: hours('plannedHours', input.plannedHours, { nullable: true }),
    spentHours: input.spentHours === undefined ? 0 : hours('spentHours', input.spentHours, { nullable: false }),
    startDate,
    dueDate,
  };
}

export default {
  id: 'core',
  alias: ['noyau'],
  // Lectures nommées : chaque lot calculé par la base, déclaré ici (socle/data/lectures.mjs).
  lectures: coreLectures,
  label: 'Noyau transverse',
  level: 1,
  dependsOn: ['users'],
  parameters: [
    {
      // « Terminée » n'est pas proposé : une tâche ne naît pas faite.
      key: STATUT_INITIAL_PARAMETER, group: 'Noyau transverse', type: 'text', scope: 'global', default: 'todo',
      choices: ['todo', 'doing', 'blocked'], choiceLabels: Object.fromEntries(['todo', 'doing', 'blocked'].map((s) => [s, TASK_STATUS_LABEL[s]])),
      label: 'Statut d’une nouvelle tâche',
      description: 'Statut donné à une tâche créée sans en choisir un : ajout rapide, ou tâche préparée avec un projet.',
    },
  ],
  kinds: {
    coreProject: { collection: 'coreProjects', prefix: 'prj', label: 'Projet noyau' },
    task: { collection: 'tasks', prefix: 'tsk', label: 'Tâche', references: { projectId: { kind: 'coreProject' } } },
  },

  extensions: {
    calendarDefaults: () => ({ noyau: { ordre: 10, configuration: CALENDAR_NOYAU } }),
  },
  M_EXT_sql: [
    {
      bus: 'M_EXT_0_events',
      tablesRequises: ['MP_tasks'],
      sql: `SELECT t.user_id, t.id, 'task'::text AS sorte, t."dueDate" AS date_evt, t.title AS libelle,
                   t.status AS statut, NULL::text AS conteneur_id, t.id AS element_id, NULL::bigint AS montant
            FROM "MP_tasks" t
            WHERE t."dueDate" IS NOT NULL`,
    },
  ],

  setup(socle) {
    const { om, registry } = socle;

    // ---------- builders (utilisés par les compositions des niveaux supérieurs) ----------

    const buildProject = (tx, input = {}, options = {}) => {
      let envelopeFields = {};
      if (!options?.withoutEnvelope) {
        for (const provision of registry.extensions('provisionProjectEnvelope')) {
          const res = provision(tx, { input, options }, socle);
          if (res) {
            envelopeFields = {
              envelopeId: res.envelopeId ?? null,
              envelopeAmountCents: res.envelopeAmountCents ?? null,
            };
            break;
          }
        }
      }
      return om.create(tx, 'coreProject', { ...projectFields(input), ...envelopeFields });
    };
    /** Les champs d'une tâche qui se crée : sans statut choisi, elle prend celui réglé en administration. */
    const nouvelleTache = (tx, input) => ({ ...taskFields(input, socle.parameters.value(tx.draft, STATUT_INITIAL_PARAMETER)), projectId: input.projectId ?? null });
    const buildTask = (tx, input = {}) => om.create(tx, 'task', nouvelleTache(tx, input));

    /** Descente de la référence et du montant d'enveloppe sur la ligne projet (P2 : seul le noyau écrit coreProject). */
    const setProjectEnvelope = (tx, projectId, { envelopeId, envelopeAmountCents } = {}) => {
      const p = om.owned(tx.draft, 'coreProject', projectId, tx.userId);
      const patch = {};
      if (envelopeId !== undefined && (p.envelopeId ?? null) !== (envelopeId ?? null)) patch.envelopeId = envelopeId ?? null;
      if (envelopeAmountCents !== undefined && (p.envelopeAmountCents ?? null) !== (envelopeAmountCents ?? null)) {
        patch.envelopeAmountCents = envelopeAmountCents ?? null;
      }
      if (!Object.keys(patch).length) return p;
      return om.update(tx, p, patch, { keepRevision: true });
    };

    /** Descente de la ventilation et de la jauge sur la ligne tâche (P2 : seul le noyau écrit task ; jauge non bornée). */
    const setTaskFinancials = (tx, taskId, { allocatedShareCents, budgetGaugeCents, effectiveSpentCents } = {}) => {
      const t = om.owned(tx.draft, 'task', taskId, tx.userId);
      const patch = {};
      if (allocatedShareCents !== undefined && (t.allocatedShareCents ?? null) !== (allocatedShareCents ?? null)) {
        patch.allocatedShareCents = allocatedShareCents ?? null;
      }
      if (budgetGaugeCents !== undefined && (t.budgetGaugeCents ?? null) !== (budgetGaugeCents ?? null)) {
        patch.budgetGaugeCents = budgetGaugeCents ?? null;
      }
      if (effectiveSpentCents !== undefined && (t.effectiveSpentCents ?? null) !== (effectiveSpentCents ?? null)) {
        patch.effectiveSpentCents = effectiveSpentCents ?? null;
      }
      if (!Object.keys(patch).length) return t;
      return om.update(tx, t, patch, { keepRevision: true });
    };

    // ---------- contexte fourni par les niveaux supérieurs ----------

    /** Enrichissement et parcours d'un projet : fusion des extensions, parcours génériques par défaut. */
    function contextOf(state, projectId) {
      const acc = { enrichment: null, pathways: { ...GENERIC_PATHWAYS } };
      if (!projectId) return acc;
      for (const ext of registry.extensions('coreProjectContext')) {
        const r = ext(state, projectId, socle, acc) ?? {};
        if (r.enrichment) acc.enrichment = { ...acc.enrichment, ...r.enrichment };
        if (r.pathways) acc.pathways = { ...acc.pathways, ...r.pathways };
      }
      return acc;
    }

    function qualificationOf(state, task) {
      for (const ext of registry.extensions('taskContext')) {
        const q = ext(state, task, socle)?.qualification;
        if (q) return q;
      }
      return task.projectId
        ? { code: 'genericProjectTask', label: 'Tâche de projet générique', budgetIdDerived: null }
        : { code: 'standalone', label: 'Tâche autonome', budgetIdDerived: null };
    }

    // ---------- projections ----------

    const tasksOf = (state, projectId) => om.list(state, 'task', (t) => t.projectId === projectId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    function projectSummary(state, projectId) {
      const project = om.get(state, 'coreProject', projectId);
      const { enrichment, pathways } = contextOf(state, projectId);
      return { project, view: projectView(project, tasksOf(state, projectId), socle.lecture(state, 'projects').get(projectId)), enrichment, pathways };
    }

    function taskView(state, t) {
      const row = socle.lecture(state, 'tasks').get(t.id);
      const projectTitle = row ? row.projectTitle : t.projectId ? om.get(state, 'coreProject', t.projectId).title : null;
      return {
        task: t,
        projectTitle,
        qualification: qualificationOf(state, t),
        pathways: { canChangeProject: contextOf(state, t.projectId).pathways.tasksCanChangeProject },
      };
    }

    function readProjectDetail(ctx, id) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      om.owned(state, 'coreProject', id, userId);
      const summary = projectSummary(state, id);
      return {
        ...summary,
        tasks: tasksOf(state, id).map((t) => taskView(state, t)),
        branches: summary.enrichment?.branches ?? [],
        financial: summary.enrichment?.financial ?? { status: 'not-implemented', note: 'Aucun module de niveau supérieur ne porte de donnée financière sur ce projet.' },
      };
    }

    function readTask(ctx, id) {
      const state = socle.stateOf(ctx);
      return taskView(state, om.owned(state, 'task', id, om.requireUser(state, ctx)));
    }

    // ---------- commandes ----------

    /**
     * Mutation d'une tâche via le levier unifié `M_EXT_L_mutate` ; `apply` renvoie false si rien ne change.
     * Les niveaux supérieurs interviennent dans la même écriture atomique par gardes `M_EXT_G_*` (ex. refus de
     * déplacement d'une tâche financée) et hooks `M_EXT_H_*` (ex. retour financé à la complétion).
     */
    async function mutateTask(action, ctx, id, input, apply) {
      let before = null;
      const r = await om.M_EXT_L_mutate(action, ctx, input, {
        kind: 'task',
        mode: 'update',
        id,
        expectedRevision: true,
        fields: (tx, t) => {
          before = t.projectId;
          return apply(tx, t);
        },
        apres: (tx, t) => ({ taskId: t.id, effects: tx.effects }),
      });
      const view = readTask(ctx, id);
      const affected = [...new Set([before, view.task.projectId].filter(Boolean))];
      return { written: r.written, ...view, affectedProjects: affected.map((pid) => projectSummary(socle.stateOf(ctx), pid)), effects: r.effects ?? [] };
    }

    return {
      patchProject(tx, id, input) {
        const p = om.owned(tx.draft, 'coreProject', id, tx.userId);
        const before = structuredClone(p);
        const updated = om.update(tx, p, projectFields({ ...p, ...pick(input, PROJECT_FIELDS) }));
        // Les niveaux supérieurs suivent le projet via leurs hooks M_EXT_H_* (ex. renommage du Budget racine).
        for (const hook of registry.m_hooks('coreProject', 'update')) hook(tx, updated, before, socle);
        return updated;
      },
      buildProject,
      buildTask,
      /** Modifie une tâche dans la transaction d'un niveau supérieur, avec les mêmes gardes et suites que `updateTask`. */
      patchTask(tx, id, input = {}) {
        const t = om.owned(tx.draft, 'task', id, tx.userId);
        const before = structuredClone(t);
        const fields = taskFields({ ...t, ...pick(input, TASK_FIELDS) }, t.status);
        if ('projectId' in input) fields.projectId = input.projectId || null;
        for (const guard of registry.m_guards('task', 'update')) guard(tx, fields, t, socle);
        const updated = om.update(tx, t, fields);
        for (const hook of registry.m_hooks('task', 'update')) hook(tx, updated, before, socle);
        return updated;
      },
      setProjectEnvelope,
      setTaskFinancials,
      contextOf,
      projectSummary,
      tasksOf,
      readProjectDetail,
      readTask,

      async createCoreProject(ctx, input) {
        const r = await om.command('createCoreProject', ctx, input, (tx) => ({ projectId: buildProject(tx, input).id }), { creation: true });
        return { replayed: r.replayed, ...readProjectDetail(ctx, r.projectId) };
      },

      async updateCoreProject(ctx, id, input) {
        await om.M_EXT_L_mutate('updateCoreProject', ctx, input, {
          kind: 'coreProject',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: (_tx, p) => projectFields({ ...p, ...pick(input, PROJECT_FIELDS) }),
          apres: (_tx, p) => ({ projectId: p.id }),
        });
        return readProjectDetail(ctx, id);
      },

      async createTask(ctx, input) {
        // Les parcours guident le site ; ils n'interdisent jamais le stockage (contrat J1 §8).
        const r = await om.M_EXT_L_mutate('createTask', ctx, input, {
          kind: 'task',
          mode: 'create',
          fields: (tx) => nouvelleTache(tx, input),
          apres: (_tx, t) => ({ taskId: t.id }),
        });
        return { replayed: r.replayed, ...readTask(ctx, r.taskId) };
      },

      updateTask(ctx, id, input) {
        return mutateTask('updateTask', ctx, id, input, (tx, t) => {
          const merged = { ...t, ...pick(input, TASK_FIELDS) };
          const fields = taskFields({ ...merged, status: merged.status ?? t.status });
          if ('projectId' in input) fields.projectId = input.projectId || null;
          return fields;
        });
      },

      attachTask(ctx, id, input) {
        return mutateTask('attachTask', ctx, id, input, (tx, t) => {
          if (!input?.projectId) fail('VALIDATION', 'Un projet cible est requis ; utiliser detachTask pour détacher.', { field: 'projectId' });
          if (t.projectId === input.projectId) return false;
          return { projectId: input.projectId };
        });
      },

      detachTask(ctx, id, input) {
        return mutateTask('detachTask', ctx, id, input, (tx, t) => (t.projectId === null ? false : { projectId: null }));
      },

      changeTaskStatus(ctx, id, input) {
        return mutateTask('changeTaskStatus', ctx, id, input, (tx, t) => {
          const status = oneOf('status', input?.status, TASK_STATUSES);
          return t.status === status ? false : { status };
        });
      },

      /** Saisie du cumul (valeurs absolues) : rejouer la même saisie n'ajoute rien. */
      setTaskTime(ctx, id, input) {
        return mutateTask('setTaskTime', ctx, id, input, (tx, t) => {
          const next = {
            plannedHours: 'plannedHours' in input ? hours('plannedHours', input.plannedHours, { nullable: true }) : t.plannedHours,
            spentHours: 'spentHours' in input ? hours('spentHours', input.spentHours, { nullable: false }) : t.spentHours,
          };
          return next.plannedHours === t.plannedHours && next.spentHours === t.spentHours ? false : next;
        });
      },

      listProjects(ctx) {
        const state = socle.stateOf(ctx);
        const userId = om.requireUser(state, ctx);
        return om
          .list(state, 'coreProject', (p) => p.userId === userId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map((p) => projectSummary(state, p.id));
      },

      listTasks(ctx) {
        const state = socle.stateOf(ctx);
        const userId = om.requireUser(state, ctx);
        return om
          .list(state, 'task', (t) => t.userId === userId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map((t) => taskView(state, t));
      },

      qualificationOf,
    };
  },

  debug: {
    views(state, scope, socle) {
      const core = socle.modules.core;
      const inScope = (o) => scope === 'all' || o.userId === scope;
      return {
        tachesProjets: tous(state.tasks)
          .filter(inScope)
          .map((t) => {
            const q = core.qualificationOf(state, t);
            return {
              taskId: t.id,
              title: t.title,
              userId: t.userId,
              projectId: t.projectId,
              projectTitle: t.projectId ? socle.om.get(state, 'coreProject', t.projectId)?.title ?? null : null,
              status: t.status,
              statusLabel: TASK_STATUS_LABEL[t.status],
              plannedHours: t.plannedHours,
              spentHours: t.spentHours,
              budgetIdDerived: q.budgetIdDerived,
              qualification: q.label,
            };
          }),
        projets: tous(state.coreProjects)
          .filter(inScope)
          .map((p) => {
            const s = core.projectSummary(state, p.id);
            return { projectId: p.id, title: p.title, userId: p.userId, status: s.view.status, statusLabel: s.view.statusLabel, completionPercent: s.view.completionPercent, taskCount: s.view.time.taskCount, enrichment: s.enrichment?.kind ?? null };
          }),
      };
    },
    csv: {
      'taches-projets.csv': {
        view: 'tachesProjets',
        columns: ['taskId', 'title', 'userId', 'projectId', 'projectTitle', 'status', 'statusLabel', 'plannedHours', 'spentHours', 'budgetIdDerived', 'qualification'],
      },
    },
    inspect(state, obj, socle) {
      if (obj.kind === 'coreProject') return { coreProject: socle.modules.core.projectSummary(state, obj.id) };
      if (obj.kind === 'task') return { qualification: socle.modules.core.qualificationOf(state, obj) };
      return {};
    },
  },

  routes(socle) {
    const s = socle.modules.core;
    const LOTS_NOYAU = { lotsApres: ['projects', 'tasks'], lotsAvant: [] };
    const LOTS_TACHE = { lotsApres: ['tasks'], lotsAvant: [] };
    return [
      ['GET', '/api/projects', ({ ctx }) => s.listProjects(ctx)],
      ['POST', '/api/projects', ({ ctx, body }) => s.createCoreProject(ctx, body), LOTS_NOYAU],
      ['GET', '/api/projects/:id', ({ ctx, params }) => s.readProjectDetail(ctx, params.id)],
      ['PUT', '/api/projects/:id', ({ ctx, params, body }) => s.updateCoreProject(ctx, params.id, body), LOTS_NOYAU],
      ['GET', '/api/tasks', ({ ctx }) => s.listTasks(ctx)],
      ['POST', '/api/tasks', ({ ctx, body }) => s.createTask(ctx, body), LOTS_TACHE],
      ['GET', '/api/tasks/:id', ({ ctx, params }) => s.readTask(ctx, params.id)],
      ['PUT', '/api/tasks/:id', ({ ctx, params, body }) => s.updateTask(ctx, params.id, body), LOTS_NOYAU],
      ['POST', '/api/tasks/:id/status', ({ ctx, params, body }) => s.changeTaskStatus(ctx, params.id, body), LOTS_NOYAU],
      ['POST', '/api/tasks/:id/attach', ({ ctx, params, body }) => s.attachTask(ctx, params.id, body), LOTS_NOYAU],
      ['POST', '/api/tasks/:id/detach', ({ ctx, params, body }) => s.detachTask(ctx, params.id, body), LOTS_NOYAU],
      ['POST', '/api/tasks/:id/time', ({ ctx, params, body }) => s.setTaskTime(ctx, params.id, body), LOTS_NOYAU],
    ];
  },
};
