// MOTEUR DE FINANCEMENT F3 — Objets : lire, créer et modifier sous contrôle, quel que soit celui qui tient les objets.
//
// L'HÔTE (F_EXT_C_host) tient les objets : un site qui les garde en mémoire avec les siens, ou l'hôte natif, qui les lit dans la base du
// moteur (f_native_host.mjs). Il donne :
//   read(ctx, work)                          `work(view, userId)` sur un état cohérent ; rend sa valeur, ou une promesse de sa valeur
//   command(action, ctx, input, work, { creation })
//                                            `work(tx, userId)` en une écriture atomique ; `null` : rien à écrire. Rend la valeur du travail,
//                                            avec `written`, ou avec `replayed` pour une création (même clé de demande, même résultat)
//   viewOf(tx), userOf(tx)                   l'état d'une écriture en cours, et son profil
//   get(view, kind, id)                      l'objet, ou `null`
//   by(view, kind, field, value), list(view, kind, predicate)
//   create(tx, kind, fields), update(tx, object, patch, { keepRevision })
//                                            l'objet écrit : c'est lui qu'il faut employer ensuite
//   today()                                  le jour servi, AAAA-MM-JJ
// Un travail est une fonction ordinaire, sans attente : l'hôte peut le refaire depuis le début.
import { f_createGuards } from './f_guards.mjs';
import { f_createNativeHost } from './f_native_host.mjs';

const F_HOST_CONTRACT = ['read', 'command', 'viewOf', 'userOf', 'get', 'by', 'list', 'create', 'update', 'today'];

export function f_mount({ registry, storage }, { assembly, context, today, guardsOf, hooksOf }) {
  const { fail, hasMessage, errorOf, checks } = registry;
  const { kinds } = assembly.catalog;
  const host = assembly.plugs.F_EXT_C_host ?? f_createNativeHost({ registry, storage, kinds, today });
  const absent = F_HOST_CONTRACT.filter((name) => typeof host[name] !== 'function');
  if (absent.length) throw new Error(`F_EXT_C_host : fonctions attendues « ${absent.join(', ')} ».`);

  /** Refus injecté dans les gardes externes (`F_EXT_G_*`) : accepte une clé du dictionnaire ou un message libre via `F_EXT_T_error`. */
  const externalFail = (code, message, details = {}, values = {}) => {
    if (typeof message === 'string' && hasMessage(message)) fail(code, message, details, values);
    throw errorOf(code, message, details);
  };

  /** Une écriture : les gardes, l'écriture elle-même, puis les suites. `before` : l'objet d'avant, si une suite le demande. */
  function write(tx, kind, mode, fields, object, save) {
    const about = { kind, mode, context, fail: externalFail, error: errorOf };
    for (const guard of guardsOf(kind, mode)) guard(tx, fields, object, about);
    const hooks = hooksOf(kind, mode);
    const before = object && hooks.length ? structuredClone(object) : null;
    const written = save();
    for (const hook of hooks) hook(tx, written, before, about);
    return written;
  }
  const create = (tx, kind, fields) => write(tx, kind, 'create', fields, null, () => host.create(tx, kind, fields));
  const update = (tx, object, patch, options = {}) => write(tx, object.kind, 'update', patch, object, () => host.update(tx, object, patch, options));

  /**
   * L'objet d'un profil : absent, à quelqu'un d'autre ou réservé, la réponse est la même. Un genre peut nommer le champ qui réserve un
   * objet à ceux qui le partagent (`reserve`) : il ne se trouve alors qu'avec `shared`.
   */
  function owned(view, kind, id, userId, { shared = false } = {}) {
    const object = host.get(view, kind, id);
    const { reserve } = kinds[kind];
    if (!object || object.userId !== userId || (reserve && Boolean(object[reserve]) !== shared)) fail('NOT_FOUND', 'object.notFound', { id, kind });
    return object;
  }

  function checkRevision(object, expected) {
    if (object.revision === expected) return;
    fail('STALE_VERSION', 'object.stale', { id: object.id, expectedRevision: expected, currentRevision: object.revision, current: structuredClone(object) });
  }

  /**
   * F_EXT_L_mutate — l'entrée unique d'une action sur un objet, toujours dans le même ordre : le trouver, comparer sa version, décider de
   * ses champs, l'écrire (gardes et suites comprises), finir.
   * @param {string} action nom gardé au journal
   * @param {{ userId: string }} ctx
   * @param {Record<string, any>} input
   * @param {{
   *   kind: string, id?: string, creation?: boolean,
   *   find?: (tx: any, userId: string) => any,
   *   revision?: (input: Record<string, any>) => unknown,
   *   fields: (tx: any, object: any, userId: string) => Record<string, any> | null,
   *   after?: (tx: any, written: any) => Record<string, any>,
   * }} spec
   *   `find` trouve l'objet ; `null` : il est créé. Sans `find`, `id` le désigne. `creation` : toujours un objet nouveau, sous clé de demande.
   *   `revision` rend la version attendue ; absente, elle n'est pas comparée. `fields` rend les champs à écrire, ou `null` : rien à écrire.
   */
  const mutate = (action, ctx, input, { kind, id, creation = false, find, revision, fields, after }) => host.command(action, ctx, input, (tx, userId) => {
    const object = creation ? null : find ? find(tx, userId) : owned(host.viewOf(tx), kind, id, userId);
    if (object && revision) checkRevision(object, checks.revision(revision(input)));
    const given = fields(tx, object, userId);
    if (given === null) return null;
    const written = object ? update(tx, object, given) : create(tx, kind, given);
    return after?.(tx, written) ?? { id: written.id };
  }, { creation });

  return {
    guards: f_createGuards({ registry, kinds, host }),
    read: host.read, command: host.command, viewOf: host.viewOf, userOf: host.userOf, today: host.today,
    get: host.get, by: host.by, list: host.list,
    /** Une donnée de plus dans un travail de l'hôte natif : voir f_native_host.mjs. */
    need: host.need ?? null,
    owned, checkRevision, create, update, mutate,
  };
}
