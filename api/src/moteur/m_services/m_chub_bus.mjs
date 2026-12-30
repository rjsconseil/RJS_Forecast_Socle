// Bus d'exécution générique CHUB (Central HUB — Enveloppe JS Moteur N-1, 100 % agnostique produit).
// Reçoit des demandes normalisées `{ demande, entree, contexte }` (Classe 2 + Classe 3), traduit vers la route
// back-office déclarée dans le catalogue produit injecté, exécute dans la partition et les lots SQL exacts,
// et projette la réponse en flux normalisés (Classe 1 `vueUtilisateur` + Classe 4 `pilotage` 4a–4f).
import { fail } from '../m_erreurs.mjs';
import { separerFluxReponse } from '../../../../shared/moteur/m_flux.mjs';
import { construireBundleSchemas, construireOpenApiChub, construireSchemaAutoEntree, validerEntreeSchema } from './m_chub_schemas.mjs';

export const CHUB_PROTOCOL_VERSION = '1.0.0';

/**
 * En-tête par lequel un client demande l'enveloppe `compacte` : `donnees` et les métadonnées, sans `vueUtilisateur` ni les
 * blocs de pilotage qui en sont tirés (seul reste `pilotage['4d'].ecritureEffective`). Sans lui, l'enveloppe est complète.
 */
export const CHUB_ENTETE_ENVELOPPE = 'x-chub-enveloppe';

/** Liste fermée des clés techniques (Classe 3) autorisées dans `contexte` (Tome 10 §16 U2). */
export const CHUB_CONTEXTE_CLES_AUTORISEES = Object.freeze(new Set([
  'requestKey',
  'expectedRevision',
  'expectedRevisions',
  'expectedBudgetRevision',
  'expectedEnvelopeRevision',
  'expectedResultCents',
  'targetUserId',
  'preview',
]));

/** Clés de `contexte` qui pilotent le transport / la partition et ne sont jamais recopiées dans le corps métier. */
const CONTEXTE_HORS_BODY = new Set(['targetUserId']);

/**
 * Construit le bus CHUB à partir des routes déclarées sur `socle` (et des routes spéciales HTTP) et du catalogue produit.
 * @param {Array<{ method: string, pattern: string, re?: RegExp, keys?: string[], handler?: Function, module: string, httpSpecial?: string }>} routes
 * @param {readonly any[]} catalogue
 */
