// P5 · Données gérées — couche de GESTION, données PARTITIONNÉES PAR USER.
//
// Chaque user est une partition (ses objets, son journal, sa révision) ; la partition système porte les paramètres
// et valeurs simples du socle. Chaque tentative de commande s'exécute dans une unité de travail SQL unique (UniteSql,
// REPEATABLE READ) : les aperçus intermédiaires de brouillon utilisent un SAVEPOINT rjs_apercu, et la relecture avant
// COMMIT est sélective (planRelecture) sur les seuls lots dépendant des tables effectivement écrites.
import { AsyncLocalStorage } from 'node:async_hooks';
import { DomainError, fail } from '../m_errors.mjs';
import { logEvent } from '../m_services/m_journal_log.mjs';
import { compareJournalEntries } from './m_sgbd.mjs';
import { buildCatalog, SYSTEM_COLLECTIONS } from './m_schemas.mjs';
import { attacherLots, lotsPrets, prepareScreens, reprendreLots, screenData } from '../m_readings/m_screen_data.mjs';
import { today } from '../m_clock.mjs';
import { m_isCivilDate } from '../../shared/m_time.mjs';
import { SgbdEngine } from './m_sgbd.mjs';
import { JOURNAL_WINDOW, SYSTEM_PARTITION } from './m_table_names.mjs';
import { planRelecture } from '../m_readings/m_reread.mjs';
import { applyChanges, composeView, computeChanges, executerPasses } from './m_changes.mjs';
import { withOnDemand } from './m_on_demand.mjs';
import { baseOf, changedObjects, deepFreeze, draftOf, filterCollection, readableDraft, touchedIn } from './m_draft.mjs';

export { baseOf, deepFreeze, draftOf, filterCollection, readableDraft, touchedIn };

// ---------- Identifiants rejoués entre passes de brouillon (absorbé de rejeu-ids.mjs) ----------

let m_replayInProgress = null;

/** Un nouvel identifiant de la nature `nature` : rejoué si une passe précédente l'a tiré, sinon `fabriquer()`. */
export function identifiant(nature, fabriquer) {
  if (!m_replayInProgress) return fabriquer();
  const file = m_replayInProgress.rejoue?.get(nature);
  const id = file?.length ? file.shift() : fabriquer();
  if (m_replayInProgress.notes) {
    if (!m_replayInProgress.notes.has(nature)) m_replayInProgress.notes.set(nature, []);
    m_replayInProgress.notes.get(nature).push(id);
  }
  return id;
}

/** Exécute `fn` en notant les identifiants tirés (`notes`) ou en rejouant ceux d'une passe précédente (`rejoue`). */
export function avecIdentifiants({ notes = null, rejoue = null }, fn) {
  const precedent = m_replayInProgress;
  m_replayInProgress = { notes, rejoue: rejoue && new Map([...rejoue].map(([nature, ids]) => [nature, [...ids]])) };
  try {
    return fn();
  } finally {
    m_replayInProgress = precedent;
  }
}

export const STORE_SCHEMA = 'socle-store/0.6';
/** Schémas antérieurs acceptés : ils sont migrés explicitement par les migrations déclarées des modules. */
export const LEGACY_SCHEMAS = ['j1-store/0.2', 'socle-store/0.3', 'socle-store/0.4', 'socle-store/0.5'];
/**
 * Partitions gardées en mémoire au plus (les moins récemment utilisées quittent le cache). Un profil et ses lots pèsent
 * 2,5 à 4 Mo (85 à 800 mouvements) : 64 profils tiennent dans 256 Mo. Un profil sorti se relit en 100 à 250 ms.
 */
export const DEFAULT_PARTITION_CACHE = 64;
const MAX_ATTEMPTS = 12;
const backoff = (attempt) => new Promise((r) => setTimeout(r, Math.random() * Math.min(200, 5 * 2 ** attempt)));
const DATA_CONTEXT = new AsyncLocalStorage();

export function emptyState(collections) {
  const state = { schemaVersion: STORE_SCHEMA, revision: 0, updatedAt: null, journal: [], migrations: [], m_snapshots: {} };
  for (const c of [...collections, ...SYSTEM_COLLECTIONS]) state[c] = {};
  return state;
}

export class DataManager {
  #fullDepth = 0;
  /** Partitions lues par une requête en cours (nombre de requêtes) : elles restent en mémoire jusqu'à sa fin. */
  #enUsage = new Map();
  /** Ce qui se relit quand la partition commune change de révision, et la dernière révision suivie. */
  #relireLeSite = /** @type {null | (() => Promise<void>)} */ (null);
  #revisionDuSite = /** @type {number | null | undefined} */ (undefined);
  /** Compteurs OBS-03 des relectures de lots (exposés à Prometheus sans modifier le contrat JSON de `metrics()`). */
  #relectures = { cible: 0, complet: 0 };

