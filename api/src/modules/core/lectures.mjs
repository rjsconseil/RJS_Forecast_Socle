// Lectures nommées du noyau Projets (voir socle/data/lectures.mjs) : lots SQL `projects` et `tasks`
// (base-de-donnees/objets/, une procédure par lecture). Les lignes sont calculées par la base, jamais en JavaScript.
// P1 : le noyau ne déclare que ses propres routes et l'inspection, où il expose ses vues ; les consommateurs (ex. BPM N3) déclarent leurs pages
// dans `consommationsLectures`.

const PAGES = ['/api/projects', '/api/tasks', '/api/om/debug', '/api/om/export.zip'];

export const coreLectures = [
  {
    // Un projet : nombre de tâches, tâches estimées et heures prévues (en centièmes d'heure).
    nom: 'projects',
    cle: 'id',
    pages: PAGES,
  },
  {
    // Une tâche : son projet et le titre de ce projet.
    nom: 'tasks',
    cle: 'id',
    pages: PAGES,
  },
];
