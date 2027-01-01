// Protocole commun inter-outils de la plateforme RJS Forecast.
//
// Définit les formats canoniques partagés entre toutes les applications N3 autonomes
// (métier, Pilotage Programme, Déploiement P1, Observabilité P2, Base de Connaissance P3, extensions commerciales)
// afin qu'elles communiquent à travers le goulet unique CHUB sans jamais se coupler directement.

export const PROTOCOLE_OUTILS_VERSION = 'rjs-forecast-tool/1.0';
export const PROTOCOLE_KB_SCHEMA = 'rjs-forecast-kb/1.0';
export const PROTOCOLE_PAQUET_APP_SCHEMA = 'rjs-forecast-app-pkg/1.0';
export const PROTOCOLE_CHUB_COMPAT = 'CHUB-1.0';

export const CATEGORIES_OUTIL = Object.freeze(['metier', 'programme', 'exploitation']);
export const STATUTS_OUTIL = Object.freeze(['operationnel', 'en_cours', 'planifie']);
export const TYPES_TICKET = Object.freeze(['incident', 'maintenance', 'demande', 'exercice']);
export const SEVERITES_TICKET = Object.freeze(['P1', 'P2', 'P3', 'P4']);
export const ISSUES_MCO = Object.freeze(['ok', 'warning', 'fail']);
export const MODES_DECLENCHEMENT_MCO = Object.freeze(['manuel', 'planifie', 'nuit']);
export const CATEGORIES_KB = Object.freeze(['incident_resolu', 'runbook', 'architecture', 'procedure', 'postmortem']);

/** Demandes CHUB standard exposées par le poste de commandement Exploitation pour tous les outils autonomes. */
export const DEMANDES_PROTOCOLE_EXPLOITATION = Object.freeze({
  declarerOutil: 'CHUB.PRG.OUTILS.ENREGISTRER',
  listerOutils: 'CHUB.PRG.OUTILS.LISTER',
  ouvrirTicket: 'CHUB.PRG.TICKETS.CREER',
  capitaliserKb: 'CHUB.PRG.TICKETS.CAPITALISER_KB',
  creerArticleKb: 'CHUB.PRG.KB.CREER',
  exporterKb: 'CHUB.PRG.KB.EXPORTER',
  executerMco: 'CHUB.PRG.MCO.EXECUTER',
  capturerSupervision: 'CHUB.PRG.SUPERVISION.CAPTURER',
  ingererNuit: 'CHUB.PRG.MCO.INGERER_NUIT',
});

const CODE_OUTIL_RE = /^[A-Z0-9][A-Z0-9_-]{1,31}$/;
const ROUTE_RE = /^\/[a-z0-9][a-z0-9/_-]*$/;
const VERSION_RE = /^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i;
const MOTEUR_RE = /^[a-z][a-z0-9-]*$/;

function textePropre(valeur, defaut = '') {
  if (valeur === undefined || valeur === null) return defaut;
  return String(valeur).trim();
}

function listePropre(valeur) {
  if (!Array.isArray(valeur)) return [];
  return [...new Set(valeur.map((item) => String(item ?? '').trim()).filter(Boolean))];
}

/** Valide et normalise une carte d'outil autonome destinée au registre `Operations."EP_OUT_tools"`. */
export function validerCarteOutil(brut) {
  const erreurs = [];
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) {
    return { ok: false, erreurs: ['La carte d’outil doit être un objet.'], valeur: null };
  }

  const code = textePropre(brut.code).toUpperCase();
  const title = textePropre(brut.title);
  const categorie = textePropre(brut.categorie, 'exploitation');
  const moteur = textePropre(brut.moteur, categorie === 'metier' ? 'principal' : 'exploitation');
  const schemaName = textePropre(brut.schemaName, moteur === 'principal' ? 'public' : 'Operations');
  const routePath = textePropre(brut.routePath);
  const version = textePropre(brut.version, '1.0.0');
  const protocolVersion = textePropre(brut.protocolVersion, PROTOCOLE_CHUB_COMPAT);
  const status = textePropre(brut.status, 'operationnel');
  const description = textePropre(brut.description);
  const capabilities = listePropre(brut.capabilities);

  if (!CODE_OUTIL_RE.test(code)) {
    erreurs.push(`code invalide (« ${code} » : attendu /^[A-Z0-9][A-Z0-9_-]{1,31}$/).`);
  }
  if (!title || title.length > 160) {
    erreurs.push('title obligatoire (1 à 160 caractères).');
  }
  if (!CATEGORIES_OUTIL.includes(categorie)) {
    erreurs.push(`categorie invalide (« ${categorie} » : attendu ${CATEGORIES_OUTIL.join(', ')}).`);
  }
  if (!MOTEUR_RE.test(moteur)) {
    erreurs.push(`moteur invalide (« ${moteur} »).`);
  }
  if (!schemaName || schemaName.length > 63) {
    erreurs.push('schemaName obligatoire (1 à 63 caractères).');
  }
  if (!ROUTE_RE.test(routePath)) {
    erreurs.push(`routePath invalide (« ${routePath} » : attendu un chemin commençant par « / »).`);
  }
  if (!VERSION_RE.test(version)) {
    erreurs.push(`version sémantique invalide (« ${version} » : attendu X.Y.Z).`);
  }
  if (!protocolVersion) {
    erreurs.push('protocolVersion obligatoire.');
  }
  if (!STATUTS_OUTIL.includes(status)) {
    erreurs.push(`status invalide (« ${status} » : attendu ${STATUTS_OUTIL.join(', ')}).`);
  }

  if (erreurs.length > 0) {
    return { ok: false, erreurs, valeur: null };
  }

  return {
    ok: true,
    erreurs: [],
    valeur: Object.freeze({
      code,
      title,
      categorie,
      moteur,
      schemaName,
      routePath,
      version,
      protocolVersion,
      status,
      description,
      capabilities: Object.freeze(capabilities),
    }),
  };
}

