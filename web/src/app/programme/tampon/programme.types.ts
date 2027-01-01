/** Contrats typés stricts (Frontière #1) de l'application N3 « Pilotage Programme V2 & Exploitation ». */

/** Un projet et une tâche de Programme sont ceux du noyau : mêmes états, mêmes priorités que partout ailleurs. */
export type ProjectStatus = 'planned' | 'active' | 'done' | 'paused' | 'onHold' | 'toResume' | 'toFinish';
export type ProjectTaskStatus = 'todo' | 'blocked' | 'doing' | 'done';
export type ProjectPriority = 'high' | 'medium' | 'low';

export interface ProgramSynthesis {
  id: string;
  code: string;
  title: string;
  status: string;
  vaguesTotal: number;
  projetsTotal: number;
  projetsTermines: number;
  livrablesTotal: number;
  livrablesSynchronises: number;
  livrablesPretsPromotion: number;
  livrablesPromus: number;
  maturiteMoyenneDixieme: number;
  evidencesPassTotal: number;
  gapsOuvertsTotal: number;
  gapsAutoEvolutionOuverts: number;
  decisionsEnAttente: number;
  decisionsValidees: number;
  avancementProgrammePct: number;
}

export interface ProgramItem {
  id: string;
  code: string;
  title: string;
  vision: string;
  status: string;
  targetRepoDir: string;
  officialRepoDir: string;
  revision: number;
  synthese?: ProgramSynthesis | null;
}

export interface WaveRow {
  id: string;
  programId: string;
  code: string;
  title: string;
  nature: string;
  waveOrder: number;
  status: string;
  projetsTotal: number;
  projetsTermines: number;
  projetsEnCours: number;
  projetsBloques: number;
  livrablesTotal: number;
  avancementPct: number;
}

export interface CriticalPathRow {
  id: string;
  programId: string;
  streamId: string | null;
  code: string;
  title: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  tachesTotal: number;
  tachesTerminees: number;
  tachesEnCours: number;
  tachesBloquees: number;
  jalonsTotal: number;
  jalonsEnRetard: number;
  avancementPonderePct: number;
  risquesOuverts: number;
  risqueScoreMax: number;
  dependancesBloquantes: number;
  livrablesTotal: number;
  santeProjet: 'sain' | 'vigilance' | 'critique';
}

/** L'argent d'un projet, ou du programme entier (`projectId` vide). Sans budget, les montants sont vides. */
export interface ProjectMoneyRow {
  id: string;
  programId: string;
  projectId: string | null;
  projetsDotes: number;
  projetsEnDepassement: number;
  ceilingCents: number | null;
  paidCents: number | null;
  engagedCents: number | null;
  remainingCents: number | null;
  uncommittedCents: number | null;
  /** Ce qui attend un accord : parts demandées par les tâches et dépassements. */
  pendingCents: number | null;
  consommePct: number | null;
  state: 'unallocated' | 'ok' | 'at-risk' | 'deficit';
  startDate: string | null;
  dueDate: string | null;
}

/** Un point qui attend le responsable, classé par la base ; `etape` est le prochain jalon. */
export interface AttentionRow {
  id: string;
  programId: string;
  rang: number;
  total: number;
  nature: 'budget' | 'accord' | 'jalon' | 'tache' | 'risque' | 'decision' | 'livrable' | 'etape';
  sourceId: string;
  projectId: string | null;
  code: string;
  title: string;
  projectTitle: string | null;
  dueDate: string | null;
  joursRetard: number | null;
  amountCents: number | null;
  score: number | null;
}

/** Un chiffre du cycle, calculé par le moteur ; `value` vide quand il n'est pas calculable. */
export interface CycleFigure {
  valueCents: number | null;
  unavailableReason: string | null;
}

export interface CycleSummary {
  /** Sans budget de vie ouvert, `budgets` est vide. */
  context: { period: { label: string }; budgets: readonly unknown[] };
  figures: Record<string, CycleFigure | undefined>;
}

export interface ProjectRow {
  id: string;
  programId: string;
  /** Sa vague ; null pour un projet ouvert ailleurs que dans Programme et pas encore rangé. */
  streamId: string | null;
  code: string;
  title: string;
  description?: string;
  level: string;
  priority: ProjectPriority;
  ownerRole: string;
  /** Il se déduit des tâches du projet : il ne se saisit pas. */
  status: ProjectStatus;
  dependsOn: string[];
  promptRef: string;
  startDate?: string | null;
  dueDate?: string | null;
  envelopeId?: string | null;
  envelopeAmountCents?: number | null;
  revision: number;
  cheminCritique?: CriticalPathRow | null;
  budget?: ProjectMoneyRow | null;
}

