// Lectures nommées de BPM (voir socle/data/lectures.mjs) : lots SQL `cycles`, `allocations` et `payments`
// et `periodes` (socle/data/engines/sql/03-lectures.sql). Les lignes sont calculées par la base, jamais en JavaScript.

/** Clé d'une ligne de règlements : un budget dans une période d'un cycle. */
export const clePaiements = (cycleLinkId, budgetId, periodStart, periodEnd) => [cycleLinkId, budgetId, periodStart, periodEnd].join('\0');

/** Clé d'une période de cycle dans la lecture `periodes`. */
export const clePeriode = (cycleLinkId, periodKey) => `${cycleLinkId}@${periodKey}`;

export const bpmLectures = [
  {
    // Une liaison de cycle : le bilan statistique de ses clôtures (cumul, compte des résultats, extrêmes).
    nom: 'cycles',
    cle: 'cycleLinkId',
    pages: ['/api/bpm/life-management'],
  },
  {
    // Une clôture : les projets dotés dans la période, d'après son bilan enregistré (nombre, montant, trois premiers noms).
    nom: 'allocations',
    cle: 'id',
    pages: ['/api/bpm/bilans'],
  },
  {
    // Un budget dans une période d'un cycle : ce qui a été réellement reçu, dépensé, et le solde (paiements bancaires seulement).
    nom: 'payments',
    cle: 'cycleLinkId, budgetId, periodStart, periodEnd',
    pages: ['/api/bpm/impact'],
  },
  {
    // Une période d'un cycle actif, de la première à celle du jour de la lecture : identifiant (celui enregistré à
    // l'ouverture, sinon celui qu'elle recevra), enregistrée ou non, courante ou non.
    nom: 'periodes',
    cle: 'id',
    pages: ['/api/bpm'],
  },
];
