import { listeDuSite } from './listes';
// Contrats lus depuis l'API J1. Le site restitue ces projections ; il ne recalcule pas les règles métier.

export type TaskStatus = 'todo' | 'blocked' | 'doing' | 'done';
export type ProjectStatus = 'planned' | 'active' | 'done' | 'paused' | 'onHold' | 'toResume' | 'toFinish';
export type Priority = 'low' | 'medium' | 'high';

/** Libellés des statuts de tâche : liste système réglable (Réglages › Formats et listes). */
export const TASK_STATUS_LABEL = listeDuSite<TaskStatus>('taches.statut');

/** Colonnes des tableaux de tâches : ordre fixé par le code, libellés lus dans la liste système des statuts. */
export const COLUMNS: { readonly id: TaskStatus; readonly label: string }[] = (['todo', 'blocked', 'doing', 'done'] as const).map((id) => ({
  id,
  get label() { return TASK_STATUS_LABEL[id] ?? id; },
}));

/** Libellés des priorités : liste système réglable. */
export const PRIORITY_LABEL = listeDuSite<Priority>('projets.priorite');

interface ObjectMeta {
  id: string;
  kind: string;
  userId: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  provenance: { command: string; requestKey: string | null; at: string };
}

export interface CoreProject extends ObjectMeta {
  title: string;
  description: string;
  priority: Priority;
  startDate: string | null;
  dueDate: string | null;
}

export interface Task extends ObjectMeta {
  title: string;
  description: string;
  projectId: string | null;
  status: TaskStatus;
  plannedHours: number | null;
  spentHours: number;
  startDate: string | null;
  dueDate: string | null;
}

export interface TimeAggregates {
  taskCount: number;
  estimatedTaskCount: number;
  missingEstimateCount: number;
  plannedHoursKnown: number;
  plannedIsPartial: boolean;
  spentHoursTotal: number;
  spentToPlannedPercent: number | null;
}

export interface ProjectView {
  projectId: string;
  status: ProjectStatus;
  statusLabel: string;
  column: TaskStatus;
  columnLabel: string;
  explanation: string;
  taskIds: string[];
  countsByStatus: Record<TaskStatus, number>;
  doneCount: number;
  completionPercent: number;
  time: TimeAggregates;
}

export interface Enrichment {
  kind: 'life' | 'standard';
  branches?: { budgetId: string; budgetName: string; coreProjectId: string; projectTitle: string | null }[];
  label: string;
  budgetId: string;
  budgetName: string;
  parentBudgetId: string | null;
  parentBudgetName?: string | null;
  patrimoineId?: string | null;
  bpmCompositionId?: string | null;
}

export interface ProjectPathways {
  canAddTask: boolean;
  isTaskDestination: boolean;
  tasksCanChangeProject: boolean;
  note: string | null;
}

export interface ProjectSummary {
  project: CoreProject;
  view: ProjectView;
  enrichment: Enrichment | null;
  pathways: ProjectPathways;
}

export interface TaskView {
  task: Task;
  projectTitle: string | null;
  qualification: { code: string; label: string; budgetIdDerived: string | null };
  pathways: { canChangeProject: boolean };
}

export interface ProjectDetail extends ProjectSummary {
  tasks: TaskView[];
  branches: { budgetId: string; budgetName: string; coreProjectId: string; projectTitle: string | null }[];
  financial: { status: string; note: string };
  replayed?: boolean;
}

export interface TaskMutationResult extends TaskView {
  written?: boolean;
  replayed?: boolean;
  affectedProjects?: ProjectSummary[];
  /** Effets des niveaux supérieurs dans la même écriture (ex. retour d'un projet au budget de vie). */
  effects?: { module: string; kind: string; message: string; ids: string[] }[];
}

export interface TestUser {
  id: string;
  label: string;
  userType: string;
  userTypeLabel: string;
  principalBudgetId: string | null;
  bpmCompositionId: string | null;
  cycleState: 'active' | 'to_configure' | null;
  /** Opérations et définitions récurrentes du user. */
  entryCount?: number;
}

export interface UserType {
  key: string;
  label: string;
}

/** Résultat de la composition initiale (niveau 3) déclenchée par la création d'un user. */
export interface UserBundleResult {
  userId: string;
  coreProjectId: string;
  budgetId: string;
  patrimoineId: string;
  bpmCompositionId: string;
  cycleLinkId: string;
  replayed: boolean;
}

