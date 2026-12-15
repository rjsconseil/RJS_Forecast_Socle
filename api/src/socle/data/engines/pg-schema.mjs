// Schéma PostgreSQL déclaratif (DEC-05 / REV-03) : colonnes métier, index de recherche et collections système/catalogue
// connus au démarrage du moteur « sgbd », évitant les DDL à la volée (ALTER TABLE / CREATE INDEX)
// dans les requêtes utilisateur et excluant les tables catalogue & système des lectures de partition user.
import { COMMON_FIELDS, readApplicationData } from '../../applications.mjs';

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
    spentHours: 'numeric',
    tags: 'jsonb',
  },
  budgets: {
    ...OM_BASE,
    name: 'text',
    parentBudgetId: 'text',
    coreProjectId: 'text',
    status: 'text',
    allocationCents: 'numeric',
    allocationDate: 'text',
    fundingSource: 'text',
    targetSavingsCents: 'numeric',
    hourlyRateCents: 'numeric',
    taskBudgetMode: 'text',
  },
  costCenters: {
    ...OM_BASE,
    budgetId: 'text',
    name: 'text',
    kind: 'text',
    direction: 'text',
    capCents: 'numeric',
    essential: 'boolean',
    archived: 'boolean',
    order: 'numeric',
  },
  chargeCategories: {
    ...OM_BASE,
    name: 'text',
    direction: 'text',
    essential: 'boolean',
    order: 'numeric',
  },
  operations: {
    ...OM_BASE,
    budgetId: 'text',
    costCenterId: 'text',
    recurrenceId: 'text',
    taskId: 'text',
    label: 'text',
    direction: 'text',
    status: 'text',
    expectedAmountCents: 'numeric',
    realizedAmountCents: 'numeric',
    expectedDate: 'text',
    realizedDate: 'text',
    paymentDate: 'text',
    periodKey: 'text',
    paidPeriodKey: 'text',
    announcedPeriodKey: 'text',
    fundingSource: 'text',
    note: 'text',
  },
  recurrences: {
    ...OM_BASE,
    budgetId: 'text',
    costCenterId: 'text',
    label: 'text',
    direction: 'text',
    amountCents: 'numeric',
    cadence: 'text',
    dayOfMonth: 'numeric',
    startDate: 'text',
    endDate: 'text',
    active: 'boolean',
    essential: 'boolean',
    note: 'text',
  },
  patrimoines: {
    ...OM_BASE,
    principalBudgetId: 'text',
    openingStockCents: 'numeric',
    openingStockKnown: 'boolean',
    targetCents: 'numeric',
    targetDate: 'text',
    annualYieldPercent: 'numeric',
    annualInflationPercent: 'numeric',
    horizonYears: 'numeric',
  },
  capitalizations: {
    ...OM_BASE,
    patrimoineId: 'text',
    periodKey: 'text',
    amountCents: 'numeric',
    date: 'text',
    note: 'text',
  },
  lifeGoals: {
    ...OM_BASE,
    patrimoineId: 'text',
    title: 'text',
    targetCents: 'numeric',
    targetDate: 'text',
    priority: 'text',
    status: 'text',
    note: 'text',
  },
  cycles: {
    ...OM_BASE,
    cadence: 'text',
    anchorDay: 'numeric',
    startDate: 'text',
    timezone: 'text',
  },
  cycleLinks: {
    ...OM_BASE,
    cycleId: 'text',
    budgetId: 'text',
    patrimoineId: 'text',
  },
  closures: {
    ...OM_BASE,
    budgetId: 'text',
    patrimoineId: 'text',
    periodKey: 'text',
    closedAt: 'text',
    resultCents: 'numeric',
    targetSavingsCents: 'numeric',
    projectChargesCents: 'numeric',
    summary: 'jsonb',
    highlights: 'jsonb',
  },
  bpmCompositions: {
    ...OM_BASE,
    principalBudgetId: 'text',
    patrimoineId: 'text',
    cycleId: 'text',
    projectLinks: 'jsonb',
  },
  projectOverruns: {
    ...OM_BASE,
    budgetId: 'text',
    coreProjectId: 'text',
    periodKey: 'text',
    amountCents: 'numeric',
    status: 'text',
    reason: 'text',
    decidedAt: 'text',
  },
  taskBudgetRequests: {
    ...OM_BASE,
    budgetId: 'text',
    coreProjectId: 'text',
    taskId: 'text',
    amountCents: 'numeric',
    status: 'text',
    reason: 'text',
    decidedAt: 'text',
  },
  calendarPreferences: {
    ...OM_BASE,
    sources: 'jsonb',
    view: 'text',
    filters: 'jsonb',
  },
});

/** Index de recherche déclarés (créés une seule fois à l'ouverture / réconciliation, jamais dans findBy). */
const CORE_INDEXES = Object.freeze({
  credentials: [
    { field: 'login', type: 'text', unique: true },
    { field: 'userId', type: 'text', unique: false },
  ],
});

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

/** Index de recherche déclarés pour une collection (`[{ field, type, unique }]`). */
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
