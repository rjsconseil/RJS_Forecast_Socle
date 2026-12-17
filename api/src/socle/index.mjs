// Assemblage du socle : registre des modules, persistance, Object Management, paramètres,
// moteur de calcul et services des modules. L'ordre d'intégration suit les niveaux :
// transverse → niveau 1 (noyau) → niveau 2 (middleware) → niveau 3 (application).
import { Registry } from './registry.mjs';
import { DataManager, STORE_SCHEMA, emptyState } from './data/data-manager.mjs';
import { ObjectManager } from './object-management/object-manager.mjs';
import { Inspector } from './object-management/inspect.mjs';
import { Parameters } from './parameters.mjs';
import { MetricEngine } from './calc/metrics.mjs';
import { installScopes } from './scope.mjs';
import { createLectures } from './data/lectures.mjs';
import { PRINCIPLES } from './principles.mjs';
import { syncCatalogues } from './applications.mjs';
import { createRuntimeContext, releaseRuntime, runWithRuntime } from './runtime-context.mjs';

/**
 * `pgUrl` : adresse de la base PostgreSQL (par défaut `SOCLE_PG_URL`) ; une base d'essai pour les tests (base-de-donnees/installation/base-essai.mjs).
 * `sansBase` : le socle assemblé (modules, paramètres, routes) sans ouvrir la base, pour les scripts qui ne lisent que
 * ses déclarations (manifeste, contrat, carte des réglages, pilotage). Aucune donnée ne s'y lit ni ne s'y écrit.
 */
export async function createSocle({ pgUrl, modules, faultInjection = false, partitionCache, sansBase = false }) {
  const registry = new Registry();
  for (const m of modules) registry.register(m);

  const socle = { registry, modules: {}, runtime: createRuntimeContext() };
  socle.withRuntime = (fn) => runWithRuntime(socle.runtime, fn);
  socle.parameters = new Parameters(socle);
  socle.metrics = new MetricEngine(socle);
  for (const p of registry.collect('parameters')) socle.parameters.register(p);
  for (const v of registry.collect('variables')) socle.metrics.registerVariable(v);
  for (const m of registry.collect('metrics')) socle.metrics.registerMetric(m);

  // P5 · Données gérées : la couche de gestion, au-dessus de PostgreSQL.
  // Données partitionnées par user : une requête ne charge que la partition de son user (voir data-manager.mjs).
  const store = new DataManager({ url: pgUrl, registry, cacheSize: partitionCache });
  socle.store = sansBase ? store : await store.load();
  const origWithin = socle.store.within.bind(socle.store);
  const origWithinSystem = socle.store.withinSystem.bind(socle.store);
  const origMutate = socle.store.mutate.bind(socle.store);
  socle.store.within = (userId, fn, options) => runWithRuntime(socle.runtime, () => origWithin(userId, fn, options));
  socle.store.withinSystem = (fn) => runWithRuntime(socle.runtime, () => origWithinSystem(fn));
  socle.store.mutate = (fn, opts) => runWithRuntime(socle.runtime, () => origMutate(fn, opts));
  socle.data = socle.store;
  socle.om = new ObjectManager({ registry, store: socle.store, faultInjection });
  socle.inspector = new Inspector(socle);
  // L'état se lit avec un contexte explicite : `socle.stateOf(ctx)` (vue du user de ctx, sinon vue complète).
  // `socle.state` reste la vue complète des scripts et des tests, refusée pendant une requête.
  // Lecteurs de l'état : un module y inscrit ce qui doit suivre les réglages lus (ex. les listes système).
  socle.lecteurs = [];
  // Lectures nommées : chaque module déclare les siennes (nom, clé, pages) ; la base calcule leurs lots.
  const lectures = createLectures(registry.collect('lectures'));
  socle.lecture = lectures.lecture;
  socle.lectures = lectures.catalogue;
  socle.store.lotsDe = lectures.lotsDe;
  socle.stateOf = (ctx) => {
    const state = socle.store.stateOf(ctx);
    runWithRuntime(socle.runtime, () => { for (const lire of socle.lecteurs) lire(state); });
    return state;
  };
  Object.defineProperty(socle, 'state', { get: () => socle.store.state });
  socle.close = async () => {
    releaseRuntime(socle.runtime);
    return socle.store.close();
  };
  /** Remise à zéro de recette : primitive d'administration du socle, hors des commandes métier. */
  socle.resetData = () => socle.store.mutate((draft) => {
    for (const k of Object.keys(draft)) delete draft[k];
    Object.assign(draft, emptyState(registry.collections()));
    return { value: { reset: true } };
  });

  socle.principles = PRINCIPLES;
  // P1 · Sens unique : chaque module travaille dans sa portée, jamais avec le socle entier.
  socle.scopeOf = installScopes(socle);
  for (const m of registry.modules.values()) {
    const built = runWithRuntime(socle.runtime, () => m.setup?.(socle.scopeOf(m.id)) ?? {});
    socle.modules[m.id] = inPartition(socle.store, built, socle.runtime);
  }
  /** Les routes d'un module, construites dans sa portée. */
  socle.routesOf = (m) => runWithRuntime(socle.runtime, () => m.routes?.(socle.scopeOf(m.id)) ?? []);
  if (sansBase) {
    socle.close = async () => releaseRuntime(socle.runtime);
    return socle;
  }
  try {
    await migrate(socle);
    await syncCatalogues(socle);
  } catch (err) {
    await socle.close();
    throw err;
  }
  return socle;
}