export interface ProjectTaskRow {
  id: string;
  programId: string;
  projectId: string | null;
  dependsOnTaskId: string | null;
  code: string;
  title: string;
  description: string;
  owner: string;
  status: ProjectTaskStatus;
  priority: ProjectPriority;
  startDate?: string | null;
  dueDate: string | null;
  plannedHours?: number | null;
  spentHours?: number;
  weight: number;
  isMilestone: boolean;
  revision: number;
}

export interface RiskRow {
  id: string;
  programId: string;
  projectId: string | null;
  code: string;
  title: string;
  category: 'technique' | 'exploitation' | 'securite' | 'planning' | 'qualite';
  probability: number;
  impact: number;
  status: 'identifie' | 'attenue' | 'materialise' | 'clos';
  mitigationPlan: string;
  owner: string;
  closedAt: string | null;
  revision: number;
}

export interface RiskMatrixSynthesis {
  id: string;
  risquesTotal: number;
  risquesOuverts: number;
  risquesCritiques: number;
  risquesMajeurs: number;
  risquesModeres: number;
  risquesMaterialises: number;
  risquesClos: number;
  risquesMitiges: number;
  tauxMitigationPct: number;
  scoreExpositionMax: number;
  scoreExpositionMoyen: number;
}

export interface RiskMatrixData {
  programId: string | null;
  synthese: RiskMatrixSynthesis;
  items: RiskRow[];
}

export interface ProjectDetailData {
  project: ProjectRow;
  stream: WaveRow | null;
  cheminCritique: CriticalPathRow | null;
  budget?: ProjectMoneyRow | null;
  tasks: ProjectTaskRow[];
  deliverables: DeliverableRow[];
  risks: RiskRow[];
  decisions: DecisionRow[];
}

export interface DeliverableScore {
  id: string;
  sectionsTotal: number;
  sectionsDetaillees: number;
  evidencesPass: number;
  gapsOuverts: number;
  gapsBloquants: number;
  criteresTotal: number;
  criteresValides: number;
  pretPromotion: boolean;
  scoreDixieme: number;
}

export interface DeliverableRow {
  id: string;
  programId: string;
  projectId: string;
  code: string;
  title: string;
  deliverableType: 'document_pdf' | 'app_n3' | 'outil_infra' | 'banc_test';
  maturityStage: 'brouillon_md' | 'ebauche_pdf' | 'en_approfondissement' | 'eprouve_terrain' | 'pret_promotion' | 'promu_officiel';
  validationStatus: 'brouillon' | 'soumis_validation' | 'a_reprendre' | 'valide';
  sourcePath: string;
  pdfPath: string;
  sha256Source: string;
  sha256Pdf: string;
  pagesCount: number;
  syncStatus: 'inconnu' | 'synchronise' | 'derive' | 'absent_local' | 'promu';
  lastSyncedAt: string | null;
  revision: number;
  score?: DeliverableScore | null;
}

export interface PromotionCheckRow {
  id: string;
  deliverableId: string;
  criterionCode: 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8';
  label: string;
  passed: boolean;
  checkedAt: string | null;
  comment: string;
  revision: number;
}

export interface EvidenceRow {
  id: string;
  deliverableId: string;
  evidenceType: 'test_terrain' | 'pr_ci' | 'benchmark' | 'game_day' | 'audit';
  summary: string;
  commandOrRef: string;
  result: 'pass' | 'partial' | 'fail';
  recordedAt: string;
}

export interface GapRow {
  id: string;
  programId: string;
  deliverableId: string | null;
  category: 'profondeur' | 'cas_limite' | 'hors_perimetre' | 'evolution_outil_prg';
  severity: 'bloquant' | 'majeur' | 'mineur';
  title: string;
  description: string;
  status: 'ouvert' | 'en_cours' | 'resolu';
  resolvedAt: string | null;
  revision: number;
}

export interface DecisionRow {
  id: string;
  programId: string;
  code: string;
  title: string;
  proposal: string;
  decisionStatus: 'en_attente' | 'valide' | 'a_reprendre';
  decidedAt: string | null;
  rationale: string;
  revision: number;
}

