// Auto-publication JSON Schema (Draft 2020-12) et OpenAPI 3.1.0 depuis le catalogue CHUB (Moteur N-1, 100 % agnostique produit).
//
// Transforme chaque entrée du catalogue CHUB + ses champs relevés (ou son schéma déclaratif `entry.schema`) en :
//   1. Un schéma JSON Schema Draft 2020-12 complet (`entree`, `contexte`, `sortie`) ;
//   2. Une spécification OpenAPI 3.1.0 complète couvrant les 3 transports CHUB (`demande`, `telecharger`, `flux`) et `/api/health` ;
//   3. Une validation d'entrée légère et sans dépendance pour les demandes qui déclarent un schéma déclaratif (`entry.schema.entree`).
import { fail } from '../m_erreurs.mjs';

export const CHUB_JSON_SCHEMA_DIALECT = 'https://json-schema.org/draft/2020-12/schema';
export const CHUB_OPENAPI_VERSION = '3.1.0';

const GENERIC_KEYS = new Set(['{id}', '{date}', '{cycle}', '{numero}', '{cle}']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Schéma JSON d'un type élémentaire relevé dans les contrats de champs CHUB.
 * @param {string} typeNom
 * @returns {Record<string, any>}
 */
function schemaTypeUnitaire(typeNom) {
  switch (typeNom) {
    case 'texte': return { type: 'string' };
    case 'date': return { type: 'string', format: 'date' };
    case 'horodatage': return { type: 'string', format: 'date-time' };
    case 'nombre': return { type: 'number' };
    case 'oui-non': return { type: 'boolean' };
    case 'liste': return { type: 'array' };
    case 'objet': return { type: 'object' };
    case 'vide': return { type: 'null' };
    case 'fichier': return { type: 'string', contentEncoding: 'binary' };
    case 'facultatif': return { description: 'Champ facultatif lu par le service.' };
    default: return {};
  }
}

/**
 * Convertit une expression de type relevée (`"texte | vide"`, `"nombre"`, `"facultatif"`…) en fragment JSON Schema.
 * @param {string} expr
 * @returns {Record<string, any>}
 */
function schemaPourExpressionType(expr) {
  if (!expr || typeof expr !== 'string') return {};
  const parts = expr.split('|').map((s) => s.trim()).filter(Boolean);
  if (!parts.length || (parts.length === 1 && parts[0] === 'facultatif')) return schemaTypeUnitaire('facultatif');
  const sansFacultatif = parts.filter((p) => p !== 'facultatif');
  if (sansFacultatif.length === 1) return schemaTypeUnitaire(sansFacultatif[0]);

  const schemas = sansFacultatif.map(schemaTypeUnitaire);
  const formats = [...new Set(schemas.map((s) => s.format).filter(Boolean))];
  const types = [...new Set(schemas.map((s) => s.type).filter(Boolean))];
  if (types.length === schemas.length && formats.length <= 1) {
    return { type: types, ...(formats.length === 1 ? { format: formats[0] } : {}) };
  }
  return { anyOf: schemas };
}

/** Découpe un chemin plat (`a.b[].c.{id}`) en segments structurés (`{ kind: 'prop'|'array'|'any', key? }`). */
function decouperChemin(chemin) {
  const segments = [];
  for (const raw of chemin.split('.')) {
    if (!raw) continue;
    let reste = raw;
    let suffixeArray = 0;
    while (reste.endsWith('[]')) {
      suffixeArray += 1;
      reste = reste.slice(0, -2);
    }
    if (reste) {
      segments.push(GENERIC_KEYS.has(reste) ? { kind: 'any', pattern: reste } : { kind: 'prop', key: reste });
    }
    for (let i = 0; i < suffixeArray; i += 1) segments.push({ kind: 'array' });
  }
  return segments;
}

/** Ajoute un type de nœud à un nœud d'arbre interne (properties / items / additionalProperties). */
function creerNoeud() {
  return { expr: null, properties: new Map(), items: null, additional: null };
}

function insererChemin(racine, segments, expr) {
  let noeud = racine;
  for (const seg of segments) {
    if (seg.kind === 'prop') {
      if (!noeud.properties.has(seg.key)) noeud.properties.set(seg.key, creerNoeud());
      noeud = noeud.properties.get(seg.key);
    } else if (seg.kind === 'array') {
      if (!noeud.items) noeud.items = creerNoeud();
      noeud = noeud.items;
    } else {
      if (!noeud.additional) noeud.additional = creerNoeud();
      noeud = noeud.additional;
    }
  }
  noeud.expr = expr;
}

/**
 * @param {any} noeud
 * @returns {Record<string, any>}
 */
function noeudVersSchema(noeud) {
  /** @type {Record<string, any>} */
  const base = noeud.expr ? schemaPourExpressionType(noeud.expr) : {};
  const hasProps = noeud.properties.size > 0;
  const hasAdditional = Boolean(noeud.additional);
  const hasItems = Boolean(noeud.items);

  if (hasItems) {
    const typeBase = base.type;
    const type = Array.isArray(typeBase)
      ? (typeBase.includes('array') ? typeBase : ['array', ...typeBase])
      : (typeBase && typeBase !== 'array' ? ['array', typeBase] : 'array');
    return { ...base, type, items: noeudVersSchema(noeud.items) };
  }
  if (hasProps || hasAdditional) {
    /** @type {Record<string, any>} */
    const out = { ...base };
    if (!out.type && !out.anyOf) out.type = 'object';
    else if (typeof out.type === 'string' && out.type !== 'object') out.type = ['object', out.type];
    else if (Array.isArray(out.type) && !out.type.includes('object')) out.type = ['object', ...out.type];
    if (hasProps) {
      out.properties = Object.fromEntries(
        [...noeud.properties.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, child]) => [k, noeudVersSchema(child)]),
      );
    }
    if (hasAdditional) out.additionalProperties = noeudVersSchema(noeud.additional);
    return out;
  }
  return base;
}

