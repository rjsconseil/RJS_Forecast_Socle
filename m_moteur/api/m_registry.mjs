// Registre des modules du socle et des natures d'objets qu'ils déclarent.
// Source unique pour la politique d'identité, les collections persistées, les références
// contrôlées par Object Management et les niveaux fonctionnels (1 noyau, 2 middleware, 3 application).

export const LEVELS = {
  0: 'Transverse',
  1: 'Niveau 1 · Noyau',
  2: 'Niveau 2 · Middleware',
  3: 'Niveau 3 · Application',
};

/**
 * Contrat d'un module :
 * {
 *   id, label, level (0 transverse, 1, 2, 3), dependsOn: [moduleId],
 *   kinds: { kindName: { collection, prefix, label, section?, references: { field: { kind, required?, sameUser? } } } },
 *     // section : section propriétaire (catalogue `sections.json`), déduite de la collection si elle n'est pas donnée
 *   parameters: [ParameterDefinition],   // administrés par le module Administration
 *   variables:  [VariableDefinition],    // données sources des calculs (calc/metrics)
 *   metrics:    [MetricDefinition],      // chiffres présentés, formule par défaut administrable
 *   checks(state, socle) => Check[],     // contrôles d'intégrité propres au domaine
 *   extensions: { coreProjectContext?(state, projectId), ... }, // points d'extension vers les niveaux inférieurs
 *   signature: 'sig:app:<id>',           // niveau 3 : l'identité que ses appels portent vers les services
 *   servicesAppeles: [moduleId],         // niveau 3 : les middlewares qui la servent, directement ou à travers un autre
 *   profilServices: { moduleId: { paramètre: valeur } }, // niveau 3 : ce qu'elle attend de chacun, commun à tous ses appels
 *   facades: ['ouvrirX'],                // niveau 2 : fonctions qui rendent un service ouvert au nom de l'appelant
 *   alias: ['autre nom'],                // autres noms sous lesquels sa page d'administration s'ouvre
 *   compositions: { name: (tx, input, socle) => result },     // créations composées orchestrées par Object Management
 *   setup(socle) => service,              // services exposés sous socle.modules[id]
 *   routes(socle) => [[method, path, handler]],
 * }
 */
import { SYSTEM_KEYS } from './m_storage/m_schemas.mjs';
import { inScope } from './m_scope.mjs';
import { SECTION_FLOWS, SECTION_LIST, sectionByKey, sectionOfCollection } from './m_services/m_sections.mjs';
import { RE_PREFIXE_MOTEUR, estNomMExtValide } from '../shared/m_grammar.mjs';

/** Le rôle d'un module de niveau 2 : `metier` (défaut), `technique` (sert les middlewares métier) ou `transverse` (sert métier et applications). */
export const MIDDLEWARE_ROLES = { metier: 'Middleware métier', technique: 'Middleware technique', transverse: 'Middleware transverse' };
export const middlewareRole = (mod) => (mod.level === 2 ? mod.role ?? 'metier' : null);

/** Règle A1 (runtime) : le préfixe `M_` / `m_` est réservé au moteur hors `M_EXT_*`. */

function verifierNomHorsMoteur(estMoteur, nom, quoi) {
  if (estMoteur) return;
  if (typeof nom === 'string' && RE_PREFIXE_MOTEUR.test(nom)) {
    throw new Error(`Préfixe réservé au moteur (A1) : ${quoi} « ${nom} » ne peut pas commencer par M_ ou m_.`);
  }
}

const RE_SIGNATURE = /^[a-z0-9][a-z0-9:_-]{2,63}$/;
const nomSimple = (nom) => String(nom ?? '').normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toLowerCase();

export class Registry {
  constructor() {
    this.modules = new Map();
    this.kinds = new Map();
    this.prefixes = new Map();
    /** Registre des points d'extension `M_EXT_*` déclarés par les modules (`nom → [{ module, valeur }]`). */
    this.extensionsM = new Map();
  }