export interface TicketRow {
  id: string;
  programId: string | null;
  deliverableId: string | null;
  kbArticleId: string | null;
  code: string;
  ticketType: 'incident' | 'maintenance' | 'demande' | 'exercice';
  severity: 'P1' | 'P2' | 'P3' | 'P4';
  status: 'nouveau' | 'qualifie' | 'en_cours' | 'resolu' | 'clos';
  component: string;
  title: string;
  description: string;
  rootCause: string;
  resolution: string;
  runbookCode: string;
  openedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  revision: number;
}

export interface TicketEventRow {
  id: string;
  ticketId: string;
  eventType: 'creation' | 'commentaire' | 'statut' | 'diagnostic' | 'capitalisation_kb';
  author: string;
  message: string;
  fromStatus: TicketRow['status'] | null;
  toStatus: TicketRow['status'] | null;
  at: string;
}

export interface KbArticleRow {
  id: string;
  programId: string | null;
  deliverableId: string | null;
  code: string;
  title: string;
  category: 'incident_resolu' | 'runbook' | 'architecture' | 'procedure' | 'postmortem';
  status: 'brouillon' | 'publie' | 'archive';
  summary: string;
  content: string;
  tags: string[];
  sourceTicketId: string | null;
  sourceTicketCode: string | null;
  publishedAt: string | null;
  revision: number;
}

export interface KbExportBundle {
  schema: string;
  exportedAt: string;
  total: number;
  articles: KbArticleRow[];
}

export interface McoTaskRow {
  id: string;
  programId: string | null;
  code: string;
  title: string;
  category: 'sauvegarde' | 'integrite' | 'performance' | 'securite' | 'documentation' | 'supervision';
  cadence: 'quotidien' | 'hebdomadaire' | 'mensuel' | 'trimestriel' | 'ponctuel';
  commandHint: string;
  runbookCode: string;
  status: 'active' | 'pause' | 'archivee';
  autoOpenTicketOnFail: boolean;
  lastRunAt: string | null;
  lastOutcome: 'ok' | 'warning' | 'fail' | 'never';
  nextDueAt: string | null;
  revision: number;
}

export interface McoRunRow {
  id: string;
  taskId: string;
  linkedTicketId: string | null;
  triggerMode: 'manuel' | 'planifie' | 'nuit';
  outcome: 'ok' | 'warning' | 'fail';
  durationMs: number;
  summary: string;
  ranAt: string;
}

export interface SupervisionCheckRow {
  id: string;
  status: 'ok' | 'degraded' | 'critical';
  source: 'manuel' | 'sonde' | 'nuit';
  moteurPrincipalOk: boolean;
  moteurExploitationOk: boolean;
  rssMb: number;
  pgConnections: number;
  summary: string;
  capturedAt: string;
}

export type ToolFamilyCode = 'maintenance' | 'mco' | 'supervision' | 'metier' | 'programme';

export interface ToolEntryRow {
  id: string;
  code: string;
  title: string;
  categorie: 'metier' | 'programme' | 'exploitation';
  familyCode?: ToolFamilyCode;
  moteur: string;
  schemaName: string;
  routePath: string;
  version: string;
  protocolVersion: string;
  status: 'operationnel' | 'en_cours' | 'planifie';
  description: string;
  capabilities: string[];
  chubPrefix?: string;
  specFolder?: string;
  specPdfPath?: string;
  specSourcePath?: string;
  specVersion?: string;
  specShaStatus?: 'inconnu' | 'synchronise' | 'derive' | 'pdf_manquant' | 'absent_local';
  specPages?: number;
  revision: number;
}

export interface ToolFamilyGroup {
  id: string;
  ordre: number;
  dossier: string;
  libelle: string;
  description: string;
  outils: ToolEntryRow[];
}

export interface ToolCatalogueFamillesData {
  manifesteDisponible: boolean;
  manifestePath: string;
  versionPlateforme: string | null;
  commitReference: string | null;
  synchronises: number;
  derives: number;
  totalManifeste: number;
  familles: ToolFamilyGroup[];
  items: ToolEntryRow[];
}

export interface ExploitationStats {
  id: string;
  ticketsTotal: number;
  ticketsOuverts: number;
  ticketsP1Ouverts: number;
  ticketsP2Ouverts: number;
  ticketsResolus: number;
  ticketsClos: number;
  ticketsCapitalisesKb: number;
  tauxCapitalisationKbPct: number;
  mttrMinutes: number;
  kbTotal: number;
  kbPublies: number;
  mcoTachesActives: number;
  mcoTachesEnRetard: number;
  mcoRunsTotal: number;
  mcoRunsOk: number;
  mcoTauxReussitePct: number;
  outilsTotal: number;
  outilsOperationnels: number;
  sondesTotal: number;
  sondesOk: number;
  disponibilitePct: number;
  dernierStatutSupervision: string;
}

