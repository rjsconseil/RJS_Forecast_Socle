// Lectures nommées du middleware transverse Financement (zone FN_).
// Chacune a son lot SQL du même nom dans base-de-donnees/objets/03-lectures.sql, adossé à une procédure
// PROC_FN_* (10-financement-fn.sql). Aucun calcul en JavaScript : les chiffres viennent intégralement de PostgreSQL.
import { DomainError } from '../../socle/errors.mjs';
import { lectureEnVigueur } from '../../socle/data/lectures.mjs';

const PAGES_FINANCEMENT = [
  '/api/financement',
  '/api/bpm/projects', '/api/bpm/life-projects', '/api/bpm/tasks',
  '/api/bpm/life-management', '/api/bpm/bilans',
  '/api/bpm/projection', '/api/bpm/history', '/api/bpm/financial-outlook', '/api/bpm/summary',
  '/api/bpm/closing', '/api/bpm/closures', '/api/bpm/dashboard', '/api/bpm/figures',
  '/api/bpm/register', '/api/bpm/lines', '/api/bpm/due', '/api/bpm/project-flows', '/api/bpm/reglements-par-cycle',
  '/api/bpm/directives', '/api/bpm/meteo',
  '/api/budget', '/api/projects', '/api/tasks', '/api/aa', '/api/calendar',
  '/api/admin/metrics', '/api/admin/calculs-de-base',
  '/api/om/checks', '/api/om/objects', '/api/om/debug', '/api/om/export.zip',
];

export const financementLectures = [
  {
    // Chiffres complets de chaque enveloppe FN_envelopes : plafond, parts, engagé, réglé, reste, état et gardes.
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
    // Plan d'abandon d'une enveloppe : sort de chaque dépassement accordé (gardé, réduit ou annulé).
    nom: 'fnAbandon',
    cle: 'id',
    pages: ['/api/financement', '/api/bpm/projects'],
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
