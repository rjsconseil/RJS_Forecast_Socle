// MOTEUR DE FINANCEMENT F4 — Calculs : les lectures que la base calcule, et les réglages et formules en vigueur. Aucun chiffre ne se calcule ici.
//
// Un hôte qui calcule lui-même les lectures les donne (F_EXT_C_readings) : (view, name) → { get(id), by(field, value), all() }.
// Un hôte qui tient les réglages les donne (F_EXT_C_settings) : (view, key) → valeur.
import { f_quote } from '../../base-de-donnees/f_names.mjs';
import { f_fieldProblem, f_initialValue } from '../../shared/f_fields.mjs';
import { F_FormulaError, f_evaluate, f_inputsOf, f_parseFormula } from '../../shared/f_formulas.mjs';
import { f_formulaToSql } from '../../shared/f_formulas_sql.mjs';
import { f_localized } from '../../shared/f_messages.mjs';
import { f_query } from '../f_storage/f_database.mjs';

/** Lignes d'une lecture, retrouvées par la valeur d'une colonne. */
function f_lot(rows) {
  const indexes = new Map();
  const by = (column, value) => {
    if (!indexes.has(column)) indexes.set(column, Map.groupBy(rows, (row) => row[column]));
    return indexes.get(column).get(value) ?? [];
  };
  return Object.freeze({ get: (id) => by('id', id)[0] ?? null, by, all: () => rows });
}

