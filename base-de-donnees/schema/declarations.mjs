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
    tags: 'text[]',
    envelopeId: 'text',
    envelopeAmountCents: 'bigint',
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
    tags: 'text[]',
    allocatedShareCents: 'bigint',
    budgetGaugeCents: 'bigint',
    effectiveSpentCents: 'bigint',
  },
  budgets: {
    ...OM_BASE,
    role: 'text',
    name: 'text',
    parentBudgetId: 'text',
    coreProjectId: 'text',
    status: 'text',
    savingsTargetCents: 'bigint',
    surplusTargetCents: 'bigint',
    surplusPeriods: 'integer',
    surplusStartKey: 'text',
  },
  budgetCaps: {
    ...OM_BASE,
    budgetId: 'text',
    costCenterRef: 'text',
    capCents: 'bigint',
    state: 'text',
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
    carriedFromLineId: 'text',
    carriedFromDate: 'date',
    carriedFromPeriodKey: 'text',
    carriedFromToPeriodKey: 'text',
    carriedToPeriodKey: 'text',
    carriedToDate: 'date',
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
    periodKey: 'text',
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
    horizonYears: 'integer',
    annualReturnPct: 'numeric',
    inflationPct: 'numeric',
    inflationSource: 'text',
    contributionCents: 'bigint',
    contributionCadence: 'text',
    targetCents: 'bigint',
    targetDate: 'date',
  },
  capitalizations: {
    ...OM_BASE,
    patrimoineId: 'text',
    label: 'text',
    amountCents: 'bigint',
    date: 'date',
    sourceKind: 'text',
    sourceId: 'text',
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
  },
  cycleLinks: {
    ...OM_BASE,
    bpmCompositionId: 'text',
    frequency: 'text',
    anchorDay: 'integer',
    startDate: 'date',
    state: 'text',
    cycleId: 'text',
    budgetId: 'text',
    patrimoineId: 'text',
  },
  closingDecisions: {
    ...OM_BASE,
    cycleLinkId: 'text',
    periodKey: 'text',
    pointId: 'text',
    targetPeriodKey: 'text',
    state: 'text',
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
    savingsTargetCents: 'bigint',
    capsFrozen: 'boolean',
    bilanRecorded: 'boolean',
    capitalizedCents: 'bigint',
    projectsCents: 'bigint',
    withdrawnCents: 'bigint',
    receivedCents: 'bigint',
    spentCents: 'bigint',
    stockAfterCents: 'bigint',
    deferredCount: 'integer',
    sourceOperationIds: 'text[]',
    calculation: 'jsonb',
    figures: 'jsonb',
    bilan: 'jsonb',
    journey: 'jsonb',
    projectChargesCents: 'bigint',
  },
  closureCaps: {
    ...OM_BASE,
    closureId: 'text',
    costCenterRef: 'text',
    capCents: 'bigint',
  },
  closureProjects: {
    ...OM_BASE,
    closureId: 'text',
    rang: 'integer',
    fundingSource: 'text',
    budgetId: 'text',
    coreProjectId: 'text',
    name: 'text',
    paidCents: 'bigint',
    paymentCount: 'integer',
    allocationCents: 'bigint',
    allocationDate: 'date',
    allocatedInPeriod: 'boolean',
    paidToDateCents: 'bigint',
  },
  bpmCompositions: {
    ...OM_BASE,
    label: 'text',
    budgetId: 'text',
    patrimoineId: 'text',
    coreProjectId: 'text',
    principalBudgetId: 'text',
    cycleId: 'text',
  },
  envelopes: {
    ...OM_BASE,
    targetType: 'text',
    funderType: 'text',
    funderId: 'text',
    fundingSource: 'text',
    amountCents: 'bigint',
    allocationDate: 'date',
    taskFundingRequired: 'boolean',
    taskCostMode: 'text',
    hourlyRateCents: 'bigint',
    essential: 'boolean',
    status: 'text',
    abandonedAt: 'date',
    abandonReason: 'text',
    abandonment: 'jsonb',
  },
  envelopeOverruns: {
    ...OM_BASE,
    envelopeId: 'text',
    requestId: 'text',
    requesterType: 'text',
    requesterId: 'text',
    periodKey: 'text',
    amountCents: 'bigint',
    status: 'text',
    reason: 'text',
    note: 'text',
    requestedAt: 'date',
    decidedAt: 'date',
    billingDate: 'date',
    billedAt: 'date',
    cancelledAt: 'date',
  },
  envelopeRequests: {
    ...OM_BASE,
    envelopeId: 'text',
    overrunId: 'text',
    requesterType: 'text',
    requesterId: 'text',
    amountCents: 'bigint',
    status: 'text',
    reason: 'text',
    note: 'text',
    requestedAt: 'date',
    decidedAt: 'date',
  },
  envelopeReturns: {
    ...OM_BASE,
    envelopeId: 'text',
    sourceType: 'text',
    sourceId: 'text',
    label: 'text',
    amountCents: 'bigint',
    cadence: 'text',
    createdEntryType: 'text',
    createdEntryId: 'text',
    triggeredAt: 'date',
    cancelledAt: 'date',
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

/** Index de recherche déclarés (créés une seule fois à l'ouverture / réconciliation, jamais dans findBy).
 * Les index déjà couverts par préfixe gauche d'un index unique métier (`MP_core_projects_envelopeId_uniq`,
 * `MB_budgets_coreProjectId_uniq`, `CL_cycles_link_period_uniq`, `CL_closures_link_period_uniq`) sont omis pour
 * éviter toute redondance ; les FK nullables clairsemées utilisent un index partiel (`WHERE col IS NOT NULL`) afin
 * de ne rien écrire dans le B-tree quand le champ est NULL. */
const CORE_INDEXES = Object.freeze({
  credentials: [
    { field: 'login', type: 'text', unique: true },
    { field: 'userId', type: 'text', unique: false },
  ],
  ...fusionnerLiens(
    liens({
      operations: ['budgetId'],
      recurrences: ['budgetId'],
      tasks: ['projectId'],
      capitalizations: ['patrimoineId'],
      lifeGoals: ['patrimoineId'],
      envelopes: ['targetType', 'funderId'],
      envelopeOverruns: ['envelopeId'],
      envelopeRequests: ['envelopeId'],
      envelopeReturns: ['envelopeId'],
    }),
    liensPartiels({
      operations: ['taskId', 'recurrenceId', 'costCenterId', 'categoryId'],
      recurrences: ['costCenterId', 'categoryId', 'taskId'],
      budgets: ['parentBudgetId'],
      costCenters: ['budgetId'],
      envelopeOverruns: ['requestId'],
      envelopeRequests: ['overrunId'],
    }),
  ),
});

/**
 * Tables cibles de clés étrangères composites multi-tenant `(user_id, id)` : reçoivent une contrainte
 * `UNIQUE (user_id, id)` permettant aux tables filles de poser de vraies `FOREIGN KEY (user_id, <col>)`.
 * Volontairement limitée aux tables réellement référencées comme parents (aucune contrainte inutile sur
 * les tables feuilles à fort volume d'écriture comme `MQ_operations`).
 */
const CORE_TENANT_UNIQUE = new Set([
  'users',
  'envelopes',
  'envelopeOverruns',
  'envelopeRequests',
  'coreProjects',
  'tasks',
  'budgets',
  'recurrences',
  'costCenters',
  'chargeCategories',
  'patrimoines',
  'capitalizations',
  'bpmCompositions',
  'cycleLinks',
  'closures',
]);

/** Index métier composites et uniques partiels déclarés (invariants garantis nativement par PostgreSQL).
 * Servent également d'index de jointure/FK sur leur préfixe gauche (zéro doublon avec CORE_INDEXES). */
const CORE_BUSINESS_INDEXES = Object.freeze({
  coreProjects: [
    { name: 'MP_core_projects_envelopeId_uniq', columns: ['user_id', 'envelopeId'], unique: true, where: '"envelopeId" IS NOT NULL' },
  ],
  budgets: [
    { name: 'MB_budgets_life_uniq', columns: ['user_id'], unique: true, where: `role = 'life'` },
    { name: 'MB_budgets_coreProjectId_uniq', columns: ['user_id', 'coreProjectId'], unique: true, where: '"coreProjectId" IS NOT NULL' },
  ],
  budgetCaps: [
    { name: 'MB_budget_caps_budget_ref_uniq', columns: ['user_id', 'budgetId', 'costCenterRef'], unique: true },
  ],
  patrimoines: [
    { name: 'PT_patrimoines_user_uniq', columns: ['user_id'], unique: true, where: 'user_id IS NOT NULL' },
  ],
  bpmCompositions: [
    { name: 'CL_bpm_compositions_user_uniq', columns: ['user_id'], unique: true, where: 'user_id IS NOT NULL' },
  ],
  cycleLinks: [
    { name: 'CL_cycle_links_comp_uniq', columns: ['user_id', 'bpmCompositionId'], unique: true, where: '"bpmCompositionId" IS NOT NULL' },
  ],
  cycles: [
    // DEFERRABLE INITIALLY DEFERRED : autorise la renumérotation en bloc (ex. 2026-11/2026-12 → 2026-12/2027-01) dans
    // une même transaction avant toute clôture tout en garantissant l'unicité stricte au COMMIT.
    { name: 'CL_cycles_link_period_uniq', columns: ['user_id', 'cycleLinkId', 'periodKey'], unique: true, deferrable: true },
  ],
  closures: [
    { name: 'CL_closures_link_period_uniq', columns: ['user_id', 'cycleLinkId', 'periodKey'], unique: true },
    { name: 'CL_closures_capitalizationId_uniq', columns: ['user_id', 'capitalizationId'], unique: true, where: '"capitalizationId" IS NOT NULL' },
  ],
  closureCaps: [
    { name: 'CL_closure_caps_closure_ref_uniq', columns: ['user_id', 'closureId', 'costCenterRef'], unique: true },
  ],
  closureProjects: [
    { name: 'CL_closure_projects_closure_rang_uniq', columns: ['user_id', 'closureId', 'rang'], unique: true },
  ],
  closingDecisions: [
    { name: 'CL_closing_decisions_link_period_point_uniq', columns: ['user_id', 'cycleLinkId', 'periodKey', 'pointId'], unique: true },
  ],
  envelopeOverruns: [
    { name: 'FN_envelope_overruns_pending_uniq', columns: ['user_id', 'envelopeId'], unique: true, where: `status = 'pending'` },
  ],
  envelopeRequests: [
    { name: 'FN_envelope_requests_open_uniq', columns: ['user_id', 'envelopeId', 'requesterType', 'requesterId'], unique: true, where: `status IN ('pending', 'awaiting-life')` },
  ],
  envelopeReturns: [
    { name: 'FN_envelope_returns_source_uniq', columns: ['user_id', 'envelopeId', 'sourceType', 'sourceId'], unique: true },
  ],
});

/**
 * Clés étrangères composites multi-tenant `(user_id, champ) → cible (user_id, id)`, posées
 * `DEFERRABLE INITIALLY DEFERRED` : chaque transaction est contrôlée au COMMIT quel que soit l'ordre
 * d'écriture ou de suppression, y compris pour les références croisées (`envelopeRequests` ↔ `envelopeOverruns`,
 * `closures` ↔ `capitalizations`).
 */
const CORE_FOREIGN_KEYS = Object.freeze({
  credentials: [
    { field: 'userId', targetCollection: 'users' },
  ],
  operations: [
    { field: 'budgetId', targetCollection: 'budgets' },
    { field: 'taskId', targetCollection: 'tasks' },
    { field: 'recurrenceId', targetCollection: 'recurrences' },
    { field: 'costCenterId', targetCollection: 'costCenters' },
    { field: 'categoryId', targetCollection: 'chargeCategories' },
  ],
  coreProjects: [
    { field: 'envelopeId', targetCollection: 'envelopes' },
  ],
  tasks: [
    { field: 'projectId', targetCollection: 'coreProjects' },
  ],
  budgets: [
    { field: 'coreProjectId', targetCollection: 'coreProjects' },
    { field: 'parentBudgetId', targetCollection: 'budgets' },
  ],
  recurrences: [
    { field: 'budgetId', targetCollection: 'budgets' },
    { field: 'costCenterId', targetCollection: 'costCenters' },
    { field: 'categoryId', targetCollection: 'chargeCategories' },
    { field: 'taskId', targetCollection: 'tasks' },
  ],
  costCenters: [
    { field: 'budgetId', targetCollection: 'budgets' },
  ],
  budgetCaps: [
    { field: 'budgetId', targetCollection: 'budgets' },
  ],
  patrimoines: [
    { field: 'coreProjectId', targetCollection: 'coreProjects' },
    { field: 'principalBudgetId', targetCollection: 'budgets' },
  ],
  capitalizations: [
    { field: 'patrimoineId', targetCollection: 'patrimoines' },
  ],
  lifeGoals: [
    { field: 'patrimoineId', targetCollection: 'patrimoines' },
    { field: 'coreProjectId', targetCollection: 'coreProjects' },
  ],
  bpmCompositions: [
    { field: 'budgetId', targetCollection: 'budgets' },
    { field: 'patrimoineId', targetCollection: 'patrimoines' },
    { field: 'coreProjectId', targetCollection: 'coreProjects' },
  ],
  cycleLinks: [
    { field: 'bpmCompositionId', targetCollection: 'bpmCompositions' },
  ],
  cycles: [
    { field: 'cycleLinkId', targetCollection: 'cycleLinks' },
  ],
  closures: [
    { field: 'cycleLinkId', targetCollection: 'cycleLinks' },
    { field: 'budgetId', targetCollection: 'budgets' },
    { field: 'patrimoineId', targetCollection: 'patrimoines' },
    { field: 'capitalizationId', targetCollection: 'capitalizations' },
  ],
  closureCaps: [
    { field: 'closureId', targetCollection: 'closures' },
  ],
  closureProjects: [
    { field: 'closureId', targetCollection: 'closures' },
  ],
  closingDecisions: [
    { field: 'cycleLinkId', targetCollection: 'cycleLinks' },
  ],
  envelopeOverruns: [
    { field: 'envelopeId', targetCollection: 'envelopes' },
    { field: 'requestId', targetCollection: 'envelopeRequests' },
  ],
  envelopeRequests: [
    { field: 'envelopeId', targetCollection: 'envelopes' },
    { field: 'overrunId', targetCollection: 'envelopeOverruns' },
  ],
  envelopeReturns: [
    { field: 'envelopeId', targetCollection: 'envelopes' },
  ],
});

/**
 * Index des liens : (user_id, champ), dans l'ordre des jointures des vues VIEW_* et des
 * contrôles de liens cassés. Un lien relie toujours deux objets du même utilisateur.
 */
function liens(parCollection) {
  return Object.fromEntries(Object.entries(parCollection).map(([collection, champs]) =>
    [collection, champs.map((field) => ({ field, type: 'text', unique: false, parUtilisateur: true }))]));
}

/** Index partiels (`WHERE champ IS NOT NULL`) pour les liens nullables clairsemés : zéro entrée B-tree pour les NULL. */
function liensPartiels(parCollection) {
  return Object.fromEntries(Object.entries(parCollection).map(([collection, champs]) =>
    [collection, champs.map((field) => ({ field, type: 'text', unique: false, parUtilisateur: true, where: `${q(field)} IS NOT NULL` }))]));
}

function fusionnerLiens(...cartes) {
  const out = {};
  for (const carte of cartes) {
    for (const [col, list] of Object.entries(carte)) {
      out[col] = [...(out[col] ?? []), ...list];
    }
  }
  return out;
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
  statutSaisie: ['planned', 'realized'],
  statutTache: ['todo', 'blocked', 'doing', 'done'],
  cadence: ['weekly', 'monthly', 'yearly'],
  cadenceRetour: ['once', 'weekly', 'monthly', 'yearly'],
  source: ['cycle', 'patrimoine'],
  roleBudget: ['life', 'standard'],
  roleCompte: ['admin', 'member'],
  statutEnveloppe: ['active', 'abandoned', 'closed'],
  modeCoutTache: ['time-left', 'time-spent'],
  statutDepassement: ['pending', 'approved', 'refused', 'billed', 'cancelled'],
  raisonDepassement: ['ventilation', 'reglement'],
  statutDemande: ['pending', 'awaiting-life', 'approved', 'refused', 'cancelled'],
  statutPlafond: ['active', 'pending', 'removed'],
  statutDecisionCloture: ['active', 'cancelled', 'applied'],
  typeObjectif: ['etudes', 'retraite', 'achat', 'securite', 'transmission', 'autre'],
  statutCycle: ['active', 'to_configure'],
  frequenceCycle: ['monthly'],
});
const L = LISTES_GARANTIES;
const CORE_GARANTIES = Object.freeze({
  credentials: { liste: { role: L.roleCompte } },
  operations: { liste: { direction: L.sens, status: L.statutMouvement, entryStatus: L.statutSaisie, cancelledFrom: L.statutSaisie, fundingSource: L.source, plannedFundingSource: L.source },
    positif: ['amountCents', 'realizedAmountCents'] },
  recurrences: { liste: { direction: L.sens, cadence: L.cadence }, positif: ['amountCents'],
    ordre: [['firstDate', 'endDate']] },
  costCenters: { liste: { direction: L.sens } },
  chargeCategories: { liste: { direction: L.sens }, positif: ['capCents'] },
  coreProjects: { positif: ['envelopeAmountCents'] },
  // Note : budgetGaugeCents n'a volontairement AUCUNE borne basse en base (la jauge de tâche peut descendre sous zéro ;
  // les droits de dépassement sont gouvernés par le code métier).
  tasks: { liste: { status: L.statutTache }, positif: ['plannedHours', 'spentHours', 'allocatedShareCents'] },
  budgets: { liste: { role: L.roleBudget }, positif: ['savingsTargetCents', 'surplusTargetCents', 'surplusPeriods'] },
  budgetCaps: { liste: { state: L.statutPlafond }, positif: ['capCents'] },
  // Note : openingStockCents et contributionCents sont volontairement signés (pas de borne basse).
  patrimoines: { liste: { contributionCadence: L.cadence }, positif: ['objectiveCents'] },
  lifeGoals: { liste: { type: L.typeObjectif }, positif: ['targetTodayCents'] },
  cycleLinks: { liste: { state: L.statutCycle, frequency: L.frequenceCycle }, plage: { anchorDay: [1, 31] } },
  cycles: { positif: ['rank'], ordre: [['periodStart', 'periodEnd']] },
  closures: { positif: ['deferredCount'], ordre: [['periodStart', 'periodEnd']] },
  closureCaps: { positif: ['capCents'] },
  closureProjects: { liste: { fundingSource: L.source }, positif: ['allocationCents', 'paymentCount', 'rang'] },
  closingDecisions: { liste: { state: L.statutDecisionCloture } },
  envelopes: { liste: { fundingSource: L.source, taskCostMode: L.modeCoutTache, status: L.statutEnveloppe }, positif: ['amountCents', 'hourlyRateCents'] },
  envelopeOverruns: { liste: { status: L.statutDepassement, reason: L.raisonDepassement }, positif: ['amountCents'] },
  envelopeRequests: { liste: { status: L.statutDemande }, positif: ['amountCents'] },
  envelopeReturns: { liste: { cadence: L.cadenceRetour }, positif: ['amountCents'] },
});
/**
 * Champs « …At » qui portent un jour (AAAA-MM-JJ, écrits avec today()) et non un horodatage : décisions,
 * facturations et annulations du budget.
 */