/**
 * Reconstruit un schéma JSON Schema Draft 2020-12 depuis une table plate de champs relevés (`champs-chub.json`).
 * @param {Record<string, string>} champs
 * @param {{ required?: readonly string[], additionnels?: boolean }} [options]
 */
export function construireSchemaDepuisChamps(champs = {}, { required = [], additionnels = true } = {}) {
  if (!champs || typeof champs !== 'object') return { type: 'object', properties: {} };
  if (champs['(fichier)']) return schemaTypeUnitaire('fichier');

  const racine = creerNoeud();
  const estListeRacine = Object.hasOwn(champs, '(réponse)') && champs['(réponse)'] === 'liste';
  for (const [chemin, expr] of Object.entries(champs)) {
    if (chemin === '(réponse)') {
      racine.expr = expr;
      continue;
    }
    const segs = decouperChemin(chemin);
    if (segs.length) insererChemin(racine, segs, expr);
  }

  if (estListeRacine) return noeudVersSchema(racine);

  const schema = noeudVersSchema(racine);
  const properties = { ...(schema.properties ?? {}) };
  for (const cle of required) {
    if (!Object.hasOwn(properties, cle)) properties[cle] = { type: 'string', minLength: 1 };
  }
  const out = {
    type: 'object',
    properties,
    ...(required.length ? { required: [...required] } : {}),
    ...(schema.additionalProperties !== undefined
      ? { additionalProperties: schema.additionalProperties }
      : (additionnels ? {} : { additionalProperties: false })),
  };
  return out;
}

/**
 * Schéma JSON Schema 2020-12 strict des clés techniques de Classe 3 (`contexte`).
 * @param {any} entry
 * @param {Iterable<string>} clesAutorisees
 * @returns {Record<string, any>}
 */