export interface ApiErrorBody {
  code: string;
  action: string | null;
  message: string;
  details?: Record<string, unknown> & { current?: unknown; field?: string };
}

// ---------------------------------------------------------------------------
// Calcul : chaque chiffre présenté est une métrique dont la formule est administrée.
// ---------------------------------------------------------------------------

export type MetricUnit = 'EUR' | '%';

export interface FigureSource {
  id: string;
  kind: string;
  label: string;
  amount: number | null;
  date: string | null;
  status?: string;
}

/** Entrée d'une explication : variable (données sources) ou métrique imbriquée. */
export interface FigureInput {
  name: string;
  type: 'variable' | 'metric' | 'unknown';
  label: string;
  unit?: MetricUnit;
  module?: string;
  description?: string | null;
  value: number | null;
  status: 'ok' | 'unavailable';
  note?: string | null;
  sources: FigureSource[];
  // métrique imbriquée
  formula?: string;
  explanation?: string;
  parameter?: MetricParameterRef;
  inputs?: FigureInput[];
}

export interface MetricParameterRef {
  key: string;
  revision: number | null;
  origin: string;
  updatedAt?: string | null;
  isDefault?: boolean;
}

export interface Period {
  key: string;
  start: string;
  end: string;
  label: string;
  status?: 'closed' | 'ended' | 'current' | 'future';
  closureId?: string | null;
  /** ID_CYCLE (MMMAA_NNNNN, ex. NOV26_00001) : enregistré à l'ouverture du cycle dans la table CL_cycles. */
  idCycle?: string | null;
  /** Le cycle est-il enregistré (CL_cycles) ? Sinon son ID est celui qu'il recevra à son ouverture. */
  opened?: boolean;
}

/** Évaluation d'un chiffre : valeur ET chemin de calcul jusqu'aux objets sources. */
export interface FigureEvaluation {
  key: string;
  label: string;
  unit: MetricUnit;
  decimals: number;
  description: string | null;
  module: string;
  value: number | null;
  status: 'ok' | 'unavailable';
  unavailableReason: string | null;
  formula: string;
  parameter: MetricParameterRef;
  explanation: string;
  inputs: FigureInput[];
  period: Period | null;
  /** Période close : valeur enregistrée à la clôture (C01), jamais recalculée. */
  recorded?: boolean;
  recordedAt?: string;
  closureId?: string;
  note?: string;
}

/** Écart entre la valeur enregistrée à la clôture et un recalcul avec la formule courante (C01). */
export interface FigureComparison {
  key: string;
  label: string;
  recorded: number | null;
  recomputed: number | null;
  recordedFormula: string | null;
  currentFormula: string;
}

/** Aperçu de clôture (C02) : même contrat que la commande ; montant réellement capitalisé. */
export interface ClosingPreview {
  periodKey: string;
  periodLabel: string;
  capitalizationDate: string;
  resultCents: number;
  result: number;
  formula: string;
  parameter: MetricParameterRef;
  explanation: string;
  stockBefore: number | null;
  stockAfter: number | null;
  conditions: string[];
}

// ---------------------------------------------------------------------------
// Niveau 2 : Budget et Patrimoine (interfaces de test)
// ---------------------------------------------------------------------------

export type Direction = 'income' | 'charge';

export interface CostCenter {
  ref: string;
  key?: string;
  id?: string;
  label: string;
  direction: Direction;
  directionLabel: string;
  standard: boolean;
}

export interface Operation extends ObjectMeta {
  budgetId: string;
  budgetName: string | null;
  direction: Direction;
  directionLabel: string;
  label: string;
  amountCents: number;
  amount: number;
  date: string;
  status: 'planned' | 'realized';
  realizedAmountCents: number | null;
  realizedAmount: number | null;
  realizedDate: string | null;
  standardCostCenter: string | null;
  costCenterId: string | null;
  costCenterRef: string;
  costCenterLabel: string | null;
}

export interface BudgetObject extends ObjectMeta {
  role: 'life' | 'standard';
  name: string;
  coreProjectId: string;
  parentBudgetId: string | null;
  projectTitle: string | null;
  parentBudgetName: string | null;
  operationCount: number;
  realizedCount: number;
}

export interface Capitalization extends ObjectMeta {
  patrimoineId: string;
  amountCents: number;
  amount: number;
  date: string;
  label: string;
  source: { kind: string; id: string } | null;
}

