// Schéma PostgreSQL déclaratif (DEC-05 / REV-03) : colonnes métier, index de recherche et collections système/catalogue
// connus au démarrage du moteur « sgbd », évitant les DDL à la volée (ALTER TABLE / CREATE INDEX)
// dans les requêtes utilisateur et excluant les tables catalogue & système des lectures de partition user.
import { COMMON_FIELDS, readApplicationData } from '../../applications.mjs';
import { q } from './tables.mjs';

const APP_TYPE_TO_PG = Object.freeze({
  texte: 'text',
  date: 'text',
  choix: 'text',
  nombre: 'numeric',
  entier: 'numeric',
  booleen: 'boolean',
  liste: 'jsonb',
  json: 'jsonb',
});

/** Champs communs Object Management partagés par la quasi-totalité des objets métier. */
const OM_BASE = {
  id: 'text',
  kind: 'text',
  userId: 'text',
  revision: 'numeric',
  createdAt: 'text',
  updatedAt: 'text',
  provenance: 'jsonb',
  lastChange: 'jsonb',
};

/** Collections purement système (user_id IS NULL) : jamais présentes dans une partition utilisateur. */
export const PURE_SYSTEM_COLLECTIONS = new Set([
  'parameters',
  'settingsSnapshots',
  'settingsJournal',
  'settingsRights',
]);

/**
 * Colonnes connues des collections système, noyau, middlewares et BPM.
 * Provisionnées dès la création ou réconciliation de la table (zéro ALTER TABLE / jsonb-sur-null au premier write).
 */