/**
 * Services d'un module appelés hors requête (scripts, mesure de charge, tests) : l'état n'existe que dans le
 * contexte d'une requête. Un service ASYNCHRONE (commande, lecture qui
 * attend la base) appelé hors contexte y entre donc de lui-même, dans la partition du user de son premier argument
 * (`ctx.userId`, ou de son dernier argument quand le contexte vient après la clé et l'entrée), sinon dans la vue complète (administration). Un service synchrone ne peut pas attendre la base : hors
 * requête, il se lit dans `socle.store.within(userId, () => …)` (sinon PARTITION_NOT_LOADED, message explicite).
 * Faiblesse n° 4 du rapport « architecture et faiblesses » : la vue n'est plus « ambiante » hors requête.
 */
/** Le user du contexte d'un appel : son premier argument (`ctx`), sinon son dernier (`service(cle, entree, ctx)`). */
function contexteDesArguments(args) {
  if (typeof args[0]?.userId === 'string') return args[0].userId;
  const dernier = args.at(-1);
  return args.length > 1 && typeof dernier?.userId === 'string' ? dernier.userId : null;
}

export function inPartition(store, services, runtime = null) {
  const needsPartition = true;
  const cache = new WeakMap();
  const wrap = (target) => {
    if (!target || typeof target !== 'object' || Array.isArray(target) || Object.getPrototypeOf(target) !== Object.prototype) return target;
    if (cache.has(target)) return cache.get(target);
    const proxy = new Proxy(target, {
      get(obj, prop, receiver) {
        const value = Reflect.get(obj, prop, receiver);
        if (typeof value === 'function') {
          if (needsPartition && value.constructor?.name === 'AsyncFunction') {
            return function partitioned(...args) {
              const run = () => {
                if (store.inContext()) return value.apply(this === proxy ? obj : this, args);
                const userId = contexteDesArguments(args);
                return store.within(userId, () => value.apply(this === proxy ? obj : this, args));
              };
              return runtime ? runWithRuntime(runtime, run) : run();
            };
          }
          if (!runtime) return value;
          return function scoped(...args) {
            return runWithRuntime(runtime, () => value.apply(this === proxy ? obj : this, args));
          };
        }
        return wrap(value);
      },
    });
    cache.set(target, proxy);
    return proxy;
  };
  return wrap(services);
}

/**
 * Migration explicite d'un stockage antérieur. Chaque module déclare ses étapes
 * `migrations: [{ from, id, description, apply(draft, tx, socle) => changes[] }]` ; elles
 * s'exécutent dans l'ordre des niveaux, en une seule écriture, et sont tracées dans
 * `state.migrations` et le journal. Les IDs existants ne changent jamais.
 */
export async function migrate(socle) {
  const from = socle.store.legacySchema;
  if (!from) return null;
  const steps = socle.registry.collect('migrations').filter((s) => [].concat(s.from).includes(from));
  return socle.store.mutate((draft) => {
    const now = new Date().toISOString();
    const tx = { draft, command: `migration ${from} → ${STORE_SCHEMA}`, now, created: [], updated: [], unchanged: false, userId: null, requestKey: null };
    const applied = steps.map((s) => ({ module: s.module, id: s.id, description: s.description, changes: s.apply(draft, tx, socle) ?? [] }));
    draft.schemaVersion = STORE_SCHEMA;
    const record = { from, to: STORE_SCHEMA, at: now, steps: applied, created: tx.created.map((c) => c.id) };
    draft.migrations.push(record);
    draft.journal.push({ at: now, command: tx.command, userId: null, requestKey: null, created: tx.created.map((c) => c.id), updated: [...new Set(tx.updated.map((u) => u.id))], outcome: 'committed' });
    return { value: record };
  });
}
