// Configuration livrée du calendrier Budget/Patrimoine (application BPM) — déclarée par le module `bpm`
// via l'extension `calendarDefaults` (les sources calculées viennent de `bpm/calendar-sources.mjs`).
const STATUTS_TACHE = { todo: 'À faire', blocked: 'À prioriser', doing: 'En cours', done: 'Terminée' };
const STATUTS_ENTREE = { settled: 'Reçu', due: 'Attendu ce jour', late: 'En retard', pending: 'Attendu', unrealized: 'Non réalisé' };
const STATUTS_SORTIE = { settled: 'Payé', due: 'À payer ce jour', late: 'En retard', pending: 'À payer', unrealized: 'Non réalisé' };
const STATUTS_LIGNE = { settled: 'Réglé', due: 'Du jour', late: 'En retard', pending: 'À venir', unrealized: 'Non réalisé' };
const FINANCEMENT = { cycle: 'Cycle', patrimoine: 'Patrimoine' };
const MONTANT_LIGNE = ['realizedCents', 'plannedCents'];
const BUDGET = { libelle: 'Budget', champ: 'budgetId', reference: { nature: 'budget', champ: 'name' } };
const GROUPE_BUDGET = { champ: 'budgetId', reference: { nature: 'budget', champ: 'name' } };
const REPLANIFIER_LIGNE = { methode: 'PUT', route: '/api/mon-projet-de-vie/operations/{id}', champ: 'date', si: { kind: ['operation'], settled: [false], recurrenceId: [null], status: { sauf: ['unrealized'] } } };

function reglement(id, libelle, sens, couleur, { occurrence }) {
  const statuts = sens === 'entree' ? STATUTS_ENTREE : STATUTS_SORTIE;
  return {
    id,
    libelle,
    nature: 'bpmReglement',
    objet: sens === 'entree' ? ['revenu', 'revenus'] : ['dépense', 'dépenses'],
    filtre: { direction: [sens === 'entree' ? 'income' : 'charge'], kind: [occurrence ? 'occurrence' : 'operation'], projectCharge: { sauf: [true] }, special: { sauf: [true] } },
    date: ['realizedDate', 'plannedDate'],
    titre: '{label}',
    repere: 'ponctuel',
    couleur,
    affiche: true,
    urgence: true,
    termine: { settled: [true] },
    statut: { champ: 'status', valeurs: statuts },
    montant: { champ: MONTANT_LIGNE, sens: { fixe: sens } },
    groupe: GROUPE_BUDGET,
    lien: '/mon-projet-de-vie/mouvements?ligne={id}',
    cible: { kind: 'line', id: '{id}', page: 'mouvements' },
    ...(occurrence ? {} : { replanifier: REPLANIFIER_LIGNE }),
    survol: [
      { libelle: 'Montant', champ: MONTANT_LIGNE, format: 'montantSigne' },
      { libelle: 'Statut', champ: 'status', valeurs: statuts },
      { libelle: 'Poste', champ: 'costCenterLabel', vide: 'Non classé' },
      BUDGET,
    ],
  };
}

const REGLEMENT_PROJET = {
  id: 'reglement-projet',
  libelle: 'Règlement de projet',
  nature: 'bpmReglement',
  objet: ['règlement de projet', 'règlements de projets'],
  filtre: { projectCharge: [true], special: { sauf: [true] } },
  date: ['realizedDate', 'plannedDate'],
  titre: '{label}',
  repere: 'ponctuel',
  couleur: 'rose',
  affiche: true,
  urgence: true,
  termine: { settled: [true] },
  statut: { champ: 'status', valeurs: STATUTS_LIGNE },
  horsTotaux: { awaitingEnvelope: [true] },
  montant: { champ: MONTANT_LIGNE, sens: { champ: 'direction', valeurs: { income: 'entree', charge: 'sortie' } } },
  groupe: { champ: 'coreProjectId', texte: '{projectTitle}' },
  lien: '/mon-projet-de-vie/projets/{coreProjectId}/budget?ligne={id}',
  cible: { kind: 'project', coreProjectId: '{coreProjectId}', tab: 'budget', lineId: '{id}' },
  replanifier: REPLANIFIER_LIGNE,
  survol: [
    { libelle: 'Montant', champ: MONTANT_LIGNE, format: 'montantSigne' },
    { libelle: 'Statut', champ: 'status', valeurs: STATUTS_LIGNE },
    { libelle: 'Projet', champ: 'projectTitle', vide: 'Projet' },
    { libelle: 'Tâche', champ: 'taskTitle', vide: 'Sans tâche' },
    { libelle: 'Financement', champ: 'fundingSource', valeurs: FINANCEMENT, vide: 'Cycle' },
    { libelle: 'Enveloppe', champ: 'awaitingEnvelope', valeurs: { true: 'Attendue, montant non compté', false: '' } },
  ],
};