const CORE_COLUMNS = Object.freeze({
  credentials: {
    ...OM_BASE,
    login: 'text',
    auth: 'jsonb',
    role: 'text',
    sessionsFrom: 'numeric',
    revokedSessions: 'jsonb',
  },
  users: {
    ...OM_BASE,
    label: 'text',
    userType: 'text',
    fictitious: 'boolean',
  },
  creationRequests: {
    requestKey: 'text',
    command: 'text',
    userId: 'text',
    fingerprint: 'text',
    status: 'text',
    createdObjects: 'jsonb',
    result: 'jsonb',
    completedAt: 'text',
  },
  parameters: {
    key: 'text',
    value: 'jsonb',
    isDefault: 'boolean',
    revision: 'numeric',
    updatedAt: 'text',
    history: 'jsonb',
  },
  settingsSnapshots: {
    id: 'text',
    label: 'text',
    note: 'text',
    at: 'text',
    by: 'jsonb',
    automatic: 'boolean',
    imported: 'boolean',
    values: 'jsonb',
    preferences: 'jsonb',
  },
  settingsJournal: {
    id: 'text',
    key: 'text',
    famille: 'text',
    revision: 'numeric',
    value: 'jsonb',
    previous: 'jsonb',
    at: 'text',
    note: 'text',
    by: 'jsonb',
    restoredFrom: 'text',
    isDefault: 'boolean',
    diff: 'boolean',
  },
  settingsRights: {
    id: 'text',
    membre: 'text',
    familles: 'jsonb',
    revision: 'numeric',
    at: 'text',
    by: 'jsonb',
  },
  profileParameters: {
    id: 'text',
    userId: 'text',
    key: 'text',
    value: 'jsonb',
    revision: 'numeric',
    updatedAt: 'text',
    history: 'jsonb',
  },
  coreProjects: {
    ...OM_BASE,
    title: 'text',
    description: 'text',
    status: 'text',
    startDate: 'text',
    endDate: 'text',
    dueDate: 'text',
    priority: 'text',
    tags: 'jsonb',
  },
  tasks: {
    ...OM_BASE,
    projectId: 'text',
    title: 'text',
    description: 'text',
    status: 'text',
    dueDate: 'text',
    completedAt: 'text',
    priority: 'text',
    order: 'numeric',
    estimatedHours: 'numeric',
    plannedHours: 'numeric',
    startDate: 'text',
    spentHours: 'numeric',
    tags: 'jsonb',
  },
  budgets: {
    ...OM_BASE,
    role: 'text',
    name: 'text',
    parentBudgetId: 'text',
    coreProjectId: 'text',
    capsCents: 'jsonb',
    status: 'text',
    essential: 'boolean',
    allocationCents: 'numeric',
    allocationDate: 'text',
    fundingSource: 'text',
    targetSavingsCents: 'numeric',
    hourlyRateCents: 'numeric',
    taskCostMode: 'text',
    taskSharesCents: 'jsonb',
    taskBudgetMode: 'text',
    projectFunding: 'jsonb',
    abandonedAt: 'text',
    abandonReason: 'text',
  },
  costCenters: {
    ...OM_BASE,
    label: 'text',
    direction: 'text',
    archived: 'boolean',
  },
  chargeCategories: {
    ...OM_BASE,
    label: 'text',
    costCenterRef: 'text',
    capCents: 'numeric',
    archived: 'boolean',
  },
  operations: {
    ...OM_BASE,
    budgetId: 'text',
    direction: 'text',
    label: 'text',
    amountCents: 'numeric',
    date: 'text',
    status: 'text',
    realizedAmountCents: 'numeric',
    realizedDate: 'text',
    cancelledFrom: 'text',
    cancelReason: 'text',
    closedAt: 'text',
    closedOn: 'text',
    carriedTo: 'jsonb',
    carriedFrom: 'jsonb',
    accountingDate: 'text',
    independentIncome: 'boolean',
    plannedFundingSource: 'text',
    recurrenceId: 'text',
    occurrenceDate: 'text',
    taskId: 'text',
    standardCostCenter: 'text',
    costCenterId: 'text',
    categoryId: 'text',
    fundingSource: 'text',
    note: 'text',
  },
  recurrences: {
    ...OM_BASE,
    budgetId: 'text',
    direction: 'text',
    label: 'text',
    amountCents: 'numeric',
    frequency: 'text',
    cadence: 'text',
    cancelledAt: 'text',
    firstDate: 'text',
    endDate: 'text',
    enteredOn: 'text',
    active: 'boolean',
    taskId: 'text',
    standardCostCenter: 'text',
    costCenterId: 'text',
    categoryId: 'text',
    note: 'text',
  },
  patrimoines: {
    ...OM_BASE,
    label: 'text',
    principalBudgetId: 'text',
    coreProjectId: 'text',
    openingStockCents: 'numeric',
    openingDate: 'text',
    objectiveCents: 'numeric',
    annualYieldPercent: 'numeric',
    annualInflationPercent: 'numeric',
    horizonYears: 'numeric',
  },
  capitalizations: {
    ...OM_BASE,
    patrimoineId: 'text',
    label: 'text',
    amountCents: 'numeric',
    date: 'text',
    source: 'jsonb',
    periodKey: 'text',
    note: 'text',
  },
  lifeGoals: {
    ...OM_BASE,
    patrimoineId: 'text',
    coreProjectId: 'text',
    title: 'text',
    targetCents: 'numeric',
    targetDate: 'text',
    priority: 'text',
    status: 'text',
    removed: 'boolean',
    note: 'text',
  },
  cycles: {
    ...OM_BASE,
    cycleLinkId: 'text',
    idCycle: 'text',
    periodKey: 'text',
    periodStart: 'text',
    periodEnd: 'text',
    rank: 'numeric',
    openedAt: 'text',
    closedAt: 'text',
  },
  cycleLinks: {
    ...OM_BASE,
    bpmCompositionId: 'text',
    frequency: 'text',
    anchorDay: 'numeric',
    startDate: 'text',
    state: 'text',
    closingPlan: 'jsonb',
  },
  closures: {
    ...OM_BASE,
    cycleLinkId: 'text',
    idCycle: 'text',
    budgetId: 'text',
    patrimoineId: 'text',
    capitalizationId: 'text',
    periodKey: 'text',
    periodLabel: 'text',
    periodStart: 'text',
    periodEnd: 'text',
    closedAt: 'text',
    resultCents: 'numeric',
    budgetBalanceAfterCents: 'numeric',
    stockBeforeCents: 'numeric',
    capsCents: 'jsonb',
    savingsTargetCents: 'numeric',
    sourceOperationIds: 'jsonb',
    calculation: 'jsonb',
    figures: 'jsonb',
    bilan: 'jsonb',
  },
  bpmCompositions: {
    ...OM_BASE,
    label: 'text',
    budgetId: 'text',
    patrimoineId: 'text',
    coreProjectId: 'text',
  },
  projectOverruns: {
    ...OM_BASE,
    budgetId: 'text',
    taskId: 'text',
    taskBudgetRequestId: 'text',
    periodKey: 'text',
    amountCents: 'numeric',
    status: 'text',
    reason: 'text',
    note: 'text',
    requestedAt: 'text',
    decidedAt: 'text',
    billingDate: 'text',
    billedAt: 'text',
  },
  taskBudgetRequests: {
    ...OM_BASE,
    budgetId: 'text',
    taskId: 'text',
    overrunId: 'text',
    amountCents: 'numeric',
    status: 'text',
    note: 'text',
    requestedAt: 'text',
    decidedAt: 'text',
  },
  calendarPreferences: {
    ...OM_BASE,
    calendar: 'text',
    display: 'jsonb',
    plugged: 'jsonb',
    formats: 'jsonb',
  },
});

