// Lectures nommées du noyau Projets (voir socle/data/lectures.mjs) : lots SQL `projects` et `tasks`
// (socle/data/engines/sql/03-lectures.sql), avec leur calcul sur brouillon identique.
import { arrondi, lie, objets, somme } from '../../socle/data/lectures-regles.mjs';

const PAGES = ['/api/projects', '/api/tasks', '/api/bpm/projects', '/api/bpm/life-projects', '/api/bpm/tasks'];

export const coreLectures = [
  {
    // Un projet : nombre de tâches, tâches estimées et heures prévues (en centièmes d'heure).
    nom: 'projects',
    cle: 'id',
    pages: [...PAGES, '/api/bpm/life-management'],
    cles: (state) => objets(state.coreProjects).map((p) => p.id),
    ligne(state, id) {
      const p = state.coreProjects?.[id];
      if (!p) return undefined;
      const tasks = objets(state.tasks).filter((t) => t.projectId === p.id && t.userId != null && t.userId === p.userId);
      const planned = tasks.filter((t) => t.plannedHours != null);
      return {
        id: p.id,
        estimatedTaskCount: planned.length,
        plannedHundredths: somme(planned.map((t) => arrondi(t.plannedHours * 100))) ?? 0,
        taskCount: tasks.length,
      };
    },
  },
  {
    // Une tâche : son projet et le titre de ce projet.
    nom: 'tasks',
    cle: 'id',
    pages: PAGES,
    cles: (state) => objets(state.tasks).map((t) => t.id),
    ligne(state, id) {
      const t = state.tasks?.[id];
      if (!t) return undefined;
      return { id: t.id, projectId: t.projectId ?? null, projectTitle: lie(state.coreProjects, t.projectId, t.userId)?.title ?? null };
    },
  },
];
