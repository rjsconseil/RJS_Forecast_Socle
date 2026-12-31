// Taxonomie normative des 4 classes de flux à travers la Frontière #1 (Présentation pure ⇄ Zone Tampon ⇄ Back-Office).
// Lot S4a — Axe 4 (Standardisation de la Zone Tampon et séparation stricte visible / technique invisible).
//
// Source unique partagée entre le serveur (api/), les contrôles statiques / tests (api/test/) et la Zone Tampon
// côté site (web/src/app/platform/tampon/). Zéro dépendance externe.

/** Les 4 classes normatives de flux qui traversent la Frontière #1 et le back-office. */
export const CLASSES_DE_FLUX = Object.freeze({
  'classe-1': Object.freeze({
    id: 'classe-1',
    nom: 'VueUtilisateur',
    sens: 'back-office -> tampon -> presentation',
    visibilite: 'visible',
    autoriseEnPresentationPure: true,
    role: 'Seul flux de données métier autorisé à entrer dans la Présentation pure (lecture seule, prêt à afficher).',
  }),
  'classe-2': Object.freeze({
    id: 'classe-2',
    nom: 'CollecteUtilisateur',
    sens: 'presentation -> tampon -> back-office',
    visibilite: 'visible',
    autoriseEnPresentationPure: true,
    role: 'Seul flux autorisé à sortir de la Présentation pure (saisies et intentions sémantiques, zéro payload HTTP).',
  }),
  'classe-3': Object.freeze({
    id: 'classe-3',
    nom: 'ContexteTechniqueEntrant',
    sens: 'tampon -> back-office',
    visibilite: 'invisible',
    autoriseEnPresentationPure: false,
    role: 'Données techniques passées à l’insu de l’utilisateur (session, CSRF, idempotence, révision, corrélation, brouillons).',
  }),
  'classe-4': Object.freeze({
    id: 'classe-4',
    nom: 'PilotageInterface',
    sens: 'back-office -> tampon',
    visibilite: 'invisible',
    autoriseEnPresentationPure: false,
    role: 'Données techniques ou de pilotage fournies à l’interface sans être affichées telles quelles (6 sous-types 4a–4f).',
  }),
});

/** Les 6 sous-types normés de la Classe 4 (PilotageInterface — Sortant Invisible). */
export const SOUS_TYPES_PILOTAGE = Object.freeze({
  '4a': Object.freeze({
    code: '4a',
    nom: 'IdentiteConcurrence',
    label: 'Identité & concurrence',
    champs: Object.freeze([
      'id', 'revision', 'partitionRevision', 'userId', 'budgetId', 'parentBudgetId', 'envelopeId',
      'coreProjectId', 'cycleLinkId', 'patrimoineId', 'closureId', 'taskId', 'operationId',
      'recurrenceId', 'requestId', 'overrunId', 'categoryId', 'costCenterId',
      'goalId', 'idCycle', 'objectId', 'lineId', 'funderId', 'requesterId', 'sourceId',
    ]),
  }),
  '4b': Object.freeze({
    code: '4b',
    nom: 'RoutageSemantique',
    label: 'Routage & cibles sémantiques',
    champs: Object.freeze(['target', 'homeTarget', 'sourceLink', 'link', 'query', 'fragment', 'path']),
  }),
  '4c': Object.freeze({
    code: '4c',
    nom: 'CapacitesDroits',
    label: 'Capacités, droits & gardes',
    champs: Object.freeze([
      'droits', 'verrou', 'canClose', 'possible', 'blocking', 'funded', 'fundingSourceLocked',
      'abandoned', 'regime', 'guards', 'taskFundingRequired', 'preparation', 'locked', 'editable',
    ]),
  }),
  '4d': Object.freeze({
    code: '4d',
    nom: 'TempsReel',
    label: 'Temps réel & fraîcheur',
    champs: Object.freeze(['remoteVersion', 'localVersion', 'resync', 'draining', 'replayed', 'snapshotId']),
  }),
  '4e': Object.freeze({
    code: '4e',
    nom: 'ParametrageAffichage',
    label: 'Paramétrage technique d’affichage',
    champs: Object.freeze(['levels', 'formats', 'reglages', 'termes', 'ton', 'cleTexte', 'provenance', 'health']),
  }),
  '4f': Object.freeze({
    code: '4f',
    nom: 'DiagnosticErreur',
    label: 'Erreurs structurées & diagnostic',
    champs: Object.freeze(['code', 'field', 'details', 'anomalies', 'capAlerts', 'error', 'unavailableReason']),
  }),
});

