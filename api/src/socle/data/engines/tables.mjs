import { applicationSectionOf, SECTION_LIST, sectionByKey } from '../../sections.mjs';

// P5 · Données gérées — rangement des collections en tables, commun aux moteurs SQL (SQLite, PostgreSQL).
// Les tables sont rangées à l'image des cinq sections du site, par préfixe :
//   MQ_ Mon quotidien · MP_ Mes projets · MB_ Mon budget · PT_ Patrimoine · CL_ Cycles · REG_ Réglages (section technique)
//   · SY_ système (socle : comptes) · PARAM_ technique du site (catalogues, journal, partitions : tables-techniques.mjs).
// Les tables propres à une application autonome prennent en plus « AA_ » devant le préfixe de sa section
// (AA_MP_ pour l'application Mes projets, AA_SY_ pour un système autonome), déclarées par l'application (applications.mjs).

/**
 * Sections du site et collections qu'elles portent, par préfixe ; une collection hors de ces sections va dans le système (SY_).
 * Dérivé du catalogue unique des sections (`socle/sections.json`).
 */
export const SECTIONS = Object.fromEntries(SECTION_LIST.map((s) => [s.prefix, { label: s.label, key: s.key, collections: [...s.collections] }]));
const SECTION_OF = new Map(Object.entries(SECTIONS).flatMap(([prefix, s]) => s.collections.map((c) => [c, prefix])));
/** Préfixe des tables propres aux applications autonomes, placé devant celui de la section. */
export const APPLICATION_PREFIX = 'AA';
const snake = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
/**
 * Nom de table : préfixe de la section, puis le nom de la collection (« taskBudgetRequests » → « MP_task_budget_requests ») ;
 * pour une collection d'application autonome, « AA_ » d'abord (« AA_MP_plan_items »).
 */
export const tableName = (prefix, collection, { application = false } = {}) => `${application ? `${APPLICATION_PREFIX}_` : ''}${prefix}_${snake(collection)}`;
/** Table d'une collection, selon le catalogue des sections ; hors catalogue, le système (SY_). */
export const tableOf = (collection) => {
  const app = applicationSectionOf(collection);
  return app ? tableName(sectionByKey(app).prefix, collection, { application: true }) : tableName(SECTION_OF.get(collection) ?? 'SY', collection);
};
/** Préfixe de section d'une table (« AA_MP_plan_items » → « MP », « REG_journal » → « REG »), tel que l'enregistre PARAM_tables. */
export const sectionPrefixOfTable = (table) => (table.startsWith(`${APPLICATION_PREFIX}_`) ? table.slice(APPLICATION_PREFIX.length + 1) : table).split('_')[0];
/**
 * Tables à déplacer : une collection enregistrée dans PARAM_tables sous un autre nom que celui que lui donne aujourd'hui le
 * catalogue des sections (elle a changé de section, ex. `parameters` de SY_ vers REG_). Les moteurs SQL renomment la
 * table à l'ouverture (rien n'est copié ni effacé) et mettent PARAM_tables à jour, dans une seule transaction.
 * @param {Map<string, string>} registered collection → table enregistrée
 * @returns {{ collection: string, from: string, to: string, section: string }[]}
 */
export const relocationsOf = (registered) => [...registered]
  .map(([collection, from]) => ({ collection, from, to: tableOf(collection) }))
  .filter((m) => m.from !== m.to)
  .map((m) => ({ ...m, section: sectionPrefixOfTable(m.to) }));
/** Nom SQL entre guillemets. */
export const q = (name) => `"${String(name).replace(/"/g, '""')}"`;

/** Clé de la partition système : paramètres, valeurs simples du socle, objets sans user. */
export const SYSTEM_PARTITION = '';
/** Partition d'un objet ou d'une entrée de journal : son user, sinon la partition système. */
export const partitionOf = (value) => (typeof value?.userId === 'string' && value.userId ? value.userId : SYSTEM_PARTITION);
/** Entrées de journal gardées en mémoire par partition (l'historique complet reste en base). */
export const JOURNAL_WINDOW = 2000;