export function construireSchemaContexte(entry, clesAutorisees) {
  /** @type {Record<string, any>} */
  const definitions = {
    requestKey: { type: 'string', minLength: 8, maxLength: 200, description: 'Clé d’idempotence stable.' },
    expectedRevision: { type: 'integer', minimum: 0, description: 'Révision attendue de l’objet cible (concurrence optimiste).' },
    expectedRevisions: {
      type: 'object',
      additionalProperties: { type: 'integer', minimum: 0 },
      description: 'Révisions attendues par identifiant d’objet.',
    },
    expectedBudgetRevision: { type: 'integer', minimum: 0 },
    expectedEnvelopeRevision: { type: 'integer', minimum: 0 },
    expectedResultCents: { type: 'integer' },
    targetUserId: { type: 'string', minLength: 1, description: 'Partition utilisateur ciblée (mode autorisé).' },
    preview: { type: 'boolean', description: 'Demande une exécution en aperçu sans écriture.' },
  };
  /** @type {Record<string, any>} */
  const properties = {};
  for (const cle of clesAutorisees) {
    properties[cle] = definitions[cle] ?? {};
  }
  const required = [];
  if (entry.exigerCleChub) required.push('requestKey');
  /** @type {Record<string, any>} */
  const out = {
    type: 'object',
    properties,
    additionalProperties: false,
    ...(required.length ? { required } : {}),
  };
  if (entry.exigerRevisionChub) {
    out.anyOf = [{ required: ['expectedRevision'] }, { required: ['expectedRevisions'] }];
  }
  return out;
}

/** Schéma standard de l'enveloppe de réponse CHUB (`POST /api/chub/demande`). */
export function construireSchemaEnveloppeChub(protocole) {
  return {
    type: 'object',
    required: ['protocole', 'demande', 'domaine', 'acteur', 'exposition', 'effet', 'transport', 'pilotage', 'donnees'],
    properties: {
      protocole: { type: 'string', const: protocole },
      demande: { type: 'string' },
      domaine: { type: 'string' },
      acteur: { type: 'string' },
      exposition: { type: 'string' },
      effet: { type: 'string', enum: ['lecture', 'apercu', 'mutation', 'flux', 'telechargement'] },
      transport: { type: 'string', enum: ['json', 'flux', 'telechargement'] },
      vueUtilisateur: { type: 'object', description: 'Flux Classe 1 (omis en enveloppe compacte).' },
      pilotage: {
        type: 'object',
        description: 'Flux Classe 4 normalisé (sous-types 4a à 4f).',
        properties: {
          '4a': {},
          '4b': {},
          '4c': {},
          '4d': {
            type: 'object',
            properties: { ecritureEffective: { type: 'boolean' } },
            additionalProperties: true,
          },
          '4e': {},
          '4f': {},
        },
        additionalProperties: true,
      },
      donnees: { description: 'Données brutes renvoyées par l’acteur cible.' },
    },
  };
}

/** Schéma standard d'erreur CHUB. */
export const CHUB_SCHEMA_ERREUR = Object.freeze({
  type: 'object',
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string' },
        message: { type: 'string' },
        details: { type: 'object', additionalProperties: true },
      },
    },
  },
});