/** Le schéma PostgreSQL où vivent les tables d'une application : celui que dit sa fiche, sinon celui de sa catégorie. */
export function schemaPgDeFiche(fiche) {
  if (fiche.schemaPg) return fiche.schemaPg;
  if ((fiche.moteur ?? 'principal') === 'principal') return 'public';
  return fiche.categorie === 'programme' ? 'Program' : 'Operations';
}

/** Construit automatiquement une carte d'outil canonique à partir d'une fiche `shared/applications/<id>.json`. */
export function construireCarteOutilDepuisFiche(fiche, { version = '1.0.0', status = 'operationnel', capabilities = [] } = {}) {
  if (!fiche || typeof fiche !== 'object') {
    throw new Error('Une fiche d’application normalisée est requise pour construire la carte d’outil.');
  }
  const premiereInterface = Array.isArray(fiche.interfaces) ? fiche.interfaces[0] : null;
  const categorie = fiche.categorie ?? 'metier';
  const moteur = fiche.moteur ?? 'principal';
  const prefixeCode = categorie === 'metier' ? 'APP' : 'EXP';
  const slug = String(fiche.id ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const schemaName = schemaPgDeFiche(fiche);

  const resultat = validerCarteOutil({
    code: `${prefixeCode}-${slug}`.slice(0, 32),
    title: fiche.libelle,
    categorie,
    moteur,
    schemaName,
    routePath: premiereInterface?.basePath ?? `/${fiche.id}`,
    version,
    protocolVersion: PROTOCOLE_CHUB_COMPAT,
    status,
    description: premiereInterface?.description ?? fiche.section?.promise ?? `Application ${fiche.libelle}.`,
    capabilities: capabilities.length > 0 ? capabilities : [
      `moteur:${moteur}`,
      `categorie:${categorie}`,
      ...(fiche.demandes ? ['chub'] : []),
      ...(fiche.sql?.length ? ['sql'] : []),
    ],
  });
  if (!resultat.ok) {
    throw new Error(`Carte d’outil invalide pour « ${fiche.id} » : ${resultat.erreurs.join(' ; ')}`);
  }
  return resultat.valeur;
}

/** Normalise un événement d'ouverture de ticket émis par un outil autonome vers `CHUB.PRG.TICKETS.CREER`. */
export function normaliserEvenementTicket(brut) {
  const erreurs = [];
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) {
    return { ok: false, erreurs: ['La charge utile de ticket doit être un objet.'], valeur: null };
  }
  const title = textePropre(brut.title);
  const component = textePropre(brut.component, 'plateforme');
  const ticketType = textePropre(brut.ticketType, 'incident');
  const severity = textePropre(brut.severity, 'P2');
  const description = textePropre(brut.description);
  const runbookCode = textePropre(brut.runbookCode);
  const programId = textePropre(brut.programId) || null;
  const deliverableId = textePropre(brut.deliverableId) || null;

  if (!title) erreurs.push('title obligatoire.');
  if (!component) erreurs.push('component obligatoire.');
  if (!TYPES_TICKET.includes(ticketType)) {
    erreurs.push(`ticketType invalide (« ${ticketType} » : attendu ${TYPES_TICKET.join(', ')}).`);
  }
  if (!SEVERITES_TICKET.includes(severity)) {
    erreurs.push(`severity invalide (« ${severity} » : attendu ${SEVERITES_TICKET.join(', ')}).`);
  }

  if (erreurs.length > 0) return { ok: false, erreurs, valeur: null };
  return {
    ok: true,
    erreurs: [],
    valeur: Object.freeze({
      title,
      component,
      ticketType,
      severity,
      description,
      runbookCode,
      programId,
      deliverableId,
    }),
  };
}