const JOURS_EN_AT = Object.freeze({
  envelopes: ['abandonedAt'],
  envelopeOverruns: ['requestedAt', 'decidedAt', 'billedAt', 'cancelledAt'],
  envelopeRequests: ['requestedAt', 'decidedAt'],
  envelopeReturns: ['triggeredAt', 'cancelledAt'],
  recurrences: ['cancelledAt'],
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
/** Champs qui comptent des unités entières (jour du mois, rang, ordre d'affichage, années, compteurs) : type integer. */
const CHAMPS_ENTIERS = new Set(['anchorDay', 'rank', 'rang', 'order', 'horizonYears', 'surplusPeriods', 'paymentCount', 'deferredCount']);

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
    add(champ, 'positif', 'integer', (c) => `${c} >= 0`);
  }
  for (const [champ, [min, max]] of Object.entries(regles.plage ?? {})) {
    add(champ, 'plage', 'integer', (c) => `${c} BETWEEN ${min} AND ${max}`);
    add(champ, 'plage', 'bigint', (c) => `${c} BETWEEN ${min} AND ${max}`);
    add(champ, 'plage', 'numeric', (c) => `${c} BETWEEN ${min} AND ${max}`);
  }
  for (const [debut, fin] of regles.ordre ?? []) {
    const a = fields.get(debut);
    const b = fields.get(fin);
    if (a && b) {
      checks.push({
        name: `g_${table}_${debut}_${fin}_ordre`,
        champ: `${debut},${fin}`,
        sorte: 'ordre',
        condition: `${q(a.col)} IS NULL OR ${q(b.col)} IS NULL OR ${q(a.col)} <= ${q(b.col)}`,
      });
    }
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

/** Cette collection porte-t-elle la contrainte `UNIQUE (user_id, id)` cible de FK composites ? */
export const isTenantFkParent = (collection) => CORE_TENANT_UNIQUE.has(collection);

/** Index métier composites / uniques partiels déclarés pour une collection. */
export function declaredBusinessIndexesOf(collection) {
  return Object.hasOwn(CORE_BUSINESS_INDEXES, collection) ? [...CORE_BUSINESS_INDEXES[collection]] : [];
}

/** Clés étrangères composites `(user_id, col) → targetTable (user_id, id)` déclarées pour une collection. */
export function declaredForeignKeysOf(collection, table, fields) {
  if (!Object.hasOwn(CORE_FOREIGN_KEYS, collection)) return [];
  return CORE_FOREIGN_KEYS[collection]
    .filter(({ field }) => fields.has(field))
    .map(({ field, targetCollection }) => ({
      name: `fk_${table}_${field}`,
      field,
      column: fields.get(field).col,
      targetCollection,
      targetTable: tableOf(targetCollection),
    }));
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
