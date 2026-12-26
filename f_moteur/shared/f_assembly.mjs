// MOTEUR DE FINANCEMENT — Assemblage : les organes choisis et tout ce que l'hôte y branche, réunis une fois en un ensemble figé.
// L'installation de la base et le serveur partent du même assemblage : ils ne peuvent pas se contredire.
//
// Un fournisseur est un objet ordinaire (un module de l'hôte, par exemple) : ses clés `F_EXT_*` sont ses branchements, ses autres clés
// sont ignorées. Chaque prise dit comment réunir ce que plusieurs fournisseurs lui donnent :
//   single   un seul fournisseur la remplit
//   merge    des objets réunis en profondeur ; deux valeurs au même endroit sont refusées
//   map      des entrées réunies ; deux entrées du même nom sont refusées
//   list     des listes mises bout à bout
// Les gardes, les suites et les leviers (F_EXT_G_*, F_EXT_H_*, F_EXT_L_*) portent le nom que leur fournisseur leur donne.
// Sans aucun fournisseur, le moteur se monte quand même : il démarre à vide.
import { f_isExtensionName, f_letterOf, f_stageOf } from './f_grammar.mjs';
import { F_ENGINE_ORGANS, f_assembleCatalog } from './f_manifest.mjs';
import { f_createMessages } from './f_messages.mjs';
import { f_createVocabulary } from './f_states.mjs';

const F_FREE_FAMILIES = Object.freeze({ G: 'guards', H: 'hooks', L: 'levers' });

const f_isGroup = (value) => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

function f_join(into, value, path, deep) {
  const joined = { ...into };
  for (const [key, inside] of Object.entries(value)) {
    if (!Object.hasOwn(joined, key)) joined[key] = inside;
    else if (deep && f_isGroup(joined[key]) && f_isGroup(inside)) joined[key] = f_join(joined[key], inside, `${path}.${key}`, deep);
    else throw new Error(`« ${path}.${key} » est déjà branché par un autre fournisseur.`);
  }
  return joined;
}

const F_MODES = {
  single(before, value) {
    if (before !== undefined) throw new Error('un autre fournisseur remplit déjà cette prise.');
    return value;
  },
  merge: (before = {}, value, name) => f_join(before, value, name, true),
  map: (before = {}, value, name) => f_join(before, value, name, false),
  list(before = [], value, name, provider) {
    if (!Array.isArray(value)) throw new Error('une liste est attendue.');
    return [...before, ...value.map((item) => ({ ...item, provider }))];
  },
};

/**
 * Ce que les fournisseurs branchent : une valeur par prise, et les gardes, suites et leviers dans l'ordre reçu.
 * @returns {{ plugs: Record<string, any>, guards: any[], hooks: any[], levers: any[] }}
 */
function f_collectPlugs(sockets, providers) {
  const plugs = {};
  const free = { guards: [], hooks: [], levers: [] };
  providers.forEach((given, i) => {
    const provider = given.id ?? `fournisseur ${i + 1}`;
    for (const [name, value] of Object.entries(given)) {
      if (!name.startsWith('F_EXT_') || value === undefined) continue;
      try {
        const family = F_FREE_FAMILIES[f_letterOf(name)];
        if (family) free[family].push(Object.freeze({ name, provider, value }));
        else if (sockets[name]) plugs[name] = F_MODES[sockets[name]](plugs[name], value, name, provider);
        else throw new Error(f_isExtensionName(name) ? 'aucun organe monté n’a cette prise.' : 'ce nom ne suit pas la grammaire des pistons.');
      } catch (cause) {
        throw new Error(`${provider} · ${name} : ${cause.message}`, { cause });
      }
    }
  });
  return { plugs, ...free };
}

/**
 * Branchements SQL (F_EXT_sql), de deux sortes :
 *   { bus: 'F_EXT_0_movements', from, select }         des lignes de l'hôte, branchées sur une prise de l'étage 0
 *   { piston: 'F_EXT_6_loans', sql, reading?, position? }  un piston de plus, et la lecture qui le sert
 */
