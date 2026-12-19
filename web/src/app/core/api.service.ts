import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, throwError } from 'rxjs';
import {
  ApiErrorBody,
  BudgetObject,
  CostCenter,
  EffectiveParameter,
  CalculsDeBase,
  CarteDesReglages,
  ChampsSaisis,
  ChampsFiges,
  ChampFigeDUnCompte,
  SourcesDuContenu,
  ControleEcrans,
  Vocabulaire,
  FigureEvaluation,
  JournalEntry,
  MetricCatalog,
  MetricDefinitionRow,
  ModuleDescription,
  Operation,
  PatrimoineRead,
  ProjectDetail,
  RecentError,
  SettingsExport, SettingsJournal, MesDroitsReglages, DroitsDesComptes, DroitsReglages,
  SettingsSnapshot,
  UserBundleResult,
  UserType,
  ProjectSummary,
  TaskMutationResult,
  TaskStatus,
  TaskView,
  TestUser,
  RjsfTexte,
} from './models';

// Clé renouvelée après l'import des données de référence : l'ancien choix automatique (user sans données) est oublié.
const USER_KEY = 'rjs.activeUserId';

/** Contexte de recette : user de test actif (préférence locale, la vérité reste côté API). */
@Injectable({ providedIn: 'root' })
export class RecetteContext {
  readonly userId = signal<string | null>(readStored());
  /** Connecté = un user choisi ; sans user, le site ne propose que « Démarrer un projet ». */
  readonly connected = computed(() => this.userId() !== null);

  /** `remember: false` pour un choix par défaut : seul un choix fait par la personne est mémorisé. */
  select(id: string | null, { remember = true } = {}) {
    this.userId.set(id);
    if (!remember) return;
    try {
      if (id) localStorage.setItem(USER_KEY, id);
      else localStorage.removeItem(USER_KEY);
    } catch {
      /* stockage indisponible : le choix reste en mémoire */
    }
  }
}

