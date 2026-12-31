// CODE D'INSTALLATION DE LA BASE — déclaration du schéma : pour chaque collection, ses colonnes métier et leur type,
// ses index de recherche, ses garanties (CHECK) et si elle est purement système. L'installateur
// (../../m_moteur/base-de-donnees/m_installer.mjs) crée tout cela dans une base neuve ; le site (api/) ne fait jamais de DDL : il lit
// le catalogue installé (M_tables, M_columns) et refuse une table ou une colonne qui n'y est pas.
// Les collections des applications autonomes (tables AA_) viennent de leurs fichiers donnees.json.
import { COMMON_FIELDS, readApplicationData } from '../../m_moteur/api/m_services/m_applications.mjs';
import { q, tableOf } from '../../m_moteur/api/m_storage/m_table_names.mjs';
import { LISTES_ETATS } from '../../shared/produit/etats.mjs';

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
    assetId: 'text',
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
  assets: {
    ...OM_BASE,
    patrimoineId: 'text',
    label: 'text',
    assetType: 'text',
    status: 'text',
    acquisitionDate: 'date',
    acquisitionValueCents: 'bigint',
    patrimoineContributionCents: 'bigint',
    budgetContributionCents: 'bigint',
    annualRateBps: 'integer',
    valuationMethod: 'text',
    residualValueCents: 'bigint',
    coreProjectId: 'text',
    disposalDate: 'date',
    disposalValueCents: 'bigint',
    note: 'text',
  },
  assetValuations: {
    ...OM_BASE,
    assetId: 'text',
    valuationDate: 'date',
    valueCents: 'bigint',
    source: 'text',
    note: 'text',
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
    budgetId: 'text',
    frequency: 'text',
    anchorDay: 'integer',
    startDate: 'date',
    state: 'text',
    // Ligne d'un budget tenu à plusieurs : les cycles d'une personne ne la lisent pas.
    shared: 'boolean',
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
    periodKey: 'text',
    periodLabel: 'text',
    periodStart: 'date',
    periodEnd: 'date',
    closedAt: 'timestamptz',
    resultCents: 'bigint',
    budgetBalanceAfterCents: 'bigint',
    savingsTargetCents: 'bigint',
    capsFrozen: 'boolean',
    bilanRecorded: 'boolean',
    capitalizedCents: 'bigint',
    receivedCents: 'bigint',
    spentCents: 'bigint',
    deferredCount: 'integer',
    sourceOperationIds: 'text[]',
    shared: 'boolean',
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
    status: 'text',
    abandonedAt: 'date',
    abandonReason: 'text',
    shared: 'boolean',
    provisionPerPeriodCents: 'bigint',
    provisionPeriods: 'integer',
    provisionStartKey: 'text',
    provisionedCents: 'bigint',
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
    shared: 'boolean',
    allowConcurrent: 'boolean',
    requestedBy: 'text',
    decidedBy: 'text',
    decisionNote: 'text',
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
    shared: 'boolean',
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
    shared: 'boolean',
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
 * `MB_budgets_coreProjectId_uniq`, `CL_cycles_link_period_uniq`, `CL_closures_link_period_uniq`,
 * `M_envelope_returns_source_uniq`) ou par l'index de chaque table (`<table>_user` : user_id, ord) sont omis pour éviter
 * toute redondance ; les FK nullables clairsemées utilisent un index partiel (`WHERE col IS NOT NULL`) afin
 * de ne rien écrire dans le B-tree quand le champ est NULL. */
