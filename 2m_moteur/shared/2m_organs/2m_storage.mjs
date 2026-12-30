// 2M2 — STOCKAGE (Partie I · Moteur Général) : schéma PG 17 autonome, versions O(1), reçus, journal ACID et boîtes d'entrée (intake).
export const _2M_STORAGE = Object.freeze({
  code: '2M2',
  id: 'storage',
  part: 'general',
  label: { en: 'Storage', fr: 'Stockage' },
  purpose: {
    en: 'PostgreSQL 17 isolated schema storage with O(1) version counters, receipts, ACID journal, declarative schema and intake feed.',
    fr: 'Stockage PostgreSQL 17 cloisonné avec compteurs O(1), reçus, journal ACID, schéma déclaratif et boîtes d’entrée.',
  },
  requires: ['registry'],
  scripts: { tables: '2m_storage' },
  feeds: {
    '2M_EXT_0_versions': { sql: 'SELECT v.scope_id, v.table_name, v.ver FROM "2M_versions" v', always: true },
  },
  levers: {
    '2M_EXT_L_feed': {
      method: 'POST',
      path: '/feed',
      label: { en: 'Feed host rows into engine intake tables', fr: 'Verser au moteur des lignes de l’hôte' },
    },
    '2M_EXT_L_purgeJournal': {
      method: 'POST',
      path: '/storage/purge-journal',
      label: { en: 'Purge old journal rows', fr: 'Purger les anciennes entrées du journal' },
    },
  },
  messages: {
    'storage.missing': { en: 'No PostgreSQL pool is attached to the engine.', fr: 'Aucun pool PostgreSQL n’est branché au moteur.' },
    'storage.unavailable': { en: 'The PostgreSQL database is unavailable.', fr: 'La base PostgreSQL ne répond pas.' },
    'storage.notInstalled': { en: 'The engine is not installed in schema {schema}.', fr: 'Le moteur n’est pas installé dans le schéma {schema}.' },
    'storage.outdated': { en: 'Database schema {schema} holds version {installed}, code expects {expected}.', fr: 'Le schéma {schema} porte la version {installed}, le code attend {expected}.' },
    'storage.unique': { en: 'Duplicate key violation.', fr: 'Cet enregistrement existe déjà.' },
    'storage.conflict': { en: 'Concurrent modification conflict.', fr: 'Conflit d’écriture concurrente : recommencez.' },
    'storage.refused': { en: 'Database refused the value: {reason}', fr: 'La base a refusé cette valeur : {reason}' },
    'idempotency.conflict': { en: 'Request key {requestKey} was already used with a different payload.', fr: 'La clé de demande {requestKey} a déjà été utilisée avec un contenu différent.' },
    'intake.unknown': { en: 'Nothing can be fed into “{into}”. Entries: {entries}.', fr: 'Rien ne peut être versé dans « {into} ». Entrées : {entries}.' },
    'intake.plugged': { en: '“{into}” is read directly from the host: there is nothing to feed.', fr: '« {into} » est lu directement chez l’hôte : il n’y a rien à verser.' },
    'intake.rows': { en: 'A list of rows is expected in “{field}”.', fr: 'Une liste de lignes est attendue dans « {field} ».' },
    'intake.column': { en: '“{into}” has no column “{column}”.', fr: '« {into} » n’a pas de colonne « {column} ».' },
    'intake.missing': { en: '“{into}” needs the column “{column}”.', fr: '« {into} » attend la colonne « {column} ».' },
  },
});
