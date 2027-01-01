import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { throwError } from 'rxjs';
import { ChubFileHorsLigneService } from '../chub/chub-file-hors-ligne.service';
import { ChubClient, CHUB_DEMANDE_URL, type Jambe, estUrlChub, separerEntreeContexte } from '../chub/chub-client.service';
import { ChubContextService } from '../chub/chub-context.service';
import { estDemandeLectureUtilisateur } from '../chub/chub-contrats.gen';
import { ApiError, newRequestKey, toApiError } from './api-error';
import {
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
  PageDuModule,
  ReglageDApplication,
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
import type { ChampsObligatoires } from './champs-obligatoires';
import type { EtatDuSite } from './etat-du-site';

export { ApiError, newRequestKey, toApiError };

// Clé renouvelée après l'import des données de référence : l'ancien choix automatique (user sans données) est oublié.
const USER_KEY = 'rjs.activeUserId';

/** Contexte de recette : user de test actif (préférence locale, la vérité reste côté API). */
@Injectable({ providedIn: 'root' })
export class RecetteContext {
  private readonly chub = inject(ChubContextService);
  private lastChub = this.chub.chubId();
  readonly userId = signal<string | null>(this.readStored());
  /** Connecté = un user choisi ; sans user, le site ne propose que « Démarrer un projet ». */
  readonly connected = computed(() => this.userId() !== null);

  constructor() {
    inject(ChubFileHorsLigneService).suivreProfil(this.userId);
    effect(() => {
      const currentChub = this.chub.chubId();
      if (currentChub === this.lastChub) return;
      this.lastChub = currentChub;
      untracked(() => this.userId.set(this.readStored()));
    });
  }

  /** `remember: false` pour un choix par défaut : seul un choix fait par la personne est mémorisé. */
  select(id: string | null, { remember = true } = {}) {
    this.lastChub = this.chub.chubId();
    this.userId.set(id);
    if (!remember) return;
    try {
      const key = this.chub.storageKey(USER_KEY);
      if (id) localStorage.setItem(key, id);
      else localStorage.removeItem(key);
    } catch {
      /* stockage indisponible : le choix reste en mémoire */
    }
  }

  private readStored(): string | null {
    try {
      return localStorage.getItem(this.chub.storageKey(USER_KEY));
    } catch {
      return null;
    }
  }
}

export const userContextInterceptor: HttpInterceptorFn = (req, next) => {
  const userId = inject(RecetteContext).userId();
  const isChubUserRead =
    req.url.startsWith(CHUB_DEMANDE_URL)
    && estDemandeLectureUtilisateur((req.body as { demande?: string } | null)?.demande);
  // Sans utilisateur choisi, une lecture CHUB qui en exige un n'est pas envoyée : le site répond lui-même
  // comme le ferait le serveur, sans appel refusé. Les pages affichent leur invitation à se connecter.
  if (!userId && isChubUserRead)
    return throwError(() => new HttpErrorResponse({
      status: 401, statusText: 'Unauthorized', url: req.url,
      error: { error: { code: 'CONTEXT_REQUIRED', action: null, message: 'Contexte absent : choisir un user.' } },
    }));
  return next(userId && estUrlChub(req.url) ? req.clone({ setHeaders: { 'x-user-id': userId } }) : req);
};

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

/** Façade technique du socle (N0, N1, N2, AA, Administration, Object Management) — 100 % routée par `ChubClient`. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly chub = inject(ChubClient);

  // ---------- transverse : utilisateurs ----------

  users() {
    return this.chub.lireDonnees<TestUser[]>('CHUB.PROFILS.LISTER');
  }
  userTypes() {
    return this.chub.lireDonnees<UserType[]>('CHUB.PROFILS.TYPES.LIRE');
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
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<UserBundleResult>('CHUB.PROFILS.CREER', entree, contexte);
  }

  projects() {
    return this.chub.lireDonnees<ProjectSummary[]>('CHUB.NOYAU.PROJETS.LISTER');
  }

  // ---------- données des applications autonomes (base commune, CHUB.AA.*) ----------
  /** Les lignes d'une collection d'application autonome (catalogue commun, ou lignes du user), filtrées par champ. */
  aaList<T = LigneApplication>(app: string, collection: string, filters: Record<string, string> = {}) {
    return this.chub.lireDonnees<{ collection: string; items: T[] }>('CHUB.AA.COLLECTION.LISTER', { app, collection, ...filters });
  }
  aaCreate<T = LigneApplication>(app: string, collection: string, body: Record<string, unknown>) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ replayed: boolean; item: T }>(
      'CHUB.AA.COLLECTION.CREER',
      { app, collection, ...(entree ?? {}) },
      { requestKey: newRequestKey(), ...(contexte ?? {}) },
    );
  }
  aaUpdate<T = LigneApplication>(app: string, collection: string, id: string, body: Record<string, unknown>) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ item: T }>(
      'CHUB.AA.COLLECTION.MODIFIER',
      { app, collection, id, ...(entree ?? {}) },
      contexte,
      { autoKey: false },
    );
  }
  /** Instanciation : applique les règles du catalogue de ce déclencheur (sans doublon). */
  aaInstancier(app: string, body: { declencheur: string; projectId?: string; etapeId?: string }) {
    return this.chub.executerDonnees<{ declencheur: string; created: { collection: string; id: string; regle: string }[] }>(
      'CHUB.AA.INSTANCIER',
      { app, ...body },
      undefined,
      { autoKey: false },
    );
  }

  project(id: string) {
    return this.chub.lireDonnees<ProjectDetail>('CHUB.NOYAU.PROJETS.DETAIL.LIRE', { id });
  }
  createProject(body: object) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<ProjectDetail>('CHUB.NOYAU.PROJETS.CREER', entree, contexte);
  }
  updateProject(id: string, body: object) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<ProjectDetail>('CHUB.NOYAU.PROJETS.MODIFIER', { id, ...(entree ?? {}) }, contexte, { autoKey: false });
  }

  tasks() {
    return this.chub.lireDonnees<TaskView[]>('CHUB.NOYAU.TACHES.LISTER');
  }
  task(id: string) {
    return this.chub.lireDonnees<TaskView>('CHUB.NOYAU.TACHES.DETAIL.LIRE', { id });
  }
  createTask(body: object) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<TaskMutationResult>('CHUB.NOYAU.TACHES.CREER', entree, contexte);
  }
  updateTask(id: string, body: object) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<TaskMutationResult>('CHUB.NOYAU.TACHES.MODIFIER', { id, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  changeTaskStatus(id: string, status: TaskStatus, expectedRevision: number) {
    return this.chub.executerDonnees<TaskMutationResult>('CHUB.NOYAU.TACHES.STATUT.MODIFIER', { id, status }, { expectedRevision }, { autoKey: false });
  }
  /** Rattachement d'une tâche à un projet : commande du noyau, quelle que soit l'interface qui l'appelle. */
  attachTask(id: string, projectId: string, expectedRevision: number) {
    return this.chub.executerDonnees<TaskMutationResult>('CHUB.NOYAU.TACHES.RATTACHER', { id, projectId }, { expectedRevision }, { autoKey: false });
  }
  detachTask(id: string, expectedRevision: number) {
    return this.chub.executerDonnees<TaskMutationResult>('CHUB.NOYAU.TACHES.DETACHER', { id }, { expectedRevision }, { autoKey: false });
  }

  // ---------- niveau 2 : middlewares (interfaces de test) ----------

  budgets() {
    return this.chub.lireDonnees<BudgetObject[]>('CHUB.BUDGET.MW.BUDGETS.LISTER');
  }
  budget(id: string) {
    return this.chub.lireDonnees<{ budget: BudgetObject; operations: Operation[] }>('CHUB.BUDGET.MW.BUDGETS.DETAIL.LIRE', { id });
  }
  budgetCostCenters() {
    return this.chub.lireDonnees<CostCenter[]>('CHUB.BUDGET.MW.POSTES.LISTER');
  }
  createBudgetOperation(body: { requestKey: string; budgetId: string; direction: 'income' | 'charge'; label: string; amount: number; date: string; status: 'planned' | 'realized'; costCenterRef: string; realizedAmount?: number; realizedDate?: string }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ replayed: boolean; operation: Operation }>('CHUB.BUDGET.MW.OPERATIONS.CREER', entree, contexte);
  }
  updateBudgetOperation(id: string, body: object) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ operation: Operation }>('CHUB.BUDGET.MW.OPERATIONS.MODIFIER', { id, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  realizeBudgetOperation(id: string, body: { expectedRevision: number; realizedAmount?: number; realizedDate?: string }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ operation: Operation }>('CHUB.BUDGET.MW.OPERATIONS.REGLER', { id, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  patrimoine() {
    return this.chub.lireDonnees<PatrimoineRead>('CHUB.PATRIMOINE.MW.LISTER');
  }
  updatePatrimoine(id: string, body: { expectedRevision: number; openingStock?: number | null; openingDate?: string | null; objective?: number | null }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<PatrimoineRead>('CHUB.PATRIMOINE.MW.MODIFIER', { id, ...(entree ?? {}) }, contexte, { autoKey: false });
  }

  // ---------- transverse : administration ----------

  adminModules() {
    return this.chub.lireDonnees<ModuleDescription[]>('CHUB.ADMIN.MODULES.LISTER');
  }
  /** La page de configuration d'un module, demandé par son identifiant, son nom ou un alias. */
  adminModule(nom: string) {
    return this.chub.lireDonnees<PageDuModule>('CHUB.ADMIN.MODULE.LIRE', { moduleId: nom });
  }
  /** Règle un comportement d'un module pour une seule des applications qui l'appellent. */
  setAppParameter(moduleId: string, appId: string, key: string, body: { value: unknown; expectedRevision: number; note?: string }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ parameter: ReglageDApplication }>('CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR', { moduleId, appId, key, ...(entree ?? {}) }, contexte, { autoKey: false });
  }
  resetAppParameter(moduleId: string, appId: string, key: string, expectedRevision: number) {
    return this.chub.executerDonnees<{ parameter: ReglageDApplication }>('CHUB.ADMIN.MODULE.APP_PARAM.REINITIALISER', { moduleId, appId, key }, { expectedRevision }, { autoKey: false });
  }
  /** Active une interface (`id` de `M_interfaces`) : c'est elle qu'ouvre la porte d'entrée de la jambe. */
  activerInterface(id: number, expectedRevision: number, jambe?: Jambe) {
    return this.chub.executerDonnees<{ parameter: EffectiveParameter }>('CHUB.INTERFACE.CONFIGURER', { value: id }, { expectedRevision }, { autoKey: false, jambe });
  }
  /** Revient à l'interface standard. */
  reinitialiserInterface(expectedRevision: number, jambe?: Jambe) {
    return this.chub.executerDonnees<{ parameter: EffectiveParameter }>('CHUB.INTERFACE.REINITIALISER', {}, { expectedRevision }, { autoKey: false, jambe });
  }
  /** Paramètres hors formules (les formules sont servies par le catalogue des métriques). */
  adminParameters() {
    return this.chub.lireDonnees<EffectiveParameter[]>('CHUB.ADMIN.PARAMETRES.LISTER');
  }
  adminParameter(key: string, jambe?: Jambe) {
    return this.chub.lireDonnees<EffectiveParameter>('CHUB.ADMIN.PARAMETRE.LIRE', { key }, undefined, { jambe });
  }
  /** `expectedRevision` vaut 0 pour un paramètre jamais administré. */
  setParameter(key: string, body: { value: unknown; expectedRevision: number; note?: string }, jambe?: Jambe) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<{ written: boolean; parameter: EffectiveParameter }>(
      'CHUB.ADMIN.PARAMETRE.MODIFIER',
      { key, ...(entree ?? {}) },
      contexte,
      { autoKey: false, jambe },
    );
  }
  resetParameter(key: string, expectedRevision: number, jambe?: Jambe) {
    return this.chub.executerDonnees<{ written: boolean; parameter: EffectiveParameter }>(
      'CHUB.ADMIN.PARAMETRE.REINITIALISER',
      { key },
      { expectedRevision },
      { autoKey: false, jambe },
    );
  }
  /** Mes droits sur chaque famille de réglages (aucun, voir, régler). */
  mesDroitsReglages() {
    return this.chub.lireDonnees<MesDroitsReglages>('CHUB.REGLAGES.MES_DROITS.LIRE');
  }
  /** Réglages › Droits (administration) : les comptes et leurs droits par famille. */
  droitsDesComptes() {
    return this.chub.lireDonnees<DroitsDesComptes>('CHUB.ADMIN.DROITS.LISTER');
  }
  setDroitsReglages(userId: string, familles: DroitsReglages, expectedRevision: number) {
    return this.chub.executerDonnees<{ written: boolean }>(
      'CHUB.ADMIN.DROITS.MODIFIER',
      { userId, familles },
      { expectedRevision },
      { autoKey: false },
    );
  }
  /** Réglages › Historique : chaque valeur prise par chaque paramètre, la plus récente d'abord. */
  settingsJournal(limit = 300) {
    return this.chub.lireDonnees<SettingsJournal>('CHUB.ADMIN.REGLAGES.JOURNAL.LIRE', { limit });
  }
  /** Points de restauration des réglages, avec ce que changerait chacun. */
  settingsSnapshots() {
    return this.chub.lireDonnees<{ snapshots: SettingsSnapshot[] }>('CHUB.ADMIN.REGLAGES.POINTS.LISTER');
  }
  createSettingsSnapshot(body: { label: string; note?: string; avecPreferences?: boolean }) {
    return this.chub.executerDonnees<{ written: boolean; snapshot: { id: string } }>('CHUB.ADMIN.REGLAGES.POINTS.CREER', body, undefined, { autoKey: false });
  }
  /** Restaure un point (tout ou rien) ; un point « avant restauration » est pris d'abord. */
  restoreSettingsSnapshot(id: string) {
    return this.chub.executerDonnees<{ written: boolean; restored: string[]; preferences?: string[]; preferencesAutreProfil?: boolean; ignored: string[]; before: string | null }>(
      'CHUB.ADMIN.REGLAGES.POINTS.RESTAURER',
      { id },
      undefined,
      { autoKey: false },
    );
  }
  /** Les réglages du site dans un fichier (valeur de chaque paramètre). */
  exportSettings() {
    return this.chub.lireDonnees<SettingsExport>('CHUB.ADMIN.REGLAGES.EXPORTER');
  }
  /** Importe un fichier de réglages comme point de restauration : rien n'est appliqué avant la restauration. */
  importSettings(body: { fichier: unknown; label?: string }) {
    return this.chub.executerDonnees<{ written: boolean; snapshot: { id: string }; parameters: number; ignored: string[] }>(
      'CHUB.ADMIN.REGLAGES.IMPORTER',
      body,
      undefined,
      { autoKey: false },
    );
  }
  deleteSettingsSnapshot(id: string) {
    return this.chub.executerDonnees<{ written: boolean; deleted: string }>('CHUB.ADMIN.REGLAGES.POINTS.SUPPRIMER', { id }, undefined, { autoKey: false });
  }
  /** Calculs repris plus d'une fois dans le site, évalués sur la période (par défaut : la période en cours). */
  calculsDeBase(periodKey?: string) {
    return this.chub.lireDonnees<CalculsDeBase>('CHUB.ADMIN.CALCULS_DE_BASE.LIRE', periodKey ? { period: periodKey } : undefined);
  }
  /** Vocabulaire de RJS_Forecast : mots du site et verbes des boutons (lecture ouverte à tout compte connecté). */
  vocabulaire() {
    return this.chub.lireDonnees<Vocabulaire>('CHUB.REGLAGES.VOCABULAIRE.LIRE');
  }
  /** RJSF Texte Management : dictionnaire en vigueur, chiffres des phrases à trous, situations et réglages du moteur. */
  rjsfTexte() {
    return this.chub.lireDonnees<RjsfTexte>('CHUB.REGLAGES.RJSF_TEXTE.LIRE');
  }
  /** Carte des réglages : chaque page du site et les réglages qui la pilotent (Réglages › Vue d'ensemble). */
  carteDesReglages() {
    return this.chub.lireDonnees<CarteDesReglages>('CHUB.ADMIN.REGLAGES.CARTE.LIRE');
  }
  sourcesDuContenu() {
    return this.chub.lireDonnees<SourcesDuContenu>('CHUB.ADMIN.REGLAGES.SOURCES.LIRE');
  }
  /** Les formulaires du site, leurs champs et ceux qui sont obligatoires. */
  champsObligatoires() {
    return this.chub.lireDonnees<ChampsObligatoires>('CHUB.REGLAGES.CHAMPS_OBLIGATOIRES.LIRE');
  }
  champsSaisis() {
    return this.chub.lireDonnees<ChampsSaisis>('CHUB.ADMIN.REGLAGES.SAISIES.LIRE');
  }
  /** Champs figés et leur valeur chez chaque compte (administration seule). */
  champsFiges() {
    return this.chub.lireDonnees<ChampsFiges>('CHUB.ADMIN.CHAMPS_FIGES.LIRE');
  }
  /** Correction d'un champ figé par l'administration : nouvelle valeur, motif obligatoire, version attendue. */
  corrigerChampFige(champ: string, body: { userId: string; valeur: number | string; motif: string; expectedRevision: number }) {
    const { entree, contexte } = separerEntreeContexte(body);
    return this.chub.executerDonnees<ChampFigeDUnCompte & { champ: string }>(
      'CHUB.ADMIN.CHAMPS_FIGES.CORRIGER',
      { champ, ...(entree ?? {}) },
      contexte,
      { autoKey: false },
    );
  }
  controleEcrans() {
    return this.chub.lireDonnees<ControleEcrans>('CHUB.ADMIN.CONTROLE_ECRANS.LIRE');
  }
  metricCatalog() {
    return this.chub.lireDonnees<MetricCatalog>('CHUB.ADMIN.METRIQUES.LISTER');
  }
  /** Périodes du cycle du user actif, pour l'aperçu d'une métrique administrée (aucune donnée d'application). */
  metricPeriods() {
    return this.chub.lireDonnees<{ periods: import('./models').Period[] }>('CHUB.CYCLE.PERIODES.LISTER', { limit: 240 });
  }
  metric(key: string) {
    return this.chub.lireDonnees<MetricDefinitionRow>('CHUB.ADMIN.METRIQUES.DETAIL.LIRE', { key });
  }
  /** Évalue une formule proposée sur les données du user actif, sans l'enregistrer. */
  previewMetric(key: string, body: { formula: string; periodKey?: string }) {
    return this.chub.apercevoirDonnees<{ current: FigureEvaluation; preview: FigureEvaluation }>('CHUB.ADMIN.METRIQUES.APERCU.SIMULER', { key, ...body });
  }
  journal(limit = 100) {
    return this.chub.lireDonnees<JournalEntry[]>('CHUB.ADMIN.JOURNAL.LIRE', { limit });
  }
  etatDuSite() {
    return this.chub.lireDonnees<EtatDuSite>('CHUB.ADMIN.NUITS.LIRE');
  }
  recentErrors() {
    return this.chub.lireDonnees<RecentError[]>('CHUB.ADMIN.ERREURS.LIRE');
  }

  // ---------- transverse : Object Management ----------

  omKinds() {
    return this.chub.lireDonnees<OmKind[]>('CHUB.OM.NATURES.LISTER');
  }
  omChecks() {
    return this.chub.lireDonnees<OmCheck[]>('CHUB.OM.CONTROLES.LIRE');
  }
  omCsvFiles() {
    return this.chub.lireDonnees<string[]>('CHUB.OM.CSV.LISTER');
  }
  /** Télécharge un fichier CSV d'inspection via le transport binaire CHUB (`POST /api/chub/telecharger`). */
  async downloadOmCsv(file: string, scope: string) {
    const res = await this.chub.telecharger('CHUB.OM.EXPORT.CSV', { file, scope });
    this.chub.declencherTelechargement(res);
  }
  /** Télécharge l'archive ZIP d'inspection via le transport binaire CHUB (`POST /api/chub/telecharger`). */
  async downloadOmZip(scope: string) {
    const res = await this.chub.telecharger('CHUB.OM.EXPORT.ZIP', { scope });
    this.chub.declencherTelechargement(res);
  }
  omObjects(params: { q?: string; kind?: string; scope?: string }) {
    const entree: Record<string, unknown> = {};
    if (params.q) entree['q'] = params.q;
    if (params.kind) entree['kind'] = params.kind;
    if (params.scope) entree['scope'] = params.scope;
    return this.chub.lireDonnees<OmInventoryRow[]>('CHUB.OM.OBJETS.LISTER', entree);
  }
  omObject(id: string) {
    return this.chub.lireDonnees<Record<string, unknown>>('CHUB.OM.OBJETS.DETAIL.LIRE', { id });
  }
  omDebug(scope: string) {
    return this.chub.lireDonnees<OmDebug>('CHUB.OM.DIAGNOSTIC.LIRE', { scope });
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