export interface PatrimoineRead {
  patrimoine: ObjectMeta & {
    label: string;
    coreProjectId: string;
    principalBudgetId: string;
    openingStockCents: number | null;
    openingStock: number | null;
    openingDate: string | null;
    objectiveCents: number | null;
    objective: number | null;
  };
  capitalizations: Capitalization[];
  raw: { openingStock: number | null; capitalized: number };
}

// ---------------------------------------------------------------------------
// Niveau 3 : application BPM
// ---------------------------------------------------------------------------

export type CycleFrequency = 'monthly' | 'quarterly' | 'weekly' | 'biweekly';

export interface CycleLink extends ObjectMeta {
  bpmCompositionId: string;
  frequency: CycleFrequency;
  /** Présent uniquement lorsque l’application autorise plusieurs cadences (`cycle.cadencesAutorisees`). */
  availableFrequencies?: CycleFrequency[];
  anchorDay: number | null;
  startDate: string | null;
  state: 'active' | 'to_configure';
  periods: Period[]; // une page, du plus récent au plus ancien (C10)
  periodsTotal: number;
  nextBefore: number | null;
  currentKey: string | null;
  firstOpenKey: string | null;
}

export interface Closure extends ObjectMeta {
  cycleLinkId: string;
  budgetId: string;
  patrimoineId: string;
  capitalizationId: string;
  periodKey: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  resultCents: number;
  result: number;
  budgetBalanceAfterCents: number;
  calculation: { metric: string; formula: string; parameter: MetricParameterRef; explanation: string; inputs: { name: string; label: string; value: number | null }[] };
  sourceOperationIds: string[];
}

export interface DashboardSection {
  id?: string;
  title: string;
  metrics: string[];
}

export interface LifeProject {
  budgetId: string;
  name: string;
  coreProjectId: string;
  project: CoreProject;
  view: ProjectView;
}

export interface BpmDashboard {
  user: { id: string; label: string; userType: string; userTypeLabel: string };
  composition: { id: string; budgetId: string; patrimoineId: string; coreProjectId: string };
  cycle: CycleLink | null;
  period: Period | null;
  closure: Closure | null;
  closing: { possible: boolean; reason: string | null; preview: ClosingPreview | null };
  sections: DashboardSection[];
  figures: Record<string, FigureEvaluation>;
  comparison: FigureComparison[];
  operations: Operation[];
  lifeProjects: LifeProject[];
  patrimoine: { id: string; revision: number; openingStock: number | null; openingDate: string | null; objective: number | null };
}

// ---------------------------------------------------------------------------
// Administration
// ---------------------------------------------------------------------------

export interface ModuleDescription {
  id: string;
  label: string;
  level: 0 | 1 | 2 | 3;
  levelLabel: string;
  dependsOn: string[];
  kinds: string[];
  parameters: number;
  variables: number;
  metrics: number;
  role?: string | null;
  roleLabel?: string | null;
  /** Une application seulement : la signature de ses appels et les services qu'elle appelle. */
  signature?: string;
  servicesAppeles?: string[];
}

export interface ParameterHistoryEntry {
  revision: number;
  value: unknown;
  at: string;
  note: string | null;
  previous: unknown;
}

export interface EffectiveParameter {
  key: string;
  label: string;
  description: string | null;
  module: string;
  group: string;
  type: 'formula' | 'number' | 'integer' | 'text' | 'list' | 'object' | 'boolean';
  scope: string;
  unit: string | null;
  /** Bornes d'un entier ou d'un nombre (null : sans borne). */
  min?: number | null;
  max?: number | null;
  /** Valeurs admises d'un choix (paramètre d'une application autonome, apparence, CHUB). */
  choices?: (string | number)[];
  /** Libellé de chaque valeur admise, quand le grand noyau le donne (apparence). */
  choiceLabels?: Record<string, string>;
  value: unknown;
  defaultValue: unknown;
  origin: 'administration' | 'défaut du code';
  revision: number;
  updatedAt: string | null;
  history: ParameterHistoryEntry[];
}