/** Champs et en-têtes appartenant exclusivement à la Classe 3 (ContexteTechniqueEntrant). */
export const CHAMPS_CLASSE_3 = Object.freeze([
  'requestKey',
  'expectedRevision',
  'expectedRevisions',
  'x-interface',
  'x-client-id',
  'x-request-id',
  'x-user-id',
  'preview',
  'brouillonPortee',
]);

/** Modules et symboles strictement interdits dans tout fichier de Présentation pure (côté gauche de la Frontière #1). */
export const IMPORTS_INTERDITS_PRESENTATION_PURE = Object.freeze([
  '@angular/common/http',
  'mon-projet-de-vie/tampon',
  'core/api.service',
  'core/data-changes',
  'chub/chub-client.service',
  'famille/tampon/famille-acces',
  'financement/financer-acces',
]);

// Les contrats réservés au tampon restent interdits même dans un import de types.
export const TYPES_INVISIBLES = Object.freeze([
  ...Object.values(CLASSES_DE_FLUX).filter((c) => !c.autoriseEnPresentationPure).map((c) => c.nom),
  ...Object.values(SOUS_TYPES_PILOTAGE).map((s) => s.nom),
  'ErreurTraduite', 'RelaisEcran', 'RelaisAction', 'RelaisNavigation', 'ProjectionEcran',
  'OptionsRelaisEcran', 'OptionsRelaisAction',
]);

export const SYMBOLES_INTERDITS_PRESENTATION_PURE = Object.freeze([
  'HttpClient',
  'ChubClient',
  'FamilleAcces',
  'FinancerAcces',
  'MpvAcces',
  'Api',
  'DataChanges',
  'RecetteContext',
  'TamponRafraichissement',
  'creerChargeurTampon',
  'newRequestKey',
  ...TYPES_INVISIBLES,
  'TamponBrouillons', 'toApiError', 'UserDirectory', 'Settlement', 'ProjectFunding', 'ProjectTaskFunding', 'ProjectWriteFlow',
  'creerRelaisEcran', 'creerRelaisAction', 'creerRelaisNavigation', 'traduireErreurTampon', 'separerFluxReponse', 'champsVisibles',
]);

const SET_CLASSE_3 = new Set(CHAMPS_CLASSE_3);
const CHAMP_VERS_SOUS_TYPE = new Map();
for (const [code, def] of Object.entries(SOUS_TYPES_PILOTAGE)) {
  for (const champ of def.champs) {
    if (CHAMP_VERS_SOUS_TYPE.has(champ) || SET_CLASSE_3.has(champ)) {
      throw new Error(`Champ de flux déclaré plusieurs fois : ${champ}`);
    }
    CHAMP_VERS_SOUS_TYPE.set(champ, code);
  }
}

/** Vrai si `nomChamp` appartient à la Classe 3 (donnée technique entrante invisible). */
export function estChampTechniqueEntrant(nomChamp) {
  return SET_CLASSE_3.has(nomChamp) ||
    (typeof nomChamp === 'string' && /^x-/i.test(nomChamp) && SET_CLASSE_3.has(nomChamp.toLowerCase()));
}

/** Vrai si `code` est l'un des 6 sous-types normés de la Classe 4 (`4a` à `4f`). */
export function estSousTypePilotage(code) {
  return Object.hasOwn(SOUS_TYPES_PILOTAGE, code);
}

