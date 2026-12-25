// MOTEUR DE FINANCEMENT F3 — Les gardes que toute écriture traverse (pistons F_EXT_G_*). Une garde reçoit l'écriture en cours, les champs à
// écrire, l'objet tel qu'il est (`null` à la création) et { kind, mode, context } ; elle refuse, ou ne dit rien.
import { f_detailProblem, f_fieldProblem } from '../../shared/f_fields.mjs';
import { f_localized } from '../../shared/f_messages.mjs';

/** @param {{ registry: any, kinds: Record<string, any>, host: any }} options */
export function f_createGuards({ registry: { fail, vocabulary, locale }, kinds, host }) {
  return {
    F_EXT_G_schema(_tx, fields, _object, { kind, mode }) {
      const { fieldsByName, details } = kinds[kind];
      for (const [name, value] of Object.entries(fields)) {
        if (value === undefined) continue;
        const field = fieldsByName.get(name);
        if (!field && !Object.hasOwn(details, name)) fail('VALIDATION', 'object.unknownField', { field: name }, { kind });
        const expected = field && f_fieldProblem(field, value, vocabulary);
        const problem = expected ? { field: name, expected } : field ? null : f_detailProblem(name, details[name], value, vocabulary);
        if (problem?.unknown) fail('VALIDATION', 'object.unknownField', { field: problem.field }, { kind });
        if (problem) fail('VALIDATION', 'object.type', { field: problem.field }, { expected: f_localized(problem.expected, locale) });
      }
      if (mode !== 'create') return;
      const absent = kinds[kind].fields.find((field) => field.required && field.initial === null && (fields[field.name] ?? null) === null);
      if (absent) fail('VALIDATION', 'field.required', { field: absent.name });
    },

    F_EXT_G_references(tx, fields, _object, { kind }) {
      for (const { name, ref } of kinds[kind].references) {
        const id = fields[name] ?? null;
        if (id === null) continue;
        const target = host.get(host.viewOf(tx), ref, id);
        if (!target || target.userId !== host.userOf(tx)) fail('REFERENCE_NOT_FOUND', 'object.reference', { field: name, id });
      }
    },

    F_EXT_G_transitions(_tx, fields, object, { kind }) {
      if (!object) return;
      for (const { list, field } of vocabulary.machinesOf(kind)) {
        const [from, to] = [object[field] ?? null, fields[field] ?? null];
        if (from === null || to === null || vocabulary.allows(list, from, to)) continue;
        fail('FORBIDDEN_BY_RULE', 'object.transition', { table: kinds[kind].table, field, from, to, id: object.id });
      }
    },
  };
}
