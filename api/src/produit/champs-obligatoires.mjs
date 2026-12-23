// Catalogue produit RJS Forecast des formulaires et de leurs champs (Réglages › Champs obligatoires).
// Le mécanisme est dans api/src/moteur/m_reglages/m_champs_obligatoires.mjs ; ici, seulement ce que le site demande.
// Le statut `systeme` ou non de chaque champ est vérifié contre les services eux-mêmes, demande par demande
// (api/test/champs-obligatoires.test.mjs) : le changer ici sans changer le service fait échouer le test.
const systeme = (champ, nom, plus = {}) => ({ champ, nom, statut: 'systeme', ...plus });
const defaut = (champ, nom, precision, plus = {}) => ({ champ, nom, statut: 'defaut', precision, ...plus });
const choix = (champ, nom, plus = {}) => ({ champ, nom, statut: 'choix', ...plus });

const revient = (corps) => Boolean(corps.cadence) && corps.cadence !== 'once';

export const FORMULAIRES = Object.freeze([
  {
    cle: 'operation', nom: 'Dépense ou entrée d’argent', section: 'Mon quotidien',
    creations: ['CHUB.ENTREE.CREER', 'CHUB.BUDGET.MW.OPERATIONS.CREER', 'CHUB.BUDGET.MW.RECURRENCES.CREER'],
    modifications: ['CHUB.OPERATION.MODIFIER', 'CHUB.RECURRENCE.MODIFIER', 'CHUB.BUDGET.MW.OPERATIONS.MODIFIER', 'CHUB.BUDGET.MW.RECURRENCES.MODIFIER'],
    ajoutRapide: 'une ligne ajoutée dans le budget type',
    champs: [
      systeme('direction', 'Sens (entrée ou dépense)'),
      systeme('label', 'Libellé'),
      systeme('amount', 'Montant'),
      systeme('date', 'Date prévue ou première échéance', { cles: ['date', 'firstDate'] }),
      systeme('costCenterRef', 'Poste'),
      systeme('taskId', 'Tâche du projet', { precision: 'Exigée pour une opération d’un projet de la vie.' }),
      defaut('budgetId', 'Projet concerné', 'Budget du projet de vie'),
      choix('endDate', 'Dernière échéance', { precision: 'Demandée seulement pour une opération qui revient.', quand: revient }),
      choix('note', 'Note'),
    ],
  },
  {
    cle: 'reglement', nom: 'Règlement d’une opération', section: 'Mon quotidien',
    creations: ['CHUB.OPERATION.REGLER', 'CHUB.RECURRENCE.REGLER_ECHEANCE', 'CHUB.BUDGET.MW.OPERATIONS.REGLER', 'CHUB.BUDGET.MW.RECURRENCES.REGLER_ECHEANCE'],
    modifications: [],
    champs: [
      defaut('realizedAmount', 'Montant réglé', 'Montant prévu'),
      defaut('realizedDate', 'Date du règlement', 'Date prévue'),
    ],
  },
  {
    cle: 'poste', nom: 'Poste personnel', section: 'Mon budget',
    creations: ['CHUB.POSTES.CREER', 'CHUB.BUDGET.MW.POSTES.CREER'], modifications: [],
    champs: [systeme('label', 'Nom du poste'), systeme('direction', 'Sens (entrée ou dépense)')],
  },
  {
    cle: 'projet', nom: 'Projet de la vie', section: 'Mes projets',
    creations: ['CHUB.PROJETS.CREER', 'CHUB.NOYAU.PROJETS.CREER'],
    modifications: ['CHUB.NOYAU.PROJETS.MODIFIER', 'CHUB.PROJET.REGLES_COUT.MODIFIER'],
    champs: [
      systeme('title', 'Nom du projet'),
      choix('description', 'Objectif et description'),
      choix('startDate', 'Date de début'),
      choix('dueDate', 'Échéance'),
      choix('amount', 'Enveloppe de moyens', { precision: 'Demandée à la création.', sauf: ['CHUB.NOYAU.PROJETS.CREER'] }),
      choix('hourlyRate', 'Taux horaire', { sauf: ['CHUB.NOYAU.PROJETS.CREER'] }),
      defaut('priority', 'Priorité', 'Moyenne'),
      defaut('fundingSource', 'Enveloppe financée par', 'Budget du quotidien'),
      defaut('taskCostMode', 'Calcul du budget restant', 'Selon le temps restant'),
      defaut('essential', 'Projet essentiel', 'Non'),
    ],
  },
  {
    cle: 'tache', nom: 'Tâche', section: 'Mes projets',
    creations: ['CHUB.TACHES.CREER', 'CHUB.NOYAU.TACHES.CREER'],
    modifications: ['CHUB.NOYAU.TACHES.MODIFIER', 'CHUB.NOYAU.TACHES.TEMPS.MODIFIER'],
    ajoutRapide: 'la tâche notée en une ligne dans la page Tâches',
    champs: [
      systeme('title', 'Nom de la tâche'),
      choix('description', 'Description'),
      choix('projectId', 'Projet de la vie'),
      choix('plannedHours', 'Temps prévu'),
      choix('startDate', 'Date prévue'),
      choix('dueDate', 'Échéance'),
      defaut('status', 'État', 'À faire'),
      defaut('spentHours', 'Temps consommé', 'Zéro'),
    ],
  },
  {
    cle: 'demande-de-part', nom: 'Demande de budget d’une tâche', section: 'Mes projets',
    creations: ['CHUB.TACHE.BUDGET.DEMANDER', 'CHUB.FINANCEMENT.DEMANDES.CREER'], modifications: [],
    champs: [systeme('amount', 'Part totale souhaitée'), choix('note', 'Motif')],
  },
  {
    cle: 'enveloppe', nom: 'Enveloppe d’un projet', section: 'Mes projets',
    creations: ['CHUB.PROJET.ENVELOPPE.ALLOUER'], modifications: [],
    champs: [
      systeme('amount', 'Montant de l’enveloppe'),
      defaut('fundingSource', 'Enveloppe financée par', 'Source déjà choisie'),
      defaut('date', 'Date d’attribution', 'Jour même'),
    ],
  },
  {
    cle: 'abandon', nom: 'Abandon d’un projet', section: 'Mes projets',
    creations: ['CHUB.PROJET.ABANDONNER', 'CHUB.FINANCEMENT.ENVELOPPES.ABANDONNER'], modifications: [],
    champs: [choix('reason', 'Raison')],
  },
  {
    cle: 'objectif', nom: 'Objectif daté', section: 'Patrimoine',
    creations: ['CHUB.OBJECTIFS.CREER'], modifications: ['CHUB.OBJECTIFS.MODIFIER'],
    champs: [
      systeme('type', 'Type d’objectif'),
      systeme('label', 'Libellé'),
      systeme('targetToday', 'Cible en euros d’aujourd’hui'),
      systeme('date', 'Date'),
    ],
  },
  {
    cle: 'compte', nom: 'Ouverture d’un compte', section: 'Compte',
    creations: ['CHUB.SESSION.INSCRIRE'], modifications: [],
    champs: [
      systeme('email', 'Adresse e-mail'),
      systeme('password', 'Mot de passe'),
      systeme('label', 'Nom du profil'),
      systeme('userType', 'Type de profil'),
      defaut('openingStock', 'Patrimoine de départ', 'À renseigner plus tard'),
      defaut('anchorDay', 'Jour d’ancrage du cycle', 'Premier jour du mois'),
      defaut('cycleStartDate', 'Début du premier cycle', 'Cycle en cours'),
    ],
  },
]);