/**
 * Classe un champ d'une réponse API : `'4a'`..`'4f'` pour un champ de Classe 4 (`PilotageInterface`),
 * `'3'` pour un contexte entrant renvoyé par erreur, `'1'` pour une donnée visible.
 */
export function classerChampReponse(nomChamp) {
  if (typeof nomChamp !== 'string' || !nomChamp) return '1';
  if (estChampTechniqueEntrant(nomChamp)) return '3';
  const direct = CHAMP_VERS_SOUS_TYPE.get(nomChamp);
  if (direct) return direct;
  if (/^[a-z][A-Za-z0-9]*Id$/.test(nomChamp) || /^[a-z][A-Za-z0-9]*Ids$/.test(nomChamp)) return '4a';
  if (/Revision$/.test(nomChamp)) return '4a';
  return '1';
}

// Parcours des valeurs JSON avec conscience du chemin (Tome 10 §16 U2).
// Chaque branche technique conserve son chemin et les indices de la réponse. Une collection sans donnée
// de ce type ne crée aucune branche. Un descripteur de projection optionnel par intention permet de :
// - `conserverClasse1`: chemins qui restent en Classe 1 malgré un nom homonyme (ex. `interfaces[].code`, `items[].code`);
// - `dupliquerClasse1`: chemins exposés à la fois en Classe 1 (affichage) et en Classe 4 (pilotage/diagnostic, ex. `capAlerts`).
function normaliserChemin(chemin, cle, dansListe) {
  if (dansListe) return chemin ? `${chemin}[]` : '[]';
  return chemin ? `${chemin}.${cle}` : cle;
}

function compilerDescripteur(descripteur) {
  if (!descripteur || typeof descripteur !== 'object') return null;
  const conserver = new Set(Array.isArray(descripteur.conserverClasse1) ? descripteur.conserverClasse1 : []);
  const dupliquer = new Set(Array.isArray(descripteur.dupliquerClasse1) ? descripteur.dupliquerClasse1 : []);
  if (!conserver.size && !dupliquer.size) return null;
  return { conserver, dupliquer };
}

function repartir(valeur, chemin = '', desc = null) {
  if (valeur === null || typeof valeur !== 'object') return { '1': valeur };
  const liste = Array.isArray(valeur);
  const branches = new Map([['1', []]]);
  function ajouter(code, cle, contenu) {
    if (!branches.has(code)) branches.set(code, []);
    branches.get(code).push([cle, contenu]);
  }
  for (const [cle, enfant] of Object.entries(valeur)) {
    const cheminChamp = normaliserChemin(chemin, cle, liste);
    if (liste) {
      for (const [code, contenu] of Object.entries(repartir(enfant, cheminChamp, desc))) ajouter(code, cle, contenu);
      continue;
    }
    let classe = classerChampReponse(cle);
    if (classe === '3') continue;
    if (classe !== '1' && desc?.conserver.has(cheminChamp)) {
      classe = '1';
    }
    if (classe !== '1') {
      ajouter(classe, cle, enfant);
      if (desc?.dupliquer.has(cheminChamp)) {
        ajouter('1', cle, enfant);
      }
      continue;
    }
    for (const [code, contenu] of Object.entries(repartir(enfant, cheminChamp, desc))) ajouter(code, cle, contenu);
  }
  return Object.fromEntries([...branches].map(([code, entrees]) => [
    code, liste ? Object.assign(Array(valeur.length).fill(null), Object.fromEntries(entrees)) : Object.fromEntries(entrees),
  ]));
}

/** Sépare une réponse JSON en vue métier et sous-types de pilotage, sans modifier la réponse. */
export function separerFluxReponse(objet, descripteur = null) {
  const desc = compilerDescripteur(descripteur);
  const flux = repartir(objet && typeof objet === 'object' ? objet : {}, '', desc);
  const vide = () => Array.isArray(objet) ? [] : {};
  return {
    vueUtilisateur: flux['1'],
    pilotage: Object.fromEntries(Object.keys(SOUS_TYPES_PILOTAGE).map((code) => [code, flux[code] ?? vide()])),
  };
}