const CORE_INDEXES = Object.freeze({
  credentials: [
    { field: 'login', type: 'text', unique: true },
  ],
  ...fusionnerLiens(
    liens({
      operations: ['budgetId'],
      recurrences: ['budgetId'],
      tasks: ['projectId'],
      capitalizations: ['patrimoineId'],
      lifeGoals: ['patrimoineId'],
      assets: ['patrimoineId'],
      assetValuations: ['assetId'],
      envelopes: ['targetType', 'funderId'],
      envelopeOverruns: ['envelopeId'],
      envelopeRequests: ['envelopeId'],
    }),
    liensPartiels({
      operations: ['taskId', 'recurrenceId', 'costCenterId', 'categoryId', 'assetId'],
      recurrences: ['costCenterId', 'categoryId', 'taskId'],
      budgets: ['parentBudgetId'],
      costCenters: ['budgetId'],
      assets: ['coreProjectId'],
      envelopeOverruns: ['requestId'],
      envelopeRequests: ['overrunId'],
    }),
  ),
});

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
    { name: 'M_budget_caps_budget_ref_uniq', columns: ['user_id', 'budgetId', 'costCenterRef'], unique: true },
  ],
  patrimoines: [
    { name: 'PT_patrimoines_user_uniq', columns: ['user_id'], unique: true, where: 'user_id IS NOT NULL AND shared IS NOT TRUE' },
  ],
  capitalizations: [
    { name: 'PT_capitalizations_closure_uniq', columns: ['user_id', 'sourceId'], unique: true, where: `"sourceKind" = 'closure' AND "sourceId" IS NOT NULL` },
  ],
  bpmCompositions: [
    { name: 'CL_bpm_compositions_user_uniq', columns: ['user_id'], unique: true, where: 'user_id IS NOT NULL' },
  ],
  cycleLinks: [
    { name: 'M_cycle_links_budget_uniq', columns: ['user_id', 'budgetId'], unique: true, where: '"budgetId" IS NOT NULL' },
  ],
  cycles: [
    // DEFERRABLE INITIALLY DEFERRED : autorise la renumérotation en bloc (ex. 2026-11/2026-12 → 2026-12/2027-01) dans
    // une même transaction avant toute clôture tout en garantissant l'unicité stricte au COMMIT.
    { name: 'M_cycles_link_period_uniq', columns: ['user_id', 'cycleLinkId', 'periodKey'], unique: true, deferrable: true },
  ],
  closures: [
    { name: 'M_closures_link_period_uniq', columns: ['user_id', 'cycleLinkId', 'periodKey'], unique: true },
  ],
  closingDecisions: [
    { name: 'M_closing_decisions_link_period_point_uniq', columns: ['user_id', 'cycleLinkId', 'periodKey', 'pointId'], unique: true },
  ],
  envelopeOverruns: [
    { name: 'M_envelope_overruns_pending_uniq', columns: ['user_id', 'envelopeId'], unique: true, where: `status = 'pending' AND "allowConcurrent" IS NOT TRUE` },
  ],
  envelopeRequests: [
    { name: 'M_envelope_requests_open_uniq', columns: ['user_id', 'envelopeId', 'requesterType', 'requesterId'], unique: true, where: `status IN ('pending', 'awaiting-life')` },
  ],
  envelopeReturns: [
    { name: 'M_envelope_returns_source_uniq', columns: ['user_id', 'envelopeId', 'sourceType', 'sourceId'], unique: true },
  ],
});

/**
 * Compléments de clés étrangères inter-couches impossibles à déclarer dans `kinds.references` sous P1
 * (une nature de niveau inférieur ne référence jamais une nature de niveau supérieur : ici N1 `core` → N2 `financement`).
 * Toutes les autres clés étrangères composites du cœur (37/38) sont déduites directement de `kinds.references`.
 */