/** Construit le contrat JSON Schema 2020-12 complet pour une demande CHUB. */
export function construireSchemaDemande(entry, champsDemande, clesAutorisees) {
  const paramsRequis = (entry.paramsChemin ?? [])
    .filter((k) => !entry.parametresFixes || !Object.hasOwn(entry.parametresFixes, k))
    .map((k) => entry.aliasParams?.[k] ?? k);

  // Filtrer hors `entree` les clés techniques Classe 3 qui relèvent de `contexte`.
  /** @type {Record<string, string>} */
  const entreeBrute = {};
  for (const [k, v] of Object.entries(champsDemande?.entree ?? {})) {
    const racine = k.split('.')[0].replace(/\[\]$/, '');
    if (!clesAutorisees.has(racine)) entreeBrute[k] = v;
  }

  const entree = entry.schema?.entree
    ? structuredClone(entry.schema.entree)
    : construireSchemaDepuisChamps(entreeBrute, { required: paramsRequis });

  // Si le schéma déclaratif omet un paramètre de chemin non fixé, on le complète dans `properties` + `required`.
  if (entry.schema?.entree && paramsRequis.length && entree.type === 'object') {
    entree.properties = entree.properties ?? {};
    const req = new Set(entree.required ?? []);
    for (const p of paramsRequis) {
      if (!Object.hasOwn(entree.properties, p)) entree.properties[p] = { type: 'string', minLength: 1 };
      req.add(p);
    }
    entree.required = [...req];
  }

  const contexte = construireSchemaContexte(entry, clesAutorisees);
  const sortie = entry.schema?.sortie
    ? structuredClone(entry.schema.sortie)
    : (entry.transport === 'telechargement'
      ? { type: 'string', contentEncoding: 'binary' }
      : construireSchemaDepuisChamps(champsDemande?.sortie ?? {}));

  return {
    demande: entry.demande,
    domaine: entry.domaine,
    acteur: entry.acteur,
    methode: entry.methode,
    route: entry.route,
    exposition: entry.exposition,
    effet: entry.effet ?? (entry.methode === 'GET' ? 'lecture' : 'mutation'),
    transport: entry.transport ?? 'json',
    publique: Boolean(entry.publique),
    idempotence: Boolean(entry.idempotence),
    idempotenceEtat: Boolean(entry.idempotenceEtat),
    revision: Boolean(entry.revision),
    paramsChemin: [...(entry.paramsChemin ?? [])],
    validationEntreeActive: Boolean(entry.schema?.entree),
    entree,
    contexte,
    sortie,
  };
}

/**
 * Filtre les entrées du catalogue selon `{ demande?, domaine?, acteur? }`.
 * @param {Iterable<any>} entries
 * @param {{ demande?: string, domaine?: string, acteur?: string }} [filtre]
 */
function filtrerCatalogue(entries, filtre = {}) {
  const demande = typeof filtre?.demande === 'string' && filtre.demande.trim() ? filtre.demande.trim() : null;
  const domaine = typeof filtre?.domaine === 'string' && filtre.domaine.trim() ? filtre.domaine.trim() : null;
  const acteur = typeof filtre?.acteur === 'string' && filtre.acteur.trim() ? filtre.acteur.trim() : null;
  const resultat = [];
  for (const entry of entries) {
    if (demande && entry.demande !== demande) continue;
    if (domaine && entry.domaine !== domaine) continue;
    if (acteur && entry.acteur !== acteur) continue;
    resultat.push(entry);
  }
  return {
    filtre: { demande, domaine, acteur },
    entries: resultat,
  };
}

/**
 * Bundle JSON Schema Draft 2020-12 de tout ou partie du catalogue CHUB.
 * @param {{ entries: Iterable<any>, champs?: Record<string, any>, clesAutorisees: Iterable<string>, protocole: string, filtre?: { demande?: string, domaine?: string, acteur?: string } }} options
 */
export function construireBundleSchemas({ entries, champs = {}, clesAutorisees, protocole, filtre = {} }) {
  const { filtre: filtreNorm, entries: selection } = filtrerCatalogue(entries, filtre);
  /** @type {Record<string, any>} */
  const schemas = {};
  for (const entry of selection) {
    schemas[entry.demande] = construireSchemaDemande(entry, champs[entry.demande] ?? null, clesAutorisees);
  }
  return {
    $schema: CHUB_JSON_SCHEMA_DIALECT,
    protocole,
    dialecte: CHUB_JSON_SCHEMA_DIALECT,
    total: selection.length,
    filtre: filtreNorm,
    enveloppe: construireSchemaEnveloppeChub(protocole),
    erreur: CHUB_SCHEMA_ERREUR,
    schemas,
  };
}

/** Identifiant sûr de composant OpenAPI pour une demande (`CHUB.A.B` → `CHUB_A_B`). */
const idComposant = (demande) => demande.replace(/[^A-Za-z0-9_]/g, '_');

