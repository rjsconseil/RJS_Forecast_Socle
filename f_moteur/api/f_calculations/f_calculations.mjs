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

export function f_mount({ registry, storage, objects }, { assembly, keepResults }) {
  const { fail, vocabulary, locale } = registry;
  const { settings, formulas, readings } = assembly.catalog;
  const { F_EXT_C_readings: hostReadings, F_EXT_C_settings: hostSettings } = assembly.plugs;
  const { database, names: { sql } } = storage;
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
  async function open({ client, userId, day, writable }, names) {
    const mode = keepResults && !writable ? 'store' : 'full';
    const { rows: [{ p_opened: opened }] } = await f_query(client, sql('CALL "F_PROC_open_batch"($1::text, $2::date, $3::text[], $4::text, false, NULL)'), [userId, day, names, mode]);
    const cursors = opened.map(({ cursor }) => f_quote(cursor));
    const results = [await f_query(client, [...cursors.map((cursor) => `FETCH ALL FROM ${cursor}`), ...cursors.map((cursor) => `CLOSE ${cursor}`)].join('; '))].flat();
    return new Map(opened.map(({ reading }, i) => [reading, f_lot(results[i].rows)]));
  }

  /** Une lecture en vigueur pour cet état : ce qu'une commande vient d'écrire y est compris. */
  function reading(view, name) {
    if (hostReadings) return hostReadings(view, name);
    const together = view.writable || !grouped.includes(name) ? [name] : grouped;
    return need(view, `readings ${together.join(' ')}`, (session) => open(session, together), { afterWrites: true }).get(name);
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
    if (!Object.hasOwn(settings, key)) fail('NOT_FOUND', 'setting.unknown', { key });
    if (settingsPlugged) fail('FORBIDDEN_BY_RULE', 'setting.plugged', { key });
    const expected = value === null ? null : f_fieldProblem(settings[key].field, value, vocabulary);
    if (expected) fail('VALIDATION', 'object.type', { field: key }, { expected: f_localized(expected, locale) });
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    const targetUser = everyone ? '*' : ctx.userId;
    await database.transaction(async (client) => {
      const { rows: [existing] } = await f_query(client, sql('SELECT s.value FROM "F_setting_values" s WHERE (s.user_id, s.key) = ($1::text, $2::text)'), [targetUser, key]);
      const previous = existing ? existing.value : null;
      if (value === null) {
        await f_query(client, sql('DELETE FROM "F_setting_values" s WHERE (s.user_id, s.key) = ($1::text, $2::text)'), [targetUser, key]);
      } else {
        await f_query(client, sql('INSERT INTO "F_setting_values" (user_id, key, value) VALUES ($1::text, $2::text, $3::jsonb) ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value'), [targetUser, key, JSON.stringify(value)]);
      }
      await f_query(
        client,
        sql('INSERT INTO "F_setting_history" (user_id, key, previous_value, new_value, changed_by) VALUES ($1::text, $2::text, $3::jsonb, $4::jsonb, $5::text)'),
        [targetUser, key, previous === null ? null : JSON.stringify(previous), value === null ? null : JSON.stringify(value), ctx.userId],
      );
    });
    return objects.read(ctx, (view) => describeSetting(view, key));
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
    if (!Object.hasOwn(formulas, key)) fail('NOT_FOUND', 'formula.unknown', { key });
    if (formulasPlugged) fail('FORBIDDEN_BY_RULE', 'setting.plugged', { key });
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'context.missing');
    const tree = expression === null ? null : parse(key, expression);
    await database.transaction((client) => (tree
      ? f_query(client, sql('INSERT INTO "F_formula_values" (key, expression, sql) VALUES ($1::text, $2::text, $3::text) ON CONFLICT (key) DO UPDATE SET expression = EXCLUDED.expression, sql = EXCLUDED.sql'), [key, expression, f_formulaToSql(tree)])
      : f_query(client, sql('DELETE FROM "F_formula_values" f WHERE f.key = $1::text'), [key])));
    return describeFormula(key, expression ?? undefined);
  }

  /** Les règles qu'un objet reçoit à sa naissance : une par réglage qui en nomme une (`rule`). */
  const rulesInForce = (view) => Object.fromEntries(Object.entries(settings).filter(([, { rule }]) => rule).map(([key, { rule }]) => [rule, setting(view, key)]));

  return { reading, row, setting, rulesInForce, listSettings, changeSetting, listSettingHistory, listFormulas, changeFormula };
}
