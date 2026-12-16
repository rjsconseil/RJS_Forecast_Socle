// Configuration livrée du calendrier du noyau (projets et tâches) — déclarée par le module `core`
// via l'extension `calendarDefaults` afin que `calendar` (transverse N2) n'ait aucune connaissance statique du noyau.
const STATUTS_TACHE = { todo: 'À faire', blocked: 'À prioriser', doing: 'En cours', done: 'Terminée' };
const PRIORITES = { low: 'Basse', medium: 'Moyenne', high: 'Haute' };
const TACHES_DU_PROJET = { nature: 'task', champ: 'projectId', termine: { status: ['done'] } };
const PROJET_DE_LA_TACHE = { champ: 'projectId', reference: { nature: 'coreProject', champ: 'title' }, vide: 'Sans projet' };

function projet(id, libelle, champ, repere, couleur, autreDate) {
  return {
    id,
    libelle,
    nature: 'coreProject',
    objet: ['projet', 'projets'],
    date: champ,
    titre: '{title}',
    repere,
    couleur,
    affiche: true,
    urgence: repere === 'echeance',
    // Un projet est terminé quand toutes ses tâches le sont (avec au moins une tâche).
    termine: { relies: { nature: 'task', champ: 'projectId', tous: { status: ['done'] } } },
    statut: { relies: TACHES_DU_PROJET, vide: 'Aucune tâche' },
    groupe: { champ: 'id', texte: '{title}' },
    lien: '/projects/{id}',
    cible: { kind: 'core-project', id: '{id}' },
    replanifier: { methode: 'PUT', route: '/api/projects/{id}', champ },
    survol: [
      autreDate,
      { libelle: 'Tâches', relies: TACHES_DU_PROJET, vide: 'Aucune tâche' },
      { libelle: 'Priorité', champ: 'priority', valeurs: PRIORITES },
    ],
  };
}

function tache(id, libelle, champ, repere, couleur, temps) {
  return {
    id,
    libelle,
    nature: 'task',
    objet: ['tâche', 'tâches'],
    date: champ,
    titre: '{title}',
    repere,
    couleur,
    affiche: true,
    urgence: repere === 'echeance',
    termine: { status: ['done'] },
    statut: { champ: 'status', valeurs: STATUTS_TACHE },
    groupe: PROJET_DE_LA_TACHE,
    lien: '/tasks/{id}/edit',
    cible: { kind: 'core-tasks', taskId: '{id}' },
    replanifier: { methode: 'PUT', route: '/api/tasks/{id}', champ },
    survol: [{ libelle: 'Statut', champ: 'status', valeurs: STATUTS_TACHE }, { libelle: 'Projet', ...PROJET_DE_LA_TACHE }, temps],
  };
}

export const CALENDAR_NOYAU = {
  libelle: 'Calendrier du noyau',
  description: 'Les projets et les tâches du noyau dans le temps : débuts, dates prévues et échéances.',
  vue: 'mois',
  reperesParCase: 2,
  reperesAuSurvol: 4,
  delaiFermetureSurvol: 260,
  indicateurs: ['elements', 'dates', 'suivi'],
  elements: [
    projet('projet-debut', 'Début de projet', 'startDate', 'debut', 'sarcelle', { libelle: 'Échéance', champ: 'dueDate', format: 'date', vide: 'Sans échéance' }),
    projet('projet-echeance', 'Échéance de projet', 'dueDate', 'echeance', 'ambre', { libelle: 'Début prévu', champ: 'startDate', format: 'date', vide: 'Non défini' }),
    tache('tache-prevue', 'Date prévue de tâche', 'startDate', 'debut', 'bleu', { libelle: 'Temps prévu', champ: 'plannedHours', format: 'heures', vide: 'Non estimé' }),
    tache('tache-echeance', 'Échéance de tâche', 'dueDate', 'echeance', 'rouge', { libelle: 'Temps consommé', champ: 'spentHours', format: 'heures' }),
  ],
};
