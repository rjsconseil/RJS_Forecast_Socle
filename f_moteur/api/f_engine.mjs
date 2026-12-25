// MOTEUR DE FINANCEMENT — Point d'entrée du serveur : monte les organes d'un assemblage et rend un moteur prêt à servir.
//
//   f_createEngine({ pool })                                    le moteur seul, sur sa propre base
//   f_createEngine({ providers: [host], context: site })        le moteur chez un hôte qui tient lui-même ses objets
//
// Un organe est joignable par son nom (`engine.envelopes.createEnvelope(ctx, input)`), un levier aussi par son adresse
// (`engine.services.handle(ctx, { method: 'POST', path: '/envelopes', body })`). `ctx` porte le profil servi : { userId }.
import { F_ENGINE_ORGANS, F_ENGINE_VERSION } from '../shared/f_manifest.mjs';
import { f_assemble } from '../shared/f_assembly.mjs';
import { F_DEFAULT_SCHEMA } from '../base-de-donnees/f_names.mjs';

/** Le code d'un organe est dans `f_<organe>/f_<organe>.mjs`, qui exporte `f_mount` : aucune autre liste ne les nomme. */
const F_MOUNTS = Object.fromEntries(await Promise.all(F_ENGINE_ORGANS.map(async ({ id }) => [id, (await import(`./f_${id}/f_${id}.mjs`)).f_mount])));

const f_localToday = () => new Date().toLocaleDateString('sv-SE');

/** Nom de la fonction qui porte un levier : `F_EXT_L_createEnvelope` → `createEnvelope`. */
export const f_leverName = (piston) => piston.slice('F_EXT_L_'.length);

/**
 * Ce qu'un organe peut employer : ceux dont il a besoin (`requires`), ceux dont eux-mêmes ont besoin, et ceux avec qui il se monte
 * (`together`). Le reste lui est fermé : un organe retiré ne peut donc manquer à personne sans que sa fiche le dise.
 */
function f_neighbours(organ, organs, parts) {
  const reachable = new Set(organ.together);
  const follow = (id) => {
    if (reachable.has(id)) return;
    reachable.add(id);
    organs.find((other) => other.id === id).requires?.forEach(follow);
  };
  organ.requires?.forEach(follow);
  return new Proxy({}, {
    get(_target, id) {
      if (!reachable.has(id)) throw new Error(`Organe ${organ.code} : « ${String(id)} » n’est pas dans ses besoins (requires, together).`);
      if (!parts[id]) throw new Error(`Organe ${organ.code} : « ${id} » n’est pas encore monté.`);
      return parts[id];
    },
  });
}

/** Gardes ou suites, celles des organes puis celles des fournisseurs, rangées par genre et par mode (`create`, `update`). */
function f_pistonsOf(family, verb, { catalog, provided }, parts) {
  const own = catalog.organs.flatMap((organ) => Object.entries(organ[family] ?? {}).map(([name, { kind, mode }]) => ({ name, kind, mode, run: parts[organ.id][family]?.[name] })));
  const plugged = provided.flatMap(({ name, value }) => [value].flat().map((given) => (typeof given === 'function' ? { name, run: given } : { name, kind: given.kind, mode: given.mode, run: given[verb] })));
  const all = [...own, ...plugged];
  for (const { name, kind, run } of all) {
    if (typeof run !== 'function') throw new Error(`${name} : fonction « ${verb} » attendue.`);
    if (kind && !Object.hasOwn(catalog.kinds, kind)) throw new Error(`${name} : genre inconnu « ${kind} ».`);
  }
  const sorted = new Map();
  return (kind, mode) => {
    const key = `${kind}|${mode}`;
    if (!sorted.has(key)) sorted.set(key, all.filter((p) => (p.kind ?? kind) === kind && (p.mode ?? mode) === mode).map((p) => p.run));
    return sorted.get(key);
  };
}

/**
 * Monte le moteur.
 * @param {{
 *   assembly?: ReturnType<typeof f_assemble>, organs?: readonly any[], providers?: readonly Record<string, any>[], locale?: string,
 *   pool?: any, schema?: string, sensors?: boolean, keepResults?: boolean, today?: () => string, context?: any,
 * }} [options]
 *   `assembly`     un assemblage déjà fait ; sinon `organs`, `providers` et `locale` le décrivent (voir f_assembly.mjs)
 *   `pool`         connexions `pg` ; `schema` et `sensors` : comme à l'installation
 *   `keepResults`  une lecture garde ses résultats en base pour la suivante
 *   `today`        le jour servi, AAAA-MM-JJ
 *   `context`      ce que l'hôte veut retrouver dans ses branchements ; le moteur ne le lit pas
 */
export function f_createEngine({ assembly, organs, providers, locale, pool = null, schema = F_DEFAULT_SCHEMA, sensors = true, keepResults = true, today = f_localToday, context = null } = {}) {
  const assembled = assembly ?? f_assemble({ organs, providers, locale });
  const { catalog } = assembled;
  const parts = {};
  let pistons = null;
  const setup = Object.freeze({
    assembly: assembled, pool, schema, sensors, keepResults, today, context, parts,
    guardsOf: (kind, mode) => pistons.guards(kind, mode),
    hooksOf: (kind, mode) => pistons.hooks(kind, mode),
  });
  for (const organ of catalog.organs) {
    const mount = organ.mount ?? F_MOUNTS[organ.id];
    parts[organ.id] = Object.freeze(mount ? mount(f_neighbours(organ, catalog.organs, parts), setup) : {});
    for (const name of Object.keys(organ.levers ?? {})) {
      if (parts[organ.id][f_leverName(name)] === undefined) throw new Error(`Organe ${organ.code} : ${name} n’a pas de fonction « ${f_leverName(name)} ».`);
    }
  }
  pistons = {
    guards: f_pistonsOf('guards', 'check', { catalog, provided: assembled.guards }, parts),
    hooks: f_pistonsOf('hooks', 'after', { catalog, provided: assembled.hooks }, parts),
  };
  return Object.freeze({ ...parts, version: F_ENGINE_VERSION, assembly: assembled });
}