/** Un groupe d'applications qui peuvent s'appeler entre elles tant qu'il est actif. */
export interface GroupeDApplications { id: string; libelle: string; actif: boolean; membres?: string[] }
/** Un comportement d'un service, tel qu'une application l'attend. */
export interface ReglageDApplication extends Omit<EffectiveParameter, 'origin' | 'history'> {
  origin: 'module' | 'profil livré' | 'application';
  /** La valeur commune du module, que suivent les appels sans application. */
  valeurDuModule: unknown;
  note: string | null;
  historique: (ParameterHistoryEntry & { by: SettingsAuthor | null; isDefault: boolean })[];
}
export interface ApplicationDeclaree { signature: string; appId: string; libelle: string; niveau: number; actif: boolean; groupes: GroupeDApplications[] }
/** La page de configuration d'un module : ce qu'il est, ses paramètres, et ce qu'en attend chaque application. */
export interface PageDuModule {
  module: ModuleDescription;
  parametres: EffectiveParameter[];
  /** Paramètres qui ont leur propre page dans Réglages (libellés, formules, listes, textes) : seulement comptés. */
  ailleurs: { page: string; label: string; nombre: number }[];
  application: (ApplicationDeclaree & { services: { id: string; label: string; reglages: number }[] }) | null;
  applications: (ApplicationDeclaree & { parametres: ReglageDApplication[] })[];
}

/** Auteur d'un réglage, tel qu'il s'appelait quand il a agi. */
export interface SettingsAuthor { id: string; label: string | null }

/** Une valeur prise par un paramètre (Réglages › Historique). */
/** Familles des réglages et niveaux de droit (Réglages › Droits). */
/** Familles des pages de Réglages ; chaque application autonome a en plus la sienne (`aa.<appli>`). */
export type FamillePageReglages = 'calculs' | 'formats' | 'parametres' | 'vocabulaire' | 'historique';
export type FamilleApplication = `aa.${string}`;
export type FamilleReglages = FamillePageReglages | FamilleApplication;
export type NiveauReglages = 'aucun' | 'voir' | 'regler';
export type DroitsReglages = Record<FamillePageReglages, NiveauReglages> & { [famille: FamilleApplication]: NiveauReglages };
export interface FamilleReglagesDef { key: FamilleReglages; label: string; page: string; application?: string; suit?: FamillePageReglages }
export interface MesDroitsReglages { familles: FamilleReglagesDef[]; niveaux: NiveauReglages[]; droits: DroitsReglages }
export interface CompteEtDroits {
  userId: string;
  label: string;
  role: string;
  droits: DroitsReglages;
  revision: number;
  updatedAt: string | null;
  by: { id: string; label: string | null } | null;
}
export interface DroitsDesComptes { familles: FamilleReglagesDef[]; niveaux: NiveauReglages[]; comptes: CompteEtDroits[] }

export interface SettingsJournalEntry {
  key: string;
  label: string;
  group: string;
  module: string;
  type: EffectiveParameter['type'];
  revision: number;
  at: string;
  value: unknown;
  previous: unknown;
  note: string | null;
  by: SettingsAuthor | null;
  restoredFrom: string | null;
  isDefault: boolean;
}

export interface SettingsJournal { entries: SettingsJournalEntry[]; total: number; parameters: number; offset?: number }
/** Fichier d'export des réglages du site (Réglages › Historique). */
export interface SettingsExport { format: 'rjs-forecast-reglages'; version: number; exportedAt: string; parameters: number; values: Record<string, { value: unknown; isDefault: boolean }> }

/** Ce que changerait la restauration d'un point, paramètre par paramètre. */
export interface SettingsSnapshotChange { key: string; label: string; group: string; from: unknown; to: unknown; toDefault: boolean; revision: number }

export interface SettingsSnapshot {
  id: string;
  label: string;
  note: string | null;
  at: string;
  by: SettingsAuthor | null;
  automatic: boolean;
  /** Point venu d'un fichier importé. */
  imported?: boolean;
  parameters: number;
  administered: number;
  changes: SettingsSnapshotChange[];
  ignored: string[];
  /** Préférences du profil gardées par le point (null : aucune) ; `autreProfil` : celles d'un autre profil, laissées de côté. */
  preferences?: { profil: string | null; autreProfil: boolean; propres: number; changes: { key: string; label: string; from: unknown; to: unknown }[] } | null;
}

export interface MetricDefinitionRow {
  key: string;
  label: string;
  unit: MetricUnit;
  decimals: number;
  group: string | null;
  module: string;
  description: string | null;
  formula: string;
  defaultFormula: string;
  references: string[];
  parameter: { key: string; revision: number; origin: string; updatedAt: string | null; history: ParameterHistoryEntry[] };
}

