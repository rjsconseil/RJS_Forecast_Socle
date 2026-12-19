// Financement (niveau 2, middleware transverse, zone FN_).
// Porte les mécanismes génériques de financement, avec l'enveloppe (`FN_envelopes`) au centre.
// 100 % indépendant des domaines consommateurs (MP_, MB_, PT_…) : aucune référence SQL ou OM
// vers les projets ou les tâches ; chaque objet financé se branche vers `FN_envelopes` et le code
// plus haut orchestre le lien via `targetType`.
export default {
  id: 'financement',
  label: 'Financement',
  level: 2,
  role: 'transverse',
  dependsOn: ['users'],
  kinds: {
    envelope: {
      collection: 'envelopes',
      prefix: 'env',
      label: 'Enveloppe de financement',
    },
    envelopeOverrun: {
      collection: 'envelopeOverruns',
      prefix: 'fno',
      label: 'Dépassement d’enveloppe',
      references: {
        envelopeId: { kind: 'envelope', required: true },
        requestId: { kind: 'envelopeRequest' },
      },
    },
    envelopeRequest: {
      collection: 'envelopeRequests',
      prefix: 'fnr',
      label: 'Demande sur enveloppe',
      references: {
        envelopeId: { kind: 'envelope', required: true },
        overrunId: { kind: 'envelopeOverrun' },
      },
    },
    envelopeReturn: {
      collection: 'envelopeReturns',
      prefix: 'fnx',
      label: 'Retour financé d’enveloppe',
      references: {
        envelopeId: { kind: 'envelope', required: true },
      },
    },
  },

  setup() {
    return {};
  },
};
