// P5 · Données gérées — couche de GESTION, données PARTITIONNÉES PAR USER.
//
// Le parti pris du noyau pour la montée en charge : chaque user est une partition (ses objets, son journal, sa
// révision) ; la partition système porte les paramètres et les valeurs simples du socle. Une requête ne charge que la
// partition de son user (et la partition système), gardée en cache tant que sa révision n'a pas changé ; les
// partitions les moins utilisées quittent la mémoire. Les écritures de deux users différents se font en parallèle ;
// sur une même partition, elles sont en série, et une écriture concurrente venue d'une autre instance (même base) est
// détectée par la révision, relue puis rejouée, sans jamais rien écraser.
//
// Les modules lisent « l'état » de leur contexte (`socle.stateOf(ctx)`, `scope.store.stateOf(ctx)`), qui est la vue de la
// partition du user de la requête en cours (contexte asynchrone posé par `within`). Hors requête (scripts, tests,
// administration), l'état est la vue complète, réunion de toutes les partitions.
import { AsyncLocalStorage } from 'node:async_hooks';
import { DomainError, fail } from '../errors.mjs';
import { compareJournalEntries } from './journal.mjs';
import { buildCatalog, SYSTEM_COLLECTIONS } from './schemas.mjs';
import { attacherLots, enregistrerBrouillon, prepareScreens, reprendreLots, screenData } from './screen-data.mjs';
import { today } from '../clock.mjs';
import { SgbdEngine } from './engines/sgbd.mjs';
import { JOURNAL_WINDOW, partitionOf, SYSTEM_PARTITION } from './engines/tables.mjs';

export const STORE_SCHEMA = 'socle-store/0.6';
/** Schémas antérieurs acceptés : ils sont migrés explicitement par les migrations déclarées des modules. */
export const LEGACY_SCHEMAS = ['j1-store/0.2', 'socle-store/0.3', 'socle-store/0.4', 'socle-store/0.5'];

/** Partitions gardées en mémoire au plus (les moins récemment utilisées quittent le cache). */
export const DEFAULT_PARTITION_CACHE = Number(process.env.SOCLE_PARTITION_CACHE) || 2000;
/** Écritures rejouées au plus sur une partition modifiée entre-temps par une autre instance. */
const MAX_ATTEMPTS = 12;
/** Attente avant de rejouer : croissante et tirée au hasard, pour que deux instances en conflit ne se recroisent pas. */
const backoff = (attempt) => new Promise((r) => setTimeout(r, Math.random() * Math.min(200, 5 * 2 ** attempt)));
/** Valeurs simples propres à chaque vue (calculées depuis les révisions des partitions). */
const VIEW_SCALARS = new Set(['revision', 'updatedAt', 'journal']);

/** Contexte de données de la requête en cours : `{ userId }` (vue de sa partition) ou `{ userId: null }` (vue complète). */
const DATA_CONTEXT = new AsyncLocalStorage();

export function emptyState(collections) {
  const state = { schemaVersion: STORE_SCHEMA, revision: 0, updatedAt: null, journal: [], migrations: [] };
  for (const c of [...collections, ...SYSTEM_COLLECTIONS]) state[c] = {};
  return state;
}

import {
  baseOf, brouillonModifie, changedObjects, deepFreeze, draftOf, filterCollection, isCollection, lazyDraft, LOGS, own, readableDraft, settle, touchedIn,
} from './lazy-draft.mjs';
import { avecIdentifiants } from './rejeu-ids.mjs';
export { baseOf, deepFreeze, draftOf, filterCollection, readableDraft, touchedIn };

const EMPTY = Object.freeze({});
/** Une collection a-t-elle au moins un objet ? (sans construire la liste de ses clés) */
const hasObjects = (o) => { for (const _ in o) return true; return false; };
const sameJson = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * Lecture nommée faite sur un brouillon déjà modifié, à un point de la commande où la base n'a pas encore calculé les
 * lots : la passe s'arrête, la base les calcule pour l'état du brouillon à ce point (écriture annulée), puis la
 * commande est rejouée depuis le début avec eux. Jamais visible hors du gestionnaire de données.
 */