  register(mod) {
    if (typeof mod.id !== 'string' || !mod.id.trim() || mod.id === '__proto__') throw new Error('Identifiant de module invalide.');
    const estMoteur = Boolean(mod.moteur);
    verifierNomHorsMoteur(estMoteur, mod.id, 'le module');
    if (this.modules.has(mod.id)) throw new Error(`Module déjà enregistré : ${mod.id}`);
    if (!Number.isInteger(mod.level) || !Object.hasOwn(LEVELS, mod.level)) throw new Error(`Niveau invalide pour ${mod.id} : ${mod.level}.`);
    if (mod.role != null && (mod.level !== 2 || !Object.hasOwn(MIDDLEWARE_ROLES, mod.role))) throw new Error(`Rôle de middleware invalide pour ${mod.id} : ${mod.role}.`);
    for (const dep of mod.dependsOn ?? []) {
      const d = this.modules.get(dep);
      if (!d) throw new Error(`Le module ${mod.id} dépend de ${dep}, absent ou enregistré après lui.`);
      if (d.level > mod.level && d.level !== 0) {
        throw new Error(`Dépendance interdite : ${mod.id} (niveau ${mod.level}) ne peut pas dépendre de ${dep} (niveau ${d.level}).`);
      }
      // P6 · Middlewares typés : qui sert qui, au niveau 2.
      const role = middlewareRole(mod);
      const target = middlewareRole(d);
      if (role === 'metier' && target === 'metier') throw new Error(`Middlewares indépendants : ${mod.id} et ${dep} sont deux middlewares métier, aucun ne dépend de l'autre.`);
      if (role && role !== 'metier' && d.level === 2) throw new Error(`Un middleware ${role} (${mod.id}) ne s'appuie que sur le niveau du dessous, pas sur ${dep}.`);
      if (target === 'technique' && mod.level > 2) throw new Error(`Le middleware technique ${dep} sert les middlewares métier, pas l'application ${mod.id}.`);
    }
    this.#verifierApplication(mod);
    // Validation des clés d'extension M_EXT_* déclarées sur le module.
    const extDeclarees = [];
    for (const [cle, valeur] of Object.entries(mod)) {
      if (!cle.startsWith('M_EXT_')) continue;
      if (!estNomMExtValide(cle)) {
        throw new Error(`Extension invalide sur ${mod.id} : « ${cle} » ne respecte pas la grammaire M_EXT_.`);
      }
      extDeclarees.push([cle, valeur]);
    }
    // Valider la déclaration entière avant de publier la moindre nature. Un refus ne laisse
    // ni préfixe orphelin ni collection attribuée à un module qui n'existe pas.
    const pending = new Map();
    const prefixes = new Set(this.prefixes.keys());
    const collections = new Set([...SYSTEM_KEYS, ...this.collections()]);
    for (const [kind, def] of Object.entries(mod.kinds ?? {})) {
      verifierNomHorsMoteur(estMoteur, kind, 'la nature');
      verifierNomHorsMoteur(estMoteur, def.collection, `la collection de ${kind}`);
      verifierNomHorsMoteur(estMoteur, def.prefix, `le préfixe de ${kind}`);
      if (this.kinds.has(kind)) throw new Error(`Nature d'objet déjà déclarée : ${kind}`);
      if (!def.prefix || typeof def.prefix !== 'string' || def.prefix.includes('_')) throw new Error(`Préfixe d'ID invalide pour ${kind}.`);
      if (prefixes.has(def.prefix)) throw new Error(`Préfixe d'ID déjà utilisé : ${def.prefix}`);
      if (typeof def.collection !== 'string' || !def.collection || collections.has(def.collection)) {
        throw new Error(`Collection invalide, réservée ou déjà utilisée pour ${kind} : ${def.collection}.`);
      }
      if (def.onDemand !== undefined && typeof def.onDemand !== 'boolean') throw new Error(`« onDemand » doit valoir true ou false pour la nature ${kind}.`);
      if (def.onDemand && (def.selfOwned || def.reserve)) throw new Error(`La nature ${kind} ne peut pas être lue à la demande : elle porte l'identité ou des lignes réservées.`);
      // Un fait, une section propriétaire : la section d'une nature est celle de sa collection dans le catalogue.
      const section = sectionOfCollection(def.collection);
      if (def.section !== undefined && !sectionByKey(def.section)) throw new Error(`Section inconnue pour la nature ${kind} : ${def.section}`);
      if (def.section !== undefined && def.section !== section) {
        throw new Error(`La nature ${kind} se déclare dans la section ${def.section}, mais sa collection ${def.collection} est rangée dans ${section} (sections.json).`);
      }
      // P1 · Sens unique sur les références déclarées : une nature ne référence jamais un niveau supérieur.
      for (const [refField, ref] of Object.entries(def.references ?? {})) {
        const target = pending.get(ref?.kind) ?? this.kinds.get(ref?.kind);
        if (target && target.level > mod.level && target.level !== 0) {
          throw new Error(`Référence interdite : ${kind}.${refField} (niveau ${mod.level}) ne peut pas référencer ${ref.kind} (niveau ${target.level}).`);
        }
      }
      pending.set(kind, { references: {}, ...def, kind, module: mod.id, level: mod.level, domain: mod.label, section });
      prefixes.add(def.prefix);
      collections.add(def.collection);
    }
    // P4 · Lecture déclarée : on ne lit que ses natures et celles de ses dépendances.
    for (const kind of mod.reads ?? []) {
      const owner = (pending.get(kind) ?? this.kinds.get(kind))?.module;
      if (!owner) throw new Error(`Lecture déclarée par ${mod.id} sur une nature inconnue : ${kind}`);
      if (owner !== mod.id && !(mod.dependsOn ?? []).includes(owner)) {
        throw new Error(`Lecture interdite : ${mod.id} déclare lire « ${kind} », propriété de ${owner}, dont il ne dépend pas.`);
      }
    }
    for (const [kind, def] of pending) {
      this.kinds.set(kind, def);
      this.prefixes.set(def.prefix, kind);
    }
    for (const [cle, valeur] of extDeclarees) {
      if (!this.extensionsM.has(cle)) this.extensionsM.set(cle, []);
      this.extensionsM.get(cle).push({ module: mod.id, valeur });
    }
    this.modules.set(mod.id, mod);
    return mod;
  }

