// Adaptateur mince du Moteur Autonome de Financement (`f_moteur/`) sur le Pivot générique (`rjs-moteur-autonome-v1`).
// 100 % hermétique vis-à-vis des applications appelantes (`"public"`, `"Program"`, `"Operations"`, ou toute app externe) :
//   1. Entrées statiques standardisées : boîtes d'entrée `F_links`, `F_movements`, `F_series`, `F_items`, `F_setting_values`, `F_formula_values` ;
//   2. Traitements exécutés exclusivement dans le schéma `"Financement"` (`F_PROC_*`, 12 pistons `F_EXT_1..5_*`) ;
//   3. Sorties standardisées exposées sur les 6 tables de résultats `"Financement"."F_res_*"` (individuel & partagé).
// Passe exclusivement par l'enveloppe officielle `f_moteur/f_shell/f_shell.mjs`.
import pg from 'pg';
import {
  F_DEFAULT_SCHEMA,
  F_ENGINE_VERSION,
  f_assemble,
  f_createEngine,
  f_createScript,
  f_install,
  f_installedVersion,
} from '../../f_moteur/f_shell/f_shell.mjs';
import { MoteurAutonomeError } from './contrat-pivot.mjs';

export const DEMANDES_AUTONOMES_FINANCEMENT = Object.freeze({
  'CHUB.MOTEUR_FINANCEMENT.CONTRAT.LIRE': Object.freeze({ effet: 'lecture', publique: true }),
  'CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE': Object.freeze({ effet: 'lecture', publique: true }),
  'CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER': Object.freeze({ effet: 'mutation' }),
  'CHUB.MOTEUR_FINANCEMENT.CALCULER': Object.freeze({ effet: 'mutation' }),
  'CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE': Object.freeze({ effet: 'lecture' }),
  'CHUB.MOTEUR_FINANCEMENT.LEVIER.EXECUTER': Object.freeze({ effet: 'mutation' }),
});

/** Extension de schéma/vocabulaire standard du contrat Financement (100 % autonome, zéro branche SQL hôte `F_EXT_sql: []`). */
export const EXTENSION_CONTRAT_FINANCEMENT = Object.freeze({
  id: 'contrat_autonome',
  F_EXT_C_schema: Object.freeze({
    envelope: Object.freeze({
      details: Object.freeze({
        abandonment: Object.freeze({
          paidCents: 'bigint',
          toPayCents: 'bigint',
          cancelledEntries: 'integer>=0',
          stoppedRecurrences: 'integer>=0',
          cancelledRequests: 'integer>=0',
          cancelledOverruns: 'integer>=0',
        }),
      }),
    }),
  }),
  F_EXT_T_vocabulary: Object.freeze({
    source: Object.freeze({
      cagnotte: Object.freeze({
        label: Object.freeze({ en: 'Pool', fr: 'Cagnotte' }),
        groups: Object.freeze(['single']),
      }),
    }),
  }),
});

/** Construit l'assemblage 100 % hermétique du Moteur de Financement (boîtes d'entrée `F_*` + capteurs internes `sensors: true`). */
export function assemblerFinancementAutonome({ locale = 'fr', nu = false } = {}) {
  return f_assemble({
    locale,
    providers: nu ? [] : [EXTENSION_CONTRAT_FINANCEMENT],
  });
}

const FORMULE_MAX_LONGUEUR = 4096;
const FORMULE_MAX_PROFONDEUR = 64;
const FORMULE_FONCTIONS = Object.freeze({
  min: [1, 20],
  max: [1, 20],
  abs: [1, 1],
  round: [1, 2],
  roundUp: [1, 1],
  roundDown: [1, 1],
  power: [2, 2],
  percent: [2, 2],
  unknown: [0, 0],
  if: [3, 3],
  ifUnknown: [2, 2],
});
const LISTE_FONCTIONS_FORMULE = Object.keys(FORMULE_FONCTIONS).join(', ');
const FORMULE_COMPARAISONS = new Set(['>', '<', '>=', '<=', '==', '!=']);
const FORMULE_JETON = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)*)|(>=|<=|==|!=|[-+*/(),<>]))/y;

