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
  ['ENVELOPPES.LIBERER', 'POST', '/enveloppes/:id/liberer', {
    exigeUtilisateur: true,
    schema: {
      entree: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1 },
          expectedRevision: { type: 'integer', minimum: 1 },
        },
      },
    },
  }],
  ['ENVELOPPES.REPRENDRE', 'POST', '/enveloppes/:id/reprendre', {
    exigeUtilisateur: true,
    schema: {
      entree: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1 },
          expectedRevision: { type: 'integer', minimum: 1 },
        },
      },
    },
  }],
  ['ENVELOPPES.CLOTURER', 'POST', '/enveloppes/:id/cloturer', {
    exigeUtilisateur: true,
    schema: {
      entree: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1 },
          expectedRevision: { type: 'integer', minimum: 1 },
        },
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
  ['DEPASSEMENTS.FACTURER', 'POST', '/depassements/facturer', {
    exigeUtilisateur: true,
    idempotence: true,
    schema: {
      entree: {
        type: 'object',
        additionalProperties: false,
        properties: {
          envelopeId: { type: 'string', minLength: 1 },
        },
      },
    },
  }],
  ['DEMANDES.ARBITRER', 'POST', '/demandes/:id/arbitrer', {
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
          expectedEnvelopeRevision: { type: 'integer', minimum: 1 },
        },
      },
    },
  }],
  ['RETOURS.DECLENCHER', 'POST', '/retours/:id/declencher', {
    exigeUtilisateur: true,
    schema: {
      entree: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1 },
          createdEntryType: { type: 'string', minLength: 1 },
          createdEntryId: { type: 'string', minLength: 1 },
          triggeredAt: { type: 'string', format: 'date' },
          expectedRevision: { type: 'integer', minimum: 1 },
        },
      },
    },
  }],
];