function tacheDeProjet(id, libelle, champ, repere, couleur, branche) {
  return {
    id,
    libelle,
    nature: 'bpmTache',
    objet: ['tâche', 'tâches'],
    date: champ,
    titre: '{title}',
    repere,
    couleur,
    affiche: true,
    ...(branche ? {} : { branche: false }),
    urgence: repere === 'echeance',
    termine: { status: ['done'] },
    statut: { champ: 'status', valeurs: STATUTS_TACHE },
    groupe: { champ: 'projectId', texte: '{projectTitle}' },
    lien: '/mon-projet-de-vie/projets/{projectId}?task={id}',
    cible: { kind: 'project', coreProjectId: '{projectId}', taskId: '{id}' },
    replanifier: { methode: 'PUT', route: '/api/tasks/{id}', champ },
    survol: [
      { libelle: 'Projet', champ: 'projectTitle', vide: 'Sans projet' },
      { libelle: 'Statut', champ: 'status', valeurs: STATUTS_TACHE },
      { libelle: champ === 'dueDate' ? 'Début prévu' : 'Échéance', champ: champ === 'dueDate' ? 'startDate' : 'dueDate', format: 'date', vide: 'Non défini' },
    ],
  };
}

const VERSEMENT = {
  id: 'versement-patrimoine',
  libelle: 'Versement au patrimoine',
  nature: 'capitalization',
  objet: ['versement', 'versements'],
  date: 'date',
  titre: '{label}',
  repere: 'ponctuel',
  couleur: 'violet',
  affiche: true,
  termine: {},
  statut: { texte: 'Capitalisé' },
  montant: { champ: 'amountCents' },
  groupe: { champ: 'patrimoineId', reference: { nature: 'patrimoine', champ: 'label' } },
  lien: '/mon-projet-de-vie/patrimoine',
  cible: { kind: 'page', page: 'patrimoine' },
  survol: [
    { libelle: 'Montant', champ: 'amountCents', format: 'montant' },
    { libelle: 'Patrimoine', champ: 'patrimoineId', reference: { nature: 'patrimoine', champ: 'label' } },
  ],
};

export const CALENDAR_BUDGET_PATRIMOINE = {
  interaction: {
    access: 'collapsed',
    controls: { sources: true, fields: true, indicators: true, density: true, completed: true },
    includeDone: true,
  },
  libelle: 'Calendrier Budget/Patrimoine',
  description: 'Les revenus et les dépenses du projet de vie, les règlements et les échéances des projets, les fins de période du cycle et les résultats versés au patrimoine.',
  vue: 'mois',
  reperesParCase: 2,
  reperesAuSurvol: 4,
  delaiFermetureSurvol: 260,
  indicateurs: ['flux', 'solde', 'suivi'],
  format: 'standard',
  formats: [
    { id: 'montants', libelle: 'Montants et statut', disposition: 'ligne', champs: ['amount', 'status', 'total'], reperesParCase: 3 },
  ],
  elements: [
    reglement('revenu', 'Revenu', 'entree', 'vert', { occurrence: false }),
    reglement('revenu-recurrent', 'Revenu récurrent attendu', 'entree', 'cyan', { occurrence: true }),
    reglement('depense', 'Dépense', 'sortie', 'rouge', { occurrence: false }),
    reglement('depense-recurrente', 'Dépense récurrente attendue', 'sortie', 'orange', { occurrence: true }),
    REGLEMENT_PROJET,
    tacheDeProjet('tache-echeance', 'Échéance de tâche', 'dueDate', 'echeance', 'ambre', true),
    tacheDeProjet('tache-prevue', 'Date prévue de tâche', 'startDate', 'debut', 'bleu', false),
    {
      id: 'fin-periode',
      libelle: 'Fin de période',
      nature: 'cycleLink',
      objet: ['fin de période', 'fins de période'],
      filtre: { state: ['active'] },
      date: 'startDate',
      repetition: { debut: 'startDate', cadence: 'frequency', ancrage: 'anchorDay', position: 'veilleSuivante', remplacePar: { nature: 'closure', champ: 'cycleLinkId', date: 'periodEnd' } },
      titre: 'Période à clôturer',
      repere: 'echeance',
      couleur: 'indigo',
      affiche: true,
      urgence: true,
      statut: { texte: 'Clôture à faire' },
      lien: '/mon-projet-de-vie/cloture',
      cible: { kind: 'page', page: 'cloture' },
      survol: [
        { libelle: 'Jour de début des périodes', champ: 'anchorDay', format: 'nombre' },
        { libelle: 'À la clôture', texte: 'Le résultat de la période rejoint le patrimoine.' },
      ],
    },
    {
      id: 'decision-enveloppes',
      libelle: 'Décision d’enveloppe',
      nature: 'bpmRendezVous',
      objet: ['décision', 'décisions'],
      date: 'date',
      titre: '{label}',
      repere: 'echeance',
      couleur: 'ardoise',
      affiche: true,
      urgence: true,
      statut: { texte: 'À décider' },
      lien: '/mon-projet-de-vie/projets',
      cible: { kind: 'decisions' },
      survol: [{ libelle: 'Décision', texte: 'Décision de moyens, sans charge sur le cycle ni prélèvement sur le patrimoine.' }],
    },
    VERSEMENT,
  ],
};