const ATTENDU_TYPE = Object.freeze({
  text: { en: 'text', fr: 'texte' },
  boolean: { en: 'yes or no', fr: 'oui ou non' },
  date: { en: 'date YYYY-MM-DD', fr: 'date AAAA-MM-JJ' },
  timestamptz: { en: 'date and time', fr: 'date et heure' },
  integer: { en: 'whole number', fr: 'nombre entier' },
  bigint: { en: 'whole number', fr: 'nombre entier' },
  numeric: { en: 'number', fr: 'nombre' },
  list: { en: 'a value of the list', fr: 'une valeur de la liste' },
  required: { en: 'a value', fr: 'une valeur' },
});

const estObjetSimple = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function estDateCalendrier(value) {
  const m = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!m) return false;
  const [y, month, day] = m.slice(1).map(Number);
  if (y < 1 || month < 1 || month > 12 || day < 1) return false;
  const bissextile = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return day <= [31, bissextile ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function valeurConformeTypeSql(type, value) {
  switch (type) {
    case 'text': return typeof value === 'string';
    case 'boolean': return typeof value === 'boolean';
    case 'date': return estDateCalendrier(value);
    case 'timestamptz': return typeof value === 'string' && Number.isFinite(Date.parse(value));
    case 'integer':
    case 'bigint': return typeof value === 'number' && Number.isInteger(value);
    case 'numeric': return typeof value === 'number' && Number.isFinite(value);
    default: return true;
  }
}

function problemeChampReglage(field, value, vocabulary) {
  if (value === null || value === undefined) return field.required ? ATTENDU_TYPE.required : null;
  if (!valeurConformeTypeSql(field.type, value)) return ATTENDU_TYPE[field.type] ?? ATTENDU_TYPE.required;
  if (field.list && !vocabulary.has(field.list, value)) return ATTENDU_TYPE.list;
  if (field.min !== null && (field.exclusive ? value <= field.min : value < field.min)) {
    const borne = `${field.exclusive ? '>' : '≥'} ${field.min}`;
    return { en: `number ${borne}`, fr: `nombre ${borne}` };
  }
  return null;
}

/** Valide intégralement la syntaxe, la profondeur, les fonctions et les variables d'une formule avant toute écriture SQL. */
function validerExpressionFormule(key, expression, inputsConnus, fail) {
  const detailsBase = { field: 'expression', key };
  if (typeof expression !== 'string' || !expression.trim()) {
    fail('FORMULA_INVALID', 'formula.empty', detailsBase);
  }
  if (expression.length > FORMULE_MAX_LONGUEUR) {
    fail('FORMULA_INVALID', 'formula.length', detailsBase, { max: FORMULE_MAX_LONGUEUR });
  }
  const tokens = [];
  for (let at = 0; at < expression.length;) {
    FORMULE_JETON.lastIndex = at;
    const m = FORMULE_JETON.exec(expression);
    if (!m) {
      if (!expression.slice(at).trim()) break;
      fail('FORMULA_INVALID', 'formula.character', detailsBase, { position: at + 1, found: expression.slice(at).trim()[0] });
    }
    at = FORMULE_JETON.lastIndex;
    if (m[1]) tokens.push({ type: 'number', value: Number(m[1]) });
    else if (m[2]) tokens.push({ type: 'name', value: m[2] });
    else tokens.push({ type: 'sign', value: m[3] });
  }

  let at = 0;
  let depth = 0;
  const utilises = new Set();
  const next = () => tokens[at]?.value;
  const nextIsSign = (...signs) => tokens[at]?.type === 'sign' && signs.includes(tokens[at].value);
  const expect = (sign) => {
    if (!nextIsSign(sign)) fail('FORMULA_INVALID', 'formula.expected', detailsBase, { expected: sign, found: next() ?? '' });
    at += 1;
  };
  const deeper = (parse) => {
    depth += 1;
    if (depth > FORMULE_MAX_PROFONDEUR) fail('FORMULA_INVALID', 'formula.depth', detailsBase, { max: FORMULE_MAX_PROFONDEUR });
    try { return parse(); } finally { depth -= 1; }
  };
  const chain = (operandFn, ...signs) => () => {
    operandFn();
    while (nextIsSign(...signs)) {
      at += 1;
      operandFn();
    }
  };
  const call = (name) => {
    if (!Object.hasOwn(FORMULE_FONCTIONS, name)) {
      fail('FORMULA_INVALID', 'formula.function', detailsBase, { name, functions: LISTE_FONCTIONS_FORMULE });
    }
    expect('(');
    let nbArgs = 0;
    if (!nextIsSign(')')) {
      expr();
      nbArgs += 1;
      while (nextIsSign(',')) { at += 1; expr(); nbArgs += 1; }
    }
    expect(')');
    const [min, max] = FORMULE_FONCTIONS[name];
    if (nbArgs < min || nbArgs > max) fail('FORMULA_INVALID', 'formula.arguments', detailsBase, { name });
  };
  const operand = () => {
    const token = tokens[at];
    if (!token) fail('FORMULA_INVALID', 'formula.incomplete', detailsBase);
    if (nextIsSign('-')) return deeper(() => { at += 1; operand(); });
    if (nextIsSign('(')) {
      at += 1;
      expr();
      expect(')');
      return;
    }
    at += 1;
    if (token.type === 'number') return;
    if (token.type === 'sign') fail('FORMULA_INVALID', 'formula.unexpected', detailsBase, { found: token.value });
    if (nextIsSign('(')) {
      call(token.value);
    } else {
      utilises.add(token.value);
    }
  };
  const products = chain(operand, '*', '/');
  const sums = chain(products, '+', '-');
  const comparisons = chain(sums, ...FORMULE_COMPARAISONS);
  const expr = () => deeper(comparisons);

  expr();
  if (at < tokens.length) fail('FORMULA_INVALID', 'formula.unexpected', detailsBase, { found: next() });

  const inconnu = [...utilises].find((name) => !inputsConnus.includes(name));
  if (inconnu) {
    fail('FORMULA_INVALID', 'formula.input', detailsBase, { name: inconnu, inputs: inputsConnus.join(', ') });
  }
}

function traduireErreurMoteur(err) {
  if (err instanceof MoteurAutonomeError) return err;
  const code = err?.code || 'ENGINE_ERROR';
  const statuts = {
    VALIDATION: 400,
    FORMULA_INVALID: 400,
    CONTEXT_REQUIRED: 401,
    NOT_FOUND: 404,
    UNIQUENESS_VIOLATION: 409,
    STALE_VERSION: 409,
    IDEMPOTENCY_CONFLICT: 409,
    STORAGE_CONFLICT: 409,
    FORBIDDEN: 403,
    FORBIDDEN_BY_RULE: 422,
    STORAGE_UNAVAILABLE: 503,
    STORAGE_NOT_READY: 503,
  };
  // Une panne garde son message brut (texte SQL, noms internes) pour le journal du service, jamais pour la réponse.
  if (!Object.hasOwn(statuts, code)) return err;
  return new MoteurAutonomeError(code, err?.message || 'Erreur du moteur de Financement.', {
    status: statuts[code],
    details: err?.details ?? {},
  });
}

/** Descripteur canonique du Moteur Autonome de Financement pour le Pivot HTTP générique (`rjs-moteur-autonome-v1`). */
export const DESCRIPTEUR_MOTEUR_FINANCEMENT = Object.freeze({
  id: 'financement',
  moteurId: 'moteur-financement',
  nom: 'Moteur Autonome de Financement (Boîtes d’entrée F_* → Calculs → Tables F_res_* · Hors-Jambe)',
  version: F_ENGINE_VERSION,
  schemaDefaut: F_DEFAULT_SCHEMA,
  portDefaut: 3440,
  domaine: 'moteur-financement',
  demandes: DEMANDES_AUTONOMES_FINANCEMENT,

  async monter({ pool = null, pgUrl = null, schema = F_DEFAULT_SCHEMA, config = {} }) {
    let poolProprietaire = false;
    let poolEffectif = pool;
    let poolSante = pool;
    if (!poolEffectif) {
      const urlSql = pgUrl || process.env.SOCLE_PG_URL_FINANCEMENT || process.env.SOCLE_PG_URL;
      if (!urlSql) {
        throw new MoteurAutonomeError(
          'SERVICE_UNAVAILABLE',
          'Moteur Autonome de Financement : aucune connexion PostgreSQL configurée (SOCLE_PG_URL_FINANCEMENT ou SOCLE_PG_URL).',
          { status: 503 },
        );
      }
      const rawPool = process.env.SOCLE_PG_POOL_FINANCEMENT;
      const parsedPool = rawPool !== undefined && String(rawPool).trim() !== '' ? Number(rawPool) : Number.NaN;
      const maxPool = Number.isFinite(parsedPool) && parsedPool >= 1 ? Math.min(64, Math.floor(parsedPool)) : 6;
      const stmtTimeout = Number(process.env.SOCLE_PG_STATEMENT_TIMEOUT_MS) || 30000;
      const idleTxTimeout = Number(process.env.SOCLE_PG_IDLE_IN_TX_TIMEOUT_MS) || 30000;
      const lockTimeout = Number(process.env.SOCLE_PG_LOCK_TIMEOUT_MS) || 15000;
      const pgGuard = {
        connectionTimeoutMillis: Number(process.env.SOCLE_PG_CONNECT_TIMEOUT_MS) || 10000,
        idleTimeoutMillis: Number(process.env.SOCLE_PG_IDLE_TIMEOUT_MS) || 30000,
        statement_timeout: stmtTimeout,
        idle_in_transaction_session_timeout: idleTxTimeout,
        lock_timeout: lockTimeout,
      };
      poolEffectif = new pg.Pool({ connectionString: urlSql, max: maxPool, options: '-c search_path=', ...pgGuard });
      // Voie dédiée aux sondes `/healthz` et `SANTE.LIRE` (évite tout blocage derrière une rafale de `CALCULER`).
      poolSante = new pg.Pool({ connectionString: urlSql, max: 2, options: '-c search_path=', ...pgGuard });
      // Une connexion au repos coupée par la base ne doit pas arrêter le service.
      for (const p of [poolEffectif, poolSante]) p.on('error', (err) => console.error('[financement] connexion PostgreSQL perdue, reprise à la prochaine demande :', err.message));
      poolProprietaire = true;
    }

    const schemaEffectif = schema || F_DEFAULT_SCHEMA;
    const assembly = config?.assembly ?? assemblerFinancementAutonome({ nu: Boolean(config?.nu) });
    const sensors = config?.sensors !== false;
    const autoInstall = Boolean(config?.autoInstall);

    if (autoInstall) {
      const client = await poolEffectif.connect();
      try {
        await f_install(client, { assembly, schema: schemaEffectif, sensors, transaction: true });
      } finally {
        client.release();
      }
    }

    const engine = f_createEngine({
      assembly,
      pool: poolEffectif,
      schema: schemaEffectif,
      sensors,
      keepResults: true,
    });
    const qi = (s) => `"${String(s).replaceAll('"', '""')}"`;
    const versionAttendue = f_createScript({ assembly, schema: schemaEffectif, sensors }).version;

    // Métadonnées pré-calculées pour la validation atomique complète avant toute écriture SQL dans ENTREES.ALIMENTER.
    const contratBoites = engine.storage.intakeContract();
    const boitesMeta = new Map(Object.entries(contratBoites).map(([nom, meta]) => {
      const busCols = (assembly.catalog.buses[meta.bus]?.columns ?? []).filter(([col]) => col !== 'user_id');
      const colonnes = busCols.map(([col, type, initial]) => ({ name: col, type, initial }));
      const colonnesMap = new Map(colonnes.map((c) => [c.name, c]));
      return [nom, { ...meta, keySet: new Set(meta.key), colonnes, colonnesMap }];
    }));
    const catalogueSettings = assembly.catalog.settings ?? {};
    const catalogueFormulas = assembly.catalog.formulas ?? {};
    const estBranche = (bus) => assembly.branches.some((b) => b.bus === bus);
    const settingsBranches = Boolean(assembly.plugs?.F_EXT_C_settings) || estBranche('F_EXT_0_settings');
    const formulasBranches = estBranche('F_EXT_0_formulas');
    const localiserAttendu = (texte) => (typeof texte === 'string' ? texte : (texte?.[assembly.locale] ?? texte?.en ?? ''));

    function validerBoiteEntree(intoBrut, specBrute) {
      const { fail, checks } = engine.registry;
      const into = checks.requiredId('into', intoBrut);
      const meta = boitesMeta.get(into);
      if (!meta) {
        fail('VALIDATION', 'intake.unknown', { field: 'into' }, { into: String(into), entries: [...boitesMeta.keys()].join(', ') });
      }
      if (meta.plugged) fail('FORBIDDEN_BY_RULE', 'intake.plugged', { into });

      let spec;
      if (Array.isArray(specBrute)) {
        spec = { rows: specBrute, remove: [], replace: true };
      } else if (specBrute === undefined || specBrute === null) {
        spec = { rows: [], remove: [], replace: false };
      } else if (estObjetSimple(specBrute)) {
        spec = { rows: specBrute.rows ?? [], remove: specBrute.remove ?? [], replace: Boolean(specBrute.replace) };
      } else {
        throw new MoteurAutonomeError('VALIDATION', `Spécification invalide pour la boîte d’entrée « ${into} ».`, { status: 400, details: { into } });
      }

      if (!Array.isArray(spec.rows)) fail('VALIDATION', 'intake.rows', { field: 'rows' });
      if (!Array.isArray(spec.remove)) fail('VALIDATION', 'intake.rows', { field: 'remove' });

      for (const row of spec.rows) {
        if (!estObjetSimple(row)) {
          throw new MoteurAutonomeError('VALIDATION', `Chaque ligne de « ${into} » doit être un objet.`, { status: 400, details: { into } });
        }
        for (const col of Object.keys(row)) {
          if (!meta.colonnesMap.has(col)) fail('VALIDATION', 'intake.column', { into, column: col });
        }
        for (const col of meta.colonnes) {
          const val = row[col.name];
          if (col.initial === undefined && val === undefined) {
            fail('VALIDATION', 'intake.missing', { into, column: col.name });
          }
          if (meta.keySet.has(col.name) && (val === null || val === undefined)) {
            throw new MoteurAutonomeError('VALIDATION', `Colonne clé « ${col.name} » manquante ou nulle dans « ${into} ».`, { status: 400, details: { into, column: col.name } });
          }
          if (val !== undefined && val !== null && !valeurConformeTypeSql(col.type, val)) {
            throw new MoteurAutonomeError(
              'VALIDATION',
              `Valeur invalide pour « ${into}.${col.name} » (type ${col.type} attendu).`,
              { status: 400, details: { into, column: col.name, expectedType: col.type } },
            );
          }
        }
      }

      for (const item of spec.remove) {
        const goneRow = (meta.key.length === 1 && item !== null && typeof item !== 'object')
          ? { [meta.key[0]]: item }
          : item;
        if (!estObjetSimple(goneRow)) {
          throw new MoteurAutonomeError('VALIDATION', `Chaque élément de « remove » pour « ${into} » doit être une clé valide.`, { status: 400, details: { into } });
        }
        for (const col of Object.keys(goneRow)) {
          if (!meta.keySet.has(col)) fail('VALIDATION', 'intake.column', { into, column: col });
        }
        for (const keyCol of meta.key) {
          const val = goneRow[keyCol];
          if (val === undefined) fail('VALIDATION', 'intake.missing', { into, column: keyCol });
          const colMeta = meta.colonnesMap.get(keyCol);
          if (val === null || (colMeta && !valeurConformeTypeSql(colMeta.type, val))) {
            throw new MoteurAutonomeError(
              'VALIDATION',
              `Clé invalide pour « remove » dans « ${into}.${keyCol} ».`,
              { status: 400, details: { into, column: keyCol } },
            );
          }
        }
      }
    }

    let santeInFlight = null;

    return {
      version: engine.version,
      schema: schemaEffectif,
      engine,
      assembly,
      pool: poolEffectif,

      verifierSante() {
        if (santeInFlight) return santeInFlight;
        santeInFlight = (async () => {
          const client = await poolSante.connect();
          try {
            const installed = await f_installedVersion(client, schemaEffectif);
            if (!installed) {
              return { ok: false, anomalies: 1, installed: false, schema: schemaEffectif, agnostiqueJambe: true };
            }
            const { rows: [integ] } = await client.query(
              `SELECT count(*)::int AS n FROM ${qi(schemaEffectif)}."F_VIEW_integrity"`,
            );
            const { rows: [deps] } = await client.query(`
              SELECT count(*)::int AS n
              FROM pg_depend d
              JOIN pg_rewrite rw ON rw.oid = d.objid
              JOIN pg_class src ON src.oid = rw.ev_class
              JOIN pg_namespace sn ON sn.oid = src.relnamespace
              JOIN pg_class ref ON ref.oid = d.refobjid
              JOIN pg_namespace rn ON rn.oid = ref.relnamespace
              WHERE sn.nspname = $1 AND rn.nspname NOT IN ($1, 'pg_catalog', 'information_schema')
            `, [schemaEffectif]);
            // Une autre version installée : le moteur refuse toutes ses opérations (STORAGE_NOT_READY), la santé doit le dire.
            const aJour = installed === versionAttendue;
            const anomalies = Number(integ?.n ?? 0) + (aJour ? 0 : 1);
            return {
              ok: anomalies === 0,
              anomalies,
              versionInstallee: installed,
              versionAttendue,
              schema: schemaEffectif,
              dependancesExternesSql: Number(deps?.n ?? 0),
              hermetique: Number(deps?.n ?? 0) === 0,
              agnostiqueJambe: true,
              baseDediee: Boolean(process.env.SOCLE_PG_URL_FINANCEMENT),
            };
          } finally {
            client.release();
          }
        })().finally(() => { santeInFlight = null; });
        return santeInFlight;
      },

      async executerDemande(demande, entree = {}, ctx = {}) {
        // Ce que tous partagent (réglage commun, formule) ne change que par un administrateur.
        const fCtx = ctx.userId ? { userId: String(ctx.userId), sharedChanges: ctx.administrateur !== false && ctx.administrateur !== null } : null;
        try {
          switch (demande) {
            case 'CHUB.MOTEUR_FINANCEMENT.CONTRAT.LIRE': {
              return {
                donnees: {
                  source: 'moteur-financement-autonome',
                  schema: schemaEffectif,
                  version: engine.version,
                  boitesEntree: engine.storage.intakeContract(),
                  tablesResultats: Object.entries(assembly.catalog.readings).map(([name, cfg]) => ({
                    reading: name,
                    table: `F_res_${name}`,
                    procedure: `F_PROC_${name}`,
                    onDemand: Boolean(cfg.onDemand),
                  })),
                  description: engine.services.describe(),
                },
              };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE': {
              const sante = await this.verifierSante();
              return {
                donnees: {
                  source: 'moteur-financement-autonome',
                  ...sante,
                },
              };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER': {
              if (!fCtx) throw new MoteurAutonomeError('AUTH_REQUIRED', 'Utilisateur requis pour alimenter les boîtes d’entrée.', { status: 401 });
              if (!estObjetSimple(entree)) {
                throw new MoteurAutonomeError('VALIDATION', 'Le corps d’entrée d’alimentation doit être un objet.', { status: 400 });
              }
              if (entree.into) {
                validerBoiteEntree(entree.into, {
                  rows: entree.rows ?? [],
                  remove: entree.remove ?? [],
                  replace: Boolean(entree.replace),
                });
                const res = await engine.storage.feed(fCtx, {
                  into: entree.into,
                  rows: entree.rows ?? [],
                  remove: entree.remove ?? [],
                  replace: Boolean(entree.replace),
                });
                return { ecritureEffective: true, donnees: { source: 'moteur-financement-autonome', schema: schemaEffectif, ...res } };
              }

              // Validation intégrale (droits, boîtes, lignes, réglages, formules) AVANT la moindre écriture en base.
              const entriesMap = entree.entries === undefined || entree.entries === null ? {} : entree.entries;
              if (!estObjetSimple(entriesMap)) {
                engine.registry.fail('VALIDATION', 'intake.batch', { field: 'entries' });
              }
              if (entree.settings !== undefined && entree.settings !== null && !estObjetSimple(entree.settings)) {
                throw new MoteurAutonomeError('VALIDATION', 'Le champ « settings » doit être un objet.', { status: 400, details: { field: 'settings' } });
              }
              if (entree.formulas !== undefined && entree.formulas !== null && !estObjetSimple(entree.formulas)) {
                throw new MoteurAutonomeError('VALIDATION', 'Le champ « formulas » doit être un objet.', { status: 400, details: { field: 'formulas' } });
              }

              const settingsPrepares = entree.settings
                ? Object.entries(entree.settings).map(([key, spec]) => {
                  const payload = (estObjetSimple(spec) && ('value' in spec || 'everyone' in spec))
                    ? { value: spec.value === undefined ? null : spec.value, everyone: Boolean(spec.everyone) }
                    : { value: spec === undefined ? null : spec, everyone: false };
                  return { key, payload };
                })
                : [];
              const formulasPrepares = entree.formulas
                ? Object.entries(entree.formulas).map(([key, expression]) => ({ key, expression }))
                : [];

              // 1. Contrôle des droits partagés (administrateur) avant toute mutation SQL.
              for (const { key, payload } of settingsPrepares) {
                if (payload.everyone && fCtx.sharedChanges === false) {
                  engine.registry.fail('FORBIDDEN', 'setting.shared', { key });
                }
              }
              if (formulasPrepares.length && fCtx.sharedChanges === false) {
                engine.registry.fail('FORBIDDEN', 'setting.shared', { key: formulasPrepares[0].key });
              }

              // 2. Validation de toutes les boîtes d'entrée et lignes.
              for (const [into, spec] of Object.entries(entriesMap)) {
                validerBoiteEntree(into, spec);
              }

              // 3. Validation de tous les réglages.
              for (const { key, payload } of settingsPrepares) {
                if (!Object.hasOwn(catalogueSettings, key)) engine.registry.fail('NOT_FOUND', 'setting.unknown', { key });
                if (settingsBranches) engine.registry.fail('FORBIDDEN_BY_RULE', 'setting.plugged', { key });
                if (payload.value !== null) {
                  const attendu = problemeChampReglage(catalogueSettings[key].field, payload.value, assembly.vocabulary);
                  if (attendu) {
                    engine.registry.fail('VALIDATION', 'object.type', { field: key }, { expected: localiserAttendu(attendu) });
                  }
                }
              }

              // 4. Validation de toutes les formules (existence, syntaxe, fonctions, variables).
              for (const { key, expression } of formulasPrepares) {
                if (!Object.hasOwn(catalogueFormulas, key)) engine.registry.fail('NOT_FOUND', 'formula.unknown', { key });
                if (formulasBranches) engine.registry.fail('FORBIDDEN_BY_RULE', 'setting.plugged', { key });
                if (expression !== null && expression !== undefined) {
                  validerExpressionFormule(key, expression, catalogueFormulas[key].inputs ?? [], engine.registry.fail);
                }
              }

              // 5. Exécution des écritures uniquement une fois 100 % des prérequis validés.
              const res = await engine.storage.feedBatch(fCtx, { entries: entriesMap });
              const settingsUpdated = [];
              for (const { key, payload } of settingsPrepares) {
                settingsUpdated.push(await engine.calculations.changeSetting(fCtx, key, payload));
              }
              const formulasUpdated = [];
              for (const { key, expression } of formulasPrepares) {
                formulasUpdated.push(await engine.calculations.changeFormula(fCtx, key, { expression }));
              }
              return {
                ecritureEffective: true,
                donnees: {
                  source: 'moteur-financement-autonome',
                  schema: schemaEffectif,
                  ...res,
                  ...(settingsUpdated.length ? { settings: settingsUpdated } : {}),
                  ...(formulasUpdated.length ? { formulas: formulasUpdated } : {}),
                },
              };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.CALCULER': {
              if (!fCtx) throw new MoteurAutonomeError('AUTH_REQUIRED', 'Utilisateur requis pour exécuter les calculs.', { status: 401 });
              const out = await engine.calculations.compute(fCtx, {
                day: entree.day ?? undefined,
                readings: entree.readings ?? undefined,
                shared: Boolean(entree.shared),
                store: entree.store !== false,
                inputs: entree.inputs ?? null,
                persist: Boolean(entree.persist),
              });
              return {
                ecritureEffective: !out.ephemeral && out.mode === 'store',
                donnees: {
                  source: 'moteur-financement-autonome',
                  schema: schemaEffectif,
                  ...out,
                },
              };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE': {
              if (!fCtx) throw new MoteurAutonomeError('AUTH_REQUIRED', 'Utilisateur requis pour lire les tables de résultats.', { status: 401 });
              if (entree.reading) {
                const res = await engine.calculations.readResult(fCtx, String(entree.reading), { shared: Boolean(entree.shared) });
                return { donnees: { source: 'moteur-financement-autonome', schema: schemaEffectif, ...res } };
              }
              const res = await engine.calculations.readResults(fCtx, {
                readings: entree.readings ?? undefined,
                shared: Boolean(entree.shared),
              });
              return { donnees: { source: 'moteur-financement-autonome', schema: schemaEffectif, ...res } };
            }

            case 'CHUB.MOTEUR_FINANCEMENT.LEVIER.EXECUTER': {
              if (!fCtx) throw new MoteurAutonomeError('AUTH_REQUIRED', 'Utilisateur requis pour exécuter un levier du moteur.', { status: 401 });
              const method = String(entree.method ?? 'GET').toUpperCase();
              const path = String(entree.path ?? '/');
              const resultat = await engine.services.handle(fCtx, {
                method,
                path,
                query: entree.query ?? {},
                body: entree.body ?? {},
              });
              return {
                ecritureEffective: method !== 'GET',
                donnees: {
                  source: 'moteur-financement-autonome',
                  schema: schemaEffectif,
                  method,
                  path,
                  resultat,
                },
              };
            }

            default:
              throw new MoteurAutonomeError('NOT_FOUND', `Demande inconnue : ${demande}`, { status: 404 });
          }
        } catch (err) {
          if (err?.code === 'FORBIDDEN' && ctx.administrateur === null) {
            throw new MoteurAutonomeError('SERVICE_UNAVAILABLE', 'Les droits de ce compte ne peuvent pas être vérifiés pour le moment : réessaie dans un instant.', { status: 503 });
          }
          throw traduireErreurMoteur(err);
        }
      },

      async fermer() {
        if (poolProprietaire) {
          await Promise.all([
            poolEffectif ? poolEffectif.end().catch(() => {}) : Promise.resolve(),
            poolSante && poolSante !== poolEffectif ? poolSante.end().catch(() => {}) : Promise.resolve(),
          ]);
        }
      },
    };
  },
});
