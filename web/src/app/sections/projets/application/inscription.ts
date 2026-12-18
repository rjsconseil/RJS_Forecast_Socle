import type { InscriptionApplication } from '../../../platform/cadre';

/**
 * Inscription de l'application autonome Mes projets dans le site : ses pages (après les pages du socle, l'entrée de
 * la section reste « Projets de la vie »), ses gestes et son jeu d'essai. Ajouter une page ici suffit : le menu, les
 * onglets, la palette et les tests d'interface la reprennent.
 */
export const INSCRIPTION: InscriptionApplication = {
  cle: 'projets',
  section: 'projets',
  pages: [
    { slug: 'pilotage', label: 'Pilotage', ecran: () => import('./pilotage.page').then(m => m.ProjetsPilotagePage), mobile: true },
  ],
  actions: [
    { page: 'pilotage', label: 'Créer un projet de la vie', query: { editProject: 'new' }, vers: 'projets' },
    { page: 'pilotage', label: 'Créer une tâche', query: { editTask: 'new' }, vers: 'taches' },
  ],
  // Une seule route pour la zone autonome et la palette de Mon projet de vie.
  raccourciMpv: 'Mes projets (PRINCE2)',
  espace: {
    chemin: 'mes-projets',
    titre: 'My Projects',
    description: 'Project management with PRINCE2: the status of your projects and their tasks, then the seven themes of the method.',
    resultat: 'A PRINCE2 project file per project, with its roles, stages and management products.',
    symbole: '◫',
    ecran: () => import('./gestion-projet.page').then(m => m.ProjetsGestionProjetPage),
  },
  essais: ['api/scripts/seed-projets.mjs'],
};
