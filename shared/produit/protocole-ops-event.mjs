// Protocole canonique `RJSF-OPS-EVENT v1.0` — Enveloppe d'événement normalisée partagée par
// tous les outils d'exploitation N3 (Familles 0 à 3), les humains (bouton rapide Cadre 1),
// les sondes automatiques, les crons/CI et les agents IA vers le middleware N2 `ops-tickets` (`CHUB.OPS.EMETTRE`).
//
// Couvre intégralement les 7 natures officielles de `RJSF-DE-01 §4` :
//   `bug`, `evolution`, `alerte`, `rapport_execution`, `statut_sante`, `preuve_terrain`, `connaissance`
// tout en conservant 100 % de rétrocompatibilité avec les alias historiques (`incident`, `alerte_mco`, `demande`).

export const PROTOCOLE_OPS_EVENT_SCHEMA = 'rjsf-ops-event/v1';

export const FAMILLES_OPS_EVENT = Object.freeze([
  'pilotage',
  'maintenance',
  'mco',
  'supervision',
  'plateforme',
]);

/** Les 7 natures canoniques `RJSF-DE-01 §4`. */
export const NATURES_CANONIQUES_OPS_EVENT = Object.freeze([
  'bug',
  'evolution',
  'alerte',
  'rapport_execution',
  'statut_sante',
  'preuve_terrain',
  'connaissance',
]);

/** Ensemble complet des catégories acceptées (7 natures canoniques + 3 alias rétrocompatibles). */
export const CATEGORIES_OPS_EVENT = Object.freeze([
  ...NATURES_CANONIQUES_OPS_EVENT,
  'incident',
  'alerte_mco',
  'demande',
]);

export const SEVERITES_OPS_EVENT = Object.freeze(['P1', 'P2', 'P3', 'P4', 'INFO']);

export const TYPES_ACTEUR_OPS_EVENT = Object.freeze(['humain', 'outil', 'agent_ia', 'cron', 'ci']);

const CODE_SOURCE_RE = /^[A-Za-z0-9][A-Za-z0-9_.:/-]{1,63}$/;
const DEDUP_RE = /^[A-Za-z0-9][A-Za-z0-9_.:/-]{1,127}$/;

const propre = (v, defaut = '') => (v === undefined || v === null ? defaut : String(v).trim());

/** Correspondance entre catégorie/nature `RJSF-OPS-EVENT` et `ticketType` de `EP_TCK_tickets`. */
export const TICKET_TYPE_DEPUIS_CATEGORIE_OPS = Object.freeze({
  bug: 'incident',
  incident: 'incident',
  alerte: 'incident',
  alerte_mco: 'incident',
  rapport_execution: 'maintenance',
  evolution: 'demande',
  demande: 'demande',
  preuve_terrain: 'exercice',
  statut_sante: 'maintenance',
  connaissance: 'demande',
});

/** Natures dont le routage principal se fait par réaction N2 (`onOpsEvent`) sans ouvrir un ticket par défaut. */
export const NATURES_SANS_TICKET_AUTO = Object.freeze(new Set([
  'statut_sante',
  'preuve_terrain',
  'connaissance',
]));

/** Normalise une catégorie ou un alias historique vers l'une des 7 natures canoniques. */
export function natureCanoniqueOps(categorie) {
  switch (categorie) {
    case 'incident': return 'bug';
    case 'alerte_mco': return 'alerte';
    case 'demande': return 'evolution';
    default: return categorie;
  }
}

/** Tag déterministe de déduplication inséré dans les événements et descriptions de tickets. */
export function baliseDeduplicationOps(cle) {
  const propreCle = propre(cle);
  return propreCle ? `[dedup:${propreCle}]` : '';
}

