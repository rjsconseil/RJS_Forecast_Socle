// Ce que le site peut demander à l'application Financement : `[code, méthode, route, options]`. Le catalogue CHUB en fait
// `CHUB.FINANCER.<code>` sur `/api/financer<route>` ; chaque route est servie par `index.mjs`.
export default [
  ['MOTEUR.LIRE', 'GET', '/moteur'],
  ['REGLES.LIRE', 'GET', '/regles'],
  ['ENVELOPPES.LISTER', 'GET', '/enveloppes', { exigeUtilisateur: true }],
  ['ENVELOPPES.LIRE', 'GET', '/enveloppes/:id', { exigeUtilisateur: true }],
  ['ENVELOPPES.APERCU_ABANDON', 'POST', '/enveloppes/:id/apercu-abandon', {
    effet: 'apercu',
    exigeUtilisateur: true,
    schema: {
      entree: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: { id: { type: 'string', minLength: 1 } },
      },
    },
  }],
  ['DEPASSEMENTS.ARBITRER', 'POST', '/depassements/:id/arbitrer', {
    exigeUtilisateur: true,
    schema: {
      entree: {
        type: 'object',
        required: ['id', 'decision'],
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1 },
          decision: { type: 'string', enum: ['approve', 'refuse', 'cancel'] },
          expectedRevision: { type: 'integer', minimum: 1 },
        },
      },
    },
  }],
];
