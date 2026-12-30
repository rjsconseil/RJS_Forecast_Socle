// MOTEUR 2IAM (2M1/2M3) — États, listes, machines à transitions et expansion @code(liste.clé) (Partie I · Général).
// Parité complète avec le moteur du site et le moteur de Financement, sans dépendance externe.
import { _2m_localized } from './2m_messages.mjs';

const _2m_listError = (list, message) => new Error(`Liste « ${list} » : ${message}`);
const _2M_CODE_MARK = /@code\((\w+)\.(\w+)\)/g;

/** Littéral texte SQL échappé (guillemets simples doublés). */
export const _2m_sqlText = (value) => `'${String(value).replaceAll("'", "''")}'`;

/** Remplace chaque `@code(liste.clé)` par le code effectif (entre apostrophes en SQL via `_2m_expandCodesSql`). */
export function _2m_expandCodes(text, vocabulary, write = (code) => code) {
  return String(text).replace(_2M_CODE_MARK, (mark, list, key) => {
    const code = vocabulary.names.includes(list) ? vocabulary.codesByKey[list]?.[key] : undefined;
    if (code === undefined) throw new Error(`Repère @code inconnu : ${mark}`);
    return write(code);
  });
}

export const _2m_expandCodesSql = (sql, vocabulary) => _2m_expandCodes(sql, vocabulary, _2m_sqlText);

/** Vérifie la cohérence d'une machine à états : tout état est atteignable, aucun départ d'un état final, aucun cul-de-sac. */
export function _2m_checkMachine(name, values, transitions) {
  const keys = Object.keys(values);
  const reached = new Set(keys.filter((k) => values[k].initial));
  if (!reached.size) throw _2m_listError(name, 'aucun état de départ.');
  for (const [from, targets] of Object.entries(transitions)) {
    if (!Object.hasOwn(values, from)) throw _2m_listError(name, `état inconnu « ${from} ».`);
    if (values[from].terminal) throw _2m_listError(name, `départ depuis l’état final « ${from} ».`);
    if (new Set(targets).size !== targets.length || targets.includes(from)) {
      throw _2m_listError(name, `passage redondant depuis « ${from} ».`);
    }
    for (const to of targets) {
      if (!Object.hasOwn(values, to)) throw _2m_listError(name, `état inconnu « ${to} ».`);
    }
  }
  for (const from of reached) {
    for (const to of transitions[from] ?? []) reached.add(to);
  }
  for (const key of keys) {
    if (!reached.has(key)) throw _2m_listError(name, `état jamais atteint « ${key} ».`);
    if (!values[key].terminal && !(transitions[key]?.length)) {
      throw _2m_listError(name, `état sans issue « ${key} ».`);
    }
  }
}

function _2m_mergeValues(name, list, override = {}) {
  const values = {};
  for (const [key, value] of Object.entries(list.values ?? {})) values[key] = { groups: [], ...value };
  for (const [key, change] of Object.entries(override)) {
    if (!Object.hasOwn(values, key) && !list.open) {
      throw _2m_listError(name, `la valeur « ${key} » n’existe pas et la liste est fermée.`);
    }
    const given = typeof change === 'string' ? { code: change } : change;
    values[key] = { groups: [], label: key, ...values[key], ...given };
  }
  const merged = Object.fromEntries(
    Object.entries(values).map(([key, v], position) => [
      key,
      Object.freeze({
        list: name,
        key,
        code: v.code ?? key,
        label: v.label ?? key,
        groups: Object.freeze([...v.groups]),
        position,
        initial: Boolean(v.initial),
        terminal: Boolean(v.terminal),
      }),
    ]),
  );
  const codes = Object.values(merged).map((v) => v.code);
  if (new Set(codes).size !== codes.length) throw _2m_listError(name, 'deux valeurs portent le même code.');
  return Object.freeze(merged);
}

/**
 * Construit le vocabulaire d'états et de transitions d'un catalogue d'organes.
 */
export function _2m_createVocabulary(lists = {}, { overrides = {}, locale = 'fr' } = {}) {
  for (const name of Object.keys(overrides)) {
    if (!Object.hasOwn(lists, name)) throw new Error(`2M_EXT_T_vocabulary : liste inconnue « ${name} ».`);
  }
  const index = new Map();
  const resolvedLists = {};
  for (const [name, list] of Object.entries(lists)) {
    const values = _2m_mergeValues(name, list, overrides[name]);
    if (list.transitions) _2m_checkMachine(name, values, list.transitions);
    const transitions = Object.entries(list.transitions ?? {}).flatMap(([from, targets]) => targets.map((to) => Object.freeze({
      list: name,
      from_code: values[from].code,
      to_code: values[to].code,
    })));
    const entry = {
      name,
      kind: list.kind ?? null,
      field: list.field ?? null,
      open: Boolean(list.open),
      values,
      rawTransitions: list.transitions ?? null,
      transitions: Object.freeze(transitions),
      byCode: new Map(Object.values(values).map((v) => [v.code, v])),
    };
    index.set(name, entry);
    resolvedLists[name] = Object.freeze({ values, transitions: entry.transitions });
  }

  const listOf = (name) => {
    const list = index.get(name);
    if (!list) throw new Error(`Vocabulaire 2M_ : liste inconnue « ${name} ».`);
    return list;
  };
  const valueOf = (name, code) => listOf(name).byCode.get(code) ?? null;
  const codesByKey = Object.freeze(Object.fromEntries(
    [...index.values()].map((l) => [l.name, Object.freeze(Object.fromEntries(Object.values(l.values).map((v) => [v.key, v.code])))]),
  ));

  return Object.freeze({
    locale,
    names: Object.freeze([...index.keys()]),
    codesByKey,
    codeOf(listName, key) {
      const entry = resolvedLists[listName]?.values?.[key];
      if (!entry) throw new Error(`Vocabulaire 2M_ : valeur inconnue « ${listName}.${key} ».`);
      return entry.code;
    },
    keyOf: (name, code) => valueOf(name, code)?.key ?? null,
    codes: (name) => [...listOf(name).byCode.keys()],
    codesIn: (name, group) => Object.values(listOf(name).values).filter((v) => v.groups.includes(group)).map((v) => v.code),
    has: (name, code) => listOf(name).byCode.has(code),
    is: (name, code, group) => Boolean(valueOf(name, code)?.groups.includes(group)),
    label: (name, code) => _2m_localized(valueOf(name, code)?.label ?? code, locale),
    allows(name, from, to) {
      const { rawTransitions } = listOf(name);
      if (from === to || !rawTransitions) return true;
      const [source, target] = [valueOf(name, from), valueOf(name, to)];
      return Boolean(source && target && rawTransitions[source.key]?.includes(target.key));
    },
    machinesOf: (kind) => [...index.values()].filter((l) => l.kind === kind && l.rawTransitions).map((l) => ({ list: l.name, field: l.field })),
    stateRows: () => [...index.values()].flatMap((l) => Object.values(l.values).map((v, i) => ({
      list: l.name,
      key: v.key,
      code: v.code,
      label: _2m_localized(v.label ?? v.key, locale),
      groups: [...v.groups],
      position: i + 1,
      initial: Boolean(v.initial),
      terminal: Boolean(v.terminal),
    }))),
    transitionRows: () => [...index.values()].flatMap((l) => l.transitions),
    lists: Object.freeze(resolvedLists),
  });
}
