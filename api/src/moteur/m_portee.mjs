// P1 · Sens unique — la portée d'un module : ce qu'il a le droit de voir du socle.
// Un module reçoit cette portée (et non le socle entier) dans `setup` et `routes`, et ses extensions,
// compositions et résolveurs s'exécutent dedans. Elle lui rend : ses dépendances déclarées, un Object
// Management limité à ses propres natures (P2) et un stockage en lecture seule.
import { DomainError } from './m_erreurs.mjs';
import { runWithModuleScope } from './m_contexte.mjs';

// Les modules peuvent consulter le registre des déclarations. Les portées elles-mêmes restent privées.
const scopesByRegistry = new WeakMap();

export function installScopes(socle) {
  const { registry } = socle;
  if (scopesByRegistry.has(registry)) throw new Error('Portées déjà installées.');
  const scopes = new Map();
  for (const mod of registry.modules.values()) scopes.set(mod.id, moduleScope(socle, mod));
  scopesByRegistry.set(registry, scopes);
  return (id) => scopes.get(id);
}

function moduleScope(socle, mod) {
  const allowed = new Set([mod.id, ...(mod.dependsOn ?? [])]);
  const refuse = (target) => {
    throw new DomainError('LAYER_VIOLATION', `Sens unique : le module ${mod.id} n'a pas déclaré ${target} dans ses dépendances.`, {
      principle: 'P1', module: mod.id, target, dependsOn: [...allowed].filter((id) => id !== mod.id),
    });
  };
  // Exposer une vue propre au module. Même l'énumération et les descripteurs restent dans sa portée.
  const services = Object.create(null);
  for (const id of allowed) Object.defineProperty(services, id, { enumerable: true, get: () => socle.modules[id] });
  const modules = new Proxy(Object.freeze(services), {
    get(target, prop) {
      if (typeof prop !== 'string' || !socle.registry.modules.has(prop) || allowed.has(prop)) return target[prop];
      return refuse(prop);
    },
    set() {
      throw new DomainError('LAYER_VIOLATION', `Le module ${mod.id} ne peut pas modifier les services du socle.`, { principle: 'P1', module: mod.id });
    },
  });
  // P2 : pas d'écrivain. Le stockage se lit ; il ne s'écrit que par une commande d'Object Management.
  const store = Object.freeze({
    /** L'état d'un contexte explicite (voir DataManager.stateOf). */
    stateOf: (ctx) => socle.store.stateOf(ctx),
    // Seuls les services transverses du niveau 0 ont à changer de partition pour leur travail
    // (comptes, administration, diagnostic). Les modules métier restent dans le contexte courant.
    ...(mod.level === 0 && {
      viewOf: (userId) => socle.store.viewOf(userId),
      within: (userId, fn) => socle.store.within(userId, fn),
      withinSystem: (fn) => socle.store.withinSystem(fn),
      directory: () => socle.store.directory(),
      allOf: (collection) => socle.store.allOf(collection),
      findBy: (collection, field, value, options) => socle.store.findBy(collection, field, value, options),
      receipt: (requestKey) => socle.store.receipt(requestKey),
      describe: () => socle.store.describe(),
      readChubInterfaces: () => socle.store.engine?.readChubInterfaces?.() ?? Promise.resolve(null),
    }),
  });
  // Une lecture nommée se lit dans le module qui la déclare ou dans l'une de ses dépendances (sens unique).
  const lecture = (state, nom) => {
    const owner = socle.lectures.get(nom)?.module;
    if (owner && !allowed.has(owner)) refuse(owner);
    return socle.lecture(state, nom);
  };
  /** La même lecture, calculée par la base à une autre date que le jour (récapitulatif à date) ; mêmes droits P1. */
  const lectureAu = (ctx, nom, jour) => {
    const owner = socle.lectures.get(nom)?.module;
    if (owner && !allowed.has(owner)) refuse(owner);
    return socle.lectureAu(ctx, nom, jour);
  };
  return Object.freeze({
    moduleId: mod.id, lecture, lectureAu, modules, om: socle.om.for(mod.id), store, data: store,
    registry: socle.registry, parameters: socle.parameters, metrics: socle.metrics, lecteurs: socle.lecteurs, aLOuverture: socle.aLOuverture,
    inspector: socle.inspector, principles: socle.principles, stateOf: socle.stateOf,
    get state() { return socle.state; },
    get config() { return socle.config; },
    ...(mod.canResetData && { resetData: socle.resetData }),
  });
}

/** Rend `fn` exécutée dans la portée de son fournisseur : tout socle reçu en argument est remplacé par cette portée. */
export function inScope(registry, moduleId, fn) {
  if (typeof fn !== 'function') return fn;
  // Les résolveurs peuvent être inscrits avant l'assemblage des services. Résoudre à l'appel.
  return (...args) => {
    const scope = scopesByRegistry.get(registry)?.get(moduleId);
    const mapped = args.map((arg) => {
      if (!arg || typeof arg !== 'object' || arg.registry !== registry || !arg.modules) return arg;
      if (!scope) throw new DomainError('LAYER_VIOLATION', `Portée indisponible pour ${moduleId}.`, { principle: 'P1', module: moduleId });
      return scope;
    });
    return scope ? runWithModuleScope(scope, () => fn(...mapped)) : fn(...mapped);
  };
}
