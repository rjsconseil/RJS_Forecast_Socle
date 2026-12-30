// MOTEUR 2IAM (2M_) — Point d'entrée runtime : monte les deux parties (2M1–2M5 Générale, 2M6–2M10 Orientée 2IAM) avec isolation Proxy.
import { _2M_DEFAULT_SCHEMA } from '../base-de-donnees/2m_names.mjs';
import { _2m_assemble } from '../shared/2m_assembly.mjs';
import { _2M_ENGINE_ORGANS, _2M_ENGINE_VERSION } from '../shared/2m_manifest.mjs';

const _2M_MOUNTS = Object.fromEntries(
  await Promise.all(_2M_ENGINE_ORGANS.map(async ({ id }) => [id, (await import(`./2m_${id}/2m_${id}.mjs`))._2m_mount])),
);

const _2m_nowIso = () => new Date().toISOString();
const _2m_localToday = () => new Date().toLocaleDateString('sv-SE');

/** Nom de méthode porté par un levier : `2M_EXT_L_checkIntegrity` → `checkIntegrity`. */
export const _2m_leverName = (piston) => piston.slice('2M_EXT_L_'.length);

/**
 * Cloisonnement runtime par Proxy : chaque organe ne voit QUE ses dépendances déclarées (`requires` transitif + `together`).
 * Empêche physiquement la Partie I Générale d'accéder à un organe de la Partie II Orientée 2IAM.
 */
function _2m_neighbours(organ, organs, parts) {
  const reachable = new Set(organ.together ?? []);
  const follow = (id) => {
    if (reachable.has(id)) return;
    reachable.add(id);
    organs.find((other) => other.id === id)?.requires?.forEach(follow);
  };
  organ.requires?.forEach(follow);
  return new Proxy({}, {
    get(_target, id) {
      if (!reachable.has(id)) {
        throw new Error(`Organe ${organ.code} (${organ.part}) : accès interdit à « ${String(id)} » (absent de requires/together).`);
      }
      if (!parts[id]) {
        throw new Error(`Organe ${organ.code} : « ${String(id)} » n’est pas encore monté.`);
      }
      return parts[id];
    },
  });
}

function _2m_pistonsOf(family, verb, { catalog, provided }, parts) {
  const own = catalog.organs.flatMap((organ) => Object.entries(organ[family] ?? {}).map(([name, { kind, mode }]) => ({
    name,
    kind,
    mode,
    run: parts[organ.id][family]?.[name],
  })));
  const plugged = provided.flatMap(({ name, value }) => [value].flat().map((given) => (
    typeof given === 'function'
      ? { name, run: given }
      : { name, kind: given.kind, mode: given.mode, run: given[verb] }
  )));
  const all = [...own, ...plugged];
  for (const { name, run } of all) {
    if (typeof run !== 'function') throw new Error(`${name} : fonction « ${verb} » attendue.`);
  }
  const cache = new Map();
  return (kind, mode) => {
    const key = `${kind}|${mode}`;
    if (!cache.has(key)) {
      cache.set(key, all.filter((p) => (p.kind ?? kind) === kind && (p.mode ?? mode) === mode).map((p) => p.run));
    }
    return cache.get(key);
  };
}

/**
 * Monte le Moteur 2IAM prêt à servir (en mode autonome nu ou avec des branchements hôtes `2M_EXT_*`).
 */
export function _2m_createEngine({
  assembly,
  organs,
  providers,
  locale,
  pool = null,
  schema = _2M_DEFAULT_SCHEMA,
  sensors = true,
  keepResults = true,
  clock = _2m_nowIso,
  today = _2m_localToday,
  context = null,
} = {}) {
  if (assembly && (organs || providers || locale)) {
    throw new Error('_2m_createEngine : fournir soit « assembly », soit « organs / providers / locale », jamais les deux ensemble.');
  }
  const assembled = assembly ?? _2m_assemble({ organs, providers, locale });
  const { catalog } = assembled;
  const parts = {};
  let pistons = null;

  const setup = Object.freeze({
    assembly: assembled,
    pool,
    schema,
    sensors,
    keepResults,
    clock,
    today,
    context,
    parts,
    guardsOf: (kind, mode) => pistons.guards(kind, mode),
    hooksOf: (kind, mode) => pistons.hooks(kind, mode),
  });

  for (const organ of catalog.organs) {
    const mount = organ.mount ?? _2M_MOUNTS[organ.id];
    parts[organ.id] = Object.freeze(mount ? mount(_2m_neighbours(organ, catalog.organs, parts), setup) : {});
    for (const name of Object.keys(organ.levers ?? {})) {
      if (parts[organ.id][_2m_leverName(name)] === undefined) {
        throw new Error(`Organe ${organ.code} : ${name} n’a pas de méthode « ${_2m_leverName(name)} ».`);
      }
    }
  }

  pistons = {
    guards: _2m_pistonsOf('guards', 'check', { catalog, provided: assembled.guards }, parts),
    hooks: _2m_pistonsOf('hooks', 'after', { catalog, provided: assembled.hooks }, parts),
  };

  return Object.freeze({
    ...parts,
    version: _2M_ENGINE_VERSION,
    schema,
    assembly: assembled,
  });
}
