// Object Management : politique d'identité, créations (simples ou composées), références,
// provenance, reçus de création et journal. Commun aux trois niveaux.
// Les règles métier restent dans les modules ; ce gestionnaire garantit identités et liens.
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { DomainError, fail } from '../m_errors.mjs';
import { expectedRevisionOf } from '../m_validation.mjs';
import { baseOf, deepFreeze, filterCollection } from '../m_storage/m_manager.mjs';
import { onDemandContent } from '../m_storage/m_on_demand.mjs';
import { identifiant } from '../m_storage/m_manager.mjs';
import { MANAGED_FIELDS } from '../m_storage/m_schemas.mjs';
import { tableOf } from '../m_storage/m_table_names.mjs';
import { champsTransitionDe, transitionPermise } from '../../shared/m_states.mjs';
import { objectById, objectsWith } from '../m_storage/m_memory_index.mjs';
import { m_validateBySchema } from '../../base-de-donnees/m_schema.mjs';

const JOURNAL_LIMIT = 2000;

function untracked(tx, collection, id, reason) {
  fail('UNTRACKED_WRITE', `Écriture unique : ${reason} dans « ${collection} » (${id}).`, { principle: 'P2', collection, id, command: tx.command });
}

function checkFields(tx, collection, id, fields) {
  for (const key of MANAGED_FIELDS) {
    if (Object.hasOwn(fields, key)) untracked(tx, collection, id, `champ technique « ${key} » réservé à Object Management`);
  }
}

// Chaque tentative (y compris après conflit) dispose de sa propre vue de départ gelée.
/** @typedef {{kind: string, id: string}} TraceObjet */
/**
 * @template Draft, Input
 * @param {Draft} draft
 * @param {string} action
 * @param {Input} input
 * @returns {{draft: Draft, before: ReturnType<typeof baseOf>, command: string, now: string,
 *   created: TraceObjet[], updated: TraceObjet[], effects: any[], unchanged: boolean, input: Input,
 *   userId?: string | null, requestKey?: string, loaded?: Record<string, any>}}
 */
function transaction(draft, action, input) {
  return { draft, before: baseOf(draft), command: action, now: new Date().toISOString(), created: [], updated: [], effects: [], unchanged: false, input };
}

