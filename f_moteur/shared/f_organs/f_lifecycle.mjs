// F10 — CYCLE DE VIE (moteur orienté Forecast) : libération, abandon, reprise, clôture, et retours programmés.
export const F_LIFECYCLE = {
  code: 'F10',
  id: 'lifecycle',
  part: 'forecast',
  label: { en: 'Life cycle', fr: 'Cycle de vie' },
  purpose: {
    en: 'Releases, abandons, resumes or closes an envelope, and plans the returns it expects.',
    fr: 'Libère, abandonne, reprend ou clôture une enveloppe, et programme les retours qu’elle attend.',
  },
  requires: ['decisions'],
  kinds: {
    envelopeReturn: {
      collection: 'envelopeReturns', table: 'F_envelope_returns', prefix: 'fnx', reserve: 'shared',
      label: { en: 'Funded return of an envelope', fr: 'Retour financé d’enveloppe' },
      fields: {
        envelopeId: 'ref:envelope!', sourceType: 'text', sourceId: 'text', label: 'text', amountCents: 'bigint>=0', cadence: 'list:returnCadence',
        createdEntryType: 'text', createdEntryId: 'text', triggeredAt: 'date', cancelledAt: 'date', shared: 'boolean',
      },
      uniques: [{ name: 'F_envelope_returns_source_uniq', columns: ['envelopeId', 'sourceType', 'sourceId'] }],
    },
  },
  lists: {
    returnCadence: {
      open: true,
      values: {
        once: { label: { en: 'Once', fr: 'Ponctuelle' } },
        weekly: { label: { en: 'Weekly', fr: 'Hebdomadaire' } },
        monthly: { label: { en: 'Monthly', fr: 'Mensuelle' } },
        yearly: { label: { en: 'Yearly', fr: 'Annuelle' } },
      },
    },
  },
  settings: {
    'lifecycle.releaseOnInactive': {
      value: 'boolean=false', rule: 'releaseOnInactive',
      label: { en: 'Give back the unspent money of a stopped envelope', fr: 'Rendre l’argent non dépensé d’une enveloppe arrêtée' },
      purpose: { en: 'Yes: while the envelope is stopped, its ceiling is what was paid; its planned amounts come back when it resumes. No: they stay reserved.', fr: 'Oui : tant que l’enveloppe est arrêtée, son plafond est ce qui a été payé ; ses montants prévus reviennent à la reprise. Non : ils restent réservés.' },
    },
  },
  formulas: {
    'lifecycle.allocationAfterAbandonment': {
      expression: 'min(allocation, max(paid, billed))',
      label: { en: 'Envelope after', fr: 'Enveloppe après' }, purpose: { en: 'The envelope brought back to what was settled (at least what was already billed), never above what it was.', fr: 'L’enveloppe ramenée à ce qui a été réglé (au moins ce qui a déjà été facturé), sans dépasser celle d’avant.' },
      example: { given: { allocation: 2000, paid: 1200, billed: 0 }, gives: 1200 },
    },
    'lifecycle.releasedByAbandonment': {
      expression: 'max(0, ceilingBefore - ceilingAfter)',
      label: { en: 'Released', fr: 'Libéré' }, purpose: { en: 'What goes back to the funder when an envelope is abandoned.', fr: 'Ce qui revient au financeur à l’abandon : enveloppe non consommée et dépassements devenus inutiles.' },
      example: { given: { ceilingBefore: 2300, ceilingAfter: 1200 }, gives: 1100 },
    },
  },
  pistons: ['F_EXT_3_returns', 'F_EXT_5_abandonment'],
  readings: { abandonment: { piston: 'F_EXT_5_abandonment', position: 30 } },
  levers: {
    F_EXT_L_abandonEnvelope: { method: 'POST', path: '/envelopes/:id/abandon', label: { en: 'Abandon an envelope', fr: 'Abandonner une enveloppe' } },
    F_EXT_L_releaseEnvelope: { method: 'POST', path: '/envelopes/:id/release', label: { en: 'Release an envelope', fr: 'Libérer une enveloppe' } },
    F_EXT_L_resumeEnvelope: { method: 'POST', path: '/envelopes/:id/resume', label: { en: 'Resume an envelope', fr: 'Reprendre une enveloppe' } },
    F_EXT_L_closeEnvelope: { method: 'POST', path: '/envelopes/:id/close', label: { en: 'Close an envelope', fr: 'Clôturer une enveloppe' } },
    F_EXT_L_setReturn: { method: 'PUT', path: '/envelopes/:id/returns', label: { en: 'Plan or cancel a return', fr: 'Programmer ou annuler un retour' } },
    F_EXT_L_triggerReturn: { method: 'POST', path: '/returns/:id/trigger', label: { en: 'Trigger a return', fr: 'Déclencher un retour' } },
  },
  messages: {
    'envelope.alreadyAbandoned': { en: 'This envelope is already abandoned.', fr: 'Cette enveloppe est déjà abandonnée.' },
    'envelope.closedNotAbandonable': { en: 'A closed envelope cannot be abandoned.', fr: 'Une enveloppe clôturée ne peut pas être abandonnée.' },
    'envelope.onlyActiveReleased': { en: 'Only an active envelope can be released.', fr: 'Seule une enveloppe active peut être libérée.' },
    'envelope.notStopped': { en: 'This envelope is neither released nor abandoned.', fr: 'Cette enveloppe n’est ni libérée ni abandonnée.' },
    'envelope.alreadyClosed': { en: 'This envelope is already closed.', fr: 'Cette enveloppe est déjà clôturée.' },
    'envelope.unbilledOverrun': { en: 'This envelope keeps at least one granted overrun not billed yet: bill it, or abandon the envelope first.', fr: 'Cette enveloppe garde au moins un dépassement autorisé non facturé : facturez-le ou abandonnez d’abord l’enveloppe.' },
    'return.alreadyTriggered': { en: 'This return has already been triggered.', fr: 'Ce retour a déjà été déclenché.' },
    'return.cancelled': { en: 'This return is cancelled and cannot be triggered.', fr: 'Ce retour est annulé et ne peut pas être déclenché.' },
    'return.locked': { en: 'This return is already triggered: its trace is kept so that no duplicate is created.', fr: 'Ce retour est déjà déclenché : sa trace reste conservée pour éviter de créer un doublon.' },
    'return.label': { en: 'Return · {source}', fr: 'Retour · {source}' },
  },
};
