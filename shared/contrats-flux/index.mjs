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
      'recurrenceId', 'requestId', 'overrunId', 'bpmCompositionId', 'categoryId', 'costCenterId',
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
  'platform/connexion',
  'core/api.service',
  'core/data-changes',
]);

export const SYMBOLES_INTERDITS_PRESENTATION_PURE = Object.freeze([
  'HttpClient',
  'BpmApi',
  'Api',
  'DataChanges',
  'RecetteContext',
  'BpmRefresh',
  'bpmLoader',
  'newRequestKey',
  'ContexteTechniqueEntrant',
  'PilotageInterface',
]);

const SET_CLASSE_3 = new Set(CHAMPS_CLASSE_3);
const CHAMP_VERS_SOUS_TYPE = new Map();
for (const [code, def] of Object.entries(SOUS_TYPES_PILOTAGE)) {
  for (const champ of def.champs) CHAMP_VERS_SOUS_TYPE.set(champ, code);
}

/** Vrai si `nomChamp` appartient à la Classe 3 (donnée technique entrante invisible). */
export function estChampTechniqueEntrant(nomChamp) {
  return SET_CLASSE_3.has(nomChamp);
}

/** Vrai si `code` est l'un des 6 sous-types normés de la Classe 4 (`4a` à `4f`). */
export function estSousTypePilotage(code) {
  return Object.hasOwn(SOUS_TYPES_PILOTAGE, code);
}

/**
 * Classe un champ d'une réponse API : `'4a'`..`'4f'` pour un champ de Classe 4 (`PilotageInterface`),
 * ou `'1'` pour un champ métier visible de Classe 1 (`VueUtilisateur`).
 */
export function classerChampReponse(nomChamp) {
  if (typeof nomChamp !== 'string' || !nomChamp) return '1';
  const direct = CHAMP_VERS_SOUS_TYPE.get(nomChamp);
  if (direct) return direct;
  if (/^[a-z][A-Za-z0-9]*Id$/.test(nomChamp) || /^[a-z][A-Za-z0-9]*Ids$/.test(nomChamp)) return '4a';
  if (/Revision$/.test(nomChamp)) return '4a';
  return '1';
}

/**
 * Sépare mécaniquement un objet brut issu du back-office en :
 *   - `vueUtilisateur` (Classe 1 : champs visibles)
 *   - `pilotage` (Classe 4 rangée par sous-type `4a`..`4f`)
 * Utile pour l'audit des réponses API et les projections génériques de la Zone Tampon.
 */
export function separerFluxReponse(objet) {
  const vueUtilisateur = {};
  const pilotage = { '4a': {}, '4b': {}, '4c': {}, '4d': {}, '4e': {}, '4f': {} };
  if (!objet || typeof objet !== 'object' || Array.isArray(objet)) {
    return { vueUtilisateur, pilotage };
  }
  for (const [cle, valeur] of Object.entries(objet)) {
    const classe = classerChampReponse(cle);
    if (classe === '1') vueUtilisateur[cle] = valeur;
    else pilotage[classe][cle] = valeur;
  }
  return { vueUtilisateur, pilotage };
}
