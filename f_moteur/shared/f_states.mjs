// MOTEUR DE FINANCEMENT — États, listes et transitions (organe F3 Objets), et vocabulaire de l'hôte (piston F_EXT_T_vocabulary).
//
// Le moteur raisonne avec des mots à lui (`requestStatus.awaitingFunder`). L'hôte peut ranger d'autres codes en base
// (`awaiting-life`) : il les donne une fois au vocabulaire, et le moteur, en JavaScript comme en SQL, lit et écrit les siens.
//
// Une liste : { kind?, field?, open?, values: { <clé>: { label, groups?, initial?, terminal?, code? } }, transitions?: { <clé>: [<clé>] } }
//   - `open`        : l'hôte peut ajouter des valeurs (sources de financement, cadences) ; sinon la liste est fermée ;
//   - `transitions` : absentes, tout changement est libre ; présentes, seuls les passages écrits sont permis.
import { f_localized } from './f_messages.mjs';

const f_listError = (list, message) => new Error(`Liste « ${list} » : ${message}`);

/** Repère d'un code dans un texte SQL ou une valeur par défaut : `@code(requestStatus.pending)`. */
const F_CODE_MARK = /@code\((\w+)\.(\w+)\)/g;

/** Remplace chaque `@code(liste.clé)` par le code de l'hôte, tel quel : entre apostrophes en SQL (`f_expandCodesSql`), nu ailleurs. */
export function f_expandCodes(text, vocabulary, write = (code) => code) {
  return String(text).replace(F_CODE_MARK, (mark, list, key) => {
    const code = vocabulary.names.includes(list) ? vocabulary.codeOf[list][key] : undefined;
    if (code === undefined) throw new Error(`Repère inconnu : ${mark}`);
    return write(code);
  });
}

export const f_sqlText = (value) => `'${String(value).replaceAll("'", "''")}'`;
export const f_expandCodesSql = (sql, vocabulary) => f_expandCodes(sql, vocabulary, f_sqlText);

/** Une machine à états se tient : tout état est atteint, aucun départ d'un état final, aucun état sans issue. */
export function f_checkMachine(name, values, transitions) {
  const keys = Object.keys(values);
  const reached = new Set(keys.filter((k) => values[k].initial));
  if (!reached.size) throw f_listError(name, 'aucun état de départ.');
  for (const [from, targets] of Object.entries(transitions)) {
    if (!Object.hasOwn(values, from)) throw f_listError(name, `état inconnu « ${from} ».`);
    if (values[from].terminal) throw f_listError(name, `départ depuis l’état final « ${from} ».`);
    if (new Set(targets).size !== targets.length || targets.includes(from)) throw f_listError(name, `passage redondant depuis « ${from} ».`);
    for (const to of targets) if (!Object.hasOwn(values, to)) throw f_listError(name, `état inconnu « ${to} ».`);
  }
  for (const from of reached) for (const to of transitions[from] ?? []) reached.add(to);
  for (const key of keys) {
    if (!reached.has(key)) throw f_listError(name, `état jamais atteint « ${key} ».`);
    if (!values[key].terminal && !(transitions[key]?.length)) throw f_listError(name, `état sans issue « ${key} ».`);
  }
}

/** Valeurs d'une liste après les réglages de l'hôte : codes, libellés et groupes remplacés, valeurs ajoutées si la liste est ouverte. */
function f_mergeValues(name, list, override = {}) {
  const values = {};
  for (const [key, value] of Object.entries(list.values)) values[key] = { groups: [], ...value };
  for (const [key, change] of Object.entries(override)) {
    if (!Object.hasOwn(values, key) && !list.open) throw f_listError(name, `la valeur « ${key} » n’existe pas et la liste est fermée.`);
    const given = typeof change === 'string' ? { code: change } : change;
    values[key] = { groups: [], label: key, ...values[key], ...given };
  }
  const merged = Object.fromEntries(Object.entries(values).map(([key, v]) => [key, Object.freeze({ ...v, key, code: v.code ?? key, groups: Object.freeze([...v.groups]) })]));
  const codes = Object.values(merged).map((v) => v.code);
  if (new Set(codes).size !== codes.length) throw f_listError(name, 'deux valeurs portent le même code.');
  return Object.freeze(merged);
}

/**
 * Vocabulaire en vigueur : les listes du moteur, vues à travers les codes de l'hôte.
 * @param {Record<string, any>} lists listes des organes
 * @param {{ overrides?: Record<string, Record<string, any>>, locale?: string }} [options]
 */
export function f_createVocabulary(lists, { overrides = {}, locale = 'en' } = {}) {
  for (const name of Object.keys(overrides)) if (!Object.hasOwn(lists, name)) throw new Error(`F_EXT_T_vocabulary : liste inconnue « ${name} ».`);
  const index = new Map();
  for (const [name, list] of Object.entries(lists)) {
    const values = f_mergeValues(name, list, overrides[name]);
    if (list.transitions) f_checkMachine(name, values, list.transitions);
    index.set(name, { name, kind: list.kind ?? null, field: list.field ?? null, values, transitions: list.transitions ?? null, byCode: new Map(Object.values(values).map((v) => [v.code, v])) });
  }
  const listOf = (name) => {
    const list = index.get(name);
    if (!list) throw new Error(`Liste du moteur inconnue : ${name}`);
    return list;
  };
  const valueOf = (name, code) => listOf(name).byCode.get(code) ?? null;
  const initialOf = (name) => Object.values(listOf(name).values).find((v) => v.initial)?.code ?? null;

  return Object.freeze({
    locale,
    names: Object.freeze([...index.keys()]),
    /** Codes de l'hôte par clé du moteur : `codeOf.overrunStatus.pending`. */
    codeOf: Object.freeze(Object.fromEntries([...index.values()].map((l) => [l.name, Object.freeze(Object.fromEntries(Object.values(l.values).map((v) => [v.key, v.code])))]))),
    keyOf: (name, code) => valueOf(name, code)?.key ?? null,
    codes: (name) => [...listOf(name).byCode.keys()],
    codesIn: (name, group) => Object.values(listOf(name).values).filter((v) => v.groups.includes(group)).map((v) => v.code),
    has: (name, code) => listOf(name).byCode.has(code),
    is: (name, code, group) => Boolean(valueOf(name, code)?.groups.includes(group)),
    label: (name, code) => f_localized(valueOf(name, code)?.label ?? code, locale),
    initial: initialOf,
    allows(name, from, to) {
      const { transitions } = listOf(name);
      if (from === to || !transitions) return true;
      const [source, target] = [valueOf(name, from), valueOf(name, to)];
      return Boolean(source && target && transitions[source.key]?.includes(target.key));
    },
    /** Champs gouvernés par une machine, pour un genre d'objet : `[{ list, field }]`. */
    machinesOf: (kind) => [...index.values()].filter((l) => l.kind === kind && l.transitions).map((l) => ({ list: l.name, field: l.field })),
    /** Lignes de la table F_states. */
    stateRows: () => [...index.values()].flatMap((l) => Object.values(l.values).map((v, i) => ({ list: l.name, key: v.key, code: v.code, label: f_localized(v.label ?? v.key, locale), groups: [...v.groups], position: i + 1, initial: Boolean(v.initial), terminal: Boolean(v.terminal) }))),
    /** Lignes de la table F_transitions. */
    transitionRows: () => [...index.values()].flatMap((l) => Object.entries(l.transitions ?? {}).flatMap(([from, targets]) => targets.map((to) => ({ list: l.name, from_code: l.values[from].code, to_code: l.values[to].code })))),
  });
}