/** Index de recherche déclarés (créés une seule fois à l'ouverture / réconciliation, jamais dans findBy). */
const CORE_INDEXES = Object.freeze({
  credentials: [
    { field: 'login', type: 'text', unique: true },
    { field: 'userId', type: 'text', unique: false },
  ],
  ...liens({
    operations: ['budgetId', 'taskId', 'recurrenceId', 'costCenterId', 'categoryId'],
    recurrences: ['budgetId'],
    tasks: ['projectId'],
    budgets: ['coreProjectId', 'parentBudgetId'],
    capitalizations: ['patrimoineId'],
    lifeGoals: ['patrimoineId'],
    cycles: ['cycleLinkId'],
    closures: ['cycleLinkId'],
    projectOverruns: ['budgetId'],
    taskBudgetRequests: ['budgetId', 'taskId'],
  }),
});

/**
 * Index des liens : (user_id, champ), dans l'ordre des jointures des vues forecast_* et des
 * contrôles de liens cassés. Un lien relie toujours deux objets du même utilisateur.
 */
function liens(parCollection) {
  return Object.fromEntries(Object.entries(parCollection).map(([collection, champs]) =>
    [collection, champs.map((field) => ({ field, type: 'text', unique: false, parUtilisateur: true }))]));
}

/**
 * Garanties de la base (contrôles CHECK) sur les collections du grand noyau. Une règle = une contrainte
 * `g_<table>_<champ>_<sorte>`, posée NOT VALID puis validée quand les données existantes la respectent :
 * les nouvelles écritures sont contrôlées tout de suite, les anciennes lignes fautives restent visibles
 * dans `forecast_garanties` sans bloquer le démarrage. Les listes reprennent celles du code (test
 * « garanties » : même contenu que DIRECTIONS, TASK_STATUSES, CADENCES, FUNDING_SOURCES…).
 */
export const LISTES_GARANTIES = Object.freeze({
  sens: ['income', 'charge'],
  statutMouvement: ['planned', 'realized', 'cancelled'],
  statutTache: ['todo', 'blocked', 'doing', 'done'],
  cadence: ['weekly', 'monthly', 'yearly'],
  source: ['cycle', 'patrimoine'],
  roleBudget: ['life', 'standard'],
  statutDepassement: ['pending', 'approved', 'refused', 'billed', 'cancelled'],
  statutDemande: ['pending', 'awaiting-life', 'approved', 'refused', 'cancelled'],
});
const L = LISTES_GARANTIES;
const CORE_GARANTIES = Object.freeze({
  operations: { liste: { direction: L.sens, status: L.statutMouvement, fundingSource: L.source, plannedFundingSource: L.source },
    positif: ['amountCents', 'realizedAmountCents'] },
  recurrences: { liste: { direction: L.sens, cadence: L.cadence }, positif: ['amountCents'] },
  costCenters: { liste: { direction: L.sens } },
  chargeCategories: { liste: { direction: L.sens } },
  tasks: { liste: { status: L.statutTache }, positif: ['plannedHours', 'spentHours'] },
  budgets: { liste: { role: L.roleBudget, fundingSource: L.source }, positif: ['allocationCents', 'hourlyRateCents'] },
  projectOverruns: { liste: { status: L.statutDepassement }, positif: ['amountCents'] },
  taskBudgetRequests: { liste: { status: L.statutDemande }, positif: ['amountCents'] },
});
/** Champs de date du grand noyau : « AAAA-MM-JJ » (les horodatages finissent par At et ne sont pas concernés). */
const estChampDate = (champ) => champ === 'date' || /Date$/.test(champ) || champ === 'periodStart' || champ === 'periodEnd';
const sqlTexte = (v) => `'${String(v).replace(/'/g, "''")}'`;