  /** `url` : adresse de la base PostgreSQL (par défaut `SOCLE_PG_URL`) ; `schema` : schéma cible optionnel (multi-moteur). */
  /** @param {{url?:string, schema?:string|null, registry?:import("../m_registry.mjs").Registry, cacheSize?:number}} [options] */
  constructor({ url, schema = null, registry, cacheSize } = {}) {
    this.catalog = buildCatalog(registry);
    this.collections = this.catalog.collections;
    this.registry = registry;
    this.onDemand = new Set(registry?.onDemandCollections?.() ?? []);
    this.engine = new SgbdEngine({ url, schema, onDemand: [...this.onDemand] });
    this.cacheSize = Math.max(1, Number(cacheSize ?? (Number(process.env.SOCLE_PARTITION_CACHE) || DEFAULT_PARTITION_CACHE)));
    this.closed = false;
    this.parts = new Map();
    this.keys = null;
    this.full = null;
    this.queues = new Map();
    this.barrier = Promise.resolve();
    this.stats = {
      loads: 0, commits: 0, retries: 0, evictions: 0, apercus: 0,
      relecturesBrouillon: 0, lotsRelusBrouillon: 0, relecturesSelectives: 0, lotsEpargnes: 0,
    };
    /** Lots à préparer en base pour une adresse d'API (posé par le socle d'après les lectures nommées). */
    this.lotsDe = /** @type {null | ((path: string | true) => string[] | null)} */ (null);
    /** Lignes réservées et lectures qui les voient (posé par le socle) : une écriture ne relit que ce qu'elle change. */
    this.reserves = /** @type {any} */ (null);
  }

  // ---------- ouverture ----------

  async load() {
    await this.engine.open();
    try {
      let meta = await this.engine.meta();
      if (meta.empty) {
        try {
          await this.engine.commit([{ key: SYSTEM_PARTITION, expected: null, revision: 0, updatedAt: null, scalars: [['schemaVersion', STORE_SCHEMA], ['migrations', []]] }], this.catalog);
        } catch (err) {
          if (!(err instanceof DomainError && err.code === 'PERSISTENCE_CONFLICT')) throw err;
          meta = await this.engine.meta();
          if (meta.schemaVersion !== STORE_SCHEMA && !LEGACY_SCHEMAS.includes(meta.schemaVersion)) {
            throw new Error(`Schéma de persistance inattendu : ${meta.schemaVersion}`);
          }
        }
      } else if (meta.schemaVersion !== STORE_SCHEMA && !LEGACY_SCHEMAS.includes(meta.schemaVersion)) {
        throw new Error(`Schéma de persistance inattendu : ${meta.schemaVersion}`);
      }
      await this.engine.ensureTables?.([...new Set([...SYSTEM_COLLECTIONS, ...this.collections])]);
      this.#store(await this.engine.readPartition(SYSTEM_PARTITION));
    } catch (err) {
      await this.close();
      throw err;
    }
    return this;
  }

  get legacySchema() {
    const version = this.parts.get(SYSTEM_PARTITION)?.scalars.schemaVersion ?? STORE_SCHEMA;
    return version !== STORE_SCHEMA ? version : null;
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    await Promise.all([this.barrier, ...this.queues.values()]).catch(() => {});
    await this.engine.close();
  }

  // ---------- partitions en mémoire ----------

