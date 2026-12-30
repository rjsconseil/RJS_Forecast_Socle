// Assemblage du socle : registre des modules, persistance, Object Management, paramètres,
// moteur de calcul et services des modules. L'ordre d'intégration suit les niveaux :
// transverse → niveau 1 (noyau) → niveau 2 (middleware) → niveau 3 (application).
import { Registry } from './m_registre.mjs';
import { DataManager, STORE_SCHEMA, emptyState } from './m_stockage/m_gestionnaire.mjs';
import { ObjectManager } from './m_objets/m_om.mjs';
import { Inspector } from './m_objets/m_inspecteur.mjs';
import { Parameters } from './m_reglages/m_parametres.mjs';
import { MetricEngine } from './m_reglages/m_metriques.mjs';
import { installScopes } from './m_portee.mjs';
import { createLectures } from './m_lectures/m_lectures.mjs';
import { reservesDe } from './m_lectures/m_relecture.mjs';
import { PRINCIPLES } from './m_principes.mjs';
import { syncCatalogues } from './m_services/m_applications.mjs';
import { createRuntimeContext, currentRuntime, releaseRuntime, runWithModuleScope, runWithRuntime } from './m_contexte.mjs';
import { requetesDesFormulesReglees } from './m_reglages/m_calculs.mjs';
import { requetesSyncChubInterface } from './m_reglages/m_chub.mjs';
import { createServicesApps, requetesSyncProfils } from './m_reglages/m_services_apps.mjs';
import { enregistrerSourceEtats } from '../../../shared/moteur/m_etats.mjs';
import { enregistrerSourceDiagnostics } from '../../../shared/moteur/m_diagnostics.mjs';

// Branchement BDD → JS (Lot B.6) : les prédicats/transitions d'états et les diagnostics lisent les catalogues
// PostgreSQL (`M_etats`, `M_transitions`, `M_diagnostics`) chargés dans le contexte de l'instance active.
enregistrerSourceEtats(() => currentRuntime()?.catalogues?.etats ?? null);
enregistrerSourceDiagnostics(() => currentRuntime()?.catalogues?.diagnostics ?? null);

/**
 * `pgUrl` : adresse de la base PostgreSQL (par défaut `SOCLE_PG_URL`) ; une base d'essai pour les tests (base-de-donnees/moteur/m_base_essai.mjs).
 * `sansBase` : le socle assemblé (modules, paramètres, routes) sans ouvrir la base, pour les scripts qui ne lisent que
 * ses déclarations (manifeste, contrat, carte des réglages, pilotage). Aucune donnée ne s'y lit ni ne s'y écrit.
 */
export const m_creerMoteur = createSocle;