/**
 * Spécification OpenAPI 3.1.0 complète auto-publiée depuis le catalogue CHUB.
 * @param {{ entries: Iterable<any>, champs?: Record<string, any>, clesAutorisees: Iterable<string>, protocole: string, filtre?: { demande?: string, domaine?: string, acteur?: string }, info?: { title?: string, version?: string, description?: string } }} options
 */
export function construireOpenApiChub({ entries, champs = {}, clesAutorisees, protocole, filtre = {}, info = {} }) {
  const { entries: selection } = filtrerCatalogue(entries, filtre);
  /** @type {Record<string, any>} */
  const componentSchemas = {
    ChubContexte: construireSchemaContexte({}, clesAutorisees),
    ChubEnveloppe: construireSchemaEnveloppeChub(protocole),
    ChubErreur: CHUB_SCHEMA_ERREUR,
    ChubRequete: {
      type: 'object',
      required: ['demande'],
      properties: {
        demande: { type: 'string', enum: selection.map((e) => e.demande) },
        entree: { type: 'object', additionalProperties: true },
        contexte: { $ref: '#/components/schemas/ChubContexte' },
      },
      additionalProperties: false,
    },
  };

  /** @type {Record<string, any>} */
  const xDemandes = {};
  for (const entry of selection) {
    const s = construireSchemaDemande(entry, champs[entry.demande] ?? null, clesAutorisees);
    const id = idComposant(entry.demande);
    const entreeKey = `${id}_Entree`;
    const sortieKey = `${id}_Sortie`;
    componentSchemas[entreeKey] = s.entree;
    componentSchemas[sortieKey] = s.sortie;
    xDemandes[entry.demande] = {
      domaine: s.domaine,
      acteur: s.acteur,
      exposition: s.exposition,
      effet: s.effet,
      transport: s.transport,
      publique: s.publique,
      idempotence: s.idempotence,
      idempotenceEtat: s.idempotenceEtat,
      revision: s.revision,
      validationEntreeActive: s.validationEntreeActive,
      paramsChemin: s.paramsChemin,
      entree: { $ref: `#/components/schemas/${entreeKey}` },
      sortie: { $ref: `#/components/schemas/${sortieKey}` },
    };
  }

  return {
    openapi: CHUB_OPENAPI_VERSION,
    jsonSchemaDialect: CHUB_JSON_SCHEMA_DIALECT,
    info: {
      title: info.title ?? 'CHUB — Central HUB API',
      version: info.version ?? protocole,
      description: info.description ?? 'Contrat auto-publié des demandes normalisées du goulet CHUB (JSON, téléchargements binaires et flux SSE).',
    },
    paths: {
      '/api/chub/demande': {
        post: {
          operationId: 'executerDemandeChub',
          summary: 'Exécute une demande JSON normalisée via le goulet CHUB.',
          parameters: [
            {
              name: 'x-chub-enveloppe',
              in: 'header',
              required: false,
              schema: { type: 'string', enum: ['complete', 'compacte'] },
              description: 'Demande l’enveloppe compacte (sans duplication vueUtilisateur / pilotage).',
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ChubRequete' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Réponse normalisée CHUB (lecture, aperçu ou mutation).',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ChubEnveloppe' } } },
            },
            '201': {
              description: 'Ressource créée via CHUB.',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/ChubEnveloppe' } } },
            },
            '400': { description: 'Erreur de validation.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ChubErreur' } } } },
            '401': { description: 'Authentification requise.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ChubErreur' } } } },
            '403': { description: 'Accès interdit.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ChubErreur' } } } },
            '404': { description: 'Demande ou ressource inconnue.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ChubErreur' } } } },
            '409': { description: 'Conflit de révision ou d’état.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ChubErreur' } } } },
          },
        },
      },
      '/api/chub/telecharger': {
        post: {
          operationId: 'telechargerViaChub',
          summary: 'Déclenche un téléchargement binaire (CSV, Markdown, HTML, ZIP) via le goulet CHUB.',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ChubRequete' } } },
          },
          responses: {
            '200': {
              description: 'Flux binaire en pièce jointe.',
              content: { 'application/octet-stream': { schema: { type: 'string', contentEncoding: 'binary' } } },
            },
            '400': { description: 'Erreur de validation.', content: { 'application/json': { schema: { $ref: '#/components/schemas/ChubErreur' } } } },
          },
        },
      },
      '/api/chub/flux': {
        get: {
          operationId: 'abonnerFluxChub',
          summary: 'Flux temps réel Server-Sent Events (CHUB.TEMPS_REEL.ABONNER).',
          responses: {
            '200': {
              description: 'Flux d’évènements SSE.',
              content: { 'text/event-stream': { schema: { type: 'string' } } },
            },
          },
        },
      },
      '/api/health': {
        get: {
          operationId: 'sonderSante',
          summary: 'Sonde de disponibilité du serveur et du stockage.',
          responses: {
            '200': {
              description: 'Serveur disponible.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['status', 'engine', 'auth'],
                    properties: { status: { type: 'string' }, engine: { type: 'string' }, auth: { type: 'string' } },
                  },
                },
              },
            },
          },
        },
      },
    },
    components: { schemas: componentSchemas },
    'x-chub-protocole': protocole,
    'x-chub-total': selection.length,
    'x-chub-demandes': xDemandes,
  };
}