function f_sortSqlPlugs(entries, catalog) {
  const branches = [];
  const pistons = [...catalog.pistons];
  const readings = { ...catalog.readings };
  for (const entry of entries) {
    const refuse = (message) => { throw new Error(`${entry.provider} · F_EXT_sql : ${message}`); };
    if (entry.bus) {
      if (!Object.hasOwn(catalog.buses, entry.bus)) refuse(`aucun organe monté n’a la prise « ${entry.bus} ».`);
      branches.push(entry);
    } else if (entry.piston) {
      const { piston: name, sql, reading, position, provider } = entry;
      if (!f_stageOf(name)) refuse(`« ${name} » : un piston ajouté se place aux étages 1 à 9.`);
      if (pistons.some((p) => p.name === name)) refuse(`le piston « ${name} » existe déjà.`);
      pistons.push(Object.freeze({ name, sql, stage: f_stageOf(name), provider }));
      if (reading) {
        if (Object.hasOwn(readings, reading)) refuse(`la lecture « ${reading} » existe déjà.`);
        readings[reading] = Object.freeze({ piston: name, position: position ?? 100 + pistons.length, provider });
      }
    } else refuse('« bus » ou « piston » attendu.');
  }
  pistons.sort((a, b) => a.stage - b.stage || (a.name < b.name ? -1 : 1));
  return { branches: Object.freeze(branches), pistons: Object.freeze(pistons), readings: Object.freeze(readings) };
}

export const F_DEFAULT_LOCALE = 'en';
export const F_SUPPORTED_LOCALES = Object.freeze(['en', 'fr']);

/**
 * Normalise la langue demandée avec repli déterministe vers `F_DEFAULT_LOCALE` (`'en'`).
 * Accepte les codes simples (`'fr'`, `'en'`) et les balises régionales (`'fr-FR'`, `'en-US'`).
 * @param {string | null | undefined} requested
 * @returns {{ locale: string, requestedLocale: string | null, localeFallback: boolean }}
 */
export function f_resolveLocale(requested) {
  if (requested === undefined || requested === null || String(requested).trim() === '') {
    return { locale: F_DEFAULT_LOCALE, requestedLocale: null, localeFallback: false };
  }
  const raw = String(requested).trim();
  const base = raw.toLowerCase().split(/[-_]/)[0];
  if (F_SUPPORTED_LOCALES.includes(base)) {
    return { locale: base, requestedLocale: raw, localeFallback: false };
  }
  return { locale: F_DEFAULT_LOCALE, requestedLocale: raw, localeFallback: true };
}

/**
 * Le moteur assemblé : catalogue, mots, textes et branchements.
 * @param {{ organs?: readonly any[], providers?: readonly Record<string, any>[], locale?: string }} [options]
 */
export function f_assemble({ organs = F_ENGINE_ORGANS, providers = [], locale = F_DEFAULT_LOCALE } = {}) {
  const { locale: resolvedLocale, requestedLocale, localeFallback } = f_resolveLocale(locale);
  const sockets = Object.assign({}, ...organs.map((organ) => organ.sockets));
  const { plugs, guards, hooks, levers } = f_collectPlugs(sockets, providers);
  const catalog = f_assembleCatalog(organs, { schema: plugs.F_EXT_C_schema });
  const { branches, pistons, readings } = f_sortSqlPlugs(plugs.F_EXT_sql ?? [], catalog);
  const names = new Set(Object.values(F_FREE_FAMILIES).flatMap((family) => Object.keys(catalog[family])));
  for (const { name, provider } of [...guards, ...hooks, ...levers]) {
    if (names.has(name)) throw new Error(`${provider} · ${name} : ce piston existe déjà.`);
    names.add(name);
  }
  return Object.freeze({
    locale: resolvedLocale,
    requestedLocale,
    localeFallback,
    catalog: Object.freeze({ ...catalog, pistons, readings }),
    vocabulary: f_createVocabulary(catalog.lists, { overrides: plugs.F_EXT_T_vocabulary, locale: resolvedLocale }),
    messages: f_createMessages(catalog.messages, { overrides: plugs.F_EXT_T_messages, locale: resolvedLocale }),
    plugs: Object.freeze(plugs),
    guards: Object.freeze(guards), hooks: Object.freeze(hooks), levers: Object.freeze(levers),
    branches,
  });
}