const CROSS_LAYER_FOREIGN_KEYS = Object.freeze({
  coreProjects: [
    { field: 'envelopeId', targetCollection: 'envelopes' },
  ],
  operations: [
    { field: 'assetId', targetCollection: 'assets' },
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
 * dans `M_VIEW_guarantees` sans bloquer le rechargement. Les listes fermées viennent directement de la
 * source unique `shared/produit/etats.mjs` (qui peuple aussi `M_states`, `00-filtres.sql`, les modules et les listes système).
 */
export const LISTES_GARANTIES = LISTES_ETATS;
const L = LISTES_GARANTIES;
const CORE_GARANTIES = Object.freeze({
  credentials: { liste: { role: L.roleCompte } },
  // Une cagnotte ne paie que dans un budget partagé (contrôle g_MQ_operations_partage_cagnotte du module Budget).
  operations: { liste: { direction: L.sens, status: L.statutMouvement, entryStatus: L.statutSaisie, cancelledFrom: L.statutSaisie, fundingSource: L.partageSource, plannedFundingSource: L.partageSource },
    positif: ['amountCents', 'realizedAmountCents'] },
  // `quarterly` n'existe que dans un budget partagé (contrôle g_MB_recurrences_trimestre du module Budget).
  recurrences: { liste: { direction: L.sens, cadence: L.partageCadence }, positif: ['amountCents'],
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
  assets: {
    liste: { status: L.statutActif, assetType: L.typeActif, valuationMethod: L.methodeValorisationActif },
    positif: ['acquisitionValueCents', 'patrimoineContributionCents', 'budgetContributionCents', 'residualValueCents', 'disposalValueCents'],
    plage: { annualRateBps: [-5000, 5000] },
    ordre: [['acquisitionDate', 'disposalDate']],
  },
  assetValuations: { positif: ['valueCents'] },
  cycleLinks: { liste: { state: L.statutCycle, frequency: L.frequenceCycle }, plage: { anchorDay: [1, 31] } },
  cycles: { positif: ['rank'], ordre: [['periodStart', 'periodEnd']] },
  closures: { positif: ['deferredCount'], ordre: [['periodStart', 'periodEnd']] },
  closingDecisions: { liste: { state: L.statutDecisionCloture } },
  envelopes: { liste: { fundingSource: L.source, status: L.statutEnveloppe }, positif: ['amountCents', 'provisionPerPeriodCents', 'provisionedCents'], plage: { provisionPeriods: [1, 600] } },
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
const CHAMPS_ENTIERS = new Set(['anchorDay', 'rank', 'rang', 'order', 'horizonYears', 'surplusPeriods', 'provisionPeriods', 'annualRateBps', 'paymentCount', 'deferredCount']);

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


/** Index métier composites / uniques partiels déclarés pour une collection. */
export function declaredBusinessIndexesOf(collection) {
  return Object.hasOwn(CORE_BUSINESS_INDEXES, collection) ? [...CORE_BUSINESS_INDEXES[collection]] : [];
}

/**
 * Clés étrangères composites `(user_id, col) → targetTable (user_id, id)` d'une collection du cœur.
 * Source unique : les `references` de la nature déclarée dans son module (`kindDef`), complétées
 * uniquement par `CROSS_LAYER_FOREIGN_KEYS` pour les liaisons inter-couches (ex. N1 → N2).
 */
export function declaredForeignKeysOf(collection, table, fields, kindDef = null, kindToCollection = null) {
  if (!Object.hasOwn(CORE_COLUMNS, collection) || PURE_SYSTEM_COLLECTIONS.has(collection)) return [];
  const list = [];
  const seen = new Set();
  for (const [field, ref] of Object.entries(kindDef?.references ?? {})) {
    const targetKind = Array.isArray(ref?.kind) ? null : ref?.kind;
    const targetCollection = targetKind ? kindToCollection?.get(targetKind) : null;
    if (!targetCollection || !fields.has(field) || seen.has(field)) continue;
    seen.add(field);
    list.push({ field, targetCollection });
  }
  for (const extra of CROSS_LAYER_FOREIGN_KEYS[collection] ?? []) {
    if (!fields.has(extra.field) || seen.has(extra.field)) continue;
    seen.add(extra.field);
    list.push(extra);
  }
  return list.map(({ field, targetCollection }) => ({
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


/** Champs des entrées du journal des commandes (M_journal), après ses colonnes techniques. */
export const COLONNES_DU_JOURNAL = Object.freeze({
  at: 'timestamptz',
  command: 'text',
  outcome: 'text',
  created: 'jsonb',
  updated: 'jsonb',
  requestKey: 'text',
  userId: 'text',
});