// Le gestionnaire peut rejouer la fonction après un conflit. Aucun travail différé ne doit
// continuer à modifier son brouillon une fois le contrôle des écritures commencé.
function runSync(fn, tx) {
  const result = fn(tx);
  if (typeof result?.then === 'function') {
    // Une promesse déjà lancée peut aussi échouer. Sa tentative entière est abandonnée.
    Promise.resolve(result).catch(() => {});
    fail('VALIDATION', 'Une commande ou simulation doit être synchrone.', { command: tx.command });
  }
  return result;
}

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .filter((k) => value[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

export const fingerprintOf = (payload) => createHash('sha256').update(canonical(payload)).digest('hex');

export class ObjectManager {
  // Le journal public de tx n'est pas une autorisation d'écrire. Ce registre privé appartient à la tentative.
  #writes = new WeakMap();
  #collections;
  #socle;

  constructor({ registry, store, faultInjection = false, socle = null }) {
    this.registry = registry;
    this.#collections = new Set(registry.collections());
    this.store = store;
    this.faultInjection = faultInjection;
    this.#socle = socle;
    this.recentErrors = []; // supervision : échecs non persistés (Administration)
  }

  // ---------- P2 · Écriture unique ----------

  /**
   * L'Object Management d'un module : mêmes lectures et commandes, mais `create` et `update`
   * n'acceptent que les natures dont ce module est propriétaire.
   */
  for(moduleId) {
    const owns = (kind, verb) => {
      const owner = this.registry.kind(kind).module;
      if (owner !== moduleId) {
        fail('WRITE_OUTSIDE_DOMAIN', `Écriture unique : ${moduleId} ne peut pas ${verb} un objet « ${kind} », propriété de ${owner}. Passer par une commande ou un constructeur de ${owner}.`, { principle: 'P2', module: moduleId, kind, owner });
      }
    };
    // Une façade fermée évite d'exposer le stockage brut et la fabrique de portée par l'intermédiaire d'om.
    // P4 inclut les natures déterminées à l'exécution (ex. un identifiant donné au formulaire).
    const mod = this.registry.modules.get(moduleId);
    const readable = new Set([...Object.keys(mod.kinds ?? {}), ...(mod.reads ?? [])]);
    const checkRead = (kind) => {
      if (kind && !readable.has(kind)) {
        fail('LAYER_VIOLATION', `Lecture interdite : ${moduleId} ne déclare pas « ${kind} ».`, { principle: 'P4', module: moduleId, kind });
      }
    };
    const get = (state, kind, id) => {
      checkRead(kind);
      return this.get(state, kind, id);
    };
    return Object.freeze({
      module: moduleId,
      get,
      find: (state, id) => {
        const kind = this.registry.kindOfId(id);
        return kind ? get(state, kind, id) : null;
      },
      owned: (state, kind, id, userId, options) => {
        checkRead(kind);
        return this.owned(state, kind, id, userId, options);
      },
      list: (state, kind, predicate) => {
        checkRead(kind);
        return this.list(state, kind, predicate);
      },
      by: (state, kind, field, value) => {
        checkRead(kind);
        return this.by(state, kind, field, value);
      },
      fetch: async (ctx, kind, id) => {
        checkRead(kind);
        return this.fetch(ctx, kind, id);
      },
      fetchOwned: async (ctx, kind, id) => {
        checkRead(kind);
        return this.fetchOwned(ctx, kind, id);
      },
      fetchList: async (ctx, kind, options) => {
        checkRead(kind);
        return this.fetchList(ctx, kind, options);
      },
      requireUser: this.requireUser.bind(this),
      reference: this.reference.bind(this),
      checkRevision: this.checkRevision.bind(this),
      simulate: this.simulate.bind(this),
      command: this.command.bind(this),
      newId: this.newId.bind(this),
      create: (tx, kind, fields, options) => {
        owns(kind, 'créer');
        return this.create(tx, kind, fields, options);
      },
      update: (tx, obj, patch, options) => {
        owns(obj.kind, 'modifier');
        return this.update(tx, obj, patch, options);
      },
      completeReference: (tx, obj, field, id) => {
        owns(obj.kind, 'relier');
        return this.completeReference(tx, obj, field, id);
      },
      M_EXT_L_mutate: (action, ctx, input, spec) => {
        owns(spec.kind, spec.mode === 'create' ? 'créer' : 'modifier');
        return this.M_EXT_L_mutate(action, ctx, input, spec);
      },
      ...(mod.systemSettings ? { recentErrors: this.recentErrors, systeme: this.#reglagesAdministration() } : {}),
    });
  }

  // Collections de la partition commune, hors registre des objets métier.
  // Seule l'administration peut déposer des droits et gérer ses points de restauration.
  #reglagesAdministration() {
    const collectionDe = (kind) => {
      if (kind === 'settingsSnapshot') return 'settingsSnapshots';
      if (kind === 'settingsRights') return 'settingsRights';
      fail('WRITE_OUTSIDE_DOMAIN', 'Nature de réglage non autorisée.', { kind });
    };
    const verifier = (tx, kind, id) => {
      if (!this.#writes.has(tx) || typeof id !== 'string' || !id || Object.hasOwn(Object.prototype, id)) {
        fail('UNTRACKED_WRITE', 'Transaction ou identifiant de réglage invalide.', { kind, id });
      }
    };
    return Object.freeze({
      get: (state, kind, id) => objectById(state[collectionDe(kind)], id),
      put(tx, kind, record) {
        const id = record?.id;
        verifier(tx, kind, id);
        tx.draft[collectionDe(kind)][id] = record;
        tx.updated.push({ kind, id });
        return record;
      },
      remove(tx, kind, id) {
        verifier(tx, kind, id);
        if (kind !== 'settingsSnapshot') fail('WRITE_OUTSIDE_DOMAIN', 'Seul un point de restauration peut être supprimé.', { kind });
        const collection = tx.draft[collectionDe(kind)];
        if (!Object.hasOwn(collection, id)) fail('NOT_FOUND', 'Point de restauration inconnu.', { id });
        delete collection[id];
        tx.updated.push({ kind, id });
      },
    });
  }

  /** Contrôle des seules écritures effectives, y compris quand une collection a été remplacée en bloc. */
  #audit(tx, objects) {
    const writes = this.#writes.get(tx);
    for (const { collection, id, object } of objects) {
      if (!this.#collections.has(collection)) continue; // reçus, paramètres et autres collections système
      if (!object) untracked(tx, collection, id, 'suppression interdite');
      const entry = writes.get(id);
      if (!entry || entry.collection !== collection || entry.obj !== object) {
        untracked(tx, collection, id, 'objet ajouté ou modifié sans om.create ou om.update');
      }
      if (!isDeepStrictEqual(entry.snapshot, object)) untracked(tx, collection, id, 'objet modifié hors du gestionnaire');
      deepFreeze(object);
      writes.delete(id);
    }
    for (const [id, { collection }] of writes) untracked(tx, collection, id, 'écriture déclarée mais absente');
  }

  // ---------- identité ----------

  newId(kind) {
    return identifiant(kind, () => `${this.registry.kind(kind).prefix}_${randomUUID()}`);
  }

  // ---------- lecture ----------

  /**
   * Une nature lue à la demande n'est pas dans les vues : la chercher là rendrait une absence trompeuse. Une commande
   * retrouve par son identifiant un objet qu'elle a chargé (`load`) ; une liste ne se lit que sur une vue complète.
   */
  #checkLoaded(state, kind, needed) {
    if (!this.registry.kind(kind).onDemand) return;
    const content = onDemandContent(state);
    if (content === 'complete' || content === needed) return;
    fail('PARTITION_NOT_LOADED', `La nature « ${kind} » se lit à la demande : om.fetch ou om.fetchList pour une lecture, l’option « load » pour une commande.`, { kind });
  }

  get(state, kind, id) {
    if (typeof id !== 'string') return null;
    this.#checkLoaded(state, kind, 'loaded');
    return objectById(state[this.registry.kind(kind).collection], id);
  }

  /** Recherche par ID seul : la nature est déduite du préfixe de la politique d'identité. */
  find(state, id) {
    const kind = this.registry.kindOfId(id);
    return kind ? this.get(state, kind, id) : null;
  }

  /** Objet du périmètre : absent et appartenant à un autre user donnent la même réponse. */
  /**
   * L'objet de ce compte, ou un refus. Une nature peut nommer le champ qui réserve une ligne à l'application qui l'a écrite
   * (`reserve`) : cette ligne reste introuvable, sauf pour le service qui la demande avec `{ reserve: true }`.
   */
  owned(state, kind, id, userId, { reserve = false } = {}) {
    const obj = this.get(state, kind, id);
    const champ = this.registry.kind(kind).reserve;
    if (!obj || obj.userId !== userId || (champ && Boolean(obj[champ]) !== reserve)) fail('NOT_FOUND', 'Objet introuvable dans ce périmètre.', { id, kind });
    return obj;
  }

  /** Sur un brouillon, le filtre lit les originaux gelés : seuls les objets retenus sont copiés (lecture sans copie). */
  list(state, kind, predicate = () => true) {
    this.#checkLoaded(state, kind, 'complete');
    return filterCollection(state[this.registry.kind(kind).collection], predicate);
  }

  /**
   * Objets d'une nature dont `field` vaut `value`, par un index mémorisé sur la vue publiée de la partition (refait
   * seulement quand la partition change) ; sur un brouillon de transaction, parcours des originaux gelés qui ne copie
   * que les objets retenus.
   */
  by(state, kind, field, value) {
    this.#checkLoaded(state, kind, 'complete');
    const collection = state[this.registry.kind(kind).collection] ?? {};
    if (Object.isFrozen(collection)) return objectsWith(collection, field, value);
    return filterCollection(collection, (o) => o?.[field] === value);
  }

  // ---------- lecture à la demande (natures `onDemand`) ----------

  /**
   * Objets d'une nature lue à la demande, pour le user du contexte, dans l'ordre de leur création.
   * @param {{userId?: string | null}} ctx
   * @param {string} kind
   * @param {{ where?: Record<string, string>, fields?: string[] | null, limit?: number | null }} [options]
   *   `where` : valeurs imposées ; `fields` : seuls champs rendus, en plus de l'identité ; `limit` : lignes au plus.
   */
  async fetchList(ctx, kind, { where = {}, fields = null, limit = null } = {}) {
    if (!ctx?.userId) fail('CONTEXT_REQUIRED', 'Contexte absent : choisir un user.');
    return this.store.fetchOnDemand(this.registry.kind(kind).collection, { userId: ctx.userId, where, fields, limit });
  }

  /** L'objet de ce user, ou `null`. */
  async fetch(ctx, kind, id) {
    if (typeof id !== 'string') return null;
    return (await this.fetchList(ctx, kind, { where: { id }, limit: 1 }))[0] ?? null;
  }

  /** L'objet de ce user, ou un refus : absent et appartenant à un autre user donnent la même réponse. */
  async fetchOwned(ctx, kind, id) {
    return (await this.fetch(ctx, kind, id)) ?? fail('NOT_FOUND', 'Objet introuvable dans ce périmètre.', { id, kind });
  }

  requireUser(state, ctx) {
    const userId = ctx?.userId;
    if (!userId) fail('CONTEXT_REQUIRED', 'Contexte absent : choisir un user.');
    const tenant = this.registry.tenantKind();
    if (tenant && !this.get(state, tenant, userId)) fail('CONTEXT_REQUIRED', 'User inconnu dans ce contexte.', { userId });
    return userId;
  }

  // ---------- références (J1-OM-06) ----------

  /**
   * Valide une référence : objet existant, d'une nature attendue, du même user.
   * `kinds` peut lister plusieurs natures admises. `null` est accepté si `nullable`.
   */
  reference(state, { field, id, kinds, userId, nullable = true }) {
    if (id === null || id === undefined || id === '') {
      if (nullable) return null;
      fail('VALIDATION', `La référence ${field} est obligatoire.`, { field });
    }
    if (typeof id !== 'string') fail('VALIDATION', `Référence ${field} invalide.`, { field });
    const kind = this.registry.kindOfId(id);
    const target = kind ? this.get(state, kind, id) : null;
    if (!target) fail('REFERENCE_NOT_FOUND', `L'objet référencé par ${field} n'existe pas.`, { field, id });
    const allowed = [].concat(kinds);
    if (!allowed.includes(kind)) fail('INCOMPATIBLE_REFERENCE', `${field} doit désigner : ${allowed.join(' ou ')}.`, { field, id, kind });
    if (userId !== undefined && target.userId !== userId) {
      fail('INCOMPATIBLE_REFERENCE', `Rattachement refusé entre deux users différents (${field}).`, { field, id });
    }
    return id;
  }

  // ---------- écriture dans une transaction ----------

  /**
   * Crée un objet dans la transaction : ID par la politique centrale, méta et provenance,
   * contrôle des références déclarées par le module propriétaire de la nature.
   * @param {any} tx
   * @param {string} kind
   * @param {Record<string, any>} fields
   * @param {{ userId?: string | null, id?: string | null }} [options]
   */
  create(tx, kind, fields, { userId = tx.userId, id: forcedId = null } = {}) {
    const def = this.registry.kind(kind);
    let id;
    if (forcedId !== null && forcedId !== undefined) {
      if (!def.selfOwned) fail('VALIDATION', `Identifiant imposé interdit pour la nature « ${kind} ».`, { kind });
      if (typeof forcedId !== 'string' || !forcedId.startsWith(`${def.prefix}_`) || forcedId.length > 120) {
        fail('VALIDATION', `Identifiant invalide pour « ${kind} » : ${forcedId}.`, { kind, id: forcedId });
      }
      if (tx.draft[def.collection]?.[forcedId]) {
        fail('UNIQUENESS_VIOLATION', `Objet « ${kind} » déjà présent : ${forcedId}.`, { kind, id: forcedId });
      }
      id = forcedId;
    } else {
      id = this.newId(kind);
    }
    checkFields(tx, def.collection, id, fields);
    const at = tx.now;
    const obj = {
      id,
      kind,
      userId: def.selfOwned ? id : userId,
      revision: 1,
      createdAt: at,
      updatedAt: at,
      provenance: { command: tx.command, requestKey: tx.requestKey ?? null, at },
      ...fields,
    };
    this.#checkDeclaredReferences(tx.draft, def, obj);
    tx.draft[def.collection][id] = obj;
    this.#writes.get(tx)?.set(id, { collection: def.collection, obj, snapshot: structuredClone(obj), created: true });
    tx.created.push({ kind, id });
    return obj;
  }

  /** Complète un lien circulaire à la création, une fois les deux objets identifiés. Ils restent en révision 1. */
  completeReference(tx, obj, field, id) {
    const def = this.registry.kind(obj.kind);
    const entry = this.#writes.get(tx)?.get(obj.id);
    if (!entry?.created || entry.obj !== obj || !isDeepStrictEqual(entry.snapshot, obj) ||
        !Object.hasOwn(def.references, field) || obj[field] != null || !id) {
      untracked(tx, def.collection, obj.id, 'référence de création invalide');
    }
    this.reference(tx.draft, { field, id, kinds: def.references[field].kind, userId: obj.userId });
    obj[field] = id;
    entry.snapshot[field] = id;
  }

  /**
   * Modification : l'ID est conservé, la révision avance (sauf `keepRevision: true` pour une synchronisation
   * dérivée contrôlée par OM qui ne doit pas provoquer de conflit de version sur les éditions concurrentes),
   * et la provenance garde la dernière commande.
   */
  update(tx, obj, patch, { keepRevision = false } = {}) {
    const def = this.registry.kind(obj.kind);
    checkFields(tx, def.collection, obj.id, patch);
    // Garde générique de cycle de vie (M_transitions / shared/produit/etats.mjs) : aucune transition interdite ne passe OM.
    const table = this.store.engine?.tables?.get(def.collection) ?? tableOf(def.collection);
    for (const champ of champsTransitionDe(table)) {
      if (Object.hasOwn(patch, champ) && obj[champ] != null && patch[champ] != null && !transitionPermise(table, champ, obj[champ], patch[champ])) {
        fail('FORBIDDEN_BY_RULE', `Transition d’état interdite sur ${table}.${champ} : ${obj[champ]} → ${patch[champ]}.`, {
          table, champ, from: obj[champ], to: patch[champ], id: obj.id,
        });
      }
    }
    const writes = this.#writes.get(tx);
    if (writes) {
      const prior = writes.get(obj.id);
      const expected = prior?.snapshot ?? baseOf(tx.draft)[def.collection]?.[obj.id];
      if (tx.draft[def.collection]?.[obj.id] !== obj || !isDeepStrictEqual(expected, obj)) {
        untracked(tx, def.collection, obj.id, 'objet détaché ou modifié avant om.update');
      }
    }
    Object.assign(obj, patch);
    this.#checkDeclaredReferences(tx.draft, def, obj);
    if (!keepRevision) obj.revision += 1;
    obj.updatedAt = tx.now;
    obj.lastChange = { command: tx.command, at: tx.now };
    writes?.set(obj.id, { collection: def.collection, obj, snapshot: structuredClone(obj) });
    tx.updated.push({ kind: obj.kind, id: obj.id });
    return obj;
  }

  checkRevision(obj, expected) {
    if (obj.revision !== expected) {
      fail('STALE_VERSION', 'Une version plus récente a été enregistrée entre-temps.', {
        id: obj.id,
        expectedRevision: expected,
        currentRevision: obj.revision,
        current: structuredClone(obj),
      });
    }
  }

  #unchangedOnDemand(state, def, obj, field) {
    const target = this.registry.kindOfId(obj[field]);
    return Boolean(target && this.registry.kind(target).onDemand)
      && objectById(baseOf(state)?.[def.collection], obj.id)?.[field] === obj[field];
  }

  #checkDeclaredReferences(state, def, obj) {
    for (const [field, ref] of Object.entries(def.references ?? {})) {
      const value = obj[field];
      if (value === null || value === undefined) {
        if (ref.required) fail('VALIDATION', `La référence ${field} est obligatoire pour ${def.label}.`, { field });
        continue;
      }
      // Un lien inchangé vers un objet lu à la demande a été contrôlé à sa pose, et la base le garantit : pas de relecture.
      if (this.#unchangedOnDemand(state, def, obj, field)) continue;
      this.reference(state, { field, id: value, kinds: ref.kind, userId: ref.crossUser ? undefined : obj.userId, nullable: false });
    }
  }

  // ---------- simulation ----------

  /**
   * Exécute `fn(tx)` sur une copie de l'état : mêmes constructeurs et mêmes refus qu'une commande,
   * sans écriture, journal ni clé de demande. Renvoie (promesse) l'état simulé pour le lire avec les mêmes métriques :
   * la base relit ses lots pour cet état dans une transaction annulée (`store.apercu`).
   */
  simulate(action, ctx, input, fn, options) {
    return this.store.apercu(ctx?.userId ?? null, (draft) => {
      const tx = transaction(draft, action, input);
      tx.userId = this.requireUser(draft, ctx);
      this.#writes.set(tx, new Map());
      return runSync(fn, tx);
    }, options);
  }

  // ---------- commandes ----------

  /**
   * Exécute une commande en une seule écriture atomique.
   * - `creation: true` : clé de demande requise ; même clé + mêmes entrées = même résultat (J1-OM-03).
   * - `anonymous: true` : pas de user de contexte (création d'un user).
   * - `load` : lit les objets à la demande que la commande modifie ou relie, et rend `{ objects, … }` ; la commande les
   *   trouve dans `tx.draft` et lit le reste du rendu dans `tx.loaded`. Relu à chaque nouvelle tentative.
   * `fn(tx)` renvoie le résultat ; `tx.unchanged = true` évite une écriture inutile.
   */
  async command(action, ctx, input, fn, { creation = false, anonymous = false, partition = undefined, load = null } = {}) {
    const key = creation ? input?.requestKey : undefined;
    const validKey = typeof key === 'string' && key.length >= 8 && key.length <= 200;
    const { requestKey: _rk, _fault: _f, ...payloadForFp } = input ?? {};
    const expectedFp = creation && validKey ? fingerprintOf({ command: action, userId: anonymous ? null : (ctx?.userId ?? null), payload: payloadForFp }) : null;
    try {
      // Une clé de demande est unique pour tout le site : son reçu se cherche dans la base, quelle que soit la partition.
      const stored = validKey ? await this.store.receipt(key) : null;
      return await this.store.mutate(
        (draft, loaded) => {
          const tx = transaction(draft, action, input);
          tx.loaded = loaded ?? {};
          tx.userId = anonymous ? null : this.requireUser(draft, ctx);
          let fingerprint;
          if (creation) {
            const key = input?.requestKey;
            if (typeof key !== 'string' || key.length < 8 || key.length > 200) {
              fail('VALIDATION', 'Une clé de demande stable (requestKey) est requise pour toute création.', { field: 'requestKey' });
            }
            tx.requestKey = key;
            const { requestKey, _fault, ...payload } = input;
            fingerprint = fingerprintOf({ command: action, userId: tx.userId, payload });
            const inDraft = draft.creationRequests[key];
            const existing = inDraft ?? stored;
            if (existing) {
              if (existing.command === action && existing.fingerprint === fingerprint) {
                return { unchanged: true, value: { ...existing.result, replayed: true }, refreshContext: !inDraft };
              }
              fail('IDEMPOTENCY_CONFLICT', 'Cette clé de demande a déjà servi pour un autre contenu.', { requestKey: key, command: existing.command });
            }
          }
          this.#writes.set(tx, new Map());
          const result = runSync(fn, tx);
          if (tx.unchanged) return { unchanged: true, value: { ...result, written: false } };
          if (creation) {
            // Les vieux reçus sont effacés par la base seule (`M_PROC_clean_cache`) : les effacer aussi d'ici, d'après une
            // copie en mémoire, viserait des lignes déjà parties et bloquerait toute création de ce compte.
            draft.creationRequests[key] = {
              requestKey: tx.requestKey,
              command: action,
              userId: result?.userId ?? tx.userId,
              fingerprint,
              status: 'completed',
              createdObjects: tx.created,
              result,
              completedAt: tx.now,
            };
          }
          draft.journal.push({
            at: tx.now,
            command: action,
            userId: result?.userId ?? tx.userId,
            requestKey: tx.requestKey ?? null,
            created: tx.created.map((c) => c.id),
            updated: [...new Set(tx.updated.map((u) => u.id))],
            outcome: 'committed',
          });
          if (draft.journal.length > JOURNAL_LIMIT) draft.journal.splice(0, draft.journal.length - JOURNAL_LIMIT);
          return {
            value: creation ? { ...result, replayed: false } : { ...result, written: true },
            audit: (objects) => this.#audit(tx, objects),
          };
        },
        { partition: partition !== undefined ? partition : (anonymous ? null : ctx?.userId ?? null), beforeCommit: this.#faultHook(input), load },
      );
    } catch (err) {
      // Concurrence sur une même clé d'idempotence (ex. double inscription simultanée) : si l'autre écrivain
      // vient de committer le reçu dans la base, rejouer proprement son résultat ou signaler le conflit d'empreinte.
      if (creation && validKey && err instanceof DomainError && err.code === 'PERSISTENCE_CONFLICT') {
        const after = await this.store.receipt(key);
        if (after) {
          if (after.command === action && after.fingerprint === expectedFp) {
            const targetPart = partition !== undefined ? partition : (anonymous ? null : ctx?.userId ?? null);
            if (targetPart) await this.store.refreshContext?.(targetPart);
            return { ...after.result, replayed: true };
          }
          fail('IDEMPOTENCY_CONFLICT', 'Cette clé de demande a déjà servi pour un autre contenu.', { requestKey: key, command: after.command });
        }
      }
      if (err instanceof DomainError) {
        err.action ??= action;
        this.recentErrors.unshift({ at: new Date().toISOString(), command: action, userId: ctx?.userId ?? null, code: err.code, message: err.message });
        this.recentErrors.length = Math.min(this.recentErrors.length, 100);
      }
      throw err;
    }
  }

  /**
   * Levier unifié de mutation d'objet (M3 / M_EXT_L_mutate) :
   * orchestre dans une seule transaction atomique résolution cible (`id` ou `target`), validation micro-DSL,
   * gardes `M_EXT_G_*`, `create`/`update`/`upsert` (+ `expectedRevision` + transitions `M_transitions`), et hooks `M_EXT_H_*`.
   *
   * @param {string} action
   * @param {{ userId?: string | null }} ctx
   * @param {Record<string, any>} input
   * @param {{
   *   kind: string,
   *   mode?: 'create' | 'update' | 'upsert',
   *   id?: string | null,
   *   target?: ((tx: any) => any) | null,
   *   schema?: Record<string, any> | null,
   *   expectedRevision?: number | boolean | ((input: Record<string, any>) => number),
   *   fields: Record<string, any> | false | ((tx: any, obj: any) => Record<string, any> | false),
   *   avant?: ((tx: any, payload: Record<string, any>, obj: any) => void) | null,
   *   apres?: ((tx: any, obj: any, avantObj: any) => any) | null,
   *   options?: { creation?: boolean, anonymous?: boolean, keepRevision?: boolean, userId?: string | null },
   * }} spec
   */
  M_EXT_L_mutate(action, ctx, input, {
    kind,
    mode = 'update',
    id = null,
    target = null,
    schema = null,
    expectedRevision,
    fields,
    avant = null,
    apres = null,
    options = {},
  }) {
    const def = this.registry.kind(kind);
    const schemaCible = schema ?? this.registry.m_schemas()[def.collection] ?? null;
    const commandOpts = { creation: mode === 'create', ...options };
    return this.command(action, ctx, input, (tx) => {
      let courant = null;
      if (mode === 'upsert') {
        courant = target ? target(tx) : (id ? this.owned(tx.draft, kind, id, tx.userId) : null);
      } else if (mode !== 'create') {
        courant = target ? target(tx) : this.owned(tx.draft, kind, id ?? input?.id, tx.userId);
        if (!courant) fail('NOT_FOUND', `${def.label} introuvable.`, { kind, id: id ?? input?.id ?? null });
      }
      const isCreate = !courant;
      const effectiveMode = isCreate ? 'create' : 'update';
      if (courant && expectedRevision !== undefined && expectedRevision !== false) {
        const rev = expectedRevision === true
          ? expectedRevisionOf(input)
          : (typeof expectedRevision === 'function' ? expectedRevision(input) : expectedRevision);
        this.checkRevision(courant, rev);
      }
      const donnees = typeof fields === 'function' ? fields(tx, courant) : fields;
      if (donnees === false) {
        tx.unchanged = true;
        return {};
      }
      if (schemaCible) {
        const erreurs = m_validateBySchema(schemaCible, donnees, { partiel: !isCreate });
        if (erreurs.length) fail('VALIDATION', erreurs[0].message, { field: erreurs[0].field, errors: erreurs });
      }
      const avantSnapshot = courant ? structuredClone(courant) : null;
      for (const garde of this.registry.m_guards(kind, effectiveMode)) garde(tx, donnees, courant, this.#socle);
      if (avant) avant(tx, donnees, courant);
      const ecrit = isCreate
        ? this.create(tx, kind, donnees, options.userId !== undefined ? { userId: options.userId } : {})
        : this.update(tx, courant, donnees, { keepRevision: Boolean(options.keepRevision) });
      for (const hook of this.registry.m_hooks(kind, effectiveMode)) hook(tx, ecrit, avantSnapshot, this.#socle);
      const retour = apres ? apres(tx, ecrit, avantSnapshot) : undefined;
      return retour !== undefined ? retour : { id: ecrit.id, revision: ecrit.revision, [kind]: ecrit };
    }, commandOpts);
  }

  #faultHook(input) {
    const fault = input?._fault;
    if (!fault) return undefined;
    if (!this.faultInjection) fail('VALIDATION', "L'injection d'interruption n'est pas activée.");
    return () => {
      throw new DomainError('INJECTED_INTERRUPTION', `Interruption injectée (${fault}) avant l'enregistrement.`, { fault });
    };
  }
}

export const M_ObjectManager = ObjectManager;
