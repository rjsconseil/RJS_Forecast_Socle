// Lectures nommées du middleware transverse Financement (zone FN_).
// Chacune est servie par une procédure PROC_FN_* (base-de-donnees/objets/10-financement-fn.sql). Le moteur de Financement les lit comme ses propres lectures (index.mjs) : les chiffres viennent intégralement de PostgreSQL.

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
