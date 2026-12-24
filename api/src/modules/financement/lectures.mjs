// Lectures nommées du middleware transverse Financement (zone FN_).
// Chacune est servie par une procédure PROC_FN_* (base-de-donnees/objets/10-financement-fn.sql). Aucun calcul en JavaScript : les chiffres viennent intégralement de PostgreSQL.
import { DomainError } from '../../moteur/m_erreurs.mjs';
import { lectureEnVigueur } from '../../moteur/m_lectures/m_lectures.mjs';

// P1 : Financement ne déclare que sa propre route et les routes d'inspection N0 où il fournit ses contrôles/vues.
// Les modules consommateurs (Budget N2, BPM N3…) déclarent leurs pages dans `consommationsLectures`.
const PAGES_FINANCEMENT = [
  '/api/financement',
  '/api/om/checks', '/api/om/objects', '/api/om/debug', '/api/om/export.zip',
];

export const financementLectures = [
  {
    // Chiffres complets de chaque enveloppe FN_envelopes : plafond, parts, engagé, réglé, reste, état et gardes.
    // Celles qu'une application tient pour un groupe n'y sont pas : elle les lit dans ses propres calculs (`partagees` en base).
    nom: 'fnEnveloppes',
    cle: 'id',
    pages: PAGES_FINANCEMENT,
  },
  {
    // Chiffres par sous-élément ventilé d'une enveloppe (clé `<envelopeId>|<requesterId>`).
    nom: 'fnVentilations',
    cle: 'id',
    pages: PAGES_FINANCEMENT,
  },
  {
    // Ce que chaque source apporte à une enveloppe, ce qu'elle a déjà payé et ce qu'il en reste (clé `<envelopeId>|<source>`).
    nom: 'fnSources',
    cle: 'id',
    pages: ['/api/financement'],
  },
  {
    // Plan d'abandon d'une enveloppe : sort de chaque dépassement accordé (gardé, réduit ou annulé).
    nom: 'fnAbandon',
    cle: 'id',
    pages: ['/api/financement'],
  },
  {
    // Règlements validés sur enveloppes : poids de chaque charge sur son sous-élément et sur son enveloppe (gardes).
    // Lu uniquement sur brouillon juste après écriture d'un règlement : aucune page GET ne le prépare.
    nom: 'fnReglements',
    cle: 'id',
    pages: [],
  },
];

/** Ligne calculée par la base (`PROC_FN_enveloppes`) pour une enveloppe donnée. */
export function envelopeRowOf(state, envelopeId) {
  const row = lectureEnVigueur(state, 'fnEnveloppes').get(envelopeId);
  if (!row) {
    throw new DomainError(
      'LOTS_ABSENTS',
      `Le financement de l'enveloppe ${envelopeId} n'a pas été calculé par la base pour cet état.`,
      { lecture: 'fnEnveloppes', envelopeId },
    );
  }
  return row;
}

/** Toutes les lignes de ventilation (`PROC_FN_ventilations`) rattachées à une enveloppe. */
export function ventilationsOfEnvelope(state, envelopeId) {
  return lectureEnVigueur(state, 'fnVentilations').par('envelopeId', envelopeId);
}

/** Ligne de ventilation (`PROC_FN_ventilations`) d'un sous-élément d'enveloppe, ou `null`. */
export function ventilationOf(state, envelopeId, requesterId) {
  return lectureEnVigueur(state, 'fnVentilations').get(`${envelopeId}|${requesterId}`) ?? null;
}

/** Les sources d'une enveloppe (`PROC_FN_sources`), une ligne par source. */
export function sourcesOfEnvelope(state, envelopeId) {
  return lectureEnVigueur(state, 'fnSources').par('envelopeId', envelopeId);
}

/** Lignes du plan d'abandon (`PROC_FN_abandon`) pour les dépassements accordés d'une enveloppe. */
export function abandonRowsOf(state, envelopeId) {
  return lectureEnVigueur(state, 'fnAbandon').par('envelopeId', envelopeId);
}

/** Ligne de règlement validé (`PROC_FN_reglements`) relue par la base juste après écriture. */
export function reglementFnOf(state, operationId) {
  const row = lectureEnVigueur(state, 'fnReglements').get(operationId);
  if (!row) {
    throw new DomainError(
      'LOTS_ABSENTS',
      `Le règlement ${operationId} n'a pas été relu par la base pour cet état.`,
      { lecture: 'fnReglements', operationId },
    );
  }
  return row;
}