export interface FormulaReference {
  name: string;
  type: 'variable' | 'metric';
  label: string;
  unit: string;
  module: string;
  description: string | null;
}

/** Calcul de base : chiffre repris plus d'une fois dans le site (Réglage du site › Calculs de base). */
export interface CalculDeBase extends Omit<MetricDefinitionRow, 'parameter'> {
  defaultLabel: string;
  /** Formule administrée (null pour un agrégat du serveur, dont la règle est en clair). */
  parameter: MetricDefinitionRow['parameter'] | null;
  /** Calcul du serveur : « formule » ou « agregat » (formule par ligne, additionnée), tous deux modifiables ; absent pour un chiffre de la période. */
  sorte?: 'formule' | 'agregat';
  /** Champs servis qui portent ce calcul du serveur. */
  champs?: string[];
  /** Agrégat : sa règle d'origine écrite en clair. */
  regle?: string;
  /** Agrégat : la forme de ligne lue (source des lignes) ; `objet` null quand elle est propre à l'agrégat. */
  ligne?: { cle: string; label: string; objet: string | null };
  /** Agrégat : les sources possibles (formes qui lisent le même objet, celle d'origine en premier). */
  sources?: { cle: string; label: string; references: string[] }[];
  /** Agrégat : le paramètre de choix de la source (null s'il n'y a qu'une source possible). */
  sourceParameter?: { key: string; revision: number; origin: string; updatedAt: string | null; value: string; defaultValue: string } | null;
  usages: { page: string; label: string; target?: import('../platform/target').SemanticTarget | null }[];
  reusedBy: { key: string; label: string }[];
  /** Nom renommable (chiffres de la période) ; null pour un calcul du serveur. */
  labelParameter: { key: string; revision: number; origin: string; updatedAt: string | null } | null;
  evaluation: FigureEvaluation;
  /** « donnees » : la formule ne lit que des données saisies ; « chiffres » : elle reprend d'autres calculs. */
  source: 'donnees' | 'chiffres';
  /** Pages qui l'affichent + calculs qui le reprennent. */
  occurrences: number;
  /** Au moins deux occurrences. */
  repris: boolean;
}

