// États, transitions et critères bloquants de l'application N3 « Pilotage Programme & Exploitation ».
// Chargés dans M_states et M_transitions du Moteur 2 ("Program") avec triggers SQL actifs (SQLSTATE 23514).

export const ETATS_PROGRAMME = Object.freeze([
  // Stade de maturité des livrables (PRG_deliverables.maturityStage)
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'maturityStage', code: 'brouillon_md', libelle: 'Brouillon Markdown', groupes: ['en_cours'], ordre: 1, initial: true, terminal: false },
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'maturityStage', code: 'ebauche_pdf', libelle: 'Ébauche PDF', groupes: ['en_cours'], ordre: 2, initial: false, terminal: false },
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'maturityStage', code: 'en_approfondissement', libelle: 'En approfondissement', groupes: ['en_cours'], ordre: 3, initial: false, terminal: false },
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'maturityStage', code: 'eprouve_terrain', libelle: 'Éprouvé terrain', groupes: ['mature'], ordre: 4, initial: false, terminal: false },
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'maturityStage', code: 'pret_promotion', libelle: 'Prêt pour promotion', groupes: ['mature'], ordre: 5, initial: false, terminal: false },
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'maturityStage', code: 'promu_officiel', libelle: 'Promu officiel', groupes: ['mature', 'officiel'], ordre: 6, initial: false, terminal: true },

  // Statut de validation des livrables (PRG_deliverables.validationStatus)
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'validationStatus', code: 'brouillon', libelle: 'Brouillon', groupes: ['ouvert'], ordre: 1, initial: true, terminal: false },
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'validationStatus', code: 'soumis_validation', libelle: 'Soumis à validation', groupes: ['ouvert'], ordre: 2, initial: false, terminal: false },
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'validationStatus', code: 'a_reprendre', libelle: 'À reprendre', groupes: ['ouvert'], ordre: 3, initial: false, terminal: false },
  { entite: 'deliverable', table: 'PRG_deliverables', champ: 'validationStatus', code: 'valide', libelle: 'Validé', groupes: ['valide'], ordre: 4, initial: false, terminal: true },

  // Cycle de vie des tâches et jalons projet (PRG_project_tasks.status)
  { entite: 'projectTask', table: 'PRG_project_tasks', champ: 'status', code: 'a_faire', libelle: 'À faire', groupes: ['ouvertes'], ordre: 1, initial: true, terminal: false },
  { entite: 'projectTask', table: 'PRG_project_tasks', champ: 'status', code: 'en_cours', libelle: 'En cours', groupes: ['ouvertes'], ordre: 2, initial: false, terminal: false },
  { entite: 'projectTask', table: 'PRG_project_tasks', champ: 'status', code: 'bloque', libelle: 'Bloquée', groupes: ['ouvertes'], ordre: 3, initial: false, terminal: false },
  { entite: 'projectTask', table: 'PRG_project_tasks', champ: 'status', code: 'termine', libelle: 'Terminée', groupes: ['terminees'], ordre: 4, initial: false, terminal: false },
  { entite: 'projectTask', table: 'PRG_project_tasks', champ: 'status', code: 'annule', libelle: 'Annulée', groupes: ['terminees'], ordre: 5, initial: false, terminal: true },

  // Cycle de vie des risques programme/projet (PRG_risks.status)
  { entite: 'risk', table: 'PRG_risks', champ: 'status', code: 'identifie', libelle: 'Identifié', groupes: ['ouverts'], ordre: 1, initial: true, terminal: false },
  { entite: 'risk', table: 'PRG_risks', champ: 'status', code: 'attenue', libelle: 'Atténué', groupes: ['ouverts'], ordre: 2, initial: false, terminal: false },
  { entite: 'risk', table: 'PRG_risks', champ: 'status', code: 'materialise', libelle: 'Matérialisé', groupes: ['ouverts'], ordre: 3, initial: false, terminal: false },
  { entite: 'risk', table: 'PRG_risks', champ: 'status', code: 'clos', libelle: 'Clos', groupes: ['clos'], ordre: 4, initial: false, terminal: false },

  // Cycle de vie des tickets & incidents (Operations."EP_TCK_tickets".status)
  { entite: 'ep_tck_ticket', table: 'EP_TCK_tickets', champ: 'status', code: 'nouveau', libelle: 'Nouveau', groupes: ['ouverts'], ordre: 1, initial: true, terminal: false },
  { entite: 'ep_tck_ticket', table: 'EP_TCK_tickets', champ: 'status', code: 'qualifie', libelle: 'Qualifié', groupes: ['ouverts'], ordre: 2, initial: false, terminal: false },
  { entite: 'ep_tck_ticket', table: 'EP_TCK_tickets', champ: 'status', code: 'en_cours', libelle: 'En cours', groupes: ['ouverts'], ordre: 3, initial: false, terminal: false },
  { entite: 'ep_tck_ticket', table: 'EP_TCK_tickets', champ: 'status', code: 'resolu', libelle: 'Résolu', groupes: ['resolus'], ordre: 4, initial: false, terminal: false },
  { entite: 'ep_tck_ticket', table: 'EP_TCK_tickets', champ: 'status', code: 'clos', libelle: 'Clos', groupes: ['resolus', 'termines'], ordre: 5, initial: false, terminal: true },

  // Cycle de vie des articles de Base de Connaissance (PRG_kb_articles.status)
  { entite: 'kbArticle', table: 'PRG_kb_articles', champ: 'status', code: 'brouillon', libelle: 'Brouillon', groupes: ['actifs'], ordre: 1, initial: true, terminal: false },
  { entite: 'kbArticle', table: 'PRG_kb_articles', champ: 'status', code: 'publie', libelle: 'Publié', groupes: ['actifs', 'visibles'], ordre: 2, initial: false, terminal: false },
  { entite: 'kbArticle', table: 'PRG_kb_articles', champ: 'status', code: 'archive', libelle: 'Archivé', groupes: ['archives'], ordre: 3, initial: false, terminal: false },
]);