export interface DerniereNuitInfo {
  le: string | null;
  etat: string;
  dureeMs: number;
  anomalies: number;
  sauvegarde: string | null;
  restaurationReussie: boolean;
}

export interface ProcessusLiveInfo {
  rssMb: number;
  heapUsedMb: number;
  uptimeSeconds: number;
  nodeVersion: string;
}

export interface ProgramCockpitData {
  initialise: boolean;
  programId: string | null;
  programmes: ProgramItem[];
  syntheseProgramme: ProgramSynthesis | null;
  feuilleRoute: WaveRow[];
  cheminCritique?: CriticalPathRow[];
  risquesMatrice?: RiskMatrixSynthesis;
  statsExploitation: ExploitationStats;
  derniersTickets: TicketRow[];
  decisionsEnAttente: DecisionRow[];
  budget?: ProjectMoneyRow | null;
  attention?: AttentionRow[];
  prochaineEtape?: AttentionRow | null;
  derniereNuit: DerniereNuitInfo | null;
  processus: ProcessusLiveInfo;
}

export interface DeliverableSectionRow {
  id: string;
  deliverableId: string;
  sectionCode: string;
  title: string;
  depthLevel: 'contour' | 'detaille' | 'exhaustif' | 'eprouve';
  isExtension: boolean;
  notes: string;
  revision: number;
}

export interface AutoEvolutionStats {
  id: string;
  total: number;
  ouverts: number;
  enCours: number;
  resolus: number;
  bloquants: number;
  majeurs: number;
  mineurs: number;
  tauxResolutionPct: number;
}

export interface AutoEvolutionData {
  programId: string | null;
  stats: AutoEvolutionStats;
  items: GapRow[];
}

export interface RealMcoExecution {
  commandKey: string;
  outcome: 'ok' | 'fail';
  exitCode: number;
  durationMs: number;
  summary: string;
  output: string;
}

export interface DeliverableDetailData {
  deliverable: DeliverableRow;
  score: DeliverableScore | null;
  sections: DeliverableSectionRow[];
  evidences: EvidenceRow[];
  gaps: GapRow[];
  checks: PromotionCheckRow[];
  tickets: TicketRow[];
  kbArticles: KbArticleRow[];
}

export interface TicketDetailData {
  ticket: TicketRow;
  events: TicketEventRow[];
  kbArticle: KbArticleRow | null;
}

export interface KbDetailData {
  article: KbArticleRow;
  sourceTicket: TicketRow | null;
}

export interface SupervisionData {
  processus: ProcessusLiveInfo;
  derniereNuit: DerniereNuitInfo | null;
  stats: ExploitationStats;
  checks: SupervisionCheckRow[];
}

export interface ProjectEnvelopeFigures {
  ceilingCents: number;
  engagedCents: number;
  paidCents: number;
  availableCents: number;
  remainingCents: number;
  state: string;
  statusLabel: string;
}

export interface ProjectBudgetData {
  projectId: string;
  projectCode: string;
  hasEnvelope: boolean;
  envelopeId?: string | null;
  envelope: {
    id: string;
    status: string;
    fundingSource: string;
    amountCents: number;
    revision: number;
  } | null;
  figures: ProjectEnvelopeFigures | null;
}

export interface TicketSlaRow {
  id: string;
  severity: string;
  slaCibleHeures: number;
  total: number;
  ouverts: number;
  resolus: number;
  horsSlaOuverts: number;
  conformiteSlaPct: number;
  mttrMinutes: number;
  evenementsOpsTotal: number;
  evenementsIa: number;
  evenementsOutil: number;
  evenementsHumain: number;
}

export interface TicketSlaData {
  global: TicketSlaRow;
  severites: TicketSlaRow[];
}

export interface KbSuggestionItem {
  id: string;
  code: string;
  title: string;
  category: string;
  summary: string;
  tags: string[];
  score: number;
}

export interface DecisionMarkdownExport {
  decisionId: string;
  code: string;
  filename: string;
  markdown: string;
}

export interface GanttData {
  items: import('../../suite-cadre').SuiteGanttItem[];
  total: number;
  hasAnyCycle: boolean;
  criticalTasks: number;
}
