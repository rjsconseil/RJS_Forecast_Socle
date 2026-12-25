// F9 — DÉCISIONS (moteur orienté Forecast) : demandes de part, dépassements, accords, facturation, contrôle des règlements.
export const F_DECISIONS = {
  code: 'F9',
  id: 'decisions',
  part: 'forecast',
  label: { en: 'Decisions', fr: 'Décisions' },
  purpose: {
    en: 'Receives the requests, grants or refuses the overruns, bills them, and weighs each settlement.',
    fr: 'Reçoit les demandes, accorde ou refuse les dépassements, les facture, et pèse chaque règlement.',
  },
  requires: ['allocation'],
  kinds: {
    envelopeOverrun: {
      collection: 'envelopeOverruns', table: 'F_envelope_overruns', prefix: 'fno', reserve: 'shared',
      label: { en: 'Envelope overrun', fr: 'Dépassement d’enveloppe' },
      fields: {
        envelopeId: 'ref:envelope!', requestId: 'ref:envelopeRequest', requesterType: 'text', requesterId: 'text', periodKey: 'text',
        amountCents: 'bigint>=0', status: 'list:overrunStatus', reason: 'list:overrunReason', note: 'text',
        requestedAt: 'date', decidedAt: 'date', billingDate: 'date', billedAt: 'date', cancelledAt: 'date',
        shared: 'boolean', allowConcurrent: 'boolean', requestedBy: 'text', decidedBy: 'text', decisionNote: 'text',
      },
      indexes: [['envelopeId'], ['requestId']],
      // Un seul dépassement en attente par enveloppe, sauf si sa règle en admet plusieurs.
      uniques: [{ name: 'F_envelope_overruns_pending_uniq', columns: ['envelopeId'], where: 'status = @code(overrunStatus.pending) AND "allowConcurrent" IS NOT TRUE' }],
    },
    envelopeRequest: {
      collection: 'envelopeRequests', table: 'F_envelope_requests', prefix: 'fnr', reserve: 'shared',
      label: { en: 'Request on an envelope', fr: 'Demande sur enveloppe' },
      fields: {
        envelopeId: 'ref:envelope!', overrunId: 'ref:envelopeOverrun', requesterType: 'text', requesterId: 'text',
        amountCents: 'bigint>=0', status: 'list:requestStatus', reason: 'text', note: 'text',
        requestedAt: 'date', decidedAt: 'date', shared: 'boolean',
      },
      indexes: [['envelopeId'], ['overrunId']],
      // Une seule demande ouverte par sous-élément.
      uniques: [{ name: 'F_envelope_requests_open_uniq', columns: ['envelopeId', 'requesterType', 'requesterId'], where: 'status IN (@code(requestStatus.pending), @code(requestStatus.awaitingFunder))' }],
    },
  },
  lists: {
    overrunStatus: {
      kind: 'envelopeOverrun', field: 'status',
      values: {
        pending: { label: { en: 'Awaiting a decision', fr: 'En attente de décision' }, groups: ['pending', 'open'], initial: true },
        approved: { label: { en: 'Granted · means reserved, nothing spent', fr: 'Autorisé · moyens réservés, sans dépense' }, groups: ['approved', 'engaged'], initial: true },
        refused: { label: { en: 'Refused', fr: 'Refusé' }, groups: ['finished'], terminal: true },
        billed: { label: { en: 'Consolidated in the envelope, nothing spent', fr: 'Consolidé dans l’enveloppe, sans dépense' }, groups: ['billed', 'engaged', 'finished'], terminal: true },
        cancelled: { label: { en: 'Cancelled · envelope abandoned or closed', fr: 'Annulé · enveloppe abandonnée ou clôturée' }, groups: ['cancelled', 'finished'], terminal: true },
      },
      transitions: { pending: ['approved', 'refused', 'cancelled'], approved: ['billed', 'cancelled'] },
    },
    overrunReason: {
      values: {
        allocation: { code: 'ventilation', label: { en: 'Budget share of an item', fr: 'Part de budget d’un sous-élément' } },
        settlement: { code: 'reglement', label: { en: 'Settlement of an expense', fr: 'Règlement d’une dépense' } },
        envelope: { code: 'enveloppe', label: { en: 'Request to adjust the envelope', fr: 'Demande d’ajustement d’enveloppe' } },
      },
    },
    requestStatus: {
      kind: 'envelopeRequest', field: 'status',
      values: {
        pending: { label: { en: 'To be validated by the envelope’s owner', fr: 'À valider par le responsable de l’enveloppe' }, groups: ['open'], initial: true },
        awaitingFunder: { code: 'awaiting-life', label: { en: 'Awaiting the funder’s authorization', fr: 'Autorisation du financeur attendue' }, groups: ['open'] },
        approved: { label: { en: 'Amount granted', fr: 'Montant accordé' }, groups: ['finished'], terminal: true },
        refused: { label: { en: 'Request refused', fr: 'Demande refusée' }, groups: ['finished'], terminal: true },
        cancelled: { label: { en: 'Request cancelled', fr: 'Demande annulée' }, groups: ['cancelled', 'finished'], terminal: true },
      },
      transitions: { pending: ['approved', 'awaitingFunder', 'refused', 'cancelled'], awaitingFunder: ['approved', 'pending', 'refused', 'cancelled'] },
    },
  },
  filters: {
    F_FUNC_overrun_pending: ['overrunStatus', 'pending'],
    F_FUNC_overrun_approved: ['overrunStatus', 'approved'],
    F_FUNC_overrun_billed: ['overrunStatus', 'billed'],
    F_FUNC_request_open: ['requestStatus', 'open'],
  },
  settings: {
    'decisions.allowMultiplePendingOverruns': {
      value: 'boolean=false', rule: 'allowMultiplePendingOverruns',
      label: { en: 'Several overrun requests at once', fr: 'Plusieurs demandes de dépassement à la fois' },
      purpose: { en: 'Yes: several overruns can await a decision on the same envelope. No: the first one must be decided before asking for another.', fr: 'Oui : plusieurs dépassements peuvent attendre une décision sur la même enveloppe. Non : il faut décider du premier avant d’en demander un autre.' },
    },
    'decisions.overrunBillingMode': {
      value: 'list:billingMode=period', rule: 'overrunBillingMode',
      label: { en: 'What becomes of a granted overrun', fr: 'Ce que devient un dépassement accordé' },
      purpose: { en: 'Billed at the end of the period, or acquired at once: it then enlarges the envelope and nothing is to be billed.', fr: 'Facturé en fin de période, ou acquis tout de suite : il agrandit alors l’enveloppe et rien n’est à facturer.' },
    },
    'decisions.overrunFundingSource': {
      value: 'text=@code(source.cycle)', rule: 'overrunFundingSource',
      label: { en: 'Who pays a granted overrun', fr: 'Qui paie un dépassement accordé' },
      purpose: { en: 'The source that receives a granted overrun when the envelope has several.', fr: 'La source à laquelle s’ajoute un dépassement accordé, quand une enveloppe en a plusieurs.' },
    },
  },
  formulas: {
    'decisions.approvedOverruns': {
      expression: 'if(isApproved, amount, 0)',
      label: { en: 'Granted overruns', fr: 'Dépassements accordés' }, purpose: { en: 'Overruns granted and not billed yet.', fr: 'Dépassements accordés et pas encore facturés.' },
      example: { given: { amount: 300, isApproved: 1, isBilled: 0 }, gives: 300 },
    },
    'decisions.billedOverruns': {
      expression: 'if(isBilled, amount, 0)',
      label: { en: 'Billed overruns', fr: 'Dépassements facturés' }, purpose: { en: 'Overruns already billed to the funder.', fr: 'Dépassements déjà facturés au financeur.' },
      example: { given: { amount: 200, isApproved: 0, isBilled: 1 }, gives: 200 },
    },
    'decisions.grantOverrun': {
      expression: 'max(0, needed - ifUnknown(share, 0) - available)',
      label: { en: 'Overrun of the grant', fr: 'Dépassement de l’accord' }, purpose: { en: 'What should be granted on top of the share and the available amount to settle an expense.', fr: 'Ce qu’il faudrait accorder en plus de la part et du disponible de l’enveloppe pour régler une dépense.' },
      example: { given: { needed: 700, share: 450, available: 100 }, gives: 150 },
    },
  },
  pistons: ['F_EXT_3_decisions', 'F_EXT_5_settlements'],
  // Demandée au moment de régler une dépense, jamais préparée avec les autres.
  readings: { settlements: { piston: 'F_EXT_5_settlements', position: 40, onDemand: true } },
  guards: {
    F_EXT_G_onePendingOverrun: {
      kind: 'envelopeOverrun', mode: 'create',
      label: { en: 'One pending overrun at a time', fr: 'Un dépassement en attente à la fois' },
      purpose: { en: 'Refuses a second pending overrun on an envelope, unless its rule admits several.', fr: 'Refuse un deuxième dépassement en attente sur une enveloppe, sauf si sa règle en admet plusieurs.' },
    },
  },
  levers: {
    F_EXT_L_createRequest: { method: 'POST', path: '/envelopes/:id/requests', label: { en: 'Request a share', fr: 'Demander une part' } },
    F_EXT_L_decideRequest: { method: 'POST', path: '/requests/:id/decide', label: { en: 'Decide a request', fr: 'Décider d’une demande' } },
    F_EXT_L_createOverrun: { method: 'POST', path: '/envelopes/:id/overruns', label: { en: 'Request an overrun', fr: 'Demander un dépassement' } },
    F_EXT_L_decideOverrun: { method: 'POST', path: '/overruns/:id/decide', label: { en: 'Decide an overrun', fr: 'Décider d’un dépassement' } },
    F_EXT_L_billOverruns: { method: 'POST', path: '/overruns/bill', label: { en: 'Bill the granted overruns', fr: 'Facturer les dépassements accordés' } },
  },
  messages: {
    'overrun.alreadyPending': { en: 'An overrun request of {amount} already awaits a decision on this envelope: decide it first.', fr: 'Une demande de dépassement de {amount} attend déjà une décision sur cette enveloppe : décidez-la d’abord.' },
    'overrun.noAllocation': { en: 'This envelope has no allocated amount yet: allocate it first, an overrun is requested afterwards.', fr: 'Cette enveloppe n’a pas encore de montant attribué : attribuez-le d’abord, un dépassement se demande ensuite.' },
    'overrun.alreadyDecided': { en: 'This overrun request has already received a decision.', fr: 'Cette demande de dépassement a déjà reçu une décision.' },
    'overrun.toReview': { en: 'Overrun of {amount} granted: the ceiling becomes {ceiling}. But the allocation changed in the meantime: {missing} is still missing; the request must be reviewed.', fr: 'Dépassement de {amount} autorisé : le plafond passe à {ceiling}. Mais la ventilation a changé entre-temps : il manque encore {missing} ; la demande est à réexaminer.' },
    'overrun.billableOn': { en: 'The granted overruns can be billed on {date}: nothing to bill before.', fr: 'Les dépassements autorisés seront facturables le {date} : rien à facturer avant.' },
    'overrun.nothingToBill': { en: 'No granted overrun to bill.', fr: 'Aucun dépassement autorisé à facturer.' },
    'request.alreadyOpen': { en: 'This item already has a pending request on this envelope.', fr: 'Ce sous-élément a déjà une demande en attente sur cette enveloppe.' },
    'request.alreadyDecided': { en: 'This request has already been processed.', fr: 'Cette demande est déjà traitée.' },
    'request.overrunFirst': { en: 'The linked overrun must receive a decision first.', fr: 'Le dépassement lié doit d’abord recevoir une décision.' },
    'request.noAllocation': { en: 'Allocate an amount to this envelope before granting a request.', fr: 'Attribuez d’abord un montant à cette enveloppe avant d’accorder une demande.' },
    'check.overruns': { en: '{count} overruns pending at once on the same envelope.', fr: '{count} dépassements en attente simultanés sur la même enveloppe.' },
    'check.requests': { en: 'Two open requests for {requester} on {envelope}.', fr: 'Double demande ouverte pour {requester} sur {envelope}.' },
    'check.link': { en: 'Inconsistent link between request and overrun ({overrun}).', fr: 'Lien demande ↔ dépassement ({overrun}) incohérent.' },
  },
};
