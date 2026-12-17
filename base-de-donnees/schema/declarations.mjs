// CODE D'INSTALLATION DE LA BASE — déclaration du schéma : pour chaque collection, ses colonnes métier et leur type,
// ses index de recherche, ses garanties (CHECK) et si elle est purement système. L'installateur
// (../installation/installer.mjs) crée tout cela dans une base neuve ; le site (api/) ne fait jamais de DDL : il lit
// le catalogue installé (PARAM_tables, PARAM_colonnes) et refuse une table ou une colonne qui n'y est pas.
// Les collections des applications autonomes (tables AA_) viennent de leurs fichiers donnees.json.
import { COMMON_FIELDS, readApplicationData } from '../../api/src/socle/applications.mjs';
import { q, tableOf } from '../../api/src/socle/data/engines/tables.mjs';

const APP_TYPE_TO_PG = Object.freeze({
  texte: 'text',
  date: 'date',
  choix: 'text',
  nombre: 'numeric',
  entier: 'bigint',
  booleen: 'boolean',
  liste: 'jsonb',
  json: 'jsonb',
});

/** Champs communs Object Management partagés par la quasi-totalité des objets métier. */
export const OM_BASE = {
  id: 'text',
  kind: 'text',
  userId: 'text',
  revision: 'bigint',
  createdAt: 'timestamptz',
  updatedAt: 'timestamptz',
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
 * Créées par l’installateur avec la table : le site n’ajoute jamais de colonne.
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
    completedAt: 'timestamptz',
  },
  parameters: {
    key: 'text',
    value: 'jsonb',
    isDefault: 'boolean',
    revision: 'bigint',
    updatedAt: 'timestamptz',
    history: 'jsonb',
  },
  settingsSnapshots: {
    id: 'text',
    label: 'text',
    note: 'text',
    at: 'timestamptz',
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
    revision: 'bigint',
    value: 'jsonb',
    previous: 'jsonb',
    at: 'timestamptz',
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
    revision: 'bigint',
    at: 'timestamptz',
    by: 'jsonb',
  },
  profileParameters: {
    id: 'text',
    userId: 'text',
    key: 'text',
    value: 'jsonb',
    revision: 'bigint',
    updatedAt: 'timestamptz',
    history: 'jsonb',
  },
  coreProjects: {
    ...OM_BASE,
    title: 'text',
    description: 'text',
    status: 'text',
    startDate: 'date',
    endDate: 'date',
    dueDate: 'date',
    priority: 'text',
    tags: 'jsonb',
  },
  tasks: {
    ...OM_BASE,
    projectId: 'text',
    title: 'text',
    description: 'text',
    status: 'text',
    dueDate: 'date',
    completedAt: 'timestamptz',
    priority: 'text',
    order: 'integer',
    plannedHours: 'numeric',
    startDate: 'date',
    spentHours: 'numeric',
    tags: 'jsonb',
  },
  budgets: {
    ...OM_BASE,
    abandonment: 'jsonb',
    pendingCapRefs: 'jsonb',
    removedCapRefs: 'jsonb',
    role: 'text',
    name: 'text',
    parentBudgetId: 'text',
    coreProjectId: 'text',
    capsCents: 'jsonb',
    status: 'text',
    essential: 'boolean',
    allocationCents: 'bigint',
    allocationDate: 'date',
    fundingSource: 'text',
    targetSavingsCents: 'bigint',
    hourlyRateCents: 'bigint',
    taskCostMode: 'text',
    taskSharesCents: 'jsonb',
    taskBudgetMode: 'text',
    projectFunding: 'jsonb',
    abandonedAt: 'date',
    abandonReason: 'text',
    objectives: 'jsonb',
    taskFundingRequired: 'boolean',
    taskReturns: 'jsonb',
  },
  costCenters: {
    ...OM_BASE,
    label: 'text',
    direction: 'text',
    archived: 'boolean',
    budgetId: 'text',
    name: 'text',
    capCents: 'bigint',
    essential: 'boolean',
    order: 'integer',
  },
  chargeCategories: {
    ...OM_BASE,
    label: 'text',
    costCenterRef: 'text',
    capCents: 'bigint',
    archived: 'boolean',
    name: 'text',
    direction: 'text',
    essential: 'boolean',
    order: 'integer',
  },
  operations: {
    ...OM_BASE,
    budgetId: 'text',
    direction: 'text',
    label: 'text',
    amountCents: 'bigint',
    date: 'date',
    status: 'text',
    realizedAmountCents: 'bigint',
    realizedDate: 'date',
    cancelledFrom: 'text',
    cancelReason: 'text',
    closedAt: 'timestamptz',
    closedOn: 'date',
    carriedTo: 'jsonb',
    carriedFrom: 'jsonb',
    accountingDate: 'date',
    independentIncome: 'boolean',
    plannedFundingSource: 'text',
    recurrenceId: 'text',
    occurrenceDate: 'date',
    taskId: 'text',
    standardCostCenter: 'text',
    costCenterId: 'text',
    categoryId: 'text',
    fundingSource: 'text',
    note: 'text',
    expectedAmountCents: 'bigint',
    expectedDate: 'date',
    paymentDate: 'date',
    periodKey: 'text',
    paidPeriodKey: 'text',
    announcedPeriodKey: 'text',
    enteredOn: 'date',
    entryStatus: 'text',
  },
  recurrences: {
    ...OM_BASE,
    plannedFundingSource: 'text',
    cancelReason: 'text',
    budgetId: 'text',
    direction: 'text',
    label: 'text',
    amountCents: 'bigint',
    cadence: 'text',
    cancelledAt: 'date',
    firstDate: 'date',
    endDate: 'date',
    enteredOn: 'date',
    taskId: 'text',
    standardCostCenter: 'text',
    costCenterId: 'text',
    categoryId: 'text',
    note: 'text',
    dayOfMonth: 'integer',
    startDate: 'date',
    essential: 'boolean',
  },
  patrimoines: {
    ...OM_BASE,
    corrections: 'jsonb',
    label: 'text',
    principalBudgetId: 'text',
    coreProjectId: 'text',
    openingStockCents: 'bigint',
    openingDate: 'date',
    objectiveCents: 'bigint',
    annualYieldPercent: 'numeric',
    annualInflationPercent: 'numeric',
    horizonYears: 'integer',
    openingStockKnown: 'boolean',
    targetCents: 'bigint',
    targetDate: 'date',
    projectionSettings: 'jsonb',
  },
  capitalizations: {
    ...OM_BASE,
    patrimoineId: 'text',
    label: 'text',
    amountCents: 'bigint',
    date: 'date',
    source: 'jsonb',
    periodKey: 'text',
    note: 'text',
  },
  lifeGoals: {
    ...OM_BASE,
    patrimoineId: 'text',
    coreProjectId: 'text',
    title: 'text',
    targetCents: 'bigint',
    targetDate: 'date',
    priority: 'text',
    status: 'text',
    removed: 'boolean',
    note: 'text',
    label: 'text',
    targetTodayCents: 'bigint',
    type: 'text',
    date: 'date',
  },
  cycles: {
    ...OM_BASE,
    cycleLinkId: 'text',
    idCycle: 'text',
    periodKey: 'text',
    periodStart: 'date',
    periodEnd: 'date',
    rank: 'integer',
    openedAt: 'timestamptz',
    closedAt: 'timestamptz',
    cadence: 'text',
    anchorDay: 'integer',
    startDate: 'date',
    timezone: 'text',
  },
  cycleLinks: {
    ...OM_BASE,
    bpmCompositionId: 'text',
    frequency: 'text',
    anchorDay: 'integer',
    startDate: 'date',
    state: 'text',
    closingPlan: 'jsonb',
    cycleId: 'text',
    budgetId: 'text',
    patrimoineId: 'text',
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
    periodStart: 'date',
    periodEnd: 'date',
    closedAt: 'timestamptz',
    resultCents: 'bigint',
    budgetBalanceAfterCents: 'bigint',
    stockBeforeCents: 'bigint',
    capsCents: 'jsonb',
    savingsTargetCents: 'bigint',
    sourceOperationIds: 'jsonb',
    calculation: 'jsonb',
    figures: 'jsonb',
    bilan: 'jsonb',
    journey: 'jsonb',
    targetSavingsCents: 'bigint',
    projectChargesCents: 'bigint',
    summary: 'jsonb',
    highlights: 'jsonb',
  },
  bpmCompositions: {
    ...OM_BASE,
    label: 'text',
    budgetId: 'text',
    patrimoineId: 'text',
    coreProjectId: 'text',
    principalBudgetId: 'text',
    cycleId: 'text',
    projectLinks: 'jsonb',
  },
  projectOverruns: {
    ...OM_BASE,
    budgetId: 'text',
    taskId: 'text',
    taskBudgetRequestId: 'text',
    periodKey: 'text',
    amountCents: 'bigint',
    status: 'text',
    reason: 'text',
    note: 'text',
    requestedAt: 'date',
    decidedAt: 'date',
    billingDate: 'date',
    billedAt: 'date',
    coreProjectId: 'text',
  },
  taskBudgetRequests: {
    ...OM_BASE,
    budgetId: 'text',
    taskId: 'text',
    overrunId: 'text',
    amountCents: 'bigint',
    status: 'text',
    note: 'text',
    requestedAt: 'date',
    decidedAt: 'date',
    coreProjectId: 'text',
    reason: 'text',
  },
  calendarPreferences: {
    ...OM_BASE,
    calendar: 'text',
    display: 'jsonb',
    plugged: 'jsonb',
    formats: 'jsonb',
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
 * Index des liens : (user_id, champ), dans l'ordre des jointures des vues VIEW_* et des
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
 * dans `VIEW_PARAM_garanties` sans bloquer le rechargement. Les listes reprennent celles du code (test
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
/**
 * Champs « …At » qui portent un jour (AAAA-MM-JJ, écrits avec today()) et non un horodatage : décisions,
 * facturations et annulations du budget.
 */
const JOURS_EN_AT = Object.freeze({
  projectOverruns: ['requestedAt', 'decidedAt', 'billedAt', 'cancelledAt'],
  taskBudgetRequests: ['requestedAt', 'decidedAt'],
  recurrences: ['cancelledAt'],
  budgets: ['abandonedAt'],
});
let joursEnAtParTable = null;
const joursEnAt = (table) => {
  joursEnAtParTable ??= new Map(Object.entries(JOURS_EN_AT).map(([collection, champs]) => [tableOf(collection), new Set(champs)]));
  return joursEnAtParTable.get(table);
};

/** Champ qui porte un jour : date, …Date, periodStart / periodEnd, …On, et les « …At » de JOURS_EN_AT. */
const estChampDate = (champ, table = null) => champ === 'date' || /Date$/.test(champ) || champ === 'periodStart'
  || champ === 'periodEnd' || /[a-z]On$/.test(champ) || Boolean(table && joursEnAt(table)?.has(champ));

/**
 * Type PostgreSQL d'un champ métier, d'après son nom et le type de ses valeurs JSON : `date` pour un jour,
 * `timestamptz` pour un horodatage (…At, at), `bigint` pour un montant en centimes ou une révision. Les autres
 * champs gardent le type de leurs valeurs (text, numeric, boolean, jsonb).
 */
/** Champs qui comptent des unités entières (jour du mois, rang, ordre d'affichage, années) : type integer. */
const CHAMPS_ENTIERS = new Set(['anchorDay', 'dayOfMonth', 'rank', 'order', 'horizonYears']);

export function typeMetier(table, champ, type) {
  if (type === 'text') {
    if (estChampDate(champ, table)) return 'date';
    if (/At$/.test(champ) || champ === 'at') return 'timestamptz';
  }
  if (type === 'numeric' && (/Cents$/.test(champ) || champ === 'revision')) return 'bigint';
  if (type === 'numeric' && CHAMPS_ENTIERS.has(champ)) return 'integer';
  return type;
}
const sqlTexte = (v) => `'${String(v).replace(/'/g, "''")}'`;

/**
 * Contrôles CHECK attendus pour une table, d'après ses colonnes présentes (`fields` : clé → { col, type }).
 * Les colonnes typées (date, bigint) sont garanties par leur type ; une colonne restée en text / numeric garde
 * les contrôles « date AAAA-MM-JJ » et « centimes entiers ». Plus les listes fermées et les montants positifs de
 * CORE_GARANTIES. Une colonne absente ou en jsonb (valeurs mêlées) n'a pas de contrôle.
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
    if (estChampDate(champ, table)) add(champ, 'date', 'text', (c) => `${c} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`);
  }
  const regles = CORE_GARANTIES[collection] ?? {};
  for (const [champ, valeurs] of Object.entries(regles.liste ?? {})) add(champ, 'liste', 'text', (c) => `${c} IN (${valeurs.map(sqlTexte).join(', ')})`);
  for (const champ of regles.positif ?? []) {
    add(champ, 'positif', 'numeric', (c) => `${c} >= 0`);
    add(champ, 'positif', 'bigint', (c) => `${c} >= 0`);
  }
  return checks;
}

let cachedApps = null;
let sourceApps = null;

/**
 * Applications autonomes dont les collections s'installent : les déclarations du module « applications » installé
 * (une base d'essai peut en installer d'autres que celles du site) ; `null` : celles du site (donnees.json).
 */
export function utiliserApplications(declarations = null) {
  sourceApps = declarations;
  cachedApps = null;
}

function applicationCatalog() {
  if (cachedApps) return cachedApps;
  const columns = new Map();
  const indexes = new Map();
  const catalogs = new Set();
  for (const decl of sourceApps ?? readApplicationData()) {
    for (const [name, c] of Object.entries(decl.collections ?? {})) {
      const cols = new Map([
        ['id', 'text'],
        ['kind', 'text'],
        ['userId', 'text'],
        ['application', 'text'],
        ['revision', 'bigint'],
        ['createdAt', 'timestamptz'],
        ['updatedAt', 'timestamptz'],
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


/** Champs des entrées du journal des commandes (PARAM_journal), après ses colonnes techniques. */
export const COLONNES_DU_JOURNAL = Object.freeze({
  at: 'timestamptz',
  command: 'text',
  outcome: 'text',
  created: 'jsonb',
  updated: 'jsonb',
  requestKey: 'text',
  userId: 'text',
});
