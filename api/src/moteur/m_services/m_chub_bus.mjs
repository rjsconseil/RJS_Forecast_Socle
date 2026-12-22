// Bus d'exécution générique CHUB (Central HUB — Enveloppe JS Moteur N-1, 100 % agnostique produit).
// Reçoit des demandes normalisées `{ demande, entree, contexte }` (Classe 2 + Classe 3), traduit vers la route
// back-office déclarée dans le catalogue produit injecté, exécute dans la partition et les lots SQL exacts,
// et projette la réponse en flux normalisés (Classe 1 `vueUtilisateur` + Classe 4 `pilotage` 4a–4f).
import { fail } from '../m_erreurs.mjs';
import { separerFluxReponse } from '../../../../shared/moteur/m_flux.mjs';

export const CHUB_PROTOCOL_VERSION = '1.0.0';

/**
 * Construit le bus CHUB à partir des routes déclarées sur `socle` et du catalogue produit fourni par extension.
 * @param {Array<{ method: string, pattern: string, re: RegExp, keys: string[], handler: Function, module: string }>} routes
 * @param {readonly any[]} catalogue
 */
export function createChubBus(routes, catalogue = []) {
  const parDemande = new Map();
  const routeParCle = new Map();
  for (const r of routes) routeParCle.set(`${r.method} ${r.pattern}`, r);

  for (const entry of catalogue) {
    if (parDemande.has(entry.demande)) {
      throw new Error(`CHUB : demande dupliquée dans le catalogue (${entry.demande}).`);
    }
    const cible = routeParCle.get(`${entry.methode} ${entry.route}`) ?? null;
    parDemande.set(entry.demande, { ...entry, cible });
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

    const entree = payload.entree && typeof payload.entree === 'object' && !Array.isArray(payload.entree) ? { ...payload.entree } : {};
    const contexte = payload.contexte && typeof payload.contexte === 'object' && !Array.isArray(payload.contexte) ? { ...payload.contexte } : {};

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
        if (v !== undefined && !(k in body)) body[k] = v;
      }
    }

    return { entry, targetPath, params, query, body };
  }

  /** Enveloppe une réponse back-office brute dans le format normalisé CHUB (Classe 1 + Classe 4). */
  function projeter(entry, donnees, { ecritureEffective = null } = {}) {
    const flux = separerFluxReponse(donnees && typeof donnees === 'object' ? donnees : { valeur: donnees });
    const effet = entry.effet ?? (entry.methode === 'GET' ? 'lecture' : 'mutation');
    const pilotage = { ...flux.pilotage };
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
      vueUtilisateur: flux.vueUtilisateur,
      pilotage,
      donnees,
    };
  }

  /** Catalogue déclaratif public pour introspection et documentation dynamique. */
  function cataloguePublic() {
    const parDomaine = {};
    const parExposition = {};
    const demandes = [];
    for (const entry of parDemande.values()) {
      parDomaine[entry.domaine] = (parDomaine[entry.domaine] ?? 0) + 1;
      parExposition[entry.exposition] = (parExposition[entry.exposition] ?? 0) + 1;
      demandes.push({
        demande: entry.demande,
        domaine: entry.domaine,
        acteur: entry.acteur,
        methode: entry.methode,
        route: entry.route,
        exposition: entry.exposition,
        effet: entry.effet ?? (entry.methode === 'GET' ? 'lecture' : 'mutation'),
        paramsChemin: entry.paramsChemin,
        idempotence: entry.idempotence,
        revision: entry.revision,
        disponible: Boolean(entry.cible),
      });
    }
    return {
      protocole: CHUB_PROTOCOL_VERSION,
      total: demandes.length,
      parDomaine,
      parExposition,
      demandes,
    };
  }

  const meta = (code) => (typeof code === 'string' ? parDemande.get(code.trim()) ?? null : null);

  return { resoudre, projeter, cataloguePublic, meta, taille: parDemande.size };
}
