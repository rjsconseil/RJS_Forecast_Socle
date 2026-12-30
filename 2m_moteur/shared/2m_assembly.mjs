// MOTEUR 2IAM (2M_) — Assemblage : réunit les organes choisis et les branchements 2M_EXT_* d'un hôte (ou démarre nu).
import { _2m_isExtensionName, _2m_letterOf, _2m_stageOf } from './2m_grammar.mjs';
import { _2M_ENGINE_ORGANS, _2m_assembleCatalog } from './2m_manifest.mjs';
import { _2m_createMessages } from './2m_messages.mjs';
import { _2m_createVocabulary } from './2m_states.mjs';

export const _2M_DEFAULT_LOCALE = 'fr';
export const _2M_SUPPORTED_LOCALES = Object.freeze(['fr', 'en']);

const _2M_FREE_FAMILIES = Object.freeze({
  G: 'guards',
  H: 'hooks',
  L: 'levers',
  P: 'projections',
  R: 'reconcilers',
  E: 'emitters',
});

const _2m_isPlainObject = (v) => v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;

function _2m_join(into, value, path, deep) {
  const out = { ...into };
  for (const [key, inside] of Object.entries(value)) {
    if (!Object.hasOwn(out, key)) out[key] = inside;
    else if (deep && _2m_isPlainObject(out[key]) && _2m_isPlainObject(inside)) out[key] = _2m_join(out[key], inside, `${path}.${key}`, deep);
    else throw new Error(`« ${path}.${key} » est déjà branché par un autre fournisseur.`);
  }
  return out;
}

const _2M_SOCKET_MODES = Object.freeze({
  single(before, value) {
    if (before !== undefined) throw new Error('un autre fournisseur remplit déjà cette prise.');
    return value;
  },
  merge: (before = {}, value, name) => _2m_join(before, value, name, true),
  map: (before = {}, value, name) => _2m_join(before, value, name, false),
  list(before = [], value, _name, provider) {
    if (!Array.isArray(value)) throw new Error('une liste est attendue.');
    return [...before, ...value.map((item) => ({ ...item, provider }))];
  },
});

export function _2m_resolveLocale(requested) {
  if (requested === undefined || requested === null || String(requested).trim() === '') {
    return { locale: _2M_DEFAULT_LOCALE, requestedLocale: null, localeFallback: false };
  }
  const raw = String(requested).trim();
  const base = raw.toLowerCase().split(/[-_]/)[0];
  if (_2M_SUPPORTED_LOCALES.includes(base)) return { locale: base, requestedLocale: raw, localeFallback: false };
  return { locale: _2M_DEFAULT_LOCALE, requestedLocale: raw, localeFallback: true };
}

function _2m_collectPlugs(sockets, providers) {
  const plugs = {};
  const free = { guards: [], hooks: [], levers: [], projections: [], reconcilers: [], emitters: [] };
  providers.forEach((given, i) => {
    const provider = given?.id ?? `fournisseur-${i + 1}`;
    for (const [name, value] of Object.entries(given ?? {})) {
      if (!name.startsWith('2M_EXT_') || value === undefined) continue;
      try {
        const family = _2M_FREE_FAMILIES[_2m_letterOf(name)];
        if (sockets[name]) {
          plugs[name] = _2M_SOCKET_MODES[sockets[name].mode](plugs[name], value, name, provider);
        } else if (family) {
          free[family].push(Object.freeze({ name, provider, value }));
        } else {
          throw new Error(_2m_isExtensionName(name)
            ? 'aucun organe monté ne déclare cette prise.'
            : 'ce nom ne respecte pas la grammaire 2M_EXT_* (table fermée C,G,H,L,T,P,R,E).');
        }
      } catch (cause) {
        throw new Error(`${provider} · ${name} : ${cause.message}`, { cause });
      }
    }
  });
  return { plugs, ...free };
}

function _2m_sortSqlPlugs(entries, catalog) {
  const branches = [];
  const pistons = [...catalog.pistons];
  for (const entry of entries) {
    const refuse = (msg) => { throw new Error(`${entry.provider} · 2M_EXT_sql : ${msg}`); };
    if (entry.bus) {
      if (!Object.hasOwn(catalog.buses, entry.bus)) refuse(`prise étage 0 inconnue « ${entry.bus} ».`);
      if (typeof entry.from !== 'string' || !entry.from.trim()) refuse(`prise « ${entry.bus} » : clause « from » non vide attendue.`);
      if (!_2m_isPlainObject(entry.select)) refuse(`prise « ${entry.bus} » : objet « select » attendu.`);
      branches.push(Object.freeze({ ...entry, select: Object.freeze({ ...entry.select }) }));
    } else if (entry.piston) {
      const stage = _2m_stageOf(entry.piston);
      if (stage === null || stage < 7 || stage > 9) {
        refuse(`« ${entry.piston} » : un piston SQL ajouté par l’hôte se place exclusivement aux étages 7 à 9.`);
      }
      if (typeof entry.sql !== 'string' || !entry.sql.trim()) {
        refuse(`« ${entry.piston} » : texte SQL non vide attendu.`);
      }
      if (pistons.some((p) => p.name === entry.piston)) refuse(`le piston « ${entry.piston} » existe déjà.`);
      pistons.push(Object.freeze({ name: entry.piston, sql: entry.sql, stage, provider: entry.provider }));
    } else {
      refuse('propriété « bus » ou « piston » attendue.');
    }
  }
  pistons.sort((a, b) => a.stage - b.stage || (a.name < b.name ? -1 : 1));
  return { branches: Object.freeze(branches), pistons: Object.freeze(pistons) };
}

/**
 * Assemble le moteur 2IAM à partir des organes et fournisseurs déclarés.
 * Sans aucun fournisseur, le moteur se monte entièrement nu (mode autonome).
 * @param {{ organs?: readonly any[], providers?: readonly Record<string, any>[], locale?: string }} [options]
 */
export function _2m_assemble({ organs = _2M_ENGINE_ORGANS, providers = [], locale = _2M_DEFAULT_LOCALE } = {}) {
  const { locale: resolvedLocale, requestedLocale, localeFallback } = _2m_resolveLocale(locale);
  const rawCatalog = _2m_assembleCatalog(organs);
  const { plugs, guards, hooks, levers, projections, reconcilers, emitters } = _2m_collectPlugs(rawCatalog.sockets, providers);
  const catalog = plugs['2M_EXT_C_schema'] ? _2m_assembleCatalog(organs, { schema: plugs['2M_EXT_C_schema'] }) : rawCatalog;
  const { branches, pistons } = _2m_sortSqlPlugs(plugs['2M_EXT_sql'] ?? [], catalog);
  return Object.freeze({
    locale: resolvedLocale,
    requestedLocale,
    localeFallback,
    catalog: Object.freeze({ ...catalog, pistons }),
    vocabulary: _2m_createVocabulary(catalog.lists, { overrides: plugs['2M_EXT_T_vocabulary'], locale: resolvedLocale }),
    messages: _2m_createMessages(catalog.messages, { overrides: plugs['2M_EXT_T_messages'], locale: resolvedLocale }),
    plugs: Object.freeze(plugs),
    guards: Object.freeze(guards),
    hooks: Object.freeze(hooks),
    levers: Object.freeze(levers),
    projections: Object.freeze(projections),
    reconcilers: Object.freeze(reconcilers),
    emitters: Object.freeze(emitters),
    branches,
  });
}