/** Vérifie qu'une valeur correspond au type JSON Schema demandé. */
function correspondType(val, typeAttendu) {
  switch (typeAttendu) {
    case 'null': return val === null;
    case 'boolean': return typeof val === 'boolean';
    case 'string': return typeof val === 'string';
    case 'number': return typeof val === 'number' && Number.isFinite(val);
    case 'integer': return typeof val === 'number' && Number.isInteger(val);
    case 'array': return Array.isArray(val);
    case 'object': return val !== null && typeof val === 'object' && !Array.isArray(val);
    default: return true;
  }
}

const CHAMPS_POLYMORPHES_EXCLUS = new Set(['value', 'valeur', 'valeurDefaut', 'settings', 'payload', 'data']);

/**
 * Construit un validateur structurel léger dérivé automatiquement du relevé `champs-chub.json` pour toute demande
 * sans `entry.schema.entree` manuel (garantit une couverture d'exécution de 100 % sur le goulet CHUB sans casser
 * les champs polymorphes de paramètres ni les tolérances historiques de coercition texte/nombre).
 */
export function construireSchemaAutoEntree(entry, champs) {
  if (!entry || entry.methode === 'GET') return null;
  const fiche = champs?.[entry.demande];
  const entree = fiche?.entree;
  if (!entree || typeof entree !== 'object') return { type: 'object' };
  const properties = {};
  for (const [chemin, expr] of Object.entries(entree)) {
    if (CHAMPS_POLYMORPHES_EXCLUS.has(chemin) || chemin.includes('.') || chemin.includes('[') || chemin.includes('{')) continue;
    const parts = String(expr ?? '').split('|').map((s) => s.trim()).filter((p) => p && p !== 'facultatif');
    if (!parts.length) continue;
    const types = [...new Set(parts.map((p) => {
      if (p === 'oui-non') return 'boolean';
      if (p === 'liste') return 'array';
      if (p === 'vide') return 'null';
      return null;
    }))];
    // On n'active la vérification structurelle automatique que pour les types structurels non ambigus (boolean / array).
    if (types.every(Boolean) && types.some((t) => t === 'boolean' || t === 'array')) {
      properties[chemin] = { type: types.length === 1 ? types[0] : types };
    }
  }
  return { type: 'object', properties };
}

/**
 * Validateur léger JSON Schema Draft 2020-12 sans dépendance pour `entry.schema.entree` (ou schéma auto-compilé).
 * Lève `DomainError('VALIDATION', ...)` dès la première non-conformité.
 */
