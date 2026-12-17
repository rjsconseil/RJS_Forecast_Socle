// Lectures nommées du noyau Projets (voir socle/data/lectures.mjs) : lots SQL `projects` et `tasks`
// (base-de-donnees/objets/03-lectures.sql). Les lignes sont calculées par la base, jamais en JavaScript.

const PAGES = ['/api/projects', '/api/tasks', '/api/bpm/projects', '/api/bpm/life-projects', '/api/bpm/tasks'];

export const coreLectures = [
  {
    // Un projet : nombre de tâches, tâches estimées et heures prévues (en centièmes d'heure).
    nom: 'projects',
    cle: 'id',
    pages: [...PAGES, '/api/bpm/life-management'],
  },
  {
    // Une tâche : son projet et le titre de ce projet.
    nom: 'tasks',
    cle: 'id',
    pages: PAGES,
  },
];