function readStored(): string | null {
  try {
    return localStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
}

/**
 * Les lectures qui exigent un utilisateur côté serveur (refus CONTEXT_REQUIRED). Un test de l'API vérifie
 * que cette liste reste alignée sur le serveur (`api/test/anonymous-reads.test.mjs`).
 */
export const USER_BOUND_READS = ['/api/bpm/', '/api/budget/', '/api/financement/envelopes', '/api/patrimoine', '/api/projects', '/api/tasks', '/api/admin/calculs-de-base'];
/** Les lectures du calendrier ouvertes à tous ; une instance de calendrier (`/api/calendar/<id>`) exige un utilisateur. */
export const OPEN_CALENDAR_READS = ['/api/calendar', '/api/calendar/catalog'];
export function needsUser(url: string): boolean {
  const path = url.split(/[?#]/)[0];
  if (path.startsWith('/api/calendar')) return !OPEN_CALENDAR_READS.includes(path);
  return USER_BOUND_READS.some((prefix) => path === prefix || path.startsWith(prefix.endsWith('/') ? prefix : prefix + '/'));
}

export const userContextInterceptor: HttpInterceptorFn = (req, next) => {
  const userId = inject(RecetteContext).userId();
  // Sans utilisateur choisi, une lecture qui en exige un n'est pas envoyée : le site répond lui-même
  // comme le ferait le serveur, sans appel refusé. Les pages affichent leur invitation à se connecter.
  if (!userId && req.method === 'GET' && needsUser(req.url))
    return throwError(() => new HttpErrorResponse({
      status: 401, statusText: 'Unauthorized', url: req.url,
      error: { error: { code: 'CONTEXT_REQUIRED', action: null, message: 'Contexte absent : choisir un user.' } },
    }));
  return next(userId && req.url.startsWith('/api/') ? req.clone({ setHeaders: { 'x-user-id': userId } }) : req);
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiErrorBody,
  ) {
    super(body.message);
  }
  get isConflict() {
    return this.body.code === 'STALE_VERSION';
  }
  get isNetwork() {
    return this.status === 0 || this.status === 503 || this.status === 504;
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof HttpErrorResponse) {
    const body = err.error?.error as ApiErrorBody | undefined;
    if (body?.code) return new ApiError(err.status, body);
    return new ApiError(err.status, {
      code: err.status === 0 ? 'NETWORK' : 'HTTP_' + err.status,
      action: null,
      message: err.status === 0 ? "L'API locale ne répond pas. Vérifier qu'elle est lancée." : `Erreur HTTP ${err.status}.`,
    });
  }
  return new ApiError(0, { code: 'UNKNOWN', action: null, message: String(err) });
}

/** Annuaire des users (sélecteur du shell) ; rafraîchi après la création d'un user. */
@Injectable({ providedIn: 'root' })
export class UserDirectory {
  private api = inject(Api);
  readonly users = signal<TestUser[]>([]);

  async refresh() {
    this.users.set(await this.api.users());
    return this.users();
  }
}

/** Clé de demande stable, à conserver pour toute nouvelle tentative de la même création. */
export const newRequestKey = () => `web-${crypto.randomUUID()}`;

/** Une ligne de données d'application autonome : champs communs posés par le socle, puis les champs déclarés. */
export interface LigneApplication {
  id: string;
  kind: string;
  userId: string | null;
  application: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  projectId?: string | null;
  refCode?: string | null;
  catalogue?: string | null;
  code?: string;
  [champ: string]: unknown;
}

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  private async run<T>(obs: Promise<T>): Promise<T> {
    try {
      return await obs;
    } catch (err) {
      throw toApiError(err);
    }
  }

  private get<T>(url: string) {
    return this.run(firstValueFrom(this.http.get<T>(url)));
  }
  private post<T>(url: string, body: unknown) {
    return this.run(firstValueFrom(this.http.post<T>(url, body)));
  }
  private put<T>(url: string, body: unknown) {
    return this.run(firstValueFrom(this.http.put<T>(url, body)));
  }
  private csvUrl(file: string, scope: string) {
    return `/api/om/csv/${encodeURIComponent(file)}?scope=${encodeURIComponent(scope)}`;
  }

  // ---------- transverse : utilisateurs ----------

  users() {
    return this.get<TestUser[]>('/api/users');
  }
  userTypes() {
    return this.get<UserType[]>('/api/users/types');
  }
  /** Crée le user et, dans la même écriture, sa composition BPM (triplet + cycle). */
  createUser(body: {
    requestKey: string;
    label: string;
    userType: string;
    openingStock?: number | null;
    openingDate?: string | null;
    objective?: number | null;
    anchorDay?: number | null;
    cycleStartDate?: string | null;
  }) {
    return this.post<UserBundleResult>('/api/users', body);
  }

  projects() {
    return this.get<ProjectSummary[]>('/api/projects');
  }

  // ---------- données des applications autonomes (base commune, /api/aa) ----------
  /** Les lignes d'une collection d'application autonome (catalogue commun, ou lignes du user), filtrées par champ. */
  aaList<T = LigneApplication>(app: string, collection: string, filters: Record<string, string> = {}) {
    const q = new URLSearchParams(filters).toString();
    return this.get<{ collection: string; items: T[] }>(`/api/aa/${encodeURIComponent(app)}/${encodeURIComponent(collection)}${q ? `?${q}` : ''}`);
  }
  aaCreate<T = LigneApplication>(app: string, collection: string, body: Record<string, unknown>) {
    return this.post<{ replayed: boolean; item: T }>(`/api/aa/${encodeURIComponent(app)}/${encodeURIComponent(collection)}`, { requestKey: newRequestKey(), ...body });
  }
  aaUpdate<T = LigneApplication>(app: string, collection: string, id: string, body: Record<string, unknown>) {
    return this.put<{ item: T }>(`/api/aa/${encodeURIComponent(app)}/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`, body);
  }
  /** Instanciation : applique les règles du catalogue de ce déclencheur (sans doublon). */
  aaInstancier(app: string, body: { declencheur: string; projectId?: string; etapeId?: string }) {
    return this.post<{ declencheur: string; created: { collection: string; id: string; regle: string }[] }>(`/api/aa/${encodeURIComponent(app)}/instanciation`, body);
  }
  project(id: string) {
    return this.get<ProjectDetail>(`/api/projects/${encodeURIComponent(id)}`);
  }
  createProject(body: object) {
    return this.post<ProjectDetail>('/api/projects', body);
  }
  updateProject(id: string, body: object) {
    return this.put<ProjectDetail>(`/api/projects/${encodeURIComponent(id)}`, body);
  }

  tasks() {
    return this.get<TaskView[]>('/api/tasks');
  }
  task(id: string) {
    return this.get<TaskView>(`/api/tasks/${encodeURIComponent(id)}`);
  }
  createTask(body: object) {
    return this.post<TaskMutationResult>('/api/tasks', body);
  }
  updateTask(id: string, body: object) {
    return this.put<TaskMutationResult>(`/api/tasks/${encodeURIComponent(id)}`, body);
  }
  changeTaskStatus(id: string, status: TaskStatus, expectedRevision: number) {
    return this.post<TaskMutationResult>(`/api/tasks/${encodeURIComponent(id)}/status`, { status, expectedRevision });
  }
  /** Rattachement d'une tâche à un projet : commande du noyau, quelle que soit l'interface qui l'appelle. */
  attachTask(id: string, projectId: string, expectedRevision: number) {
    return this.post<TaskMutationResult>(`/api/tasks/${encodeURIComponent(id)}/attach`, { projectId, expectedRevision });
  }
  detachTask(id: string, expectedRevision: number) {
    return this.post<TaskMutationResult>(`/api/tasks/${encodeURIComponent(id)}/detach`, { expectedRevision });
  }

  // ---------- niveau 2 : middlewares (interfaces de test) ----------

  budgets() {
    return this.get<BudgetObject[]>('/api/budget/budgets');
  }
  budget(id: string) {
    return this.get<{ budget: BudgetObject; operations: Operation[] }>(`/api/budget/budgets/${encodeURIComponent(id)}`);
  }
  budgetCostCenters() {
    return this.get<CostCenter[]>('/api/budget/cost-centers');
  }
  createBudgetOperation(body: { requestKey: string; budgetId: string; direction: 'income' | 'charge'; label: string; amount: number; date: string; status: 'planned' | 'realized'; costCenterRef: string; realizedAmount?: number; realizedDate?: string }) {
    return this.post<{ replayed: boolean; operation: Operation }>('/api/budget/operations', body);
  }
  updateBudgetOperation(id: string, body: object) {
    return this.put<{ operation: Operation }>(`/api/budget/operations/${encodeURIComponent(id)}`, body);
  }
  realizeBudgetOperation(id: string, body: { expectedRevision: number; realizedAmount?: number; realizedDate?: string }) {
    return this.post<{ operation: Operation }>(`/api/budget/operations/${encodeURIComponent(id)}/realize`, body);
  }
  patrimoine() {
    return this.get<PatrimoineRead>('/api/patrimoine');
  }
  updatePatrimoine(id: string, body: { expectedRevision: number; openingStock?: number | null; openingDate?: string | null; objective?: number | null }) {
    return this.put<PatrimoineRead>(`/api/patrimoine/${encodeURIComponent(id)}`, body);
  }

  // ---------- transverse : administration ----------

  adminModules() {
    return this.get<ModuleDescription[]>('/api/admin/modules');
  }
  /** Paramètres hors formules (les formules sont servies par le catalogue des métriques). */
  adminParameters() {
    return this.get<EffectiveParameter[]>('/api/admin/parameters');
  }
  adminParameter(key: string) {
    return this.get<EffectiveParameter>(`/api/admin/parameters/${encodeURIComponent(key)}`);
  }
  /** `expectedRevision` vaut 0 pour un paramètre jamais administré. */
  setParameter(key: string, body: { value: unknown; expectedRevision: number; note?: string }) {
    return this.put<{ written: boolean; parameter: EffectiveParameter }>(`/api/admin/parameters/${encodeURIComponent(key)}`, body);
  }
  resetParameter(key: string, expectedRevision: number) {
    return this.post<{ written: boolean; parameter: EffectiveParameter }>(`/api/admin/parameters/${encodeURIComponent(key)}/reset`, { expectedRevision });
  }
  /** Mes droits sur chaque famille de réglages (aucun, voir, régler). */
  mesDroitsReglages() {
    return this.get<MesDroitsReglages>('/api/reglages/mes-droits');
  }
  /** Réglages › Droits (administration) : les comptes et leurs droits par famille. */
  droitsDesComptes() {
    return this.get<DroitsDesComptes>('/api/admin/reglages/droits');
  }
  setDroitsReglages(userId: string, familles: DroitsReglages, expectedRevision: number) {
    return this.put<{ written: boolean }>(`/api/admin/reglages/droits/${encodeURIComponent(userId)}`, { familles, expectedRevision });
  }
  /** Réglages › Historique : chaque valeur prise par chaque paramètre, la plus récente d'abord. */
  settingsJournal(limit = 300) {
    return this.get<SettingsJournal>(`/api/admin/reglages/journal?limit=${limit}`);
  }
  /** Points de restauration des réglages, avec ce que changerait chacun. */
  settingsSnapshots() {
    return this.get<{ snapshots: SettingsSnapshot[] }>('/api/admin/reglages/points');
  }
  createSettingsSnapshot(body: { label: string; note?: string; avecPreferences?: boolean }) {
    return this.post<{ written: boolean; snapshot: { id: string } }>('/api/admin/reglages/points', body);
  }
  /** Restaure un point (tout ou rien) ; un point « avant restauration » est pris d'abord. */
  restoreSettingsSnapshot(id: string) {
    return this.post<{ written: boolean; restored: string[]; preferences?: string[]; preferencesAutreProfil?: boolean; ignored: string[]; before: string | null }>(`/api/admin/reglages/points/${encodeURIComponent(id)}/restore`, {});
  }
  /** Les réglages du site dans un fichier (valeur de chaque paramètre). */
  exportSettings() {
    return this.get<SettingsExport>('/api/admin/reglages/export');
  }
  /** Importe un fichier de réglages comme point de restauration : rien n'est appliqué avant la restauration. */
  importSettings(body: { fichier: unknown; label?: string }) {
    return this.post<{ written: boolean; snapshot: { id: string }; parameters: number; ignored: string[] }>('/api/admin/reglages/import', body);
  }
  deleteSettingsSnapshot(id: string) {
    return this.post<{ written: boolean; deleted: string }>(`/api/admin/reglages/points/${encodeURIComponent(id)}/delete`, {});
  }
  /** Calculs repris plus d'une fois dans le site, évalués sur la période (par défaut : la période en cours). */
  calculsDeBase(periodKey?: string) {
    return this.get<CalculsDeBase>('/api/admin/calculs-de-base' + (periodKey ? `?period=${encodeURIComponent(periodKey)}` : ''));
  }
  /** Provenance des chiffres de chaque écran : registre, lus tels quels, calculés à l'écran ; champs bruts affichés. */
  /** Vocabulaire de RJS_Forecast : mots du site et verbes des boutons (lecture ouverte à tout compte connecté). */
  vocabulaire() {
    return this.get<Vocabulaire>('/api/reglages/vocabulaire');
  }
  /** RJSF Texte Management : dictionnaire en vigueur, chiffres des phrases à trous, situations et réglages du moteur. */
  rjsfTexte() {
    return this.get<RjsfTexte>('/api/reglages/rjsf-texte');
  }
  /** Carte des réglages : chaque page du site et les réglages qui la pilotent (Réglages › Vue d'ensemble). */
  carteDesReglages() {
    return this.get<CarteDesReglages>('/api/admin/reglages/carte');
  }
  sourcesDuContenu() {
    return this.get<SourcesDuContenu>('/api/admin/reglages/sources');
  }
  champsSaisis() {
    return this.get<ChampsSaisis>('/api/admin/reglages/saisies');
  }
  /** Champs figés et leur valeur chez chaque compte (administration seule). */
  champsFiges() {
    return this.get<ChampsFiges>('/api/admin/champs-figes');
  }
  /** Correction d'un champ figé par l'administration : nouvelle valeur, motif obligatoire, version attendue. */
  corrigerChampFige(champ: string, body: { userId: string; valeur: number | string; motif: string; expectedRevision: number }) {
    return this.post<ChampFigeDUnCompte & { champ: string }>(`/api/admin/champs-figes/${encodeURIComponent(champ)}/corriger`, body);
  }
  controleEcrans() {
    return this.get<ControleEcrans>('/api/admin/controle-ecrans');
  }
  metricCatalog() {
    return this.get<MetricCatalog>('/api/admin/metrics');
  }
  /** Périodes du cycle du user actif, pour l'aperçu d'une métrique administrée (aucune donnée d'application). */
  metricPeriods() {
    return this.get<{ periods: import('./models').Period[] }>('/api/bpm/periods?limit=240');
  }
  metric(key: string) {
    return this.get<MetricDefinitionRow>(`/api/admin/metrics/${encodeURIComponent(key)}`);
  }
  /** Évalue une formule proposée sur les données du user actif, sans l'enregistrer. */
  previewMetric(key: string, body: { formula: string; periodKey?: string }) {
    return this.post<{ current: FigureEvaluation; preview: FigureEvaluation }>(`/api/admin/metrics/${encodeURIComponent(key)}/preview`, body);
  }
  journal(limit = 100) {
    return this.get<JournalEntry[]>(`/api/admin/journal?limit=${limit}`);
  }
  recentErrors() {
    return this.get<RecentError[]>('/api/admin/errors');
  }

  // ---------- transverse : Object Management ----------

  omKinds() {
    return this.get<OmKind[]>('/api/om/kinds');
  }
  omChecks() {
    return this.get<OmCheck[]>('/api/om/checks');
  }
  omCsvFiles() {
    return this.get<string[]>('/api/om/csv');
  }
  omCsvHref(file: string, scope: string) {
    return this.csvUrl(file, scope);
  }

  omObjects(params: { q?: string; kind?: string; scope?: string }) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => !!v) as [string, string][]);
    return this.get<OmInventoryRow[]>(`/api/om/objects?${qs}`);
  }
  omObject(id: string) {
    return this.get<Record<string, unknown>>(`/api/om/objects/${encodeURIComponent(id)}`);
  }
  omDebug(scope: string) {
    return this.get<OmDebug>(`/api/om/debug?scope=${encodeURIComponent(scope)}`);
  }
}

