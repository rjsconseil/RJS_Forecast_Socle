// F2 — STOCKAGE (moteur général) : PostgreSQL cloisonné par profil, dans le schéma du moteur : versions, reçus, journal et boîtes d'entrée.
// Un hôte qui tient déjà ses objets en mémoire garde la main sur ses transactions (F_EXT_C_host) : le stockage écrit alors dans les siennes.
export const F_STORAGE = {
  code: 'F2',
  id: 'storage',
  part: 'general',
  label: { en: 'Storage', fr: 'Stockage' },
  purpose: {
    en: 'Keeps the objects in the engine’s own PostgreSQL schema, one partition per profile, and counts the versions of each table.',
    fr: 'Garde les objets dans le schéma PostgreSQL du moteur, une partition par profil, et compte les versions de chaque table.',
  },
  requires: ['registry'],
  scripts: { tables: 'f_storage' },
  // Ce que le moteur branche lui-même sur une prise d'étage 0. `always` : en plus de ce que l'hôte y branche, et non à sa place.
  feeds: {
    F_EXT_0_versions: { sql: 'SELECT v.user_id, v.table_name, v.ver FROM "F_versions" v', always: true },
  },
  levers: {
    F_EXT_L_feed: { method: 'POST', path: '/feed', label: { en: 'Feed the engine with host rows', fr: 'Verser au moteur des lignes de l’hôte' } },
    F_EXT_L_feedBatch: { method: 'POST', path: '/feed/batch', label: { en: 'Feed several intake tables atomically', fr: 'Alimenter plusieurs boîtes d’entrée atomiquement' } },
  },
  messages: {
    'storage.missing': { en: 'No database is connected to the financing engine.', fr: 'Aucune base de données n’est branchée au moteur de financement.' },
    'storage.unavailable': { en: 'The database does not answer.', fr: 'La base de données ne répond pas.' },
    'storage.notInstalled': { en: 'The financing engine is not installed in this database (schema {schema}).', fr: 'Le moteur de financement n’est pas installé dans cette base (schéma {schema}).' },
    'storage.outdated': { en: 'The database holds version {installed} of the engine, the code expects {expected}: reinstall the engine.', fr: 'La base porte la version {installed} du moteur, le code attend {expected} : réinstallez le moteur.' },
    'storage.unique': { en: 'This entry already exists.', fr: 'Cet enregistrement existe déjà.' },
    'storage.conflict': { en: 'The same data has just been changed elsewhere: try again.', fr: 'Les mêmes données viennent d’être modifiées ailleurs : recommencez.' },
    'storage.refused': { en: 'The database refuses this value: {reason}', fr: 'La base de données refuse cette valeur : {reason}' },
    'intake.unknown': { en: 'Nothing can be fed into “{into}”. Entries: {entries}.', fr: 'Rien ne peut être versé dans « {into} ». Entrées : {entries}.' },
    'intake.plugged': { en: '“{into}” is read directly from the host: there is nothing to feed.', fr: '« {into} » est lu directement chez l’hôte : il n’y a rien à verser.' },
    'intake.rows': { en: 'A list of rows is expected in “{field}”.', fr: 'Une liste de lignes est attendue dans « {field} ».' },
    'intake.column': { en: '“{into}” has no column “{column}”.', fr: '« {into} » n’a pas de colonne « {column} ».' },
    'intake.missing': { en: '“{into}” needs the column “{column}”.', fr: '« {into} » attend la colonne « {column} ».' },
    'intake.batch': { en: 'An object mapping intake names to row payloads is expected in “entries”.', fr: 'Un objet associant chaque boîte d’entrée à ses lignes est attendu dans « entries ».' },
  },
};