export const TRANSITIONS_PROGRAMME = Object.freeze([
  // Livrables : progression de maturité (avec retour autorisé en approfondissement)
  { table: 'PRG_deliverables', champ: 'maturityStage', depuis: 'brouillon_md', vers: 'ebauche_pdf' },
  { table: 'PRG_deliverables', champ: 'maturityStage', depuis: 'ebauche_pdf', vers: 'en_approfondissement' },
  { table: 'PRG_deliverables', champ: 'maturityStage', depuis: 'en_approfondissement', vers: 'eprouve_terrain' },
  { table: 'PRG_deliverables', champ: 'maturityStage', depuis: 'eprouve_terrain', vers: 'pret_promotion' },
  { table: 'PRG_deliverables', champ: 'maturityStage', depuis: 'eprouve_terrain', vers: 'en_approfondissement' },
  { table: 'PRG_deliverables', champ: 'maturityStage', depuis: 'pret_promotion', vers: 'promu_officiel' },
  { table: 'PRG_deliverables', champ: 'maturityStage', depuis: 'pret_promotion', vers: 'en_approfondissement' },

  // Livrables : circuit de validation
  { table: 'PRG_deliverables', champ: 'validationStatus', depuis: 'brouillon', vers: 'soumis_validation' },
  { table: 'PRG_deliverables', champ: 'validationStatus', depuis: 'soumis_validation', vers: 'valide' },
  { table: 'PRG_deliverables', champ: 'validationStatus', depuis: 'soumis_validation', vers: 'a_reprendre' },
  { table: 'PRG_deliverables', champ: 'validationStatus', depuis: 'a_reprendre', vers: 'soumis_validation' },

  // Tâches et jalons projet
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'a_faire', vers: 'en_cours' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'a_faire', vers: 'bloque' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'a_faire', vers: 'termine' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'a_faire', vers: 'annule' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'en_cours', vers: 'a_faire' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'en_cours', vers: 'bloque' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'en_cours', vers: 'termine' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'en_cours', vers: 'annule' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'bloque', vers: 'en_cours' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'bloque', vers: 'a_faire' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'bloque', vers: 'annule' },
  { table: 'PRG_project_tasks', champ: 'status', depuis: 'termine', vers: 'en_cours' },

  // Risques programme / projet
  { table: 'PRG_risks', champ: 'status', depuis: 'identifie', vers: 'attenue' },
  { table: 'PRG_risks', champ: 'status', depuis: 'identifie', vers: 'materialise' },
  { table: 'PRG_risks', champ: 'status', depuis: 'identifie', vers: 'clos' },
  { table: 'PRG_risks', champ: 'status', depuis: 'attenue', vers: 'identifie' },
  { table: 'PRG_risks', champ: 'status', depuis: 'attenue', vers: 'materialise' },
  { table: 'PRG_risks', champ: 'status', depuis: 'attenue', vers: 'clos' },
  { table: 'PRG_risks', champ: 'status', depuis: 'materialise', vers: 'attenue' },
  { table: 'PRG_risks', champ: 'status', depuis: 'materialise', vers: 'clos' },
  { table: 'PRG_risks', champ: 'status', depuis: 'clos', vers: 'identifie' },

  // Tickets & Incidents (workflow strict jusqu'à résolution + réouverture possible)
  { table: 'EP_TCK_tickets', champ: 'status', depuis: 'nouveau', vers: 'qualifie' },
  { table: 'EP_TCK_tickets', champ: 'status', depuis: 'nouveau', vers: 'en_cours' },
  { table: 'EP_TCK_tickets', champ: 'status', depuis: 'qualifie', vers: 'en_cours' },
  { table: 'EP_TCK_tickets', champ: 'status', depuis: 'en_cours', vers: 'resolu' },
  { table: 'EP_TCK_tickets', champ: 'status', depuis: 'resolu', vers: 'clos' },
  { table: 'EP_TCK_tickets', champ: 'status', depuis: 'resolu', vers: 'en_cours' },

  // Articles Base de Connaissance
  { table: 'PRG_kb_articles', champ: 'status', depuis: 'brouillon', vers: 'publie' },
  { table: 'PRG_kb_articles', champ: 'status', depuis: 'publie', vers: 'archive' },
  { table: 'PRG_kb_articles', champ: 'status', depuis: 'archive', vers: 'publie' },
]);

