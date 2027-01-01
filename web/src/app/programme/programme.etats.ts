import { SUITE_NIGHTS, SUITE_SEVERITIES, type SuiteStates } from '../suite-cadre';
import type { PresenceEquipe, RoleEquipe } from './tampon/equipe.acces';
import type { niveauRisque } from './tampon/niveau-risque';
import type {
  AttentionRow,
  CriticalPathRow,
  DecisionRow,
  DeliverableRow,
  DeliverableSectionRow,
  EvidenceRow,
  GapRow,
  KbArticleRow,
  McoRunRow,
  McoTaskRow,
  ProjectMoneyRow,
  ProjectRow,
  ProjectTaskRow,
  RiskRow,
  SupervisionCheckRow,
  TicketEventRow,
  TicketRow,
  ToolEntryRow,
  ToolFamilyCode,
} from './tampon/programme.types';

/** Comment un projet se nomme : son code puis son titre ; un projet ouvert ailleurs que dans Programme n'a pas encore de code. */
export const nomProjet = (p: { code: string; title: string }): string => (p.code ? `${p.code} · ${p.title}` : p.title);

/** Les états de Pilotage Programme : comment chacun se dit et se colore, une fois pour tous ses écrans. */
export const PROGRAMME_ETATS = {
  /** Le rôle d'un membre de l'équipe, avec les mots d'une équipe projet. */
  roleEquipe: {
    parent_pilote: { key: 'libelle.programme.equipe.role.pilote', tone: 'accent' },
    co_pilote: { key: 'libelle.programme.equipe.role.co-pilote', tone: 'info' },
    membre_contributeur: { key: 'libelle.programme.equipe.role.contributeur', tone: 'neutral' },
    observateur: { key: 'libelle.programme.equipe.role.observateur', tone: 'neutral' },
  } satisfies SuiteStates<RoleEquipe>,
  presence: {
    actif: { key: 'libelle.programme.equipe.presence.actif', tone: 'ok' },
    invite: { key: 'libelle.programme.equipe.presence.invite', tone: 'warn' },
    retire: { key: 'libelle.programme.equipe.presence.retire', tone: 'neutral' },
  } satisfies SuiteStates<PresenceEquipe>,
  nuit: SUITE_NIGHTS,
  programme: {
    actif: { key: 'libelle.programme.etat.programme.actif', tone: 'ok' },
    en_pause: { key: 'libelle.programme.etat.programme.en-pause', tone: 'warn' },
    cloture: { key: 'libelle.programme.etat.programme.cloture', tone: 'neutral' },
  } satisfies SuiteStates<'actif' | 'en_pause' | 'cloture'>,
  natureVague: {
    gouvernance: { key: 'libelle.programme.etat.nature-vague.gouvernance' },
    app_n3: { key: 'libelle.programme.etat.nature-vague.app-n3' },
    infra: { key: 'libelle.programme.etat.nature-vague.infra' },
    documentation: { key: 'libelle.programme.etat.nature-vague.documentation' },
  } satisfies SuiteStates<'gouvernance' | 'app_n3' | 'infra' | 'documentation'>,
  vague: {
    planifie: { key: 'libelle.programme.projets.col-planifie', tone: 'neutral' },
    en_cours: { key: 'libelle.programme.projets.col-en-cours', tone: 'info' },
    bloque: { key: 'libelle.programme.projets.col-bloque', tone: 'danger' },
    termine: { key: 'libelle.programme.projets.col-termine', tone: 'ok' },
  } satisfies SuiteStates<'planifie' | 'en_cours' | 'bloque' | 'termine'>,
  /** L'état d'un projet se déduit de ses tâches ; les mots sont ceux du noyau. */
  projet: {
    planned: { key: 'libelle.programme.etat.tache.a-faire', tone: 'neutral' },
    onHold: { key: 'libelle.programme.etat.programme.en-pause', tone: 'neutral' },
    active: { key: 'libelle.programme.projets.col-en-cours', tone: 'info' },
    toFinish: { key: 'libelle.programme.etat.projet.a-finir', tone: 'info' },
    paused: { key: 'libelle.programme.etat.tache.a-prioriser', tone: 'warn' },
    toResume: { key: 'libelle.programme.etat.validation.a-reprendre', tone: 'warn' },
    done: { key: 'libelle.programme.projets.col-termine', tone: 'ok' },
  } satisfies SuiteStates<ProjectRow['status']>,
  /** L'ordre de passage d'un projet ou d'une tâche. */
  priorite: {
    high: { key: 'libelle.bpm.project-editors.elevee', tone: 'accent' },
    medium: { key: 'libelle.bpm.project-editors.moyenne', tone: 'info' },
    low: { key: 'libelle.bpm.project-editors.basse', tone: 'neutral' },
  } satisfies SuiteStates<ProjectRow['priority']>,
  sante: {
    sain: { key: 'libelle.programme.etat.sante.sain', tone: 'ok' },
    vigilance: { key: 'libelle.programme.etat.sante.vigilance', tone: 'warn' },
    critique: { key: 'libelle.programme.etat.sante.critique', tone: 'danger' },
  } satisfies SuiteStates<CriticalPathRow['santeProjet']>,
  /** Le budget d'un projet, selon le moteur de Financement. */
  budget: {
    unallocated: { key: 'libelle.programme.etat.budget.aucun', tone: 'neutral' },
    ok: { key: 'libelle.programme.etat.budget.tenu', tone: 'ok' },
    'at-risk': { key: 'libelle.programme.etat.budget.risque', tone: 'warn' },
    deficit: { key: 'libelle.famille.projet.en-depassement', tone: 'danger' },
  } satisfies SuiteStates<ProjectMoneyRow['state']>,
  /** Ce qui attend le responsable du programme. */
  attention: {
    budget: { key: 'libelle.programme.etat.attention.budget', tone: 'danger' },
    accord: { key: 'libelle.programme.etat.attention.accord', tone: 'warn' },
    jalon: { key: 'libelle.programme.etat.attention.jalon', tone: 'danger' },
    tache: { key: 'libelle.programme.etat.attention.tache', tone: 'warn' },
    risque: { key: 'libelle.programme.kpi.risque-critique', tone: 'danger' },
    decision: { key: 'libelle.programme.etat.attention.decision', tone: 'info' },
    livrable: { key: 'libelle.programme.etat.attention.livrable', tone: 'info' },
    etape: { key: 'libelle.programme.cockpit.prochaine-etape', tone: 'accent' },
  } satisfies SuiteStates<AttentionRow['nature']>,
  tache: {
    todo: { key: 'libelle.programme.etat.tache.a-faire', tone: 'neutral' },
    blocked: { key: 'libelle.programme.etat.tache.a-prioriser', tone: 'warn' },
    doing: { key: 'libelle.programme.etat.tache.en-cours', tone: 'info' },
    done: { key: 'libelle.programme.etat.tache.termine', tone: 'ok' },
  } satisfies SuiteStates<ProjectTaskRow['status']>,
  categorieRisque: {
    technique: { key: 'libelle.programme.etat.categorie-risque.technique' },
    exploitation: { key: 'libelle.programme.etat.categorie-risque.exploitation' },
    securite: { key: 'libelle.programme.etat.categorie-risque.securite' },
    planning: { key: 'libelle.programme.etat.categorie-risque.planning' },
    qualite: { key: 'libelle.programme.etat.categorie-risque.qualite' },
  } satisfies SuiteStates<RiskRow['category']>,
  risque: {
    identifie: { key: 'libelle.programme.etat.risque.identifie', tone: 'warn' },
    attenue: { key: 'libelle.programme.etat.risque.attenue', tone: 'info' },
    materialise: { key: 'libelle.programme.etat.risque.materialise', tone: 'danger' },
    clos: { key: 'libelle.programme.etat.risque.clos', tone: 'neutral' },
  } satisfies SuiteStates<RiskRow['status']>,
  /** Son niveau : la probabilité multipliée par l'impact, avec les seuils de la base. */
  niveauRisque: {
    low: { key: 'libelle.programme.etat.niveau-risque.faible', tone: 'ok' },
    med: { key: 'libelle.programme.etat.niveau-risque.majeur', tone: 'warn' },
    high: { key: 'libelle.programme.etat.niveau-risque.critique', tone: 'danger' },
  } satisfies SuiteStates<ReturnType<typeof niveauRisque>>,
  typeLivrable: {
    document_pdf: { key: 'libelle.programme.etat.type-livrable.document-pdf' },
    app_n3: { key: 'libelle.programme.etat.type-livrable.app-n3' },
    outil_infra: { key: 'libelle.programme.etat.type-livrable.outil-infra' },
    banc_test: { key: 'libelle.programme.etat.type-livrable.banc-test' },
  } satisfies SuiteStates<DeliverableRow['deliverableType']>,
  maturite: {
    brouillon_md: { key: 'libelle.programme.etat.maturite.brouillon-md', tone: 'neutral' },
    ebauche_pdf: { key: 'libelle.programme.etat.maturite.ebauche-pdf', tone: 'neutral' },
    en_approfondissement: { key: 'libelle.programme.etat.maturite.en-approfondissement', tone: 'info' },
    eprouve_terrain: { key: 'libelle.programme.etat.maturite.eprouve-terrain', tone: 'info' },
    pret_promotion: { key: 'libelle.programme.etat.maturite.pret-promotion', tone: 'ok' },
    promu_officiel: { key: 'libelle.programme.etat.maturite.promu-officiel', tone: 'ok' },
  } satisfies SuiteStates<DeliverableRow['maturityStage']>,
  validation: {
    brouillon: { key: 'libelle.navigation.navigation-settings.brouillon', tone: 'neutral' },
    soumis_validation: { key: 'libelle.programme.etat.validation.soumis-validation', tone: 'warn' },
    a_reprendre: { key: 'libelle.programme.etat.validation.a-reprendre', tone: 'danger' },
    valide: { key: 'libelle.programme.etat.validation.valide', tone: 'ok' },
  } satisfies SuiteStates<DeliverableRow['validationStatus']>,
  synchro: {
    inconnu: { key: 'libelle.programme.etat.synchro.inconnu', tone: 'neutral' },
    synchronise: { key: 'libelle.programme.etat.synchro.synchronise', tone: 'ok' },
    derive: { key: 'libelle.programme.etat.synchro.derive', tone: 'warn' },
    absent_local: { key: 'libelle.programme.etat.synchro.absent-local', tone: 'danger' },
    promu: { key: 'libelle.programme.etat.synchro.promu', tone: 'ok' },
  } satisfies SuiteStates<DeliverableRow['syncStatus']>,
  typePreuve: {
    test_terrain: { key: 'libelle.programme.etat.type-preuve.test-terrain' },
    pr_ci: { key: 'libelle.programme.etat.type-preuve.pr-ci' },
    benchmark: { key: 'libelle.programme.etat.type-preuve.benchmark' },
    game_day: { key: 'libelle.programme.etat.type-preuve.game-day' },
    audit: { key: 'libelle.programme.etat.type-preuve.audit' },
  } satisfies SuiteStates<EvidenceRow['evidenceType']>,
  preuve: {
    pass: { key: 'libelle.programme.etat.preuve.pass', tone: 'ok' },
    partial: { key: 'libelle.programme.etat.preuve.partial', tone: 'warn' },
    fail: { key: 'libelle.programme.etat.preuve.fail', tone: 'danger' },
  } satisfies SuiteStates<EvidenceRow['result']>,
  categorieLacune: {
    profondeur: { key: 'libelle.programme.etat.categorie-lacune.profondeur' },
    cas_limite: { key: 'libelle.programme.etat.categorie-lacune.cas-limite' },
    hors_perimetre: { key: 'libelle.programme.etat.categorie-lacune.hors-perimetre' },
    evolution_outil_prg: { key: 'libelle.programme.etat.categorie-lacune.evolution-outil-prg' },
  } satisfies SuiteStates<GapRow['category']>,
  graviteLacune: {
    bloquant: { key: 'libelle.programme.etat.gravite-lacune.bloquant', tone: 'danger' },
    majeur: { key: 'libelle.programme.etat.gravite-lacune.majeur', tone: 'warn' },
    mineur: { key: 'libelle.programme.etat.gravite-lacune.mineur', tone: 'info' },
  } satisfies SuiteStates<GapRow['severity']>,
  lacune: {
    ouvert: { key: 'libelle.programme.etat.lacune.ouvert', tone: 'warn' },
    en_cours: { key: 'libelle.programme.etat.lacune.en-cours', tone: 'info' },
    resolu: { key: 'libelle.programme.etat.lacune.resolu', tone: 'ok' },
  } satisfies SuiteStates<GapRow['status']>,
  profondeur: {
    contour: { key: 'libelle.programme.etat.profondeur.contour', tone: 'neutral' },
    detaille: { key: 'libelle.programme.etat.profondeur.detaille', tone: 'info' },
    exhaustif: { key: 'libelle.programme.etat.profondeur.exhaustif', tone: 'ok' },
    eprouve: { key: 'libelle.programme.etat.profondeur.eprouve', tone: 'ok' },
  } satisfies SuiteStates<DeliverableSectionRow['depthLevel']>,
  decision: {
    en_attente: { key: 'libelle.programme.etat.decision.en-attente', tone: 'warn' },
    valide: { key: 'libelle.programme.etat.decision.valide', tone: 'ok' },
    a_reprendre: { key: 'libelle.programme.etat.decision.a-reprendre', tone: 'danger' },
  } satisfies SuiteStates<DecisionRow['decisionStatus']>,
  typeTicket: {
    incident: { key: 'libelle.programme.etat.type-ticket.incident' },
    maintenance: { key: 'libelle.programme.etat.type-ticket.maintenance' },
    demande: { key: 'libelle.programme.etat.type-ticket.demande' },
    exercice: { key: 'libelle.programme.etat.type-ticket.exercice' },
  } satisfies SuiteStates<TicketRow['ticketType']>,
  gravite: SUITE_SEVERITIES satisfies SuiteStates<TicketRow['severity']>,
  ticket: {
    nouveau: { key: 'libelle.navigation.cadre.nouveau', tone: 'warn' },
    qualifie: { key: 'libelle.programme.etat.ticket.qualifie', tone: 'warn' },
    en_cours: { key: 'libelle.programme.etat.ticket.en-cours', tone: 'info' },
    resolu: { key: 'libelle.programme.etat.ticket.resolu', tone: 'ok' },
    clos: { key: 'libelle.programme.etat.ticket.clos', tone: 'neutral' },
  } satisfies SuiteStates<TicketRow['status']>,
  evenement: {
    creation: { key: 'libelle.programme.etat.evenement.creation' },
    commentaire: { key: 'libelle.programme.etat.evenement.commentaire' },
    statut: { key: 'libelle.programme.etat.evenement.statut', tone: 'info' },
    diagnostic: { key: 'libelle.programme.etat.evenement.diagnostic' },
    capitalisation_kb: { key: 'libelle.programme.etat.evenement.capitalisation-kb', tone: 'ok' },
  } satisfies SuiteStates<TicketEventRow['eventType']>,
  categorieArticle: {
    incident_resolu: { key: 'libelle.programme.etat.categorie-article.incident-resolu' },
    runbook: { key: 'libelle.programme.etat.categorie-article.runbook' },
    architecture: { key: 'libelle.programme.etat.categorie-article.architecture' },
    procedure: { key: 'libelle.programme.etat.categorie-article.procedure' },
    postmortem: { key: 'libelle.programme.etat.categorie-article.postmortem' },
  } satisfies SuiteStates<KbArticleRow['category']>,
  article: {
    brouillon: { key: 'libelle.navigation.navigation-settings.brouillon', tone: 'warn' },
    publie: { key: 'libelle.programme.etat.article.publie', tone: 'ok' },
    archive: { key: 'libelle.programme.etat.article.archive', tone: 'neutral' },
  } satisfies SuiteStates<KbArticleRow['status']>,
  categorieMco: {
    sauvegarde: { key: 'libelle.astra.etat-du-site.sauvegarde' },
    integrite: { key: 'libelle.programme.etat.categorie-mco.integrite' },
    performance: { key: 'libelle.programme.etat.categorie-mco.performance' },
    securite: { key: 'libelle.programme.etat.categorie-mco.securite' },
    documentation: { key: 'libelle.programme.etat.categorie-mco.documentation' },
    supervision: { key: 'libelle.programme.etat.categorie-mco.supervision' },
  } satisfies SuiteStates<McoTaskRow['category']>,
  cadence: {
    quotidien: { key: 'libelle.programme.etat.cadence.quotidien' },
    hebdomadaire: { key: 'libelle.bpm.operation-editor.chaque-semaine' },
    mensuel: { key: 'libelle.bpm.operation-editor.chaque-mois' },
    trimestriel: { key: 'libelle.programme.etat.cadence.trimestriel' },
    ponctuel: { key: 'libelle.programme.etat.cadence.ponctuel' },
  } satisfies SuiteStates<McoTaskRow['cadence']>,
  tacheMco: {
    active: { key: 'libelle.programme.etat.tache-mco.active', tone: 'ok' },
    pause: { key: 'libelle.programme.etat.tache-mco.pause', tone: 'warn' },
    archivee: { key: 'libelle.programme.etat.tache-mco.archivee', tone: 'neutral' },
  } satisfies SuiteStates<McoTaskRow['status']>,
  passageMco: {
    ok: { key: 'libelle.programme.etat.passage-mco.ok', tone: 'ok' },
    warning: { key: 'libelle.programme.etat.passage-mco.warning', tone: 'warn' },
    fail: { key: 'libelle.programme.etat.passage-mco.fail', tone: 'danger' },
    never: { key: 'libelle.programme.etat.passage-mco.never', tone: 'neutral' },
  } satisfies SuiteStates<McoTaskRow['lastOutcome']>,
  declenchement: {
    manuel: { key: 'libelle.programme.etat.declenchement.manuel' },
    planifie: { key: 'libelle.programme.etat.declenchement.planifie' },
    nuit: { key: 'libelle.programme.etat.declenchement.nuit' },
  } satisfies SuiteStates<McoRunRow['triggerMode']>,
  releve: {
    ok: { key: 'libelle.programme.etat.releve.ok', tone: 'ok' },
    degraded: { key: 'libelle.programme.etat.releve.degraded', tone: 'warn' },
    critical: { key: 'libelle.programme.etat.releve.critical', tone: 'danger' },
  } satisfies SuiteStates<SupervisionCheckRow['status']>,
  sourceReleve: {
    manuel: { key: 'libelle.programme.etat.source-releve.manuel' },
    sonde: { key: 'libelle.programme.etat.source-releve.sonde' },
    nuit: { key: 'libelle.programme.etat.source-releve.nuit' },
  } satisfies SuiteStates<SupervisionCheckRow['source']>,
  familleOutil: {
    maintenance: { key: 'libelle.programme.etat.famille-outil.maintenance' },
    mco: { key: 'libelle.programme.etat.famille-outil.mco' },
    supervision: { key: 'libelle.programme.etat.famille-outil.supervision' },
    metier: { key: 'libelle.programme.etat.famille-outil.metier' },
    programme: { key: 'libelle.programme.etat.famille-outil.programme' },
  } satisfies SuiteStates<ToolFamilyCode>,
  outil: {
    operationnel: { key: 'libelle.programme.etat.outil.operationnel', tone: 'ok' },
    en_cours: { key: 'libelle.programme.etat.outil.en-cours', tone: 'info' },
    planifie: { key: 'libelle.programme.etat.outil.planifie', tone: 'neutral' },
  } satisfies SuiteStates<ToolEntryRow['status']>,
  ficheOutil: {
    inconnu: { key: 'libelle.programme.etat.fiche-outil.inconnu', tone: 'neutral' },
    synchronise: { key: 'libelle.programme.etat.fiche-outil.synchronise', tone: 'ok' },
    derive: { key: 'libelle.programme.etat.fiche-outil.derive', tone: 'warn' },
    pdf_manquant: { key: 'libelle.programme.etat.fiche-outil.pdf-manquant', tone: 'danger' },
    absent_local: { key: 'libelle.programme.etat.fiche-outil.absent-local', tone: 'danger' },
  } satisfies SuiteStates<NonNullable<ToolEntryRow['specShaStatus']>>,
} as const;