class RelectureNecessaire extends Error {
  constructor(changes, nom = null, rang = 0) {
    super('Lots à relire par la base pour ce point de la commande.');
    this.changes = changes;
    this.nom = nom;
    this.rang = rang;
  }
}
/** Au plus autant de points de relecture par commande. */
const MAX_RELECTURES = 24;
/** Signature d'un état de brouillon (ses changements, sans l'horodatage de l'écriture). */
const signatureDe = (changes) => JSON.stringify(changes.map((c) => [c.key, c.scalars, c.upserts, c.deletes, c.journal, c.journalReset ?? false]));

/** Vue complète : les lots de la vue, remplacés ligne à ligne par ceux relus pour les users écrits. */
function reunirRelus(base, relus) {
  if (!base) return undefined;
  const out = { ...base };
  for (const lots of relus.values()) {
    for (const [nom, lignes] of Object.entries(lots)) {
      if (!(lignes instanceof Map)) continue;
      out[nom] = new Map([...(out[nom] ?? []), ...lignes]);
    }
  }
  return out;
}

export class DataManager {
  #fullDepth = 0;

  /** `url` : adresse de la base PostgreSQL (par défaut `SOCLE_PG_URL`). */
  constructor({ url, registry, cacheSize } = {}) {
    this.catalog = buildCatalog(registry);
    this.collections = this.catalog.collections;
    this.engine = new SgbdEngine({ url });
    this.cacheSize = Math.max(1, Number(cacheSize ?? (Number(process.env.SOCLE_PARTITION_CACHE) || DEFAULT_PARTITION_CACHE)));
    this.closed = false;
    /** Partitions en mémoire : clé → { key, revision, updatedAt, scalars, collections, journal, view, viewSys }. */
    this.parts = new Map();
    this.keys = null; // toutes les clés de partition, chargées à la première vue complète
    this.full = null;
    this.queues = new Map();
    this.barrier = Promise.resolve();
    this.stats = { loads: 0, commits: 0, retries: 0, evictions: 0, apercus: 0, relecturesBrouillon: 0, lotsRelusBrouillon: 0 };
    /** Lots à préparer en base pour une adresse d'API (posé par le socle d'après les lectures nommées). */
    this.lotsDe = /** @type {null | ((path: string | true) => string[] | null)} */ (null);
  }

  // ---------- ouverture ----------

  async load() {
    await this.engine.open();
    try {
      let meta = await this.engine.meta();
      if (meta.empty) {
        // Base neuve : la partition système naît avec la version du schéma.
        // Si une autre instance initialise la base au même instant (boot froid multi-instances), relire meta().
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
      await this.engine.ensureTables?.([...new Set([...SYSTEM_COLLECTIONS, ...this.collections])], this.catalog);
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

  /** Libère le stockage ; l'instance n'écrit plus. */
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
      scalars: deepFreeze(data.scalars ?? {}), collections, journal: deepFreeze(data.journal ?? []), view: null, viewSys: null,
    };
    this.parts.delete(data.key);
    this.parts.set(data.key, part);
    this.stats.loads += 1;
    this.#evict();
    return part;
  }

  /** Vrai tant qu'une lecture globale temporaire est en cours (ne bloque plus définitivement le LRU). */
  get fullMode() {
    return this.#fullDepth > 0;
  }

  /** Les partitions les moins récemment utilisées quittent la mémoire (sauf la système, les partitions en écriture, la vue complète). */
  #evict() {
    if (this.#fullDepth > 0) return;
    for (const key of this.parts.keys()) {
      if (this.parts.size <= this.cacheSize) return;
      if (key === SYSTEM_PARTITION || this.queues.has(key)) continue;
      this.parts.delete(key);
      this.stats.evictions += 1;
    }
  }

  /** La partition en mémoire : elle a été chargée par une requête (`within`), sinon erreur explicite. */
  #part(key) {
    let part = this.parts.get(key);
    if (part) {
      if (key !== SYSTEM_PARTITION) { this.parts.delete(key); this.parts.set(key, part); } // plus récemment utilisée
      return part;
    }
    fail('PARTITION_NOT_LOADED', `Partition ${key || 'système'} non chargée : la lecture passe par une requête (within).`, { partition: key });
  }

