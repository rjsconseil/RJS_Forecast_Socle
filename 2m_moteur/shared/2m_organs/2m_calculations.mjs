// 2M4 — CALCULS (Partie I · Moteur Général) : formules réglables compilées SQL, lectures nommées 2-RTT, empreintes, capteurs et DAG.
export const _2M_CALCULATIONS = Object.freeze({
  code: '2M4',
  id: 'calculations',
  part: 'general',
  label: { en: 'Calculations', fr: 'Calculs' },
  purpose: {
    en: 'Compiles adjustable formulas into PostgreSQL, executes 2-RTT fingerprinted readings, installs automatic sensors and runs the SQL DAG (stages 0 to 9).',
    fr: 'Compile les formules réglables en SQL, exécute les lectures 2-RTT à empreintes, pose les capteurs automatiques et pilote le DAG SQL (étages 0 à 9).',
  },
  requires: ['registry', 'storage', 'objects'],
  scripts: { tables: '2m_calculations', functions: '2m_core' },
  sockets: {
    '2M_EXT_sql': 'list',
    '2M_EXT_C_readings': 'single',
    '2M_EXT_C_settings': 'single',
  },
  buses: {
    '2M_EXT_0_versions': {
      label: { en: 'Table version counters', fr: 'Compteurs de versions des tables' },
      columns: [['scope_id', 'text'], ['table_name', 'text'], ['ver', 'bigint']],
    },
    '2M_EXT_0_reglages': {
      label: { en: 'Active engine settings', fr: 'Réglages moteur en vigueur' },
      columns: [['scope_id', 'text'], ['key', 'text'], ['value', 'jsonb']],
    },
    '2M_EXT_0_formules': {
      label: { en: 'Active compiled SQL formulas', fr: 'Formules SQL réglées en vigueur' },
      columns: [['key', 'text'], ['sql', 'text']],
    },
  },
  feeds: {
    '2M_EXT_0_reglages': { sql: 'SELECT nullif(r.scope_id, \'*\') AS scope_id, r.key, r.value FROM "2M_reglages_valeurs" r' },
    '2M_EXT_0_formules': { sql: 'SELECT f.key, f.sql FROM "2M_formules_valeurs" f' },
  },
  levers: {
    '2M_EXT_L_listSettings': {
      method: 'GET',
      path: '/settings',
      label: { en: 'List engine settings', fr: 'Lister les réglages du moteur' },
    },
    '2M_EXT_L_changeSetting': {
      method: 'PUT',
      path: '/settings/:key',
      label: { en: 'Update an engine setting', fr: 'Modifier un réglage du moteur' },
    },
    '2M_EXT_L_listFormulas': {
      method: 'GET',
      path: '/formulas',
      label: { en: 'List engine formulas', fr: 'Lister les formules du moteur' },
    },
    '2M_EXT_L_changeFormula': {
      method: 'PUT',
      path: '/formulas/:key',
      label: { en: 'Update an engine formula', fr: 'Modifier une formule du moteur' },
    },
  },
  messages: {
    'reading.missing': { en: 'Reading “{reading}” did not return row {id}.', fr: 'La lecture « {reading} » n’a pas calculé la ligne {id}.' },
    'setting.unknown': { en: 'Unknown engine setting: {key}.', fr: 'Réglage moteur inconnu : {key}.' },
    'setting.plugged': { en: 'Setting “{key}” is managed by the host.', fr: 'Le réglage « {key} » est tenu par l’hôte.' },
    'setting.invalid': { en: 'Invalid value for setting {key}: {reason}.', fr: 'Valeur invalide pour le réglage {key} : {reason}.' },
    'formula.unknown': { en: 'Unknown formula: {key}.', fr: 'Formule inconnue : {key}.' },
    'formula.input': { en: 'Formula {key} does not accept “{name}” (known: {inputs}).', fr: 'La formule {key} ne connaît pas « {name} » (entrées : {inputs}).' },
    'formula.empty': { en: 'The formula is empty.', fr: 'La formule est vide.' },
    'formula.length': { en: 'The formula exceeds {max} characters.', fr: 'La formule dépasse {max} caractères.' },
    'formula.depth': { en: 'The formula nests more than {max} levels.', fr: 'La formule imbrique plus de {max} niveaux.' },
    'formula.character': { en: 'Unexpected character “{found}” at position {position}.', fr: 'Caractère inattendu « {found} » à la position {position}.' },
    'formula.expected': { en: '“{expected}” expected instead of “{found}”.', fr: '« {expected} » attendu à la place de « {found} ».' },
    'formula.incomplete': { en: 'The formula is incomplete.', fr: 'La formule est incomplète.' },
    'formula.unexpected': { en: 'Unexpected “{found}”.', fr: '« {found} » inattendu.' },
    'formula.function': { en: 'Unknown function “{name}” (allowed: {functions}).', fr: 'Fonction inconnue « {name} » (permises : {functions}).' },
    'formula.arguments': { en: 'Wrong number of arguments for “{name}”.', fr: 'Nombre d’arguments incorrect pour « {name} ».' },
  },
});