export interface OmInventoryRow {
  id: string;
  kind: string;
  kindLabel: string;
  label: string | null;
  level: 0 | 1 | 2 | 3;
  levelLabel: string;
  module: string;
  domain: string;
  userId: string;
  revision: number;
  source: string | null;
  control: 'passed' | 'warning' | 'failed';
}

export interface OmKind {
  kind: string;
  label: string;
  prefix: string;
  module: string;
  level: 0 | 1 | 2 | 3;
  domain: string;
  references: Record<string, { kind: string | string[]; required?: boolean }>;
}

export interface OmCheck {
  rule: string;
  category: 'integrity' | 'pathway' | 'not-implemented';
  module: string;
  description: string;
  expected: string;
  observed: string;
  result: 'passed' | 'failed' | 'warning' | 'not-run';
  execution: string;
  ids: string[];
}

export interface OmRelation {
  sourceId: string;
  sourceKind: string;
  relation: string;
  targetId: string;
  targetKind: string;
  userId: string;
  derived: boolean;
}

/** Export de débogage : objets par collection, vues des modules, relations, paramètres, contrôles. */
export interface OmDebug {
  schemaVersion: string;
  mode: string;
  snapshotId: string;
  storeRevision: number;
  storeUpdatedAt: string;
  generatedAt: string;
  scope: string;
  modules: ModuleDescription[];
  objects: Record<string, Record<string, unknown>[]>;
  /** Vues déclarées par les modules : tachesProjets, projets, budgets, operations, capitalisations, assemblages, clotures. */
  views: Record<string, Record<string, unknown>[]>;
  relations: OmRelation[];
  parameters: EffectiveParameter[];
  creationReceipts: { requestKey: string; command: string; userId: string; completedAt: string; createdObjects: { kind: string; id: string }[] }[];
  journal: JournalEntry[];
  checks: OmCheck[];
  review: { decision: string; reviewer: string | null };
}