  #store(data) {
    const collections = {};
    for (const c of [...SYSTEM_COLLECTIONS, ...this.collections, ...Object.keys(data.collections ?? {})]) {
      collections[c] ??= deepFreeze(data.collections?.[c] ?? {});
    }
    const part = {
      key: data.key, revision: data.revision ?? null, updatedAt: data.updatedAt ?? null,
      scalars: deepFreeze(data.scalars ?? {}), collections, snapshots: deepFreeze(data.snapshots ?? {}),
      journal: deepFreeze(data.journal ?? []), view: null, viewSys: null,
    };
    this.parts.delete(data.key);
    this.parts.set(data.key, part);
    this.stats.loads += 1;
    this.#evict();
    return part;
  }

  get fullMode() { return this.#fullDepth > 0; }

  #evict() {
    if (this.#fullDepth > 0) return;
    for (const key of this.parts.keys()) {
      if (this.parts.size <= this.cacheSize) return;
      if (key === SYSTEM_PARTITION || this.queues.has(key) || this.#enUsage.has(key)) continue;
      this.parts.delete(key);
      // La vue complète retiendrait en mémoire les objets de la partition sortie.
      this.full = null;
      this.stats.evictions += 1;
    }
  }

  /** Exécute `fn` sans que la partition puisse quitter le cache entre sa lecture en base et la fin de la requête. */
  async #enGardant(key, fn) {
    this.#enUsage.set(key, (this.#enUsage.get(key) ?? 0) + 1);
    try {
      return await fn();
    } finally {
      const reste = this.#enUsage.get(key) - 1;
      if (reste) this.#enUsage.set(key, reste);
      else this.#enUsage.delete(key);
      this.#evict();
    }
  }

  #part(key) {
    const part = this.parts.get(key);
    if (part) {
      if (key !== SYSTEM_PARTITION) { this.parts.delete(key); this.parts.set(key, part); }
      return part;
    }
    fail('PARTITION_NOT_LOADED', `Partition ${key || 'système'} non chargée : la lecture passe par une requête (within).`, { partition: key });
  }

  /** `relire` : appelé maintenant, puis avant toute lecture qui suit un changement de la partition commune. */
  async suivreLeSite(relire) {
    this.#relireLeSite = relire;
    this.#revisionDuSite = undefined;
    await this.#suivre();
  }

  async #suivre() {
    const revision = this.parts.get(SYSTEM_PARTITION)?.revision ?? null;
    if (!this.#relireLeSite || revision === this.#revisionDuSite) return;
    await this.#relireLeSite();
    this.#revisionDuSite = revision;
  }

  async #refresh(keys) {
    const revisions = await this.engine.revisions(keys);
    for (const key of keys) {
      const stored = revisions.get(key);
      const cached = this.parts.get(key);
      if (cached && (cached.revision ?? null) === (stored?.revision ?? null)) continue;
      if (!cached && !stored) continue;
      this.#storeIfNewer(await this.engine.readPartition(key));
    }
    await this.#suivre();
  }

  #storeIfNewer(data) {
    const cached = this.parts.get(data.key);
    if (cached && (cached.revision ?? -1) > (data.revision ?? -1)) return cached;
    return this.#store(data);
  }

  async #refreshAll() {
    const revisions = await this.engine.allRevisions();
    this.keys = new Set([...revisions.keys()].filter((k) => k !== SYSTEM_PARTITION));
    for (const [key, stored] of revisions) {
      const cached = this.parts.get(key);
      if (cached && cached.revision === stored.revision) continue;
      this.#storeIfNewer(await this.engine.readPartition(key));
    }
    await this.#suivre();
    if (this.engine.readScreens) {
      for (const key of this.keys) {
        const part = this.parts.get(key);
        if (part) await prepareScreens(this.engine, this.viewOf(key), key, part.revision, null);
      }
    }
  }

  // ---------- vues ----------

  viewOf(userId) {
    const sys = this.#part(SYSTEM_PARTITION);
    if (!userId) {
      if (sys.view && sys.viewSys === sys.revision) return sys.view;
      sys.view = composeView(sys, [], sys.journal, STORE_SCHEMA);
      sys.viewSys = sys.revision;
      return sys.view;
    }
    const part = this.#part(userId);
    if (part.view && part.viewSys === sys.revision) return part.view;
    const precedente = part.view;
    part.view = composeView(sys, [part], part.journal, STORE_SCHEMA);
    if (precedente) reprendreLots(precedente, part.view, { perimes: precedente.parameters !== part.view.parameters });
    part.viewSys = sys.revision;
    return part.view;
  }

  fullView() {
    this.#fullDepth += 1;
    try {
      if (!this.keys) fail('PARTITION_NOT_LOADED', 'Vue complète non chargée : la lecture passe par une requête (within).');
      const sys = this.#part(SYSTEM_PARTITION);
      const parts = [...this.keys].map((k) => this.#part(k));
      const stamp = [sys, ...parts].map((p) => `${p.key}:${p.revision}`).join('|');
      if (this.full?.stamp === stamp) { this.#reunirLots(this.full.view); return this.full.view; }
      const journal = [sys, ...parts].flatMap((p) => p.journal);
      journal.sort(compareJournalEntries);
      const view = composeView(sys, parts, Object.freeze(journal.slice(-JOURNAL_WINDOW)), STORE_SCHEMA);
      this.full = { stamp, view };
      this.#reunirLots(view);
      return view;
    } finally {
      this.#fullDepth -= 1;
    }
  }

  #reunirLots(view) {
    if (!this.engine.readScreens) return;
    const jour = today();
    const parUser = [...this.keys].map((k) => screenData(this.viewOf(k))).filter((lots) => lots && lots.day === jour);
    if (!parUser.length) return;
    const reunis = {};
    for (const nom of this.engine.screenNames) {
      const presents = parUser.filter((lots) => lots[nom]);
      if (!presents.length) continue;
      const lignes = new Map();
      for (const lots of presents) for (const [cle, ligne] of lots[nom]) lignes.set(cle, ligne);
      reunis[nom] = lignes;
    }
    if (Object.keys(reunis).length) attacherLots(view, jour, reunis);
  }

  /** @param {string[] | null} [lots] */
  #emptyPartitionView(lots = null) {
    const view = composeView(this.#part(SYSTEM_PARTITION), [], [], STORE_SCHEMA);
    if (this.engine.readScreens) {
      const names = lots ?? this.engine.screenNames;
      if (names?.length) {
        attacherLots(view, today(), Object.fromEntries(names.map((n) => [n, new Map()])));
      }
    }
    return view;
  }

  stateOf(ctx) {
    const userId = ctx?.userId || null;
    const current = DATA_CONTEXT.getStore();
    if (current && (current.userId || null) !== userId) {
      fail('AMBIENT_STATE', 'Le contexte lu n’est pas celui de la requête en cours.', { requestUserId: current.userId || null, userId });
    }
    if (userId) {
      if (current?.vue) return current.vue;
      if (!this.parts.has(userId) && current?.empty) return this.#emptyPartitionView();
      return this.viewOf(userId);
    }
    if (current?.systemOnly) return this.viewOf(null);
    return this.fullView();
  }

  get state() {
    if (DATA_CONTEXT.getStore()) fail('AMBIENT_STATE', 'Pendant une requête, l’état se lit avec son contexte (stateOf(ctx)).');
    return this.fullView();
  }

  revisionOf(userId) { return userId ? this.viewOf(userId).revision : this.fullView().revision; }
  inContext() { return DATA_CONTEXT.getStore() !== undefined; }

  /**
   * La vue d'un profil avec les lots demandés, lus pour la même révision. Une écriture faite ailleurs entre les deux
   * lectures rend la vue dépassée : elle est relue. Rend `null` pour un profil sans partition.
   */
  async #vuePrete(userId, lots, { skipRefresh }) {
    for (let attempt = 1; ; attempt += 1) {
      if (attempt > 1 || !skipRefresh || !this.parts.has(SYSTEM_PARTITION) || !this.parts.has(userId)) {
        await this.#refresh([SYSTEM_PARTITION, userId]);
      }
      if (!this.parts.has(userId)) return null;
      if (!this.engine.readScreens || !this.lotsDe) return this.viewOf(userId);
      const revision = this.#part(userId).revision;
      const vue = this.viewOf(userId);
      await prepareScreens(this.engine, vue, userId, revision, lots);
      if (revision == null || lotsPrets(this.engine, vue, lots)) return vue;
      if (attempt >= MAX_ATTEMPTS) fail('PERSISTENCE_CONFLICT', 'Les données de ce profil changent sans arrêt : lecture à refaire.', { partition: userId });
      this.stats.retries += 1;
      await backoff(attempt);
    }
  }

  async #withinUser(userId, fn, { skipRefresh, screens, lotsApres = null, lotsAvant = null }) {
    const initialLots = screens
      ? (this.lotsDe?.(screens) ?? null)
      : (Array.isArray(lotsAvant) ? lotsAvant : (Array.isArray(lotsApres) ? lotsApres : null));
    const vue = await this.#vuePrete(userId, initialLots, { skipRefresh });
    // Chaque requête garde la vue préparée avec ses lots initiaux jusqu'à une écriture effective dans `mutate()` :
    // une écriture concurrente (ex. `LOTS_SANS_RELECTURE`) ne peut donc jamais retirer les lots sous les pieds d'un aperçu ou d'une lecture.
    // Si la partition n'existe pas encore dans ce moteur (ex. premier accès SSO sur un moteur secondaire),
    // le contexte marque `empty: true` pour exposer une vue vide propre sans échec PARTITION_NOT_LOADED.
    const empty = !this.parts.has(userId);
    const contexte = {
      userId,
      ecran: Boolean(screens),
      vue: vue ?? this.#emptyPartitionView(initialLots),
      empty,
      fresh: !empty,
      lotsApres: Array.isArray(lotsApres) ? lotsApres : null,
      lotsAvant: Array.isArray(lotsAvant) ? lotsAvant : null,
    };
    const modeStrict = process.env.SOCLE_LOTS_STRICT === '1'
      || (process.env.SOCLE_LOTS_STRICT !== '0'
        && (Boolean(process.env.NODE_TEST_CONTEXT) || process.argv.some((a) => a.endsWith('.test.mjs'))));
    const rattrapes = new Set();
    while (true) {
      try {
        return await DATA_CONTEXT.run(contexte, fn);
      } catch (err) {
        const lot = err instanceof DomainError && err.code === 'LOTS_ABSENTS' ? /** @type {{ lecture?: string }} */ (err.details)?.lecture : null;
        if (modeStrict || !lot || !screens || !this.engine.readScreens || !this.parts.has(userId) || rattrapes.has(lot) || rattrapes.size >= 4) {
          throw err;
        }
        rattrapes.add(lot);
        logEvent('warn', 'lectures.lot_manquant_rattrape', { screen: screens, lecture: lot, userId });
        contexte.vue = await this.#vuePrete(userId, [...(this.lotsDe?.(screens) ?? []), ...rattrapes], { skipRefresh: true });
      }
    }
  }

  async within(userId, fn, { skipRefresh = false, screens = false, lotsApres = null, lotsAvant = null } = {}) {
    if (userId) return this.#enGardant(userId, () => this.#withinUser(userId, fn, { skipRefresh, screens, lotsApres, lotsAvant }));
    this.#fullDepth += 1;
    try {
      await this.#refreshAll();
      if (this.engine.readScreens && this.lotsDe && screens) {
        const requested = this.lotsDe(screens);
        if (requested?.length) {
          for (const k of this.keys) {
            if (this.parts.has(k)) await this.#vuePrete(k, requested, { skipRefresh: true });
          }
        }
      }
      return await DATA_CONTEXT.run({ userId: null }, fn);
    } finally {
      this.#fullDepth -= 1;
      this.#evict();
    }
  }

  /**
   * Une lecture nommée calculée à une autre date (`jour`), pour la révision en cours du profil. Le résultat n'est pas
   * attaché à la vue, dont les lots valent pour le jour présent.
   */
  async lotAu(userId, nom, jour) {
    if (!m_isCivilDate(jour)) fail('VALIDATION', 'La date de lecture doit être une date civile AAAA-MM-JJ.', { field: 'jour' });
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      await this.#refresh([SYSTEM_PARTITION, userId]);
      const revision = this.parts.has(userId) ? this.#part(userId).revision : null;
      if (revision == null) return new Map();
      const lots = await this.engine.readScreens(userId, revision, jour, [nom]);
      if (lots) return lots[nom];
      this.stats.retries += 1;
      await backoff(attempt);
    }
    return fail('PERSISTENCE_CONFLICT', 'Les données de ce profil changent sans arrêt : lecture à refaire.', { partition: userId });
  }

  async withinSystem(fn) {
    await this.#refresh([SYSTEM_PARTITION]);
    return DATA_CONTEXT.run({ userId: null, systemOnly: true }, fn);
  }

  metrics() {
    return { loadedPartitions: this.parts.size, maxPartitions: this.cacheSize, fullMode: this.fullMode, stats: { ...this.stats } };
  }

  relectureMetrics() {
    return { relecturesCiblees: this.#relectures.cible, relecturesCompletes: this.#relectures.complet };
  }

  callReadOnlyFunction(fnName, params = []) {
    return this.engine.callReadOnlyFunction(fnName, params);
  }

  /** Tables présentes dans ces schémas (surveillance) ; `null` si le moteur ne sait pas les compter. */
  schemaTables(noms) { return this.engine?.schemaTables?.(noms) ?? Promise.resolve(null); }

  pgHealthStats() {
    return this.engine.pgHealthStats();
  }

  pgActivitySearch(reqId = '') {
    return this.engine.pgActivitySearch(reqId);
  }

  async directory() { return deepFreeze(await this.engine.directory()); }
  async allOf(collection) { return deepFreeze(await this.engine.findAll(collection)); }
  async findBy(collection, field, value, { unique = false } = {}) {
    const rows = await this.engine.findBy(collection, field, value);
    if (unique && rows.length > 1) throw new DomainError('UNIQUENESS_VIOLATION', 'Plusieurs objets correspondent à une clé unique.', { collection, field });
    return deepFreeze(rows);
  }

  /**
   * Objets d'une collection lue à la demande, tels que la base les a maintenant (voir `findOnDemand` du moteur).
   * @param {string} collection
   * @param {{ userId?: string, where?: Record<string, string>, fields?: string[] | null, limit?: number | null }} [options]
   */
  async fetchOnDemand(collection, options) {
    if (!this.onDemand.has(collection)) fail('VALIDATION', `La collection « ${collection} » n’est pas lue à la demande.`, { collection });
    return (await this.engine.findOnDemand(collection, options)).map(deepFreeze);
  }

  /** Tous les objets lus à la demande d'un user (`null` : tous les users), pour un relevé complet ou une remise à zéro. */
  async #allOnDemand(userId) {
    const rows = [];
    for (const collection of this.onDemand) rows.push(...await this.fetchOnDemand(collection, userId ? { userId } : {}));
    return rows;
  }

  #collectionOf = (object) => this.registry.kind(object.kind).collection;

  /** La vue `state`, complétée par les collections lues à la demande (inspection et exports de l'administration). */
  async completeView(state, userId) {
    if (!this.onDemand.size) return state;
    const view = withOnDemand(state, await this.#allOnDemand(userId), this.#collectionOf, 'complete');
    const lots = screenData(state);
    if (lots) attacherLots(view, lots.day, lots);
    return view;
  }

  async receipt(requestKey) { return (await this.engine.findObject('creationRequests', requestKey)) ?? null; }

  // ---------- écritures ----------

  #enqueue(key, run) {
    const previous = Promise.all([this.barrier, this.queues.get(key)]);
    const next = previous.then(run, run);
    const tail = next.catch(() => {});
    this.queues.set(key, tail);
    tail.then(() => { if (this.queues.get(key) === tail) this.queues.delete(key); });
    return next;
  }

  #enqueueAll(run) {
    const previous = Promise.all([this.barrier, ...this.queues.values()]);
    // Toutes les partitions restent en mémoire le temps de l'écriture.
    const complet = async () => {
      this.#fullDepth += 1;
      try {
        return await run();
      } finally {
        this.#fullDepth -= 1;
        this.#evict();
      }
    };
    const next = previous.then(complet, complet);
    this.barrier = next.catch(() => {});
    return next;
  }

  /**
   * `load` : lit les objets à la demande dont l'écriture a besoin et rend `{ objects, … }` ; `fn(brouillon, rendu)` les
   * trouve dans son brouillon. Relu à chaque tentative : si un autre écrivain passe entre cette lecture et
   * l'enregistrement, la révision de la partition a changé, l'écriture est refusée puis refaite sur des objets frais.
   * @param {Function} fn
   * @param {{partition?:string, beforeCommit?:Function, lotsApres?:string[] | null, lotsAvant?:string[] | null,
   *   load?: null | (() => Promise<{objects?: any[], [key: string]: any}>)}} [options]
   */
  mutate(fn, { partition, beforeCommit, lotsApres = null, lotsAvant = null, load = null } = {}) {
    const all = partition === undefined;
    const key = all ? null : partition || SYSTEM_PARTITION;
    const contexteAppel = DATA_CONTEXT.getStore();
    const cible = !all ? (Array.isArray(lotsApres) ? lotsApres : (contexteAppel?.lotsApres ?? null)) : null;
    const cibleAvant = !all
      ? (Array.isArray(lotsAvant) ? lotsAvant : (Array.isArray(contexteAppel?.lotsAvant) ? contexteAppel.lotsAvant : cible))
      : null;
    const run = async () => {
      if (this.closed) throw new DomainError('PERSISTENCE_UNAVAILABLE', 'Stockage fermé.');
      for (let attempt = 1; ; attempt += 1) {
        const dejaFrais = attempt === 1 && !all && key !== SYSTEM_PARTITION
          && contexteAppel?.fresh === true && contexteAppel.userId === key
          && this.parts.has(key) && this.parts.has(SYSTEM_PARTITION);
        if (dejaFrais) contexteAppel.fresh = false;
        if (all) await this.#refreshAll();
        else if (!dejaFrais) await this.#refresh(key === SYSTEM_PARTITION ? [SYSTEM_PARTITION] : [SYSTEM_PARTITION, key]);
        const base = all
          ? this.fullView()
          : (key === SYSTEM_PARTITION ? this.viewOf(null) : (this.parts.has(key) ? this.viewOf(key) : this.#emptyPartitionView()));
        if (!(await this.#lotsDeLaVue(key, base, cibleAvant))) {
          if (attempt >= MAX_ATTEMPTS) fail('PERSISTENCE_CONFLICT', 'Les données de ce profil changent sans arrêt : rien n’est écrit.', { partition: key });
          this.stats.retries += 1;
          await backoff(attempt);
          continue;
        }
        const jour = today();
        const revisionSysteme = this.parts.get(SYSTEM_PARTITION)?.revision ?? null;
        const loaded = load ? await load() : undefined;
        const depart = load ? withOnDemand(base, loaded?.objects ?? [], this.#collectionOf) : base;
        if (load && screenData(base)) attacherLots(depart, jour, screenData(base));
        const appliquer = load ? (draft) => fn(draft, loaded) : fn;
        let outcome;
        try {
          outcome = await this.engine.avecUniteSql(async (travail) => {
            const passe = await executerPasses({
              key, base: depart, fn: appliquer, all, jour, parts: this.parts, keys: this.keys, stats: this.stats,
              screenCount: this.engine.screenNames?.length ?? 0,
              apercuDe: (ch, j, n) => this.#apercuDe(ch, j, n, travail, revisionSysteme),
              lireBase: (j, n) => this.engine.lireLotsDansUnite(travail, key, j, n ?? this.engine.screenNames),
            });
            if (passe.result?.unchanged) {
              return { unchanged: true, value: passe.result.value, refreshContext: Boolean(passe.result.refreshContext) };
            }
            if (beforeCommit) beforeCommit(passe.draft);
            const changes = computeChanges(depart, passe.draft, all, this);
            const { result } = passe;
            result?.audit?.(changedObjects(changes));
            if (!changes.length) return { unchanged: true, value: result?.value };
            if (!all) await this.#guardForeign(changes, key);
            const plan = all ? null : planRelecture({
              changes, key, revision: this.parts.get(key)?.revision ?? null, jour, lots: screenData(depart), engine: this.engine, base: depart, reserves: this.reserves, cible,
            });
            const nomsCommit = plan ? plan.noms : (Array.isArray(cible) ? cible : null);
            let ecrit;
            try {
              ecrit = await this.engine.commit(changes, this.catalog, {
                lots: jour, noms: nomsCommit, travail, revisionSysteme,
              });
            } catch (err) {
              if (err instanceof DomainError) throw err;
              throw new DomainError('PERSISTENCE_UNAVAILABLE', "L'enregistrement n'a pas pu être confirmé.", { cause: String(err.message) });
            }
            return { unchanged: false, value: result?.value, changes, plan, ecrit };
          });
        } catch (err) {
          if (err instanceof DomainError && err.code === 'PERSISTENCE_CONFLICT' && attempt < MAX_ATTEMPTS) {
            this.stats.retries += 1;
            await backoff(attempt);
            continue;
          }
          throw err;
        }
        if (outcome.unchanged) {
          // Demande déjà traitée (rejeu, clics simultanés) : la suite relit l'état présent, pas la vue prise avant l'attente.
          // Si le reçu provient d'un autre réplica (absent du draft local), on rafraîchit d'abord la partition afin que
          // les relectures post-commande (`om.get`) voient bien l'objet fraîchement committé (évite `goal: null` en cross-replica).
          let vueCourante = base;
          if (outcome.refreshContext && !all && key && key !== SYSTEM_PARTITION) {
            await this.#refresh([SYSTEM_PARTITION, key]);
            vueCourante = this.parts.has(key) ? this.viewOf(key) : this.#emptyPartitionView();
          }
          // Si `lotsAvant` a sauté la pré-lecture avant la mutation (ou après rafraîchissement cross-replica), préparer
          // les lots attendus après commande (`cible`) sur `vueCourante` avant de rendre la main (évite `LOTS_ABSENTS`).
          const doitPreparerApres = Array.isArray(cible) ? cible.length > 0 : Array.isArray(cibleAvant);
          if (!all && key && key !== SYSTEM_PARTITION && doitPreparerApres && this.parts.has(key)) {
            vueCourante = await this.#assurerLotsVue(key, vueCourante, cible);
          }
          const appel = DATA_CONTEXT.getStore();
          if (!all && appel && !appel.ecran && appel.userId === key && this.parts.has(key)) {
            appel.vue = vueCourante;
            appel.empty = false;
          }
          return outcome.value;
        }
        // Une lecture d'écran qui écrit elle-même relit l'état qu'elle vient d'écrire.
        const contexte = DATA_CONTEXT.getStore();
        if (contexte?.vue) contexte.vue = null;
        this.stats.commits += 1;
        if (outcome.plan) {
          this.stats.relecturesSelectives += 1;
          this.#relectures.cible += 1;
          const nbTotal = this.engine.screenNames?.length ?? 0;
          this.stats.lotsEpargnes += Array.isArray(cible)
            ? Math.max(0, nbTotal - outcome.plan.noms.length)
            : Object.keys(outcome.plan.conserves).length;
        } else if (outcome.ecrit?.lots?.size) {
          if (Array.isArray(cible)) this.#relectures.cible += 1;
          else this.#relectures.complet += 1;
        }
        applyChanges(outcome.changes, { parts: this.parts, keys: this.keys, store: (d) => this.#store(d), onDemand: this.onDemand });
        for (const [userId, lots] of outcome.ecrit?.lots ?? []) {
          if (!this.parts.has(userId)) continue;
          const fusion = outcome.plan && userId === key ? { ...outcome.plan.conserves, ...lots } : lots;
          attacherLots(this.viewOf(userId), jour, fusion);
        }
        // Épingle la vue fraîchement écrite (avec ses `lotsApres`) sur le contexte de la requête afin que
        // les lectures post-écriture (ex. `withCapAlerts`, `revision()`) restent cohérentes même sous concurrence.
        if (contexte) {
          if (!all && contexte.userId && contexte.userId === key && this.parts.has(key)) {
            contexte.vue = this.viewOf(key);
            contexte.empty = false;
          } else {
            contexte.vue = null;
          }
        }
        return outcome.value;
      }
    };
    return all ? this.#enqueueAll(run) : this.#enqueue(key, run);
  }

  /**
   * Resynchronise la partition d'une requête et ré-épingle sa vue en contexte (ex. rejeu d'idempotence après
   * `PERSISTENCE_CONFLICT` inter-réplicas, afin qu'un `om.get` post-commande ne lise jamais une vue périmée).
   */
  async refreshContext(partition) {
    if (!partition || partition === SYSTEM_PARTITION || this.closed) return;
    await this.#enqueue(partition, async () => {
      if (this.closed) return;
      await this.#refresh([SYSTEM_PARTITION, partition]);
      const appel = DATA_CONTEXT.getStore();
      if (appel && !appel.ecran && appel.userId === partition && this.parts.has(partition)) {
        let vue = this.viewOf(partition);
        if (Array.isArray(appel.lotsApres) && appel.lotsApres.length > 0) {
          vue = await this.#assurerLotsVue(partition, vue, appel.lotsApres);
        }
        appel.vue = vue;
        appel.empty = false;
      }
    });
  }

  /** Garantit que `cible` est préparé sur la vue courante de `key` (rafraîchit et réessaie si la révision avance). */
  async #assurerLotsVue(key, vue, cible) {
    let courante = vue;
    if (await this.#lotsDeLaVue(key, courante, cible)) return courante;
    for (let attempt = 1; ; attempt += 1) {
      await this.#refresh([SYSTEM_PARTITION, key]);
      if (!this.parts.has(key)) return this.#emptyPartitionView(cible);
      courante = this.viewOf(key);
      if (await this.#lotsDeLaVue(key, courante, cible)) return courante;
      if (attempt >= MAX_ATTEMPTS) fail('PERSISTENCE_CONFLICT', 'Les données de ce profil changent sans arrêt : lecture à refaire.', { partition: key });
      this.stats.retries += 1;
      await backoff(attempt);
    }
  }

  /** Prépare les lots de la vue d'une commande (`cible` restreint la préparation aux lots déclarés par la route). */
  async #lotsDeLaVue(key, base, cible = null) {
    if (!key || key === SYSTEM_PARTITION || !this.engine.readScreens || !this.parts.has(key)) return true;
    const { revision } = this.#part(key);
    await prepareScreens(this.engine, base, key, revision, cible);
    return revision == null || lotsPrets(this.engine, base, cible);
  }

  async #apercuDe(changes, jour, noms = null, travail = null, revisionSysteme = null) {
    this.stats.apercus += 1;
    try {
      return await this.engine.commit(changes, this.catalog, { lots: jour, apercu: true, noms, travail, revisionSysteme });
    } catch (err) {
      if (err instanceof DomainError) throw err;
      throw new DomainError('PERSISTENCE_UNAVAILABLE', "L'aperçu n'a pas pu être calculé par la base.", { cause: String(err.message) });
    }
  }

  apercu(userId, fn, { noms = null } = {}) {
    const key = userId || SYSTEM_PARTITION;
    const executer = () => this.#enqueue(key, async () => {
      for (let attempt = 1; ; attempt += 1) {
        await this.#refresh(userId ? [SYSTEM_PARTITION, userId] : [SYSTEM_PARTITION]);
        const base = !userId
          ? this.viewOf(null)
          : (this.parts.has(userId) ? this.viewOf(userId) : this.#emptyPartitionView(noms));
        if (!(await this.#lotsDeLaVue(key, base, noms))) {
          if (attempt >= MAX_ATTEMPTS) fail('PERSISTENCE_CONFLICT', 'Les données de ce profil changent sans arrêt : rien n’est écrit.', { partition: key });
          this.stats.retries += 1;
          await backoff(attempt);
          continue;
        }
        const jour = today();
        const revisionSysteme = this.parts.get(SYSTEM_PARTITION)?.revision ?? null;
        try {
          return await this.engine.avecUniteSql(async (travail) => {
            const passe = await executerPasses({
              key, base, fn, all: false, jour, parts: this.parts, keys: this.keys, stats: this.stats,
              screenCount: this.engine.screenNames?.length ?? 0,
              apercuDe: (ch, j, n) => this.#apercuDe(ch, j, n, travail, revisionSysteme),
              lireBase: (j, n) => this.engine.lireLotsDansUnite(travail, key, j, n ?? noms ?? this.engine.screenNames),
            });
            const changes = computeChanges(base, passe.draft, false, this);
            const draft = readableDraft(passe.draft);
            if (!changes.length) {
              attacherLots(draft, jour, screenData(base));
              return { base, draft, result: passe.result };
            }
            const { lots } = await this.#apercuDe(changes, jour, noms, travail, revisionSysteme);
            attacherLots(draft, jour, lots.get(key) ?? screenData(base));
            return { base, draft, result: passe.result };
          });
        } catch (err) {
          if (err instanceof DomainError && err.code === 'PERSISTENCE_CONFLICT' && attempt < MAX_ATTEMPTS) {
            this.stats.retries += 1;
            await backoff(attempt);
            continue;
          }
          throw err;
        }
      }
    });
    return userId ? this.#enGardant(key, executer) : executer();
  }

  /** Écriture de remise à zéro : elle efface aussi les collections lues à la demande, que les vues ne portent pas. */
  resetAll(fn) { return this.mutate(fn, { load: async () => ({ objects: await this.#allOnDemand(null) }) }); }

  async #guardForeign(changes, own) {
    const foreign = changes.filter((c) => c.key !== own && c.key !== SYSTEM_PARTITION);
    if (!foreign.length) return;
    const revisions = await this.engine.revisions(foreign.map((c) => c.key));
    for (const c of foreign) {
      if (this.parts.get(c.key)?.revision != null || revisions.get(c.key)) {
        fail('WRITE_OUTSIDE_PARTITION', `Écriture refusée : la partition d'un autre user (${c.key}) ne s'écrit que par ses propres commandes.`, { principle: 'P5', partition: c.key, own });
      }
      c.expected = null;
      c.revision = 1;
    }
  }

  async describe() {
    const counts = await this.engine.counts();
    const sys = this.parts.get(SYSTEM_PARTITION);
    return {
      principle: 'P5',
      schemaVersion: sys?.scalars.schemaVersion ?? null,
      engine: this.engine.describe(),
      partitions: { cached: this.parts.size, cacheSize: this.cacheSize, ...this.stats },
      spaces: this.catalog.spaces,
      schemas: this.catalog.schemas.map((schema) => ({
        name: schema.name, category: schema.category, module: schema.module, label: schema.label, space: schema.space,
        collections: [...schema.collections, ...schema.lists].map((name) => ({ name, objects: counts[name] ?? 0 })),
      })),
    };
  }
}