  /** Relit les partitions dont la révision enregistrée a changé (écrites par une autre instance). */
  async #refresh(keys) {
    const revisions = await this.engine.revisions(keys);
    for (const key of keys) {
      const stored = revisions.get(key);
      const cached = this.parts.get(key);
      if (cached && (cached.revision ?? null) === (stored?.revision ?? null)) continue;
      if (!cached && !stored) continue;
      this.#storeIfNewer(await this.engine.readPartition(key));
    }
  }

  /**
   * Garde une partition relue, sauf si la mémoire en a déjà une plus récente : une relecture lente (lancée avant une
   * écriture de cette instance) ne remplace jamais l'état écrit depuis. Sans ce garde, l'écriture suivante partirait
   * d'un état ancien tout en portant la bonne révision, et des objets manqueraient en mémoire (jamais relus).
   */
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
    // Vue complète (administration, exports, scripts) : chaque user a les lots de la base pour sa vue.
    if (this.engine.readScreens) {
      for (const key of this.keys) {
        const part = this.parts.get(key);
        if (part) await prepareScreens(this.engine, this.viewOf(key), key, part.revision, null);
      }
    }
  }

  // ---------- vues ----------

  #compose(sys, parts, journal) {
    const view = { schemaVersion: sys.scalars.schemaVersion ?? STORE_SCHEMA };
    view.revision = parts.reduce((n, p) => n + (p.revision ?? 0), sys.revision ?? 0);
    view.updatedAt = [sys, ...parts].map((p) => p.updatedAt).filter(Boolean).sort().at(-1) ?? null;
    for (const [k, v] of Object.entries(sys.scalars)) if (k !== 'schemaVersion') view[k] = v;
    view.migrations ??= [];
    view.journal = journal;
    for (const c of Object.keys(sys.collections)) {
      const pieces = [sys.collections[c], ...parts.map((p) => p.collections[c] ?? EMPTY)].filter(hasObjects);
      view[c] = pieces.length === 0 ? EMPTY : pieces.length === 1 ? pieces[0] : Object.freeze(Object.assign({}, ...pieces));
    }
    for (const p of parts) for (const c of Object.keys(p.collections)) if (!(c in view)) view[c] = p.collections[c];
    return Object.freeze(view);
  }

  /** Vue d'une partition (son user et la partition système) ; `null` : la partition système seule. */
  viewOf(userId) {
    const sys = this.#part(SYSTEM_PARTITION);
    if (!userId) {
      if (sys.view && sys.viewSys === sys.revision) return sys.view;
      sys.view = this.#compose(sys, [], sys.journal);
      sys.viewSys = sys.revision;
      return sys.view;
    }
    const part = this.#part(userId);
    if (part.view && part.viewSys === sys.revision) return part.view;
    const precedente = part.view;
    part.view = this.#compose(sys, [part], part.journal);
    // Même révision du user (seule la partition système a changé) : ses lots de la base valent toujours, sauf si les
    // réglages ont changé — les procédures les lisent (postes standard, charges indispensables, seuils, formules) :
    // ils sont alors repris comme périmés, et la prochaine préparation des écrans les relit.
    if (precedente) reprendreLots(precedente, part.view, { perimes: precedente.parameters !== part.view.parameters });
    part.viewSys = sys.revision;
    return part.view;
  }

  /** Vue complète : toutes les partitions réunies (scripts, tests, administration). Ne passe pas à l'échelle. */
  fullView() {
    this.#fullDepth += 1;
    try {
      if (!this.keys) fail('PARTITION_NOT_LOADED', 'Vue complète non chargée : la lecture passe par une requête (within).');
      const sys = this.#part(SYSTEM_PARTITION);
      const parts = [...this.keys].map((k) => this.#part(k));
      const stamp = [sys, ...parts].map((p) => `${p.key}:${p.revision}`).join('|');
      if (this.full?.stamp === stamp) {
        this.#reunirLots(this.full.view);
        return this.full.view;
      }
      const journal = [sys, ...parts].flatMap((p) => p.journal);
      journal.sort(compareJournalEntries);
      const view = this.#compose(sys, parts, Object.freeze(journal.slice(-JOURNAL_WINDOW)));
      this.full = { stamp, view };
      this.#reunirLots(view);
      return view;
    } finally {
      this.#fullDepth -= 1;
    }
  }

  /**
   * Les lots de la vue complète : ceux des vues de chaque user pour le jour en cours, réunis lot par lot
   * (les clés des lots sont des identifiants uniques sur tout le site). Un profil sans lot encore préparé n'efface
   * plus les lots déjà calculés par PostgreSQL pour les autres profils.
   */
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

  /**
   * L'état d'un contexte explicite : la vue du user de `ctx` (sa partition et la partition système), sinon la vue
   * complète. Pendant une requête, le contexte reçu doit être celui de la requête : une lecture ne passe jamais, sans
   * le dire, à la partition d'un autre user (non revalidée contre la base).
   */
  stateOf(ctx) {
    const userId = ctx?.userId || null;
    const current = DATA_CONTEXT.getStore();
    if (current && (current.userId || null) !== userId) {
      fail('AMBIENT_STATE', 'Le contexte lu n’est pas celui de la requête en cours.', { requestUserId: current.userId || null, userId });
    }
    if (userId) return this.viewOf(userId);
    if (current?.systemOnly) return this.viewOf(null);
    return this.fullView();
  }

  /** Vue complète, hors requête (scripts, tests, outils) ; pendant une requête, l'état se lit par `stateOf(ctx)`. */
  get state() {
    if (DATA_CONTEXT.getStore()) fail('AMBIENT_STATE', 'Pendant une requête, l’état se lit avec son contexte (stateOf(ctx)).');
    return this.fullView();
  }

  /** Révision de la vue d'un user (ou de la vue complète). */
  revisionOf(userId) {
    return userId ? this.viewOf(userId).revision : this.fullView().revision;
  }

  /**
   * Exécute `fn` dans le contexte de données d'une requête : la partition du user (et la partition système) est
   * revalidée contre la base, puis l'état lu par les modules est sa vue. Sans user : vue complète (administration).
   */
  /** Vrai pendant une requête (ou un appel `within`) : l'état lu par les modules est alors celui de son contexte. */
  inContext() {
    return DATA_CONTEXT.getStore() !== undefined;
  }

  async within(userId, fn, { skipRefresh = false, screens = false } = {}) {
    if (userId) {
      if (!skipRefresh || !this.parts.has(SYSTEM_PARTITION) || !this.parts.has(userId)) {
        await this.#refresh([SYSTEM_PARTITION, userId]);
      }
      // Les lots de la base pour la vue lue : ceux des pages déclarées pour une lecture d'écran (GET), tous sinon
      // (commande, appel interne) — les modules ne calculent alors rien en JavaScript sur une vue publiée.
      if (this.engine.readScreens && this.lotsDe && this.parts.has(userId)) {
        await prepareScreens(this.engine, this.viewOf(userId), userId, this.#part(userId).revision, screens ? this.lotsDe(screens) : null);
      }
      return DATA_CONTEXT.run({ userId }, fn);
    }
    this.#fullDepth += 1;
    try {
      await this.#refreshAll();
      // Vue complète (ex. GET /api/om/checks, /api/om/debug, /api/om/objects) : préparer les lots SQL demandés
      // par la route pour chaque profil chargé, afin que PRJ-01/PRJ-02/PRJ-03 s'exécutent 100 % depuis PostgreSQL.
      if (this.engine.readScreens && this.lotsDe && screens) {
        const requested = this.lotsDe(screens);
        if (requested?.length) {
          for (const k of this.keys) {
            if (this.parts.has(k)) {
              await prepareScreens(this.engine, this.viewOf(k), k, this.#part(k).revision, requested);
            }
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
   * Exécute `fn` sur la seule partition système (routes publiques / configuration globale sans user).
   * Ne charge jamais les partitions utilisateur et ne déclenche pas `fullMode` (préserve le cache LRU).
   */
  async withinSystem(fn) {
    await this.#refresh([SYSTEM_PARTITION]);
    return DATA_CONTEXT.run({ userId: null, systemOnly: true }, fn);
  }

  /** Indicateurs opérationnels du gestionnaire de données (observabilité REV-11). */
  metrics() {
    return {
      loadedPartitions: this.parts.size,
      maxPartitions: this.cacheSize,
      fullMode: this.fullMode,
      stats: { ...this.stats },
    };
  }

  /** L'annuaire des users, sans charger leurs partitions. */
  async directory() {
    return deepFreeze(await this.engine.directory());
  }

  /** Tous les objets d'une seule collection, sans charger les partitions complètes (évite les boucles N+1). */
  async allOf(collection) {
    return deepFreeze(await this.engine.findAll(collection));
  }

  /** Objets dont un champ vaut une valeur, quelle que soit leur partition (par exemple un identifiant de connexion). */
  async findBy(collection, field, value, options) {
    return deepFreeze(await this.engine.findBy(collection, field, value, options));
  }

  /** Un reçu de création par sa clé de demande, quelle que soit sa partition (idempotence). */
  async receipt(requestKey) {
    return (await this.engine.findObject('creationRequests', requestKey)) ?? null;
  }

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
    const next = previous.then(run, run);
    this.barrier = next.catch(() => {});
    return next;
  }

  /**
   * Transaction : `fn(draft)` modifie une copie de la vue et renvoie `{ value }` ou `{ unchanged: true, value }`.
   * Le résultat peut fournir `audit(objects)` : il contrôle les seuls objets réellement modifiés avant l'écriture,
   * sur le même delta que le stockage. Un échec annule la tentative entière.
   * - `partition: <userId>` : la partition de ce user (écritures permises : la sienne, la partition système et des
   *   partitions nouvelles, pour la création d'un user) ; en série avec les autres écritures de ce user seulement.
   * - `partition: null` : la partition système seule (commandes sans user).
   * - sans `partition` : toute la base (administration, migrations, scripts) ; en série avec toutes les écritures.
   * L'état publié n'est jamais modifié en place : les partitions écrites sont remplacées puis gelées. Une partition
   * modifiée entre-temps par une autre instance est relue et la transaction rejouée.
   */
  mutate(fn, { partition, beforeCommit } = {}) {
    const all = partition === undefined;
    const key = all ? null : partition || SYSTEM_PARTITION;
    const run = async () => {
      if (this.closed) throw new DomainError('PERSISTENCE_UNAVAILABLE', 'Stockage fermé.');
      for (let attempt = 1; ; attempt += 1) {
        if (all) await this.#refreshAll();
        else await this.#refresh(key === SYSTEM_PARTITION ? [SYSTEM_PARTITION] : [SYSTEM_PARTITION, key]);
        const base = all ? this.fullView() : this.viewOf(key === SYSTEM_PARTITION ? null : key);
        await this.#lotsDeLaVue(key, base);
        const jour = today();
        // Un chiffre lu sur le brouillon déjà modifié : la base relit ses lots pour l'état du brouillon à ce point
        // (transaction annulée), puis la commande est rejouée avec eux, mêmes identifiants (rejeu-ids.mjs).
        const passe = await this.#passesJusquAuBout(key, base, fn, all, jour);
        if (passe.result?.unchanged) return passe.result.value;
        if (beforeCommit) beforeCommit(passe.draft);
        const changes = this.#changes(base, passe.draft, all);
        const { result } = passe;
        result?.audit?.(changedObjects(changes));
        if (!changes.length) return result?.value;
        if (!all) await this.#guardForeign(changes, key);
        // Après écriture, la base relit dans la même transaction les lots des profils écrits (lectures nommées).
        let ecrit;
        try {
          ecrit = await this.engine.commit(changes, this.catalog, { lots: jour });
        } catch (err) {
          if (err instanceof DomainError && err.code === 'PERSISTENCE_CONFLICT' && attempt < MAX_ATTEMPTS) { this.stats.retries += 1; await backoff(attempt); continue; }
          if (err instanceof DomainError) throw err;
          throw new DomainError('PERSISTENCE_UNAVAILABLE', "L'enregistrement n'a pas pu être confirmé.", { cause: String(err.message) });
        }
        this.stats.commits += 1;
        this.#apply(changes);
        for (const [userId, lots] of ecrit?.lots ?? []) if (this.parts.has(userId)) attacherLots(this.viewOf(userId), jour, lots);
        return result?.value;
      }
    };
    return all ? this.#enqueueAll(run) : this.#enqueue(key, run);
  }

  /**
   * Une passe d'écriture : `fn` sur un brouillon neuf. Les lectures nommées faites sur ce brouillon prennent les lots
   * de la vue tant qu'il n'est pas modifié ; modifié, elles prennent les lots calculés par la base pour l'état du
   * brouillon à ce point de la commande (`points`, dans l'ordre où la commande les rencontre). Un point pas encore
   * calculé arrête la passe (`besoin` : les changements à faire relire par la base).
   */
  #passe(base, fn, all, { notes = null, rejoue = null, points = [] }) {
    const draft = lazyDraft(base);
    const passe = { draft, notes, besoin: null, result: /** @type {any} */ (undefined) };
    let rang = -1;
    let signature = null;
    enregistrerBrouillon(draft, (nom = null) => {
      if (!brouillonModifie(draft, sameJson)) return screenData(base);
      const changes = this.#changes(base, draft, all);
      const sig = signatureDe(changes);
      if (sig !== signature) { signature = sig; rang += 1; }
      const point = points[rang];
      if (point && (!nom || point[nom])) return point;
      // Noté sur la passe avant de lever : une commande qui rattrape l'erreur (contrôle facultatif) n'en perd pas le besoin.
      passe.besoin ??= { changes, nom, rang };
      throw new RelectureNecessaire(changes, nom, rang);
    });
    try {
      passe.result = avecIdentifiants({ notes, rejoue }, () => fn(draft));
    } catch (err) {
      if (!(err instanceof RelectureNecessaire)) throw err;
      passe.besoin ??= { changes: err.changes, nom: err.nom, rang: err.rang };
      return passe;
    }
    if (passe.besoin) return passe;
    if (!passe.result?.unchanged) settle(draft, base);
    return passe;
  }

  /** Passes successives d'une commande, jusqu'à ce que chaque lecture sur le brouillon modifié ait ses lots relus. */
  async #passesJusquAuBout(key, base, fn, all, jour) {
    const points = [];
    let relectures = 0;
    let passe = this.#passe(base, fn, all, { notes: new Map(), points });
    while (passe.besoin) {
      if (relectures >= MAX_RELECTURES) throw new DomainError('PERSISTENCE_UNAVAILABLE', 'Trop de relectures pour une seule écriture.', { relectures });
      relectures += 1;
      const { changes, nom, rang } = passe.besoin;
      const noms = !all && nom ? [nom] : null;
      const { lots } = await this.#apercuDe(changes, jour, noms);
      this.stats.relecturesBrouillon += 1;
      this.stats.lotsRelusBrouillon += noms ? noms.length : (this.engine.screenNames?.length ?? 0);
      if (all) {
        points[rang] = reunirRelus(screenData(base), lots);
      } else {
        const relus = lots.get(key) ?? {};
        points[rang] = { ...(points[rang] ?? { day: jour }), ...relus };
      }
      passe = this.#passe(base, fn, all, { notes: new Map(), rejoue: passe.notes, points });
    }
    return passe;
  }

  /** La vue d'un user relue (redémarrage, écriture d'une autre instance) reçoit ses lots avant qu'une commande la lise. */
  async #lotsDeLaVue(key, base) {
    if (!key || key === SYSTEM_PARTITION || !this.engine.readScreens || !this.parts.has(key)) return;
    await prepareScreens(this.engine, base, key, this.#part(key).revision, null);
  }

  /**
   * Les lots que la base calcule pour des changements, sans rien enregistrer (écriture puis ROLLBACK).
   * @param {any[]} changes
   * @param {string} jour
   * @param {string[] | null} [noms]
   */
  async #apercuDe(changes, jour, noms = null) {
    this.stats.apercus += 1;
    try {
      return await this.engine.commit(changes, this.catalog, { lots: jour, apercu: true, noms });
    } catch (err) {
      if (err instanceof DomainError) throw err;
      throw new DomainError('PERSISTENCE_UNAVAILABLE', "L'aperçu n'a pas pu être calculé par la base.", { cause: String(err.message) });
    }
  }

  /**
   * Aperçu d'une saisie pour le user `userId` : `fn(draft)` comme une commande, puis la base relit ses lots pour
   * l'état simulé (écriture annulée). Renvoie `{ draft, result }` : l'état simulé, figé et lisible par les mêmes
   * lectures nommées, et le résultat de `fn`. Rien n'est enregistré.
   */
  apercu(userId, fn) {
    const key = userId || SYSTEM_PARTITION;
    return this.#enqueue(key, async () => {
      await this.#refresh(userId ? [SYSTEM_PARTITION, userId] : [SYSTEM_PARTITION]);
      const base = this.viewOf(userId || null);
      await this.#lotsDeLaVue(key, base);
      const jour = today();
      const passe = await this.#passesJusquAuBout(key, base, fn, false, jour);
      const changes = this.#changes(base, passe.draft, false);
      if (!changes.length) return { draft: readableDraft(passe.draft), result: passe.result };
      const { lots } = await this.#apercuDe(changes, jour);
      const draft = readableDraft(passe.draft);
      attacherLots(draft, jour, lots.get(key) ?? screenData(base));
      return { draft, result: passe.result };
    });
  }

  /** Les changements d'un brouillon, rangés par partition, avec la révision attendue de chacune. */
  #changes(base, draft, all) {
    const now = new Date().toISOString();
    const byKey = new Map();
    const change = (key) => {
      let c = byKey.get(key);
      if (!c) {
        const expected = this.parts.get(key)?.revision ?? null;
        c = { key, expected, revision: (expected ?? 0) + 1, updatedAt: now, scalars: [], upserts: [], deletes: [], journal: [] };
        byKey.set(key, c);
      }
      return c;
    };
    const upsert = (c, id, prev, next) => {
      if (prev !== undefined && sameJson(prev, next)) return;
      const key = partitionOf(next);
      if (prev !== undefined && partitionOf(prev) !== key) {
        fail('WRITE_OUTSIDE_PARTITION', `L'objet ${id} ne peut pas changer de user.`, { principle: 'P5', collection: c, id });
      }
      change(key).upserts.push([c, id, next, prev === undefined]);
    };
    // Valeurs simples du socle → partition système.
    for (const k of new Set([...Object.keys(base), ...Object.keys(draft)])) {
      if (VIEW_SCALARS.has(k)) continue;
      const a = base[k];
      const b = draft[k];
      if (isCollection(a) || isCollection(b)) continue;
      if (!sameJson(a, b)) change(SYSTEM_PARTITION).scalars.push([k, b]);
    }
    // Objets → partition de leur user.
    for (const c of new Set([...Object.keys(base), ...Object.keys(draft)])) {
      if (VIEW_SCALARS.has(c) || !(isCollection(base[c]) || isCollection(draft[c]))) continue;
      if (!touchedIn(draft, c) && draft[c] === base[c]) continue;
      const before = base[c] ?? EMPTY;
      const after = draft[c] ?? EMPTY;
      const log = LOGS.get(after);
      if (log && log.base === before) {
        // Façade de brouillon : seuls les objets copiés, écrits ou supprimés sont comparés.
        for (const [id, next] of log.local) upsert(c, id, own(before, id) ? before[id] : undefined, next);
        for (const id of log.deleted) change(partitionOf(before[id])).deletes.push([c, id]);
        continue;
      }
      for (const id of Object.keys(after)) upsert(c, id, before[id], after[id]);
      for (const id of Object.keys(before)) if (!(id in after)) change(partitionOf(before[id])).deletes.push([c, id]);
    }
    // Journal : seules les entrées nouvelles sont ajoutées ; un journal vidé repart de zéro dans la vue.
    const known = new Set(base.journal ?? []);
    for (const entry of draft.journal ?? []) if (!known.has(entry)) change(partitionOf(entry)).journal.push(entry);
    if ((base.journal ?? []).length && !(draft.journal ?? []).length) {
      const keys = all ? [SYSTEM_PARTITION, ...(this.keys ?? [])] : [...byKey.keys()];
      for (const key of keys) change(key).journalReset = true;
    }
    return [...byKey.values()];
  }

  /** Une écriture de user ne touche que sa partition, la partition système, et des partitions nouvelles (création d'un user). */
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

  /** Applique des changements validés aux partitions en mémoire (sans relire la base). */
  #apply(changes) {
    for (const change of changes) {
      if (change.key !== SYSTEM_PARTITION) this.keys?.add(change.key);
      const cached = this.parts.get(change.key);
      if (!cached && change.expected !== null) continue; // pas en mémoire : relue à la demande
      const part = cached ?? { key: change.key, scalars: {}, collections: {}, journal: [] };
      const collections = { ...part.collections };
      const edited = new Map();
      const edit = (c) => edited.get(c) ?? edited.set(c, { ...(collections[c] ?? {}) }).get(c);
      // Seuls les objets écrits sont gelés en profondeur ; les autres le sont déjà (même référence que la vue d'avant).
      for (const [c, id, object] of change.upserts) edit(c)[id] = deepFreeze(object);
      for (const [c, id] of change.deletes) delete edit(c)[id];
      for (const [c, objects] of edited) collections[c] = Object.freeze(objects);
      const scalars = { ...part.scalars };
      for (const [k, v] of change.scalars) { if (v === undefined) delete scalars[k]; else scalars[k] = v; }
      const journal = change.journalReset ? [...change.journal] : [...part.journal, ...change.journal].slice(-JOURNAL_WINDOW);
      this.#store({ key: change.key, revision: change.revision, updatedAt: change.updatedAt, scalars, collections, journal });
    }
  }

  // ---------- administration ----------

  /** Le système de gestion vu de l'administration : moteur en service, moteurs possibles, schémas et volumes. */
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
