// MOTEUR 2IAM (2M3) — 3 gardes structurelles natives automatiques (`2M_EXT_G_schema`, `2M_EXT_G_references`, `2M_EXT_G_transitions`).
import { _2m_detailProblem, _2m_fieldProblem } from '../../shared/2m_fields.mjs';
import { _2m_localized } from '../../shared/2m_messages.mjs';

export function _2m_createGuards({ registry: { fail, vocabulary, locale }, kinds, host }) {
  return Object.freeze({
    '2M_EXT_G_schema'(_tx, fields, _object, { kind, mode }) {
      const def = kinds[kind];
      if (!def) return;
      const { fieldsByName, details } = def;
      for (const [name, value] of Object.entries(fields ?? {})) {
        if (value === undefined) continue;
        const field = fieldsByName.get(name);
        if (!field && !Object.hasOwn(details, name)) fail('VALIDATION', 'object.unknownField', { field: name }, { kind });
        const expected = field && _2m_fieldProblem(field, value, vocabulary);
        const problem = expected ? { field: name, expected } : field ? null : _2m_detailProblem(name, details[name], value, vocabulary);
        if (problem?.unknown) fail('VALIDATION', 'object.unknownField', { field: problem.field }, { kind });
        if (problem) fail('VALIDATION', 'object.type', { field: problem.field }, { expected: _2m_localized(problem.expected, locale) });
      }
      if (mode !== 'create') return;
      const absent = def.fields.find((field) => field.required && field.initial === null && (fields?.[field.name] ?? null) === null);
      if (absent) fail('VALIDATION', 'field.required', { field: absent.name });
    },

    '2M_EXT_G_references'(tx, fields, _object, { kind }) {
      const def = kinds[kind];
      if (!def || !tx) return;
      for (const { name, ref } of def.references) {
        const id = fields?.[name] ?? null;
        if (id === null) continue;
        const target = host.get(host.viewOf(tx), ref, id);
        if (!target || target.scopeId !== host.scopeOf(tx)) {
          fail('REFERENCE_NOT_FOUND', 'object.reference', { field: name, id });
        }
      }
    },

    '2M_EXT_G_transitions'(_tx, fields, object, { kind }) {
      const def = kinds[kind];
      if (!def || !object) return;
      for (const { list, field } of vocabulary.machinesOf(kind)) {
        const [from, to] = [object[field] ?? null, fields?.[field] ?? null];
        if (from === null || to === null || vocabulary.allows(list, from, to)) continue;
        fail('FORBIDDEN_BY_RULE', 'object.invalidTransition', { list, table: def.table, field, from, to, id: object.id });
      }
    },
  });
}
