// F4 — CALCULS (moteur général) : formules réglables, traitements pré-compilés, procédures générées, réglages et lectures.
export const F_CALCULATIONS = {
  code: 'F4',
  id: 'calculations',
  part: 'general',
  label: { en: 'Calculations', fr: 'Calculs' },
  purpose: {
    en: 'Compiles the adjustable formulas into the database, keeps the results and reads them in one round trip.',
    fr: 'Compile les formules réglables dans la base, garde les résultats et les lit en un aller-retour.',
  },
  requires: ['objects'],
  // Un hôte qui calcule lui-même les lectures, ou qui tient lui-même les réglages, les donne ici.
  sockets: { F_EXT_sql: 'list', F_EXT_C_readings: 'single', F_EXT_C_settings: 'single' },
  scripts: { tables: 'f_catalog', functions: 'f_core' },
  buses: {
    // Compteurs de versions des tables lues : un résultat gardé reste valable tant qu'ils n'ont pas bougé (user_id '*' : toute la table).
    F_EXT_0_versions: { columns: [['user_id', 'text'], ['table_name', 'text'], ['ver', 'bigint']] },
    // Valeurs réglées (user_id nul : pour tous les profils).
    F_EXT_0_settings: { columns: [['user_id', 'text'], ['key', 'text'], ['value', 'jsonb']] },
    // Formules réglées, déjà traduites en SQL avec les noms de valeurs du moteur.
    F_EXT_0_formulas: { columns: [['key', 'text'], ['sql', 'text']] },
  },
  feeds: {
    F_EXT_0_settings: { sql: 'SELECT nullif(s.user_id, \'*\') AS user_id, s.key, s.value FROM "F_setting_values" s' },
    F_EXT_0_formulas: { sql: 'SELECT f.key, f.sql FROM "F_formula_values" f' },
  },
  levers: {
    F_EXT_L_listSettings: { method: 'GET', path: '/settings', label: { en: 'Settings in force', fr: 'Réglages en vigueur' } },
    F_EXT_L_changeSetting: { method: 'PUT', path: '/settings/:key', label: { en: 'Change a setting', fr: 'Changer un réglage' } },
    F_EXT_L_listFormulas: { method: 'GET', path: '/formulas', label: { en: 'Formulas in force', fr: 'Formules en vigueur' } },
    F_EXT_L_changeFormula: { method: 'PUT', path: '/formulas/:key', label: { en: 'Change a formula', fr: 'Changer une formule' } },
    F_EXT_L_compute: { method: 'POST', path: '/compute', label: { en: 'Compute and populate result tables', fr: 'Exécuter les calculs et peupler les tables de résultats' } },
    F_EXT_L_readResults: { method: 'GET', path: '/results', label: { en: 'Read materialized result tables', fr: 'Lire les tables de résultats matérialisées' } },
    F_EXT_L_readResult: { method: 'GET', path: '/results/:reading', label: { en: 'Read one materialized result table', fr: 'Lire une table de résultats matérialisée' } },
  },
  messages: {
    'reading.missing': { en: 'The database did not compute “{reading}” for {id} in this state.', fr: 'La base n’a pas calculé « {reading} » pour {id} dans cet état.' },
    'reading.unknown': { en: 'Unknown result table: {reading}. Available: {available}.', fr: 'Table de résultats inconnue : {reading}. Disponibles : {available}.' },
    'setting.unknown': { en: 'Unknown setting: {key}.', fr: 'Réglage inconnu : {key}.' },
    'setting.shared': { en: '“{key}” applies to everyone: only an administrator can change it.', fr: '« {key} » vaut pour tous : seul un administrateur peut le changer.' },
    'setting.plugged': { en: 'The host holds “{key}”: change it there.', fr: 'L’hôte tient « {key} » : c’est là qu’il se change.' },
    'formula.unknown': { en: 'Unknown formula: {key}.', fr: 'Formule inconnue : {key}.' },
    'formula.input': { en: 'The formula {key} does not know “{name}”. Known values: {inputs}.', fr: 'La formule {key} ne connaît pas « {name} ». Valeurs connues : {inputs}.' },
    'formula.empty': { en: 'The formula is empty.', fr: 'La formule est vide.' },
    'formula.length': { en: 'The formula exceeds {max} characters.', fr: 'La formule dépasse {max} caractères.' },
    'formula.depth': { en: 'The formula nests more than {max} levels.', fr: 'La formule imbrique plus de {max} niveaux.' },
    'formula.character': { en: 'Unexpected character “{found}” at position {position}.', fr: 'Caractère inattendu « {found} » en position {position}.' },
    'formula.expected': { en: '“{expected}” expected instead of “{found}”.', fr: '« {expected} » attendu au lieu de « {found} ».' },
    'formula.incomplete': { en: 'The formula is incomplete.', fr: 'La formule est incomplète.' },
    'formula.unexpected': { en: 'Unexpected “{found}”.', fr: '« {found} » inattendu.' },
    'formula.function': { en: 'Unknown function “{name}”. Functions: {functions}.', fr: 'Fonction inconnue « {name} ». Fonctions : {functions}.' },
    'formula.arguments': { en: 'Wrong number of values for “{name}”.', fr: 'Nombre de valeurs incorrect pour « {name} ».' },
  },
};