export function createChubBus(routes, catalogue = [], { expositions = [], champs = {}, info = {}, multiMoteur = false, moteurUnique = null } = {}) {
  const parDemande = new Map();
  const routeParCle = new Map();
  for (const r of routes) routeParCle.set(`${r.method} ${r.pattern}`, r);

  for (const entry of catalogue) {
    if (parDemande.has(entry.demande)) {
      throw new Error(`CHUB : demande dupliquée dans le catalogue (${entry.demande}).`);
    }
    const cible = routeParCle.get(`${entry.methode} ${entry.route}`) ?? null;
    // En mode autonome (`moteurUnique`, ex. Jambe 2 coupée de la Jambe 1), une demande sans acteur local
    // (ex. application N3 de l'autre jambe) n'est pas exposée dans le bus ni dans l'OpenAPI/JSON Schema.
    if (moteurUnique && !cible) continue;
    const memeMoteurAutonome = Boolean(moteurUnique && entry.moteur === moteurUnique && cible?.moteur === 'principal');
    if (entry.moteur && cible?.moteur && entry.moteur !== cible.moteur && !memeMoteurAutonome) {
      throw new Error(`CHUB : la demande ${entry.demande} déclare le moteur « ${entry.moteur} », mais sa route ${entry.methode} ${entry.route} appartient au moteur « ${cible.moteur} ».`);
    }
    const moteur = memeMoteurAutonome ? 'principal' : (entry.moteur ?? cible?.moteur ?? 'principal');
    const autoSchemaEntree = entry.schema?.entree ? null : construireSchemaAutoEntree(entry, champs);
    parDemande.set(entry.demande, {
      ...entry,
      moteur,
      transport: entry.transport ?? 'json',
      publique: Boolean(entry.publique),
      idempotenceEtat: Boolean(entry.idempotenceEtat),
      schema: entry.schema ?? null,
      autoSchemaEntree,
      cible,
    });
  }

  /** Résout une requête CHUB `{ demande, entree, contexte }` en cible back-office exécutable. */
  function resoudre(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      fail('VALIDATION', 'Une demande CHUB doit être un objet { demande, entree?, contexte? }.');
    }
    const code = typeof payload.demande === 'string' ? payload.demande.trim() : '';
    if (!code) fail('VALIDATION', 'Le champ « demande » est requis.', { field: 'demande' });
    const entry = parDemande.get(code);
    if (!entry) fail('NOT_FOUND', `Demande CHUB inconnue : ${code}.`, { demande: code });
    if (!entry.cible) fail('NOT_FOUND', `Acteur back-office indisponible pour ${code}.`, { demande: code, route: entry.route });

    if (payload.entree !== undefined && payload.entree !== null && (typeof payload.entree !== 'object' || Array.isArray(payload.entree))) {
      fail('VALIDATION', 'Le champ « entree » doit être un objet JSON.', { field: 'entree', demande: code });
    }
    if (payload.contexte !== undefined && payload.contexte !== null && (typeof payload.contexte !== 'object' || Array.isArray(payload.contexte))) {
      fail('VALIDATION', 'Le champ « contexte » doit être un objet JSON.', { field: 'contexte', demande: code });
    }
    const entree = payload.entree ? { ...payload.entree } : {};
    const contexte = payload.contexte ? { ...payload.contexte } : {};

    // U2 : séparation stricte Classe 2 (entree) / Classe 3 (contexte) — liste fermée + rejet immédiat des doublons.
    for (const [k, v] of Object.entries(contexte)) {
      if (v === undefined) continue;
      if (!CHUB_CONTEXTE_CLES_AUTORISEES.has(k)) {
        fail('VALIDATION', `Clé technique non autorisée dans « contexte » : ${k}.`, { field: k, demande: code });
      }
      if (Object.hasOwn(entree, k) && entree[k] !== undefined) {
        fail('VALIDATION', `Le champ « ${k} » ne peut pas figurer à la fois dans « entree » et dans « contexte ».`, {
          field: k,
          demande: code,
          conflict: 'entree_contexte',
        });
      }
    }

    // Validation d'entrée JSON Schema active à 100 % : schéma déclaratif explicite prioritaire, sinon schéma structurel auto-compilé.
    if (entry.schema?.entree) {
      validerEntreeSchema(entree, entry.schema.entree, code);
    } else if (entry.autoSchemaEntree) {
      validerEntreeSchema(entree, entry.autoSchemaEntree, code);
    }

    const params = {};
    const consommes = new Set();
    let targetPath = entry.route;
    for (const k of entry.paramsChemin) {
      let val = entry.parametresFixes?.[k];
      if (val === undefined) {
        const alias = entry.aliasParams?.[k];
        if (entree[k] !== undefined && entree[k] !== null && entree[k] !== '') {
          val = entree[k];
          consommes.add(k);
        } else if (alias && entree[alias] !== undefined && entree[alias] !== null && entree[alias] !== '') {
          val = entree[alias];
          consommes.add(alias);
        }
      }
      if (val === undefined || val === null || String(val) === '') {
        const champ = entry.aliasParams?.[k] ?? k;
        fail('VALIDATION', `Paramètre requis manquant pour ${code} : ${champ}.`, { field: champ, demande: code });
      }
      params[k] = String(val);
      targetPath = targetPath.replace(`:${k}`, encodeURIComponent(String(val)));
    }

    const query = new URLSearchParams();
    /** @type {Record<string, any>} */
    const body = {};
    for (const [k, v] of Object.entries(entree)) {
      if (consommes.has(k) || v === undefined) continue;
      if (entry.methode === 'GET') {
        if (v !== null && v !== '') query.set(k, String(v));
      } else {
        body[k] = v;
      }
    }
    if (entry.methode !== 'GET') {
      for (const [k, v] of Object.entries(contexte)) {
        if (v !== undefined && !CONTEXTE_HORS_BODY.has(k)) body[k] = v;
      }
    }

    // U3 : garde-fous explicites sur les mutations CHUB critiques (idempotence / concurrence).
    if (entry.exigerCleChub) {
      const rk = body.requestKey;
      if (typeof rk !== 'string' || rk.length < 8 || rk.length > 200) {
        fail('VALIDATION', `Une clé de demande stable (requestKey) est requise pour ${code}.`, { field: 'requestKey', demande: code });
      }
    }
    if (entry.exigerRevisionChub) {
      const hasRev = body.expectedRevision !== undefined || (body.expectedRevisions && typeof body.expectedRevisions === 'object' && Object.keys(body.expectedRevisions).length > 0);
      if (!hasRev) {
        fail('VALIDATION', `Une révision attendue (expectedRevision ou expectedRevisions) est requise pour ${code}.`, { field: 'expectedRevision', demande: code });
      }
    }

    return { entry, targetPath, params, query, body, contexte };
  }

  /** Enveloppe une réponse back-office brute dans le format normalisé CHUB (Classe 1 + Classe 4). */
  function projeter(entry, donnees, { ecritureEffective = null, compacte = false } = {}) {
    // Enveloppe compacte : `vueUtilisateur` et les blocs de pilotage redisent `donnees`, ils ne partent pas deux fois.
    const flux = compacte ? null : separerFluxReponse(
      donnees && typeof donnees === 'object' ? donnees : { valeur: donnees },
      entry.projection ?? null,
    );
    const effet = entry.effet ?? (entry.methode === 'GET' ? 'lecture' : 'mutation');
    const pilotage = { ...flux?.pilotage };
    if (ecritureEffective !== null) {
      const bloc4d = pilotage['4d'] && typeof pilotage['4d'] === 'object' && !Array.isArray(pilotage['4d']) ? pilotage['4d'] : {};
      pilotage['4d'] = { ...bloc4d, ecritureEffective: Boolean(ecritureEffective) };
    }
    return {
      protocole: CHUB_PROTOCOL_VERSION,
      demande: entry.demande,
      domaine: entry.domaine,
      acteur: entry.acteur,
      exposition: entry.exposition,
      effet,
      transport: entry.transport ?? 'json',
      ...(flux ? { vueUtilisateur: flux.vueUtilisateur } : {}),
      pilotage,
      donnees,
    };
  }

  /** Catalogue déclaratif public pour introspection et documentation dynamique. */
  function cataloguePublic() {
    const parDomaine = {};
    // Chaque étiquette déclarée est comptée, à zéro s'il le faut : une clé de la réponse ne disparaît jamais.
    const parExposition = Object.fromEntries(expositions.map((e) => [e, 0]));
    const parTransport = {};
    const parMoteur = {};
    const demandes = [];
    for (const entry of parDemande.values()) {
      const transport = entry.transport ?? 'json';
      const moteur = entry.moteur ?? 'principal';
      parDomaine[entry.domaine] = (parDomaine[entry.domaine] ?? 0) + 1;
      parExposition[entry.exposition] = (parExposition[entry.exposition] ?? 0) + 1;
      parTransport[transport] = (parTransport[transport] ?? 0) + 1;
      parMoteur[moteur] = (parMoteur[moteur] ?? 0) + 1;
      demandes.push({
        demande: entry.demande,
        domaine: entry.domaine,
        acteur: entry.acteur,
        methode: entry.methode,
        route: entry.route,
        exposition: entry.exposition,
        effet: entry.effet ?? (entry.methode === 'GET' ? 'lecture' : 'mutation'),
        transport,
        publique: Boolean(entry.publique),
        paramsChemin: entry.paramsChemin,
        idempotence: entry.idempotence,
        idempotenceEtat: Boolean(entry.idempotenceEtat),
        revision: entry.revision,
        disponible: Boolean(entry.cible),
        ...(multiMoteur ? { moteur } : {}),
      });
    }
    return {
      protocole: CHUB_PROTOCOL_VERSION,
      total: demandes.length,
      parDomaine,
      parExposition,
      parTransport,
      ...(multiMoteur ? { parMoteur } : {}),
      demandes,
    };
  }

  const schemasPublic = (filtre = {}) => construireBundleSchemas({
    entries: parDemande.values(),
    champs,
    clesAutorisees: CHUB_CONTEXTE_CLES_AUTORISEES,
    protocole: CHUB_PROTOCOL_VERSION,
    filtre,
  });

  const openApiPublic = (filtre = {}) => construireOpenApiChub({
    entries: parDemande.values(),
    champs,
    clesAutorisees: CHUB_CONTEXTE_CLES_AUTORISEES,
    protocole: CHUB_PROTOCOL_VERSION,
    filtre,
    info,
  });

  const meta = (code) => (typeof code === 'string' ? parDemande.get(code.trim()) ?? null : null);

  return { resoudre, projeter, cataloguePublic, schemasPublic, openApiPublic, meta, taille: parDemande.size };
}