export function f_mount({ registry, storage, objects }, { assembly, keepResults, today }) {
  const { fail, vocabulary, locale } = registry;
  const { settings, formulas, readings } = assembly.catalog;
  const { F_EXT_C_readings: hostReadings, F_EXT_C_settings: hostSettings } = assembly.plugs;
  const { database, names, applyBatchOnClient } = storage;
  const { sql } = names;
  const isPlugged = (bus) => assembly.branches.some((branch) => branch.bus === bus);
  const settingsPlugged = Boolean(hostSettings) || isPlugged('F_EXT_0_settings');
  const formulasPlugged = isPlugged('F_EXT_0_formulas');

  const need = (view, ...asked) => {
    if (!objects.need) throw new Error('Un hôte qui tient les objets (F_EXT_C_host) donne aussi les lectures et les réglages (F_EXT_C_readings, F_EXT_C_settings).');
    return objects.need(view, ...asked);
  };

  // ---------- lectures ----------

  const grouped = Object.keys(readings).filter((name) => !readings[name].onDemand);

  /** Ouvre des lectures ensemble, en deux allers-retours. Une lecture garde ses résultats pour la suivante ; une commande n'écrit rien pour elles. */
  async function open({ client, userId, day, writable }, namesList, { shared = false, modeOverride = null } = {}) {
    const mode = modeOverride ?? (keepResults && !writable ? 'store' : 'full');
    const { rows: [{ p_opened: opened }] } = await f_query(
      client,
      sql('CALL "F_PROC_open_batch"($1::text, $2::date, $3::text[], $4::text, false, NULL, $5::boolean)'),
      [userId, day, namesList, mode, Boolean(shared)],
    );
    const cursors = opened.map(({ cursor }) => f_quote(cursor));
    if (!cursors.length) return new Map();
    const results = [await f_query(client, [...cursors.map((cursor) => `FETCH ALL FROM ${cursor}`), ...cursors.map((cursor) => `CLOSE ${cursor}`)].join('; '))].flat();
    return new Map(opened.map((meta, i) => [meta.reading, { lot: f_lot(results[i].rows), meta }]));
  }

  /** Une lecture en vigueur pour cet état : ce qu'une commande vient d'écrire y est compris. */
  function reading(view, name) {
    if (hostReadings) return hostReadings(view, name);
    const together = view.writable || !grouped.includes(name) ? [name] : grouped;
    return need(view, `readings ${together.join(' ')}`, async (session) => {
      const opened = await open(session, together);
      return new Map([...opened.entries()].map(([k, v]) => [k, v.lot]));
    }, { afterWrites: true }).get(name);
  }

  /** Vérifie et normalise une liste de lectures demandées par le contrat externe. */
  function resolveReadings(asked) {
    const all = Object.keys(readings);
    if (!asked || (Array.isArray(asked) && !asked.length)) return grouped.length ? grouped : all;
    const list = Array.isArray(asked) ? asked : String(asked).split(',').map((s) => s.trim()).filter(Boolean);
    for (const name of list) {
      if (!Object.hasOwn(readings, name)) {
        fail('NOT_FOUND', 'reading.unknown', { reading: name }, { reading: name, available: all.join(', ') });
      }
    }
    return list;
  }

  /**
   * F_EXT_L_compute — exécute les traitements du moteur dans son espace de nommage (`F_PROC_open_batch`) et met à disposition
   * les tables de résultats `F_res_*`. Si `inputs` est fourni, les entrées statiques sont versées dans la transaction :
   * avec `ephemeral: true` (défaut quand `inputs` est fourni sans `persist: true`), la transaction est annulée après retour.
   * @param {{ userId: string }} ctx
   * @param {{ day?: string, readings?: string[], shared?: boolean, store?: boolean, inputs?: { entries?: Record<string, any>, settings?: Record<string, any>, formulas?: Record<string, string> }, persist?: boolean }} [input]
   */
  async function compute(ctx, { day, readings: asked, shared = false, store = true, inputs = null, persist = false } = {}) {
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    const targetDay = day || today();
    const list = resolveReadings(asked);
    const isShared = Boolean(shared);
    const ephemeral = Boolean(inputs && !persist);
    const mode = (!ephemeral && store !== false) ? 'store' : 'full';
    return database.transaction(async (client, abandon) => {
      let fed = null;
      if (inputs?.entries) {
        fed = await applyBatchOnClient(client, ctx.userId, inputs.entries);
      }
      // Gardés, un réglage et une formule passent par la même porte que les leviers : mêmes refus, même historique.
      for (const [key, value] of Object.entries(inputs?.settings ?? {})) await writeSetting(client, ctx, key, value, { kept: !ephemeral });
      for (const [key, expression] of Object.entries(inputs?.formulas ?? {})) await writeFormula(client, ctx, key, expression, { kept: !ephemeral });
      const opened = await open({ client, userId: ctx.userId, day: targetDay, writable: false }, list, { shared: isShared, modeOverride: mode });
      const results = {};
      for (const [name, { lot, meta }] of opened) {
        const rows = lot.all();
        results[name] = {
          table: `F_res_${name}`,
          outcome: meta.outcome,
          fingerprint: meta.fingerprint,
          ms: Number(meta.ms ?? 0),
          count: rows.length,
          rows,
        };
      }
      if (ephemeral) abandon();
      return {
        day: targetDay,
        shared: isShared,
        mode,
        ephemeral,
        ...(fed ? { fed } : {}),
        results,
      };
    });
  }

  /** Lit une table de résultats matérialisée `F_res_<reading>` sur une connexion déjà dans un instantané cohérent. */
  async function readResultOnClient(client, userId, name, isShared) {
    const procName = `F_PROC_${name}`;
    const tableName = `F_res_${name}`;
    const { rows: [fp] } = await f_query(
      client,
      sql('SELECT day, fingerprint, rows, computed_at AS "computedAt" FROM "F_fingerprints" WHERE procedure = $1::text AND user_id = $2::text AND shared = $3::boolean'),
      [procName, userId, isShared],
    );
    const { rows: cols } = await f_query(
      client,
      sql('SELECT to_jsonb(columns) AS columns FROM "F_procedures" WHERE reading = $1::text'),
      [name],
    );
    const colList = (cols[0]?.columns ?? ['id']).map(f_quote).join(', ');
    const { rows } = await f_query(
      client,
      `SELECT ${colList} FROM ${names.of(tableName)} WHERE user_id = $1::text AND shared = $2::boolean ORDER BY result_rank`,
      [userId, isShared],
    );
    return {
      reading: name,
      table: tableName,
      shared: isShared,
      materialized: Boolean(fp),
      day: fp?.day ?? null,
      fingerprint: fp?.fingerprint ?? null,
      computedAt: fp?.computedAt ?? null,
      count: rows.length,
      rows,
    };
  }

  /**
   * F_EXT_L_readResult — lit une table de résultats matérialisée `F_res_<reading>` (sortie standardisée, zéro recalcul).
   * @param {{ userId: string }} ctx
   * @param {string} name
   * @param {{ shared?: boolean | string }} [query]
   */
  async function readResult(ctx, name, query = {}) {
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    if (!Object.hasOwn(readings, name)) {
      fail('NOT_FOUND', 'reading.unknown', { reading: name }, { reading: name, available: Object.keys(readings).join(', ') });
    }
    const isShared = query?.shared === true || query?.shared === 'true' || query?.shared === '1';
    return database.transaction(
      (client) => readResultOnClient(client, ctx.userId, name, isShared),
      { isolation: 'REPEATABLE READ READ ONLY' },
    );
  }

  /**
   * F_EXT_L_readResults — lit l'ensemble (ou un sous-ensemble) des tables de résultats `F_res_*` matérialisées pour ce profil
   * dans une seule transaction REPEATABLE READ READ ONLY (instantané cohérent entre toutes les lectures).
   * @param {{ userId: string }} ctx
   * @param {{ readings?: string | string[], shared?: boolean | string }} [query]
   */
  async function readResults(ctx, query = {}) {
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    const list = resolveReadings(query?.readings);
    const isShared = query?.shared === true || query?.shared === 'true' || query?.shared === '1';
    const tables = await database.transaction(async (client) => {
      const out = {};
      for (const name of list) {
        out[name] = await readResultOnClient(client, ctx.userId, name, isShared);
      }
      return out;
    }, { isolation: 'REPEATABLE READ READ ONLY' });
    return {
      userId: ctx.userId,
      shared: isShared,
      readings: list,
      tables,
    };
  }

  /** La ligne qu'une lecture doit porter : son absence est une panne, jamais un zéro. */
  function row(view, name, id) {
    return reading(view, name).get(id) ?? fail('READING_MISSING', 'reading.missing', { reading: name, id });
  }

  // ---------- réglages ----------

  const initialOf = (key) => f_initialValue(settings[key].field, vocabulary);

  async function loadSettings({ client, userId }) {
    const { rows } = await f_query(client, sql('SELECT s.key, s.value FROM "F_EXT_0_settings" s WHERE s.user_id = $1::text OR s.user_id IS NULL ORDER BY s.user_id NULLS FIRST'), [userId]);
    return new Map(rows.map(({ key, value }) => [key, value]));
  }

  /** Valeur en vigueur d'un réglage : celle du profil, sinon celle de tous, sinon celle d'origine. */
  function setting(view, key) {
    if (!Object.hasOwn(settings, key)) throw new Error(`Réglage du moteur inconnu : ${key}`);
    return (hostSettings ? hostSettings(view, key) : need(view, 'settings', loadSettings).get(key)) ?? initialOf(key);
  }

  const describeSetting = (view, key) => {
    const { label, purpose, field } = settings[key];
    return {
      key, label: f_localized(label, locale), purpose: f_localized(purpose, locale), type: field.list ? 'list' : field.type,
      ...(field.list ? { choices: vocabulary.codes(field.list).map((code) => ({ value: code, label: vocabulary.label(field.list, code) })) } : {}),
      value: setting(view, key), initial: initialOf(key), adjustable: !settingsPlugged,
    };
  };

  const listSettings = (ctx) => objects.read(ctx, (view) => Object.keys(settings).map((key) => describeSetting(view, key)));

  /**
   * F_EXT_L_changeSetting — règle une valeur pour le profil, ou pour tous (`everyone`). Sans valeur, le réglage revient à ce qu'il était.
   * @param {{ userId: string }} ctx
   * @param {string} key
   * @param {{ value?: any, everyone?: boolean }} [input]
   */
  async function changeSetting(ctx, key, { value = null, everyone = false } = {}) {
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    await database.transaction((client) => writeSetting(client, ctx, key, value, { everyone }));
    return objects.read(ctx, (view) => describeSetting(view, key));
  }

  /** Un hôte qui connaît ses comptes dit lesquels changent ce que tous partagent (`ctx.sharedChanges: false` : pas celui-ci). */
  const needSharedChanges = (ctx, key) => {
    if (ctx.sharedChanges === false) fail('FORBIDDEN', 'setting.shared', { key });
  };

  /** Écrit un réglage dans la transaction ouverte. `kept: false` : la transaction sera annulée, aucun historique. */
  async function writeSetting(client, ctx, key, value, { everyone = false, kept = true } = {}) {
    if (!Object.hasOwn(settings, key)) fail('NOT_FOUND', 'setting.unknown', { key });
    if (settingsPlugged) fail('FORBIDDEN_BY_RULE', 'setting.plugged', { key });
    if (everyone) needSharedChanges(ctx, key);
    const expected = value === null ? null : f_fieldProblem(settings[key].field, value, vocabulary);
    if (expected) fail('VALIDATION', 'object.type', { field: key }, { expected: f_localized(expected, locale) });
    const targetUser = everyone ? '*' : ctx.userId;
    // La valeur d'avant, pour l'historique.
    const { rows: [existing] } = await f_query(client, sql('SELECT s.value FROM "F_setting_values" s WHERE (s.user_id, s.key) = ($1::text, $2::text)'), [targetUser, key]);
    if (value === null) {
      await f_query(client, sql('DELETE FROM "F_setting_values" s WHERE (s.user_id, s.key) = ($1::text, $2::text)'), [targetUser, key]);
    } else {
      await f_query(client, sql('INSERT INTO "F_setting_values" (user_id, key, value) VALUES ($1::text, $2::text, $3::jsonb) ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value'), [targetUser, key, JSON.stringify(value)]);
    }
    if (!kept) return;
    const previous = existing ? existing.value : null;
    await f_query(
      client,
      sql('INSERT INTO "F_setting_history" (user_id, key, previous_value, new_value, changed_by) VALUES ($1::text, $2::text, $3::jsonb, $4::jsonb, $5::text)'),
      [targetUser, key, previous === null ? null : JSON.stringify(previous), value === null ? null : JSON.stringify(value), ctx.userId],
    );
  }

  /**
   * Historique des changements de réglages (`F_setting_history`), du plus récent au plus ancien.
   * @param {{ userId: string }} ctx
   * @param {{ key?: string | null, everyone?: boolean, limit?: number }} [options]
   */
  async function listSettingHistory(ctx, { key = null, everyone = false, limit = 50 } = {}) {
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    if (key !== null && !Object.hasOwn(settings, key)) fail('NOT_FOUND', 'setting.unknown', { key });
    const bounded = Math.max(1, Math.min(500, Math.trunc(Number(limit) || 50)));
    const targetUser = everyone ? '*' : ctx.userId;
    const { rows } = await database.transaction((client) => f_query(
      client,
      sql('SELECT h.id, h.user_id AS "userId", h.key, h.previous_value AS "previousValue", h.new_value AS "newValue", h.changed_by AS "changedBy", h.changed_at AS "changedAt" FROM "F_setting_history" h WHERE h.user_id = $1::text AND ($2::text IS NULL OR h.key = $2::text) ORDER BY h.id DESC LIMIT $3::integer'),
      [targetUser, key, bounded],
    ));
    return rows;
  }

  // ---------- formules ----------

  /** Analyse une formule écrite pour `key` ; refuse ce qu'elle ne peut pas calculer. */
  function parse(key, expression) {
    try {
      const tree = f_parseFormula(expression);
      const { inputs } = formulas[key];
      const unknown = [...f_inputsOf(tree)].find((name) => !inputs.includes(name));
      if (unknown) fail('FORMULA_INVALID', 'formula.input', { field: 'expression', key }, { name: unknown, inputs: inputs.join(', ') });
      return tree;
    } catch (cause) {
      if (cause instanceof F_FormulaError) fail('FORMULA_INVALID', cause.reason, { field: 'expression', key }, cause.details);
      throw cause;
    }
  }

  function describeFormula(key, expression = formulas[key].expression) {
    const { label, purpose, unit, decimals, inputs, example } = formulas[key];
    return {
      key, label: f_localized(label, locale), purpose: f_localized(purpose, locale), unit, decimals, inputs, expression, initial: formulas[key].expression,
      example: { given: example.given, gives: f_evaluate(f_parseFormula(expression), (name) => example.given[name]) }, adjustable: !formulasPlugged,
    };
  }

  const loadFormulas = async ({ client }) => new Map((await f_query(client, sql('SELECT f.key, f.expression FROM "F_formula_values" f'))).rows.map(({ key, expression }) => [key, expression]));

  const listFormulas = (ctx) => objects.read(ctx, (view) => {
    const changed = objects.need ? objects.need(view, 'formulas', loadFormulas) : new Map();
    return Object.keys(formulas).map((key) => describeFormula(key, changed.get(key)));
  });

  /**
   * F_EXT_L_changeFormula — change une formule pour tous ; la base recompile aussitôt les calculs qui l'emploient. Sans expression, la
   * formule revient à son origine.
   * @param {{ userId: string }} ctx
   * @param {string} key
   * @param {{ expression?: string | null }} [input]
   */
  async function changeFormula(ctx, key, { expression = null } = {}) {
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    await database.transaction((client) => writeFormula(client, ctx, key, expression));
    return describeFormula(key, expression ?? undefined);
  }

  /** Écrit une formule, commune à tous, dans la transaction ouverte. `kept: false` : la transaction sera annulée. */
  async function writeFormula(client, ctx, key, expression, { kept = true } = {}) {
    if (!Object.hasOwn(formulas, key)) fail('NOT_FOUND', 'formula.unknown', { key });
    if (formulasPlugged) fail('FORBIDDEN_BY_RULE', 'setting.plugged', { key });
    if (kept) needSharedChanges(ctx, key);
    if (expression === null) {
      await f_query(client, sql('DELETE FROM "F_formula_values" f WHERE f.key = $1::text'), [key]);
      return;
    }
    const tree = parse(key, expression);
    await f_query(client, sql('INSERT INTO "F_formula_values" (key, expression, sql) VALUES ($1::text, $2::text, $3::text) ON CONFLICT (key) DO UPDATE SET expression = EXCLUDED.expression, sql = EXCLUDED.sql'), [key, expression, f_formulaToSql(tree)]);
  }

  /** Les règles qu'un objet reçoit à sa naissance : une par réglage qui en nomme une (`rule`). */
  const rulesInForce = (view) => Object.fromEntries(Object.entries(settings).filter(([, { rule }]) => rule).map(([key, { rule }]) => [rule, setting(view, key)]));

  return { reading, row, setting, rulesInForce, listSettings, changeSetting, listSettingHistory, listFormulas, changeFormula, compute, readResults, readResult };
}