/** Constantes nommées des états du Moteur #2 (zéro chaîne d'état répétée en dur dans la logique métier). */
export const STATUTS_PRG = Object.freeze({
  task: Object.freeze({
    aFaire: 'a_faire',
    enCours: 'en_cours',
    bloque: 'bloque',
    termine: 'termine',
    annule: 'annule',
  }),
  risk: Object.freeze({
    identifie: 'identifie',
    attenue: 'attenue',
    materialise: 'materialise',
    clos: 'clos',
  }),
  ticket: Object.freeze({
    nouveau: 'nouveau',
    qualifie: 'qualifie',
    enCours: 'en_cours',
    resolu: 'resolu',
    clos: 'clos',
  }),
  kb: Object.freeze({
    brouillon: 'brouillon',
    publie: 'publie',
    archive: 'archive',
  }),
  role: Object.freeze({
    admin: 'admin',
  }),
});

/** Les 8 critères bloquants de la Porte de Promotion vers Documentation_Officielle. */
export const CRITERES_PROMOTION_DEFAUT = Object.freeze([
  { code: 'C1', label: 'Périmètre complet couvert (toutes les sections requises présentes)' },
  { code: 'C2', label: 'Profondeur technique validée (cas limites et procédures détaillés)' },
  { code: 'C3', label: 'Au moins une preuve terrain réussie et horodatée' },
  { code: 'C4', label: 'Aucune lacune bloquante ou critique ouverte' },
  { code: 'C5', label: 'Synchronisation exacte source Markdown ↔ PDF (empreintes SHA-256 alignées)' },
  { code: 'C6', label: 'Qualité éditoriale et mise en page PDF vérifiée (0 défaut visuel)' },
  { code: 'C7', label: 'Cohérence croisée avec le Tome 10 et les documents officiels existants' },
  { code: 'C8', label: 'Validation explicite du responsable de programme' },
]);