  /** Une application signe ses appels et déclare tous les middlewares qui la servent (voir m_settings/m_app_services.mjs). */
  #verifierApplication(mod) {
    if (mod.signature === undefined) {
      if (mod.servicesAppeles || mod.profilServices) throw new Error(`Le module ${mod.id} déclare des services appelés sans signature.`);
      return;
    }
    if (mod.level !== 3) throw new Error(`Seule une application (niveau 3) signe ses appels : ${mod.id} est de niveau ${mod.level}.`);
    if (!RE_SIGNATURE.test(mod.signature)) throw new Error(`Signature invalide pour ${mod.id} : ${mod.signature}.`);
    for (const m of this.modules.values()) if (m.signature === mod.signature) throw new Error(`Signature déjà prise par ${m.id} : ${mod.signature}.`);
    const accessibles = new Set();
    const suivre = (ids) => { for (const id of ids ?? []) if (!accessibles.has(id)) { accessibles.add(id); suivre(this.modules.get(id).dependsOn); } };
    suivre(mod.dependsOn);
    const services = mod.servicesAppeles ?? [];
    for (const id of services) {
      if (!accessibles.has(id) || this.modules.get(id).level !== 2) throw new Error(`Service inconnu de ${mod.id} : ${id} n'est pas un middleware de ses dépendances.`);
    }
    for (const id of mod.dependsOn ?? []) {
      if (this.modules.get(id).level === 2 && !services.includes(id)) throw new Error(`${mod.id} dépend de ${id} sans le déclarer dans ses services appelés.`);
    }
  }

  /** Le module désigné par son identifiant, son nom ou l'un de ses alias, sans tenir compte des majuscules, accents et espaces. */
  moduleNomme(nom) {
    const cle = nomSimple(nom);
    return cle ? [...this.modules.values()].find((m) => [m.id, m.label, ...(m.alias ?? [])].some((n) => nomSimple(n) === cle)) ?? null : null;
  }

  kind(kind) {
    const def = this.kinds.get(kind);
    if (!def) throw new Error(`Nature d'objet inconnue : ${kind}`);
    return def;
  }

  kindOfId(id) {
    if (typeof id !== 'string') return null;
    return this.prefixes.get(id.split('_')[0]) ?? null;
  }

  collections() {
    return [...this.kinds.values()].map((k) => k.collection);
  }

  /** Collections lues à la demande : jamais chargées avec la partition d'un user (voir m_storage/m_on_demand.mjs). */
  onDemandCollections() {
    return [...this.kinds.values()].filter((k) => k.onDemand).map((k) => k.collection);
  }

  /** Nature racine d'identité / locataire (`selfOwned: true`), ou `null` si aucun module n'en déclare. */
  tenantKind() {
    for (const def of this.kinds.values()) if (def.selfOwned) return def.kind;
    return null;
  }

  /** Éléments déclarés par l'ensemble des modules (paramètres, variables, métriques…). */
  collect(field) {
    // P1 : les fonctions déclarées (résolveurs, migrations, validations) s'exécutent dans la portée de leur module.
    return [...this.modules.values()].flatMap((m) => (m[field] ?? []).map((x) => {
      const item = { module: m.id, ...x };
      for (const key of ['resolve', 'apply', 'validate']) if (typeof item[key] === 'function') item[key] = inScope(this, m.id, item[key]);
      return item;
    }));
  }

  extensions(name) {
    return [...this.modules.values()].filter((m) => m.extensions?.[name]).map((m) => inScope(this, m.id, m.extensions[name]));
  }

  /**
   * Collecte les extensions typées `M_EXT_*` déclarées sur les modules (catalogues, gardes, hooks, transforms, leviers).
   * Toute fonction est automatiquement liée à la portée P1 de son module.
   */
  m_extensions(nom) {
    const entries = this.extensionsM.get(nom) ?? [];
    return entries.map(({ module: modId, valeur }) => ({
      module: modId,
      valeur: typeof valeur === 'function' ? inScope(this, modId, valeur) : valeur,
    }));
  }

  /** Gardes `M_EXT_G_*` déclarées pour `(kind, mode)` (`'create' | 'update' | '*'`). */
  m_guards(kind, mode = '*') {
    return this.#collecterParType('G', kind, mode, 'verifier');
  }

  /** Hooks post-écriture `M_EXT_H_*` déclarés pour `(kind, mode)` (exécutés dans la même transaction). */
  m_hooks(kind, mode = '*') {
    return this.#collecterParType('H', kind, mode, 'apres');
  }

  #collecterParType(type, kind, mode, prop) {
    const prefixe = `M_EXT_${type}_`;
    const out = [];
    for (const [nom, entries] of this.extensionsM) {
      if (!nom.startsWith(prefixe)) continue;
      for (const { module: modId, valeur } of entries) {
        const list = Array.isArray(valeur) ? valeur : [valeur];
        for (const item of list) {
          if (!item) continue;
          const fn = typeof item === 'function' ? item : item[prop] ?? item.fn;
          const cibleKind = typeof item === 'function' ? '*' : (item.kind ?? '*');
          const cibleMode = typeof item === 'function' ? '*' : (item.mode ?? '*');
          if (typeof fn !== 'function') continue;
          if ((cibleKind === '*' || cibleKind === kind) && (cibleMode === '*' || cibleMode === mode)) {
            out.push(inScope(this, modId, fn));
          }
        }
      }
    }
    return out;
  }

  /** Schémas micro-DSL `M_EXT_C_schema` agrégés (collection → schéma). */
  m_schemas() {
    const out = {};
    for (const { valeur } of this.m_extensions('M_EXT_C_schema')) {
      if (valeur && typeof valeur === 'object') Object.assign(out, valeur);
    }
    return out;
  }

  composition(name) {
    for (const m of this.modules.values()) if (m.compositions?.[name]) return inScope(this, m.id, m.compositions[name]);
    return null;
  }

  /** Section propriétaire d'une nature d'objet (clé du catalogue). */
  sectionOf(kind) {
    return this.kind(kind).section;
  }

  /** Le catalogue des sections avec les natures que chacune possède, et les flux qui les relient. */
  sections() {
    const kinds = [...this.kinds.values()];
    return {
      sections: SECTION_LIST.map((s) => ({
        key: s.key, prefix: s.prefix, order: s.order, label: s.label, verb: s.verb, tone: s.tone, promise: s.promise, decides: s.decides,
        // Les natures du grand noyau ; celles des applications autonomes de la section à part (base commune, §20.2).
        kinds: kinds.filter((k) => k.section === s.key && k.module !== 'applications').map((k) => ({ kind: k.kind, label: k.label, module: k.module, prefix: k.prefix })),
        applicationKinds: kinds.filter((k) => k.section === s.key && k.module === 'applications').map((k) => ({ kind: k.kind, label: k.label, prefix: k.prefix })),
      })),
      flows: SECTION_FLOWS.map((f) => ({ ...f })),
    };
  }

  describe() {
    return [...this.modules.values()].map((m) => ({
      id: m.id,
      label: m.label,
      level: m.level,
      levelLabel: LEVELS[m.level],
      role: middlewareRole(m),
      roleLabel: MIDDLEWARE_ROLES[middlewareRole(m)] ?? null,
      dependsOn: m.dependsOn ?? [],
      ...(m.signature ? { signature: m.signature, servicesAppeles: m.servicesAppeles ?? [] } : {}),
      reads: m.reads ?? [],
      kinds: Object.keys(m.kinds ?? {}),
      sections: [...new Set(Object.keys(m.kinds ?? {}).map((k) => this.kinds.get(k)?.section).filter(Boolean))],
      parameters: (m.parameters ?? []).length,
      variables: (m.variables ?? []).length,
      metrics: (m.metrics ?? []).length,
    }));
  }
}

export const M_Registry = Registry;