/** Normalise un compte rendu d'exécution MCO émis par un outil vers `CHUB.PRG.MCO.EXECUTER`. */
export function normaliserEvenementMco(brut) {
  const erreurs = [];
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) {
    return { ok: false, erreurs: ['La charge utile d’exécution MCO doit être un objet.'], valeur: null };
  }
  const taskId = textePropre(brut.taskId);
  const outcome = textePropre(brut.outcome, 'ok');
  const triggerMode = textePropre(brut.triggerMode, 'manuel');
  const summary = textePropre(brut.summary);
  const durationMs = brut.durationMs === undefined || brut.durationMs === null ? 0 : Number(brut.durationMs);
  const details = brut.details && typeof brut.details === 'object' && !Array.isArray(brut.details) ? brut.details : {};

  if (!taskId) erreurs.push('taskId obligatoire.');
  if (!ISSUES_MCO.includes(outcome)) {
    erreurs.push(`outcome invalide (« ${outcome} » : attendu ${ISSUES_MCO.join(', ')}).`);
  }
  if (!MODES_DECLENCHEMENT_MCO.includes(triggerMode)) {
    erreurs.push(`triggerMode invalide (« ${triggerMode} » : attendu ${MODES_DECLENCHEMENT_MCO.join(', ')}).`);
  }
  if (!Number.isInteger(durationMs) || durationMs < 0) {
    erreurs.push('durationMs doit être un entier positif ou nul.');
  }

  if (erreurs.length > 0) return { ok: false, erreurs, valeur: null };
  return {
    ok: true,
    erreurs: [],
    valeur: Object.freeze({
      taskId,
      outcome,
      triggerMode,
      durationMs,
      summary,
      details,
    }),
  };
}

/** Normalise un article de Base de Connaissance destiné à `CHUB.PRG.KB.CREER`. */
export function normaliserArticleKb(brut) {
  const erreurs = [];
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) {
    return { ok: false, erreurs: ['L’article KB doit être un objet.'], valeur: null };
  }
  const title = textePropre(brut.title);
  const category = textePropre(brut.category, 'procedure');
  const summary = textePropre(brut.summary);
  const content = textePropre(brut.content);
  const tags = listePropre(brut.tags);
  const sourceTicketCode = textePropre(brut.sourceTicketCode) || null;
  const programId = textePropre(brut.programId) || null;
  const deliverableId = textePropre(brut.deliverableId) || null;

  if (!title) erreurs.push('title obligatoire.');
  if (!CATEGORIES_KB.includes(category)) {
    erreurs.push(`category invalide (« ${category} » : attendu ${CATEGORIES_KB.join(', ')}).`);
  }
  if (!summary) erreurs.push('summary obligatoire.');
  if (!content) erreurs.push('content obligatoire.');

  if (erreurs.length > 0) return { ok: false, erreurs, valeur: null };
  return {
    ok: true,
    erreurs: [],
    valeur: Object.freeze({
      title,
      category,
      summary,
      content,
      tags: Object.freeze(tags),
      sourceTicketCode,
      programId,
      deliverableId,
    }),
  };
}

/** Valide un instantané JSON d'export de la Base de Connaissance (`rjs-forecast-kb/1.0`). */
export function validerExportKb(document) {
  const erreurs = [];
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    return { ok: false, erreurs: ['Le document d’export KB doit être un objet JSON.'] };
  }
  if (document.schema !== PROTOCOLE_KB_SCHEMA) {
    erreurs.push(`schema invalide (« ${document.schema ?? ''} » : attendu « ${PROTOCOLE_KB_SCHEMA} »).`);
  }
  if (!textePropre(document.exportedAt)) {
    erreurs.push('exportedAt obligatoire.');
  }
  if (!Array.isArray(document.articles)) {
    erreurs.push('articles doit être une liste.');
    return { ok: false, erreurs };
  }
  if (document.total !== document.articles.length) {
    erreurs.push(`total incohérent (${document.total} déclaré pour ${document.articles.length} article(s)).`);
  }
  for (let i = 0; i < document.articles.length; i += 1) {
    const item = document.articles[i];
    if (!item || typeof item !== 'object') {
      erreurs.push(`articles[${i}] doit être un objet.`);
      continue;
    }
    if (!textePropre(item.code)) erreurs.push(`articles[${i}].code manquant.`);
    if (!textePropre(item.title)) erreurs.push(`articles[${i}].title manquant.`);
    if (!CATEGORIES_KB.includes(item.category)) {
      erreurs.push(`articles[${i}].category invalide (${item.category}).`);
    }
  }
  return { ok: erreurs.length === 0, erreurs };
}
