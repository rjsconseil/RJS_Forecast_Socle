// MOTEUR 2IAM (2M3) — Objets runtime (Partie I · Général) : hôte natif ou externe (`2M_EXT_C_host`), 3 gardes automatiques (G),
// suites (H), transitions d'états et révision optimiste `409 STALE_VERSION`.
import { _2m_createGuards } from './2m_guards.mjs';
import { _2m_createNativeHost } from './2m_native_host.mjs';

const _2M_HOST_CONTRACT = ['read', 'command', 'viewOf', 'scopeOf', 'get', 'by', 'list', 'create', 'update', 'today'];

export function _2m_mount({ registry, storage }, { assembly, context, today, guardsOf, hooksOf }) {
  const { vocabulary, fail, hasMessage, errorOf, checks } = registry;
  const { kinds } = assembly.catalog;
  const host = assembly.plugs['2M_EXT_C_host'] ?? _2m_createNativeHost({ registry, storage, kinds, today });
  const absent = _2M_HOST_CONTRACT.filter((name) => typeof host[name] !== 'function');
  if (absent.length) throw new Error(`2M_EXT_C_host : fonctions attendues « ${absent.join(', ')} ».`);

  const externalFail = (code, message, details = {}, values = {}) => {
    if (typeof message === 'string' && hasMessage(message)) fail(code, message, details, values);
    throw errorOf(code, message, details);
  };

  function allowedTransitions(listName, fromCode) {
    const list = vocabulary.lists[listName];
    if (!list) return [];
    return list.transitions.filter((tr) => tr.from_code === fromCode).map((tr) => tr.to_code);
  }

  function checkTransition(listName, fromCode, toCode) {
    if (fromCode === toCode) return;
    const allowed = allowedTransitions(listName, fromCode);
    if (!allowed.includes(toCode)) {
      fail('FORBIDDEN_BY_RULE', 'object.invalidTransition', { list: listName, from: fromCode, to: toCode, allowed });
    }
  }

  function write(tx, kind, mode, fields, object, save) {
    const about = Object.freeze({ kind, mode, context, fail: externalFail, error: errorOf });
    for (const guard of guardsOf(kind, mode)) guard(tx, fields, object, about);
    const hooks = hooksOf(kind, mode);
    const before = object && hooks.length ? structuredClone(object) : null;
    const written = save();
    for (const hook of hooks) hook(tx, written, before, about);
    return written;
  }

  const create = (tx, kind, fields) => write(tx, kind, 'create', fields, null, () => host.create(tx, kind, fields));
  const update = (tx, object, patch, options = {}) => write(tx, object.kind, 'update', patch, object, () => host.update(tx, object, patch, options));

  function owned(view, kind, id, scopeId) {
    const object = host.get(view, kind, id);
    if (!object || object.scopeId !== scopeId) fail('NOT_FOUND', 'object.notFound', { id, kind });
    return object;
  }

  function checkRevision(object, expected) {
    if (object.revision === expected) return;
    fail('STALE_VERSION', 'object.stale', {
      id: object.id,
      expectedRevision: expected,
      currentRevision: object.revision,
      current: structuredClone(object),
    });
  }

  /**
   * 2M_EXT_L_mutate — Double signature :
   *   1) Mode Object Management complet (`mutate(action, ctx, input, spec)`) : transaction hôte, révision optimiste, gardes G, suites H ;
   *   2) Mode léger (`mutate({ kind, mode, before, fields, save })`) : exécute les gardes G → save() → suites H.
   */
  function mutate(first, ctx, input, spec) {
    if (typeof first === 'string') {
      const { kind, id, creation = false, find, revision, fields, after } = spec;
      return host.command(first, ctx, input, (tx, scopeId) => {
        const object = creation ? null : find ? find(tx, scopeId) : owned(host.viewOf(tx), kind, id, scopeId);
        if (object && revision) checkRevision(object, checks.revision(revision(input)));
        const given = fields(tx, object, scopeId);
        if (given === null) return null;
        const written = object ? update(tx, object, given) : create(tx, kind, given);
        return after?.(tx, written) ?? { id: written.id };
      }, { creation });
    }
    return (async () => {
      const { kind, mode, before = null, fields = {}, save } = first;
      const about = Object.freeze({ kind, mode, context, fail: externalFail, error: errorOf });
      for (const guard of guardsOf(kind, mode)) {
        if (guard.length >= 4) await guard(null, fields, before, about);
        else await guard(fields, before, about);
      }
      const hooks = hooksOf(kind, mode);
      const snapshot = before && hooks.length ? structuredClone(before) : null;
      const written = await save();
      for (const hook of hooks) {
        if (hook.length >= 4) await hook(null, written, snapshot, about);
        else await hook(written, snapshot, about);
      }
      return written;
    })();
  }

  return {
    guards: _2m_createGuards({ registry, kinds, host }),
    read: host.read,
    command: host.command,
    viewOf: host.viewOf,
    scopeOf: host.scopeOf,
    today: host.today,
    get: host.get,
    by: host.by,
    list: host.list,
    need: host.need ?? null,
    owned,
    checkRevision,
    create,
    update,
    allowedTransitions,
    checkTransition,
    mutate,
  };
}