export async function createSocle({ pgUrl, schema = null, modules, faultInjection = false, partitionCache, sansBase = false }) {
  const registry = new Registry();
  for (const m of modules) registry.register(m);

  /** @type {any} */
  const socle = { registry, modules: {}, runtime: createRuntimeContext() };
  socle.withRuntime = (fn) => runWithRuntime(socle.runtime, fn);
  socle.parameters = new Parameters(socle);
  socle.metrics = new MetricEngine(socle);
  for (const p of registry.collect('parameters')) socle.parameters.register(p);
  for (const v of registry.collect('variables')) socle.metrics.registerVariable(v);
  for (const m of registry.collect('metrics')) socle.metrics.registerMetric(m);

  // P5 · Données gérées : la couche de gestion, au-dessus de PostgreSQL.
  // Données partitionnées par user : une requête ne charge que la partition de son user (voir data-manager.mjs).
  const store = new DataManager({ url: pgUrl, schema, registry, cacheSize: partitionCache });
  socle.store = sansBase ? store : await store.load();
  socle.schema = schema ?? socle.store.engine.defaultSchema ?? null;
  socle.runtime.catalogues = socle.store.engine.catalogues ?? null;
  const origWithin = socle.store.within.bind(socle.store);
  const origWithinSystem = socle.store.withinSystem.bind(socle.store);
  const origMutate = socle.store.mutate.bind(socle.store);
  socle.store.within = (userId, fn, options) => runWithRuntime(socle.runtime, () => origWithin(userId, fn, options));
  socle.store.withinSystem = (fn) => runWithRuntime(socle.runtime, () => origWithinSystem(fn));
  socle.store.mutate = (fn, opts) => runWithRuntime(socle.runtime, () => origMutate(fn, opts));
  socle.data = socle.store;
  socle.om = new ObjectManager({ registry, store: socle.store, faultInjection, socle });
  socle.inspector = new Inspector(socle);
  // L'état se lit avec un contexte explicite : `socle.stateOf(ctx)` (vue du user de ctx, sinon vue complète).
  // `socle.state` reste la vue complète des scripts et des tests, refusée pendant une requête.
  // Lecteurs de l'état : un module y inscrit ce qui doit suivre les réglages lus (ex. les listes système).
  socle.lecteurs = [];
  // À l'ouverture : ce qu'un module doit écrire dans la base installée avant de servir (catalogues tenus par le site).
  socle.aLOuverture = [];
  // Avant lecture/après écriture : moteurs autonomes branchés (ex. matérialisation F_res_*).
  socle.avantLectures = socle.store.engine.avantLectures;
  // Formules de Réglages en base (M_formules) : les origines (`calcul.*` et `metric.*`) ainsi que `M_reglages`
  // et `M_listes` sont peuplés par l'installateur (`base-de-donnees/moteur/m_installer.mjs`) — zéro DELETE/INSERT
  // destructeur à l'ouverture Node. Toute formule réglée (`calcul.*` ou `metric.*`) reste traduite en SQL dans la
  // transaction qui enregistre le réglage.
  socle.store.engine.ecrituresDerivees.push((change) => requetesDesFormulesReglees(change, socle.metrics.metrics));
  socle.store.engine.ecrituresDerivees.push(requetesSyncChubInterface);
  // Applications et services : signatures, groupes et profils lus en mémoire, relus quand la partition commune change.
  socle.servicesApps = createServicesApps(socle);
  socle.store.engine.ecrituresDerivees.push(requetesSyncProfils);
  if (!sansBase) await socle.store.suivreLeSite(socle.servicesApps.recharger);
  // Lectures nommées : chaque module déclare celles qu'il possède (`lectures`) et les pages consommatrices de ses
  // dépendances (`consommationsLectures`, validées contre P1) ; la base calcule leurs lots.
  const lectures = createLectures(registry.collect('lectures'), registry.collect('consommationsLectures'), registry);
  socle.lecture = lectures.lecture;
  // La même lecture nommée, à une autre date : calculée par sa procédure pour la révision lue, jamais gardée avec la vue.
  socle.lectureAu = async (ctx, nom, jour) => lectures.surLignes(nom, jour, await socle.store.lotAu(ctx.userId, nom, jour));
  socle.runtime.lecture = lectures.lecture;
  socle.lectures = lectures.catalogue;
  socle.store.lotsDe = lectures.lotsDe;
  socle.store.reserves = reservesDe([...registry.kinds.values()], lectures.catalogue);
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
  /** @type {Record<string, any>} */
  socle.moteursSecondaires = {};
  // P1 · Sens unique : chaque module travaille dans sa portée, jamais avec le socle entier.
  socle.scopeOf = installScopes(socle);
  for (const m of registry.modules.values()) {
    const scope = socle.scopeOf(m.id);
    const built = runWithRuntime(socle.runtime, () => runWithModuleScope(scope, () => m.setup?.(scope) ?? {}));
    socle.modules[m.id] = inPartition(socle.store, built, socle.runtime, scope);
  }
  /** Les routes d'un module, construites et exécutées dans sa portée P1. */
  socle.routesOf = (m) => {
    const scope = socle.scopeOf(m.id);
    const routes = runWithRuntime(socle.runtime, () => runWithModuleScope(scope, () => m.routes?.(scope) ?? []));
    return routes.map(([method, path, handler, ...rest]) => [
      method,
      path,
      typeof handler === 'function' ? (...args) => runWithModuleScope(scope, () => handler(...args)) : handler,
      ...rest,
    ]);
  };
  if (sansBase) {
    socle.close = async () => releaseRuntime(socle.runtime);
    return socle;
  }
  try {
    await migrate(socle);
    await syncCatalogues(socle);
    for (const ouvrir of socle.aLOuverture) await runWithRuntime(socle.runtime, ouvrir);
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

export function inPartition(store, services, runtime = null, scope = null) {
  const needsPartition = true;
  const cache = new WeakMap();
  const wrap = (target) => {
    if (!target || typeof target !== 'object' || Array.isArray(target) || Object.getPrototypeOf(target) !== Object.prototype) return target;
    if (cache.has(target)) return cache.get(target);
    const proxy = new Proxy(target, {
      get(obj, prop, receiver) {
        const value = Reflect.get(obj, prop, receiver);
        if (typeof value === 'function') {
          const invoke = (ctxObj, args) => {
            const call = () => value.apply(ctxObj === proxy ? obj : ctxObj, args);
            return scope ? runWithModuleScope(scope, call) : call();
          };
          if (needsPartition && value.constructor?.name === 'AsyncFunction') {
            return function partitioned(...args) {
              const run = () => {
                if (store.inContext()) return invoke(this, args);
                const userId = contexteDesArguments(args);
                return store.within(userId, () => invoke(this, args));
              };
              return runtime ? runWithRuntime(runtime, run) : run();
            };
          }
          if (!runtime && !scope) return value;
          return function scoped(...args) {
            const run = () => invoke(this, args);
            return runtime ? runWithRuntime(runtime, run) : run();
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
  const steps = socle.registry.collect('migrations').filter((s) => (Array.isArray(s.from) ? s.from : [s.from]).includes(from));
  return socle.store.mutate((draft) => {
    const now = new Date().toISOString();
    const tx = { draft, command: `migration ${from} → ${STORE_SCHEMA}`, now, created: /** @type {{id:string}[]} */ ([]), updated: /** @type {{id:string}[]} */ ([]), unchanged: false, userId: null, requestKey: null };
    const applied = steps.map((s) => ({ module: s.module, id: s.id, description: s.description, changes: s.apply(draft, tx, socle) ?? [] }));
    draft.schemaVersion = STORE_SCHEMA;
    const record = { from, to: STORE_SCHEMA, at: now, steps: applied, created: tx.created.map((c) => c.id) };
    draft.migrations.push(record);
    draft.journal.push({ at: now, command: tx.command, userId: null, requestKey: null, created: tx.created.map((c) => c.id), updated: [...new Set(tx.updated.map((u) => u.id))], outcome: 'committed' });
    return { value: record };
  });
}
