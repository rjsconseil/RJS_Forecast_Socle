// MOTEUR 2IAM (2M4) — Calculs runtime (Partie I · Général) : lectures nommées 2-RTT avec empreintes,
// réglages persistés + historique et formules compilées en SQL (`@formula` → `2M_PROC_compiler_traitements`).
import { _2m_quote } from '../../base-de-donnees/2m_names.mjs';
import { _2m_fieldProblem, _2m_initialValue } from '../../shared/2m_fields.mjs';
import { _2M_FormulaError, _2m_evaluate, _2m_inputsOf, _2m_parseFormula } from '../../shared/2m_formulas.mjs';
import { _2m_formulaToSql } from '../../shared/2m_formulas_sql.mjs';
import { _2m_localized } from '../../shared/2m_messages.mjs';

function _2m_lot(rows) {
  const indexes = new Map();
  const by = (column, value) => {
    if (!indexes.has(column)) indexes.set(column, Map.groupBy(rows, (row) => row[column]));
    return indexes.get(column).get(value) ?? [];
  };
  return Object.freeze({ get: (id) => by('id', id)[0] ?? null, by, all: () => rows });
}

export function _2m_mount({ registry, storage, objects }, { assembly, keepResults = true }) {
  const { fail, vocabulary, locale } = registry;
  const { settings, formulas, readings } = assembly.catalog;
  const hostReadings = assembly.plugs['2M_EXT_C_readings'] ?? null;
  const hostSettings = assembly.plugs['2M_EXT_C_settings'] ?? null;
  const sqlPlugs = Object.freeze([...(assembly.plugs['2M_EXT_sql'] ?? [])]);
  const { database, names, query } = storage;
  const sql = names.sql;

  const isPlugged = (bus) => assembly.branches.some((branch) => branch.bus === bus);
  const settingsPlugged = Boolean(hostSettings) || isPlugged('2M_EXT_0_reglages');
  const formulasPlugged = isPlugged('2M_EXT_0_formules');

  const need = (view, ...asked) => {
    if (!objects.need) {
      throw new Error('Un hôte branché sur 2M_EXT_C_host doit aussi fournir 2M_EXT_C_readings et 2M_EXT_C_settings.');
    }
    return objects.need(view, ...asked);
  };

  // ---------- Lectures nommées 2-RTT ----------

  const grouped = Object.keys(readings ?? {}).filter((name) => !readings[name].onDemand);

  async function openBatch({ client, scopeId, day, writable }, listNames) {
    const mode = keepResults && !writable ? 'store' : 'full';
    const { rows: [{ p_opened: opened }] } = await query(
      client,
      sql('CALL "2M_PROC_ouvrir_lot"($1::text, $2::date, $3::text[], $4::text, false, NULL)'),
      [scopeId, day, listNames, mode],
    );
    const cursors = opened.map(({ cursor }) => _2m_quote(cursor));
    const fetched = [await query(client, [...cursors.map((c) => `FETCH ALL FROM ${c}`), ...cursors.map((c) => `CLOSE ${c}`)].join('; '))].flat();
    return new Map(opened.map(({ reading }, i) => [reading, _2m_lot(fetched[i].rows)]));
  }

  function reading(view, name) {
    if (hostReadings) return hostReadings(view, name);
    const together = view.writable || !grouped.includes(name) ? [name] : grouped;
    return need(view, `readings ${together.join(' ')}`, (session) => openBatch(session, together), { afterWrites: true }).get(name);
  }

  function row(view, name, id) {
    return reading(view, name).get(id) ?? fail('READING_MISSING', 'reading.missing', { reading: name, id });
  }

  // ---------- Réglages ----------

  const initialOf = (key) => (settings[key].field ? _2m_initialValue(settings[key].field, vocabulary) : (settings[key].defaultValue ?? null));

  async function loadSettings({ client, scopeId }) {
    const { rows } = await query(
      client,
      sql('SELECT s.key, s.value FROM "2M_EXT_0_reglages" s WHERE s.scope_id = $1::text OR s.scope_id IS NULL ORDER BY s.scope_id NULLS FIRST'),
      [scopeId],
    );
    return new Map(rows.map(({ key, value }) => [key, value]));
  }

  function setting(view, key) {
    if (!Object.hasOwn(settings, key)) throw new Error(`Réglage du moteur inconnu : ${key}`);
    return (hostSettings ? hostSettings(view, key) : need(view, 'settings', loadSettings).get(key)) ?? initialOf(key);
  }

  async function getSetting(client, key, scopeId = '*') {
    if (!Object.hasOwn(settings, key)) fail('NOT_FOUND', 'setting.unknown', { key });
    const { rows: [found] } = await query(
      client,
      sql('SELECT "2M_FUNC_reglage"($1::text, $2::text) AS value'),
      [key, scopeId || '*'],
    );
    return found ? found.value : initialOf(key);
  }

  /** 2M_EXT_L_listSettings — Liste tous les réglages du moteur avec leur valeur effective. */
  async function listSettings(ctx = {}) {
    const scopeId = ctx?.scopeId ?? ctx?.userId ?? '*';
    return database.transaction(async (client) => {
      const out = [];
      for (const [key, spec] of Object.entries(settings)) {
        const value = await getSetting(client, key, scopeId);
        out.push({
          key,
          type: spec.field?.list ? 'list' : (spec.field?.type ?? spec.type ?? 'text'),
          label: _2m_localized(spec.label, locale),
          purpose: _2m_localized(spec.purpose, locale),
          defaultValue: initialOf(key),
          value,
          adjustable: !settingsPlugged,
        });
      }
      return out;
    });
  }

  /** 2M_EXT_L_changeSetting — Modifie ou réinitialise (`value: null`) un réglage avec historique. */
  async function changeSetting(ctx, key, { value = null, scopeId = null, everyone = false } = {}) {
    if (!Object.hasOwn(settings, key)) fail('NOT_FOUND', 'setting.unknown', { key });
    if (settingsPlugged) fail('FORBIDDEN_BY_RULE', 'setting.plugged', { key });
    if (value !== null) {
      const expected = _2m_fieldProblem(settings[key].field, value, vocabulary);
      if (expected) {
        fail('VALIDATION', 'setting.invalid', { key, value }, { reason: _2m_localized(expected, locale) });
      }
    }
    const scope = everyone ? '*' : (scopeId ?? ctx?.scopeId ?? '*');
    const actor = ctx?.actorId ?? ctx?.userId ?? ctx?.scopeId ?? 'system';

    const effective = await database.transaction(async (client) => {
      const { rows: [prev] } = await query(
        client,
        sql('SELECT value FROM "2M_reglages_valeurs" WHERE scope_id = $1::text AND key = $2::text'),
        [scope, key],
      );
      const previous = prev ? prev.value : null;
      if (value === null) {
        await query(client, sql('DELETE FROM "2M_reglages_valeurs" WHERE scope_id = $1::text AND key = $2::text'), [scope, key]);
      } else {
        await query(
          client,
          sql('INSERT INTO "2M_reglages_valeurs" (scope_id, key, value, updated_at) VALUES ($1::text, $2::text, $3::jsonb, now()) ON CONFLICT (scope_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()'),
          [scope, key, JSON.stringify(value)],
        );
      }
      await query(
        client,
        sql('INSERT INTO "2M_reglages_historique" (scope_id, key, previous_value, new_value, changed_by) VALUES ($1::text, $2::text, $3::jsonb, $4::jsonb, $5::text)'),
        [scope, key, previous === null ? null : JSON.stringify(previous), value === null ? null : JSON.stringify(value), actor],
      );
      return getSetting(client, key, scope);
    });

    return { key, scopeId: scope, value: effective, defaultValue: initialOf(key) };
  }

  async function listSettingHistory(ctx, { key = null, scopeId = null, everyone = false, limit = 50 } = {}) {
    if (key !== null && !Object.hasOwn(settings, key)) fail('NOT_FOUND', 'setting.unknown', { key });
    const bounded = Math.max(1, Math.min(500, Math.trunc(Number(limit) || 50)));
    const scope = everyone ? '*' : (scopeId ?? ctx?.scopeId ?? ctx?.userId ?? '*');
    const { rows } = await database.transaction((client) => query(
      client,
      sql('SELECT h.id, h.scope_id AS "scopeId", h.key, h.previous_value AS "previousValue", h.new_value AS "newValue", h.changed_by AS "changedBy", h.changed_at AS "changedAt" FROM "2M_reglages_historique" h WHERE h.scope_id = $1::text AND ($2::text IS NULL OR h.key = $2::text) ORDER BY h.id DESC LIMIT $3::integer'),
      [scope, key, bounded],
    ));
    return rows;
  }

  // ---------- Formules réglables ----------

  function parseFormulaFor(key, expression) {
    try {
      const tree = _2m_parseFormula(expression);
      const { inputs } = formulas[key];
      const unknown = [..._2m_inputsOf(tree)].find((name) => !inputs.includes(name));
      if (unknown) fail('FORMULA_INVALID', 'formula.input', { field: 'expression', key }, { name: unknown, inputs: inputs.join(', ') });
      return tree;
    } catch (cause) {
      if (cause instanceof _2M_FormulaError) fail('FORMULA_INVALID', cause.reason, { field: 'expression', key }, cause.details);
      throw cause;
    }
  }

  function describeFormula(key, expression = formulas[key].expression) {
    const { label, purpose, unit, decimals, inputs, example } = formulas[key];
    return {
      key,
      label: _2m_localized(label, locale),
      purpose: _2m_localized(purpose, locale),
      unit,
      decimals,
      inputs,
      expression,
      initial: formulas[key].expression,
      example: example ? { given: example.given, gives: _2m_evaluate(_2m_parseFormula(expression), (n) => example.given[n]) } : null,
      adjustable: !formulasPlugged,
    };
  }

  /** 2M_EXT_L_listFormulas — Liste toutes les formules réglables du moteur. */
  async function listFormulas() {
    const overridden = await database.transaction(async (client) => {
      const { rows } = await query(client, sql('SELECT f.key, f.expression FROM "2M_formules_valeurs" f'));
      return new Map(rows.map(({ key, expression }) => [key, expression]));
    });
    return Object.keys(formulas ?? {}).map((key) => describeFormula(key, overridden.get(key)));
  }

  /** 2M_EXT_L_changeFormula — Modifie ou réinitialise (`expression: null`) une formule (recompilation SQL auto par trigger). */
  async function changeFormula(_ctx, key, { expression = null } = {}) {
    if (!Object.hasOwn(formulas ?? {}, key)) fail('NOT_FOUND', 'formula.unknown', { key });
    if (formulasPlugged) fail('FORBIDDEN_BY_RULE', 'setting.plugged', { key });
    const tree = expression === null ? null : parseFormulaFor(key, expression);
    await database.transaction((client) => (tree
      ? query(
        client,
        sql('INSERT INTO "2M_formules_valeurs" (key, expression, sql) VALUES ($1::text, $2::text, $3::text) ON CONFLICT (key) DO UPDATE SET expression = EXCLUDED.expression, sql = EXCLUDED.sql'),
        [key, expression, _2m_formulaToSql(tree)],
      )
      : query(client, sql('DELETE FROM "2M_formules_valeurs" f WHERE f.key = $1::text'), [key])));
    return describeFormula(key, expression ?? undefined);
  }

  const rulesInForce = (view) => Object.fromEntries(
    Object.entries(settings).filter(([, { rule }]) => rule).map(([key, { rule }]) => [rule, setting(view, key)]),
  );

  return {
    sqlPlugs,
    reading,
    row,
    setting,
    getSetting,
    rulesInForce,
    listSettings,
    changeSetting,
    listSettingHistory,
    listFormulas,
    changeFormula,
  };
}