export function validerEntreeSchema(valeur, schema, demande, chemin = '') {
  if (!schema || typeof schema !== 'object') return;
  const champ = chemin || 'entree';

  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => correspondType(valeur, t))) {
      fail('VALIDATION', `Type invalide pour « ${champ} » dans ${demande} (attendu : ${types.join(' | ')}).`, {
        field: champ,
        demande,
        schemaError: 'type',
      });
    }
  }
  if (schema.enum && !schema.enum.includes(valeur)) {
    fail('VALIDATION', `Valeur non autorisée pour « ${champ} » dans ${demande}.`, {
      field: champ,
      demande,
      schemaError: 'enum',
    });
  }
  if (typeof valeur === 'string') {
    if (schema.minLength !== undefined && valeur.length < schema.minLength) {
      fail('VALIDATION', `Le champ « ${champ} » est trop court pour ${demande} (min ${schema.minLength}).`, {
        field: champ,
        demande,
        schemaError: 'minLength',
      });
    }
    if (schema.maxLength !== undefined && valeur.length > schema.maxLength) {
      fail('VALIDATION', `Le champ « ${champ} » est trop long pour ${demande} (max ${schema.maxLength}).`, {
        field: champ,
        demande,
        schemaError: 'maxLength',
      });
    }
    if (schema.format === 'date' && !ISO_DATE_RE.test(valeur)) {
      fail('VALIDATION', `Format de date ISO (AAAA-MM-JJ) attendu pour « ${champ} » dans ${demande}.`, {
        field: champ,
        demande,
        schemaError: 'format',
      });
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(valeur)) {
      fail('VALIDATION', `Format invalide pour « ${champ} » dans ${demande}.`, {
        field: champ,
        demande,
        schemaError: 'pattern',
      });
    }
  }
  if (typeof valeur === 'number') {
    if (schema.minimum !== undefined && valeur < schema.minimum) {
      fail('VALIDATION', `Le champ « ${champ} » doit être >= ${schema.minimum} pour ${demande}.`, {
        field: champ,
        demande,
        schemaError: 'minimum',
      });
    }
    if (schema.maximum !== undefined && valeur > schema.maximum) {
      fail('VALIDATION', `Le champ « ${champ} » doit être <= ${schema.maximum} pour ${demande}.`, {
        field: champ,
        demande,
        schemaError: 'maximum',
      });
    }
  }
  if (Array.isArray(valeur)) {
    if (schema.minItems !== undefined && valeur.length < schema.minItems) {
      fail('VALIDATION', `Le tableau « ${champ} » doit contenir au moins ${schema.minItems} élément(s) pour ${demande}.`, {
        field: champ,
        demande,
        schemaError: 'minItems',
      });
    }
    if (schema.maxItems !== undefined && valeur.length > schema.maxItems) {
      fail('VALIDATION', `Le tableau « ${champ} » dépasse la limite de ${schema.maxItems} élément(s) pour ${demande}.`, {
        field: champ,
        demande,
        schemaError: 'maxItems',
      });
    }
    if (schema.items) {
      for (let i = 0; i < valeur.length; i += 1) {
        validerEntreeSchema(valeur[i], schema.items, demande, `${champ}[${i}]`);
      }
    }
  }
  if (valeur && typeof valeur === 'object' && !Array.isArray(valeur)) {
    if (Array.isArray(schema.required)) {
      for (const req of schema.required) {
        if (!Object.hasOwn(valeur, req) || valeur[req] === undefined) {
          const cible = chemin ? `${chemin}.${req}` : req;
          fail('VALIDATION', `Champ requis manquant pour ${demande} : ${cible}.`, {
            field: cible,
            demande,
            schemaError: 'required',
          });
        }
      }
    }
    const props = schema.properties ?? {};
    for (const [k, v] of Object.entries(valeur)) {
      if (v === undefined) continue;
      const cible = chemin ? `${chemin}.${k}` : k;
      if (Object.hasOwn(props, k)) {
        validerEntreeSchema(v, props[k], demande, cible);
      } else if (schema.additionalProperties === false) {
        fail('VALIDATION', `Champ non autorisé pour ${demande} : ${cible}.`, {
          field: cible,
          demande,
          schemaError: 'additionalProperties',
        });
      } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        validerEntreeSchema(v, schema.additionalProperties, demande, cible);
      }
    }
  }
}
