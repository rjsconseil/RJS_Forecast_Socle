// Lectures nommées du middleware transverse Financement (zone FN_).
// Chacune a son lot SQL du même nom dans base-de-donnees/objets/03-lectures.sql, adossé à une procédure
// PROC_FN_* (10-financement-fn.sql). Aucun calcul en JavaScript : les chiffres viennent intégralement de PostgreSQL.
import { DomainError } from '../../socle/errors.mjs';
import { lectureEnVigueur } from '../../socle/data/lectures.mjs';

const PAGES_FINANCEMENT = ['/api/financement'];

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
    pages: PAGES_FINANCEMENT,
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
