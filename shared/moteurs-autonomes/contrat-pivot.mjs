// Contrat normatif du Pivot Moteur Autonome (`rjs-moteur-autonome-v1`).
// Permet à n'importe quel moteur hors-jambe (`2IAM`, demain `Financement` ou un futur moteur spécialisé)
// d'exposer ses demandes CHUB sur un service HTTP/SSO autonome, strictement agnostique des Jambes 1 & 2,
// tout en produisant l'enveloppe CHUB canonique 100 % ISO avec CHUB #1 et CHUB #2.

export const SCHEMA_PIVOT_MOTEUR = 'rjs-moteur-autonome-v1';
export const PROTOCOLE_CHUB_VERSION = '1.0.0';

/** Erreur applicative standardisée levée par un adaptateur de moteur autonome. */
export class MoteurAutonomeError extends Error {
  constructor(code, message, { status = 400, details = null } = {}) {
    super(message);
    this.name = 'MoteurAutonomeError';
    this.code = String(code || 'INTERNAL_ERROR');
    this.status = Number(status) || 400;
    this.details = details;
  }
}

/** Convertit une erreur quelconque (DomainError, erreur moteur 2M/F, MoteurAutonomeError) en couple HTTP `{ status, code, message, details }`. */
export function traduireErreurHttpMoteur(err) {
  if (err instanceof MoteurAutonomeError) {
    return { status: err.status, code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) };
  }
  const code = String(err?.code ?? 'INTERNAL_ERROR');
  const message = err instanceof Error ? err.message : String(err);
  let status = Number(err?.status) || 500;
  if (!Number.isInteger(err?.status)) {
    if (code === 'AUTH_REQUIRED') status = 401;
    else if (code === 'FORBIDDEN') status = 403;
    else if (code === 'NOT_FOUND') status = 404;
    else if (code === 'CONFLICT' || code === 'STALE_VERSION' || code === 'UNIQUENESS_VIOLATION') status = 409;
    else if (code === 'FORBIDDEN_BY_RULE' || code === 'PRECONDITION_FAILED') status = 422;
    else if (code === 'VALIDATION' || code === 'VALIDATION_ERROR' || code === 'BAD_REQUEST') status = 400;
    else if (code === 'UNSUPPORTED_MEDIA_TYPE') status = 415;
    else if (code === 'SERVICE_UNAVAILABLE') status = 503;
  }
  // Une panne imprévue ne raconte rien au navigateur : son texte (SQL, noms internes) va au journal du service.
  if (status >= 500 && status !== 503) return { status, code: 'INTERNAL_ERROR', message: 'Erreur interne du moteur.' };
  return { status, code, message, ...(err?.details ? { details: err.details } : {}) };
}

/**
 * Valide un descripteur de moteur autonome avant son montage dans le Pivot HTTP.
 * Un descripteur valide déclare :
 *   - `id` : identifiant court minuscule (`^[a-z0-9][a-z0-9_-]{1,31}$`, ex. `'2iam'`, `'financement'`)
 *   - `moteurId` : identifiant technique exposé dans `/healthz` et `x-rjs-moteur-id` (ex. `'moteur-2iam'`)
 *   - `nom` : libellé humain
 *   - `schemaDefaut` : schéma PostgreSQL isolé du moteur (ou `null` si moteur sans base)
 *   - `portDefaut` : port TCP par défaut (ex. `3430`)
 *   - `domaine` : domaine CHUB logique (ex. `'moteur-2iam'`)
 *   - `demandes` : table `{ [nomDemandeChub]: { effet: 'lecture'|'mutation', publique?: boolean, maxHops?: number } }`
 *   - `monter(options)` : fonction asynchrone retournant `{ version, schema, verifierSante(), executerDemande(demande, entree, ctx), fermer() }`
 */
export function validerDescripteurMoteurAutonome(desc) {
  const erreurs = [];
  if (!desc || typeof desc !== 'object') {
    return { ok: false, erreurs: ['Descripteur de moteur autonome absent ou invalide.'] };
  }
  if (typeof desc.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{1,31}$/.test(desc.id)) {
    erreurs.push(`desc.id invalide : « ${desc.id} » (attendu ^[a-z0-9][a-z0-9_-]{1,31}$).`);
  }
  if (typeof desc.moteurId !== 'string' || !desc.moteurId.trim()) {
    erreurs.push('desc.moteurId obligatoire.');
  }
  if (typeof desc.nom !== 'string' || !desc.nom.trim()) {
    erreurs.push('desc.nom obligatoire.');
  }
  if (!Number.isInteger(desc.portDefaut) || desc.portDefaut < 1 || desc.portDefaut > 65535) {
    erreurs.push(`desc.portDefaut invalide : ${desc.portDefaut}.`);
  }
  if (!desc.demandes || typeof desc.demandes !== 'object' || Object.keys(desc.demandes).length === 0) {
    erreurs.push('desc.demandes doit déclarer au moins une demande CHUB.');
  } else {
    for (const [nom, spec] of Object.entries(desc.demandes)) {
      if (!nom.startsWith('CHUB.')) erreurs.push(`Demande « ${nom} » doit commencer par CHUB.`);
      if (!spec || !['lecture', 'mutation'].includes(spec.effet)) {
        erreurs.push(`Demande « ${nom} » doit déclarer effet: "lecture" | "mutation".`);
      }
    }
  }
  if (typeof desc.monter !== 'function') {
    erreurs.push('desc.monter(options) doit être une fonction.');
  }
  return { ok: erreurs.length === 0, erreurs };
}

/**
 * Construit l'enveloppe CHUB canonique (`protocole: "1.0.0"`, `vueUtilisateur`, `pilotage`, `donnees`)
 * afin qu'un moteur autonome hors-jambe réponde dans un format strictement identique à CHUB #1 et CHUB #2.
 */
export function construireEnveloppeChubMoteur({
  demande,
  domaine,
  acteur,
  effet = 'lecture',
  donnees,
  moteurId,
  dureeMs = 0,
  ecritureEffective = false,
  pilotageExtra = {},
}) {
  const payload = donnees ?? {};
  return {
    protocole: PROTOCOLE_CHUB_VERSION,
    demande,
    domaine,
    acteur,
    exposition: 'moteur-autonome',
    effet,
    transport: 'json',
    vueUtilisateur: payload,
    pilotage: {
      '4a': { moteurId, ...(pilotageExtra['4a'] ?? {}) },
      '4b': pilotageExtra['4b'] ?? {},
      '4c': pilotageExtra['4c'] ?? {},
      '4d': { ecritureEffective: Boolean(ecritureEffective), dureeMs, ...(pilotageExtra['4d'] ?? {}) },
      '4e': pilotageExtra['4e'] ?? {},
      '4f': pilotageExtra['4f'] ?? {},
    },
    donnees: payload,
  };
}