/**
 * Contrôles CHECK attendus pour une table, d'après ses colonnes présentes (`fields` : clé → { col, type }).
 * Sur toutes les collections du grand noyau : montants en centimes entiers, dates « AAAA-MM-JJ » ;
 * plus les listes fermées et les montants positifs de CORE_GARANTIES. Une colonne absente ou d'un autre
 * type (jsonb pour des valeurs mêlées) n'a pas de contrôle.
 */
export function declaredChecksOf(collection, table, fields) {
  if (!Object.hasOwn(CORE_COLUMNS, collection) || PURE_SYSTEM_COLLECTIONS.has(collection)) return [];
  const checks = [];
  const add = (champ, sorte, type, condition) => {
    const col = fields.get(champ);
    if (col?.type === type) checks.push({ name: `g_${table}_${champ}_${sorte}`, champ, sorte, condition: condition(q(col.col)) });
  };
  for (const champ of fields.keys()) {
    if (/Cents$/.test(champ)) add(champ, 'entier', 'numeric', (c) => `${c} = trunc(${c})`);
    if (estChampDate(champ)) add(champ, 'date', 'text', (c) => `${c} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`);
  }
  const regles = CORE_GARANTIES[collection] ?? {};
  for (const [champ, valeurs] of Object.entries(regles.liste ?? {})) add(champ, 'liste', 'text', (c) => `${c} IN (${valeurs.map(sqlTexte).join(', ')})`);
  for (const champ of regles.positif ?? []) add(champ, 'positif', 'numeric', (c) => `${c} >= 0`);
  return checks;
}

let cachedApps = null;

function applicationCatalog() {
  if (cachedApps) return cachedApps;
  const columns = new Map();
  const indexes = new Map();
  const catalogs = new Set();
  for (const decl of readApplicationData()) {
    for (const [name, c] of Object.entries(decl.collections ?? {})) {
      const cols = new Map([
        ['id', 'text'],
        ['kind', 'text'],
        ['userId', 'text'],
        ['application', 'text'],
        ['revision', 'numeric'],
        ['createdAt', 'text'],
        ['updatedAt', 'text'],
        ['provenance', 'jsonb'],
        ['lastChange', 'jsonb'],
      ]);
      for (const [f, def] of Object.entries({ ...COMMON_FIELDS, ...(c.champs ?? {}) })) {
        cols.set(f, APP_TYPE_TO_PG[def?.type] ?? 'jsonb');
      }
      for (const f of Object.keys(c.liens ?? {})) cols.set(f, 'text');
      columns.set(name, cols);
      if (c.unique?.length) {
        indexes.set(name, c.unique.map((field) => ({ field, type: cols.get(field) ?? 'text', unique: false })));
      }
      if (c.catalogue) catalogs.add(name);
    }
  }
  cachedApps = { columns, indexes, catalogs };
  return cachedApps;
}

/** Colonnes métier déclarées pour une collection (Map<fieldKey, pgType>). */
export function declaredColumnsOf(collection) {
  const cols = new Map();
  if (Object.hasOwn(CORE_COLUMNS, collection)) {
    for (const [k, t] of Object.entries(CORE_COLUMNS[collection])) cols.set(k, t);
  }
  const appCols = applicationCatalog().columns.get(collection);
  if (appCols) for (const [k, t] of appCols) cols.set(k, t);
  return cols;
}

/** Index de recherche déclarés pour une collection (`[{ field, type, unique, parUtilisateur? }]`). */
export function declaredIndexesOf(collection) {
  const list = [];
  if (Object.hasOwn(CORE_INDEXES, collection)) list.push(...CORE_INDEXES[collection]);
  const appIdx = applicationCatalog().indexes.get(collection);
  if (appIdx) list.push(...appIdx);
  return list;
}

/** Collection de catalogue système (lecture seule, user_id IS NULL) : inutile dans les lectures de partition user. */
export function isSystemCatalogCollection(collection) {
  return applicationCatalog().catalogs.has(collection);
}

/** Collection purement système ou catalogue (user_id IS NULL) : exclue du UNION ALL des lectures de partition user. */
export function isSystemOnlyCollection(collection) {
  return PURE_SYSTEM_COLLECTIONS.has(collection) || isSystemCatalogCollection(collection);
}

/** Réinitialise le cache déclaratif (tests uniquement). */
export function resetDeclaredSchemaCache() {
  cachedApps = null;
}