/** Un chiffre calculé par l'écran (hors registre), relevé dans les sources du site. */
export interface CalculALEcran {
  expression: string;
  raison: string;
  format: string | null;
}
/** Un écran (page ou bloc) et la provenance des chiffres qu'il affiche. */
export interface EcranControle {
  composant: string;
  titre: string | null;
  fichier: string;
  affichages: number;
  registre: number;
  bruts: number;
  calculs: number;
  sansFormat: number;
  conformite: number;
  detailCalculs: CalculALEcran[];
  detailSansFormat: string[];
}
/** Un champ fourni par le serveur et affiché tel quel. */
/** Un champ du dictionnaire des champs : un chiffre affiché tel quel, son nom et sa source (api/src/produit/champs.mjs). */
export interface ChampBrut {
  champ: string;
  nom: string | null;
  nature: 'registre' | 'serveur' | 'site' | 'saisi' | 'cloture' | 'ecran' | 'inconnue';
  natureLabel: string;
  /** Calculs de base du registre que ce champ reprend. */
  calculs: string[];
  /** Lignes qui donnent sa valeur au champ (trois au plus). */
  definitions: { fichier: string; ligne: number; expression: string }[];
  occurrences: number;
  ecrans: string[];
  /** Nom d'origine (déclaré dans le code), quand le nom a été réglé. */
  nomDOrigine?: string | null;
  /** Paramètre du nom (`metric-label.champ.<champ>`), réglable dans Réglages › Calculs de base. */
  labelParameter?: { key: string; revision: number; origin: string; updatedAt: string | null };
}
/** Familles de la carte des réglages (m_moteur/api/m_services/m_introspection/m_settings_map.mjs). */
export type FamilleDeLaCarte = 'calculs' | 'textes' | 'termes' | 'formats' | 'listes' | 'seuils' | 'parametres';
/** Une page du site dans la carte des réglages : son écran, ses composants et les réglages qui la pilotent. */
export interface PageDeLaCarte {
  url: string;
  label: string;
  section: string | null;
  application: boolean;
  ecran: string | null;
  source: string | null;
  composants: string[];
  reglages: Record<FamilleDeLaCarte, string[]>;
  totaux: Record<FamilleDeLaCarte, number>;
}
/** Carte des réglages (GET /api/admin/reglages/carte) : les pages et leurs réglages, et pour chaque réglage ses pages. */
export interface CarteDesReglages {
  familles: { cle: FamilleDeLaCarte; label: string }[];
  pages: PageDeLaCarte[];
  reglages: Record<FamilleDeLaCarte, Record<string, string[]>>;
  pagesSansEcran: string[];
  composantsHorsPages: string[];
  totaux: { pages: number } & Record<FamilleDeLaCarte, number>;
}
/** Source d'un morceau de texte (Réglages › RJSF TM › Sources du contenu). */
export type SourceDuContenu = 'statique' | 'terme' | 'saisi' | 'base' | 'calcule' | 'ecran' | 'liste' | 'format' | 'accord';
/** Un trou de valeur d'un texte : ce que le code lui donne, d'où ça vient et comment c'est mis en forme. */
export interface ValeurDuTexte {
  nom: string;
  sources: SourceDuContenu[];
  formats: string[];
  /** La liste système d'un trou {liste:clé|valeur}. */
  liste?: string;
  appels: { nom: string; expression: string; source: SourceDuContenu; formats: string[]; detail: string; champ?: string; cote: 'site' | 'serveur'; fichier: string; ligne: number; composant: string | null }[];
}
/** Les sources du contenu (GET /api/admin/reglages/sources). */
export interface SourcesDuContenu {
  sources: { cle: SourceDuContenu; label: string; reglage: string; lead: string; textes: number }[];
  textes: { cle: string; famille: string; termes: string[]; accords: number; valeurs: ValeurDuTexte[]; noms?: { cle: string; source: SourceDuContenu }[]; sources: SourceDuContenu[]; pages: string[] }[];
  totaux: { textes: number; statiques: number; avecValeurs: number; valeursSansAppel: number };
}
/** Un réglage lu avec sa révision (pour l'écrire sans écraser un changement concurrent). */
export interface ReglageLu { key: string; value: string; revision: number; origin: string; updatedAt: string | null }
/** Une entrée demandée à l'utilisateur (Réglages › Calculs › Champs saisis, GET /api/admin/reglages/saisies). */
export interface ChampSaisi {
  champ: string;
  type: 'text' | 'date' | 'money' | 'integer' | 'oneOf' | 'hours';
  typeLabel: string;
  valeursPossibles: string;
  nom: string | null;
  nomDOrigine: string | null;
  description: string | null;
  descriptionDOrigine: string | null;
  /** Le champ du dictionnaire des champs qui reprend ce nombre : le nom est alors celui du calcul (un seul nom). */
  champDuDictionnaire: string | null;
  labelKey: string;
  descriptionKey: string;
  labelParameter: ReglageLu | null;
  descriptionParameter: ReglageLu | null;
  modules: string[];
  controles: { type: string; fichier: string; ligne: number }[];
  ecrans: { fichier: string; composant: string | null; /** Le titre du bloc où l'on saisit (clé des textes du site). */ titreCle: string | null; pages: { url: string; label: string; section: string | null }[] }[];
}
/** Champs figés (GET /api/admin/champs-figes) : posés une fois, corrigés par l'administration seule, avec un motif. */
export interface CorrectionDeChamp { champ: string; field: string; ancienne: number | string | null; nouvelle: number | string | null; motif: string; by: { id: string; label: string | null } | null; at: string }
export interface ChampFigeDUnCompte { userId: string; label: string; recordId: string | null; revision: number | null; valeur: number | string | null; renseigne: boolean; corrections: CorrectionDeChamp[] }
export interface ChampFige { champ: string; kind: string; field: string; type: string; users: ChampFigeDUnCompte[] }
export interface ChampsFiges { champs: ChampFige[] }
export interface ChampsSaisis {
  champs: ChampSaisi[];
  totaux: { champs: number; reliesAuxCalculs: number; sansEcran: number; pages: number };
}
/** Contrôle des écrans : provenance de chaque chiffre affiché par le site (GET /api/admin/controle-ecrans). */
export interface ControleEcrans {
  formats: string[];
  totaux: {
    ecrans: number; ecransConformes: number; affichages: number; registre: number; bruts: number; calculs: number; sansFormat: number; conformite: number; champs: number;
    /** Chiffres affichés dont la source est nommée (registre, ou champ du dictionnaire à source connue), et leur part. */
    nommes: number; couverture: number; champsSansNom: number; champsSansSource: number; parNature: Record<string, number>;
  };
  ecrans: EcranControle[];
  champs: ChampBrut[];
}