/** Valide et normalise une enveloppe `RJSF-OPS-EVENT v1.0`. Fonction pure sans accès données. */
export function validerEnveloppeOpsEvent(brut) {
  const erreurs = [];
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) {
    return { ok: false, erreurs: ['L’enveloppe RJSF-OPS-EVENT doit être un objet JSON.'], valeur: null };
  }

  const schema = propre(brut.schema, PROTOCOLE_OPS_EVENT_SCHEMA);
  const sourceOutil = propre(brut.sourceOutil, 'pilotage-programme');
  const famille = propre(brut.famille, 'pilotage');
  const categorie = propre(brut.categorie ?? brut.nature, 'bug');
  const severite = propre(brut.severite, 'P2');
  const titre = propre(brut.titre);
  const description = propre(brut.description);
  const composant = propre(brut.composant, sourceOutil);
  const cleDeduplication = propre(brut.cleDeduplication);
  const runbookCode = propre(brut.runbookCode);
  const programId = propre(brut.programId) || null;
  const deliverableId = propre(brut.deliverableId) || null;
  const livrableCode = propre(brut.livrableCode) || null;
  const outilCible = propre(brut.outilCible) || null;
  const statutSante = propre(brut.statutSante) || null;
  const outcome = propre(brut.outcome) || null;
  const forcerTicket = Boolean(brut.forcerTicket);

  const acteurBrut = brut.acteur && typeof brut.acteur === 'object' && !Array.isArray(brut.acteur)
    ? brut.acteur
    : {};
  const acteurType = propre(acteurBrut.type, 'humain');
  const acteurNom = propre(acteurBrut.nom);
  const contexte = brut.contexte && typeof brut.contexte === 'object' && !Array.isArray(brut.contexte)
    ? brut.contexte
    : {};

  if (schema !== PROTOCOLE_OPS_EVENT_SCHEMA) {
    erreurs.push(`schema invalide (« ${schema} » : attendu « ${PROTOCOLE_OPS_EVENT_SCHEMA} »).`);
  }
  if (!CODE_SOURCE_RE.test(sourceOutil)) {
    erreurs.push(`sourceOutil invalide (« ${sourceOutil} »).`);
  }
  if (!FAMILLES_OPS_EVENT.includes(famille)) {
    erreurs.push(`famille invalide (« ${famille} » : attendu ${FAMILLES_OPS_EVENT.join(', ')}).`);
  }
  if (!CATEGORIES_OPS_EVENT.includes(categorie)) {
    erreurs.push(`categorie invalide (« ${categorie} » : attendu ${CATEGORIES_OPS_EVENT.join(', ')}).`);
  }
  if (!SEVERITES_OPS_EVENT.includes(severite)) {
    erreurs.push(`severite invalide (« ${severite} » : attendu ${SEVERITES_OPS_EVENT.join(', ')}).`);
  }
  if (!titre || titre.length > 200) {
    erreurs.push('titre obligatoire (1 à 200 caractères).');
  }
  if (!TYPES_ACTEUR_OPS_EVENT.includes(acteurType)) {
    erreurs.push(`acteur.type invalide (« ${acteurType} » : attendu ${TYPES_ACTEUR_OPS_EVENT.join(', ')}).`);
  }
  if (cleDeduplication && !DEDUP_RE.test(cleDeduplication)) {
    erreurs.push(`cleDeduplication invalide (« ${cleDeduplication} » : 2 à 128 caractères alphanumériques/._:-).`);
  }
  if (statutSante && !['ok', 'warn', 'crit', 'unknown'].includes(statutSante)) {
    erreurs.push(`statutSante invalide (« ${statutSante} » : attendu ok, warn, crit ou unknown).`);
  }

  if (erreurs.length > 0) {
    return { ok: false, erreurs, valeur: null };
  }

  const nature = natureCanoniqueOps(categorie);

  return {
    ok: true,
    erreurs: [],
    valeur: Object.freeze({
      schema,
      sourceOutil,
      famille,
      categorie,
      nature,
      severite,
      titre,
      description,
      composant,
      cleDeduplication,
      runbookCode,
      programId,
      deliverableId,
      livrableCode,
      outilCible,
      statutSante,
      outcome,
      forcerTicket,
      acteur: Object.freeze({ type: acteurType, nom: acteurNom }),
      contexte,
    }),
  };
}
