// Schéma PostgreSQL déclaratif (DEC-05) : colonnes métier, index de recherche et collections catalogue
// connus au démarrage du moteur « sgbd », évitant les DDL à la volée (ALTER TABLE / CREATE INDEX)
// dans les requêtes utilisateur et excluant les tables catalogue système des lectures de partition user.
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

/** Colonnes connues des collections système critiques (provisionnées dès la création de la table). */
const CORE_COLUMNS = Object.freeze({
  credentials: {
    id: 'text',
    kind: 'text',
    userId: 'text',
    login: 'text',
    email: 'text',
    passwordHash: 'text',
    revision: 'numeric',
    createdAt: 'text',
    updatedAt: 'text',
  },
  users: {
    id: 'text',
    kind: 'text',
    userId: 'text',
    label: 'text',
    userType: 'text',
    role: 'text',
    status: 'text',
    revision: 'numeric',
    createdAt: 'text',
    updatedAt: 'text',
  },
});

/** Index de recherche déclarés (créés une seule fois à l'ouverture / création de table, jamais dans findBy). */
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

/** Réinitialise le cache déclaratif (tests uniquement). */
export function resetDeclaredSchemaCache() {
  cachedApps = null;
}