export interface CalculsDeBase {
  period: Period | null;
  calculs: CalculDeBase[];
  functions: string[];
  references: FormulaReference[];
}

export interface MetricCatalog {
  metrics: MetricDefinitionRow[];
  references: FormulaReference[];
  functions: string[];
}

export interface JournalEntry {
  at: string;
  command: string;
  userId: string | null;
  requestKey: string | null;
  created: string[];
  updated: string[];
  outcome: string;
}

export interface RecentError {
  at: string;
  command: string;
  userId: string | null;
  code: string;
  message: string;
}

/** Un mot qui a, dans le site, le sens que RJS_Forecast lui donne (Réglages › Vocabulaire). */
/** Un mot du dictionnaire du socle : sa clé stable (phrases à trous `{terme:cle}`), son genre et son pluriel facultatif. */
export interface MotDuSite { cle?: string; mot: string; famille: string; definition: string; refuses: string[]; genre?: 'm' | 'f'; pluriel?: string }
/** Un verbe de bouton, son sens et les verbes qu'il remplace. */
export interface VerbeDuSite { verbe: string; sens: string; ecartes: string[] }
export interface Vocabulaire {
  familles: string[];
  mots: MotDuSite[];
  verbes: VerbeDuSite[];
  parameters: { key: string; label: string; description: string | null; value: unknown; defaultValue: unknown; revision: number; origin: string }[];
  /** Les phrases que le serveur écrit pour les écrans, réglables (vocabulaire.textes). */
  textesDeLInterface?: TextesDeLInterface;
}
/** Un texte de l'interface : sa clé, sa famille, le texte en vigueur, celui d'origine et les valeurs `{nom}` qu'il peut employer. */
export interface TexteDeLInterface { cle: string; famille: string; texte: string; origine: string; valeurs: string[]; termes?: string[]; accords?: number }
/** RJSF Texte Management (Réglages › RJSF Texte Management). */
export interface TermeEnVigueur { cle: string; mot: string; genre: 'm' | 'f'; pluriel?: string; formes: { le: string; un: string; pluriel: string }; emplois: number }
export interface CasDeSituation { quand: string; ton: 'alert' | 'watch' | 'unknown' | 'ok'; tonLibelle: string; cle: string | null; texte: string | null; reglable: boolean }
export interface SituationDeclaree { cle: string; famille: string; titre: string; ou: string; source: string; cas: CasDeSituation[]; reglables: number; enDur: number }
/** Un emploi d'un terme du dictionnaire à relire (Réglages › RJSF Texte Management › Débug). */
export interface AmbiguiteDuTexte {
  cle: string;
  terme: string;
  raison: 'sens' | 'genre' | 'affichage';
  detail?: string;
  avant: string;
  apres?: string;
}
export interface RjsfTexte {
  termes: TermeEnVigueur[];
  situations: SituationDeclaree[];
  chiffres: { textes: number; aTrous: number; accords: number; termesEmployes: number };
  debug: AmbiguiteDuTexte[];
  reglages: { key: string; label: string; description: string | null; value: unknown; defaultValue: unknown; revision: number; origin: string; choices?: string[]; choiceLabels?: Record<string, string> }[];
  textesDeLInterface: TextesDeLInterface;
  /** Les forks de contenu des interfaces spécifiques (Réglages › RJSF TM › Contenus des interfaces). */
  contenusDesInterfaces?: ContenusDesInterfaces;
}
/** Un paramètre de fork (ses différences avec le standard), tel que Réglages le lit. */
export interface ReglageDuFork<T> { key: string; label: string; description: string | null; value: T[]; defaultValue: T[]; revision: number; origin: string }
export interface ContenuDUneInterface {
  id: string;
  label: string;
  familles: string[];
  /** Les textes propres à l'interface (absents du standard), avec leur famille et leur texte d'origine. */
  propres: { cle: string; famille: string; texte: string }[];
  textes: ReglageDuFork<{ cle: string; texte: string }>;
  mots: ReglageDuFork<{ cle: string; mot: string; genre?: 'm' | 'f'; pluriel?: string }>;
}
export interface ContenusDesInterfaces { interfaces: ContenuDUneInterface[] }
export interface TextesDeLInterface {
  familles: string[];
  textes: TexteDeLInterface[];
  parameter: { key: string; label: string; description: string | null; revision: number; origin: string };
}
