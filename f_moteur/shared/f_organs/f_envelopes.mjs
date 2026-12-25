// F7 — ENVELOPPES (moteur orienté Forecast) : dotation, régime, plafond, sources, règles et santé d'une enveloppe.
export const F_ENVELOPES = {
  code: 'F7',
  id: 'envelopes',
  part: 'forecast',
  label: { en: 'Envelopes', fr: 'Enveloppes' },
  purpose: {
    en: 'Opens an envelope for any target, allocates an amount from one or several sources, and measures its health.',
    fr: 'Ouvre une enveloppe pour n’importe quelle cible, lui attribue un montant d’une ou plusieurs sources, et mesure sa santé.',
  },
  requires: ['time'],
  // Les chiffres d'une enveloppe réunissent sa répartition, ses décisions et ses retours : F7 à F10 se montent ensemble.
  together: ['allocation', 'decisions', 'lifecycle'],
  // Ce qu'une enveloppe finance vient de l'hôte, par type de cible : comment le retrouver, et ce qui doit suivre l'enveloppe.
  sockets: { F_EXT_C_targets: 'map' },
  kinds: {
    envelope: {
      collection: 'envelopes', table: 'F_envelopes', prefix: 'env', reserve: 'shared',
      label: { en: 'Funding envelope', fr: 'Enveloppe de financement' },
      fields: {
        targetType: 'text', funderType: 'text', funderId: 'text', fundingSource: 'list:source',
        amountCents: 'bigint>=0', allocationDate: 'date', status: 'list:envelopeStatus',
        abandonedAt: 'date', abandonReason: 'text', shared: 'boolean',
        provisionPerPeriodCents: 'bigint>=0', provisionPeriods: 'integer>0', provisionStartKey: 'text', provisionedCents: 'bigint>=0',
      },
      details: {
        // Les règles qu'une enveloppe reçoit à son ouverture et garde ensuite.
        rules: {
          table: 'F_envelope_rules', shape: 'one',
          fields: {
            taskFundingRequired: 'boolean=false',
            taskCostMode: 'list:costMode=timeLeft',
            hourlyRateCents: 'bigint>=0',
            essential: 'boolean=false',
            projectKind: 'list:projectKind=consumption',
            allowMultiplePendingOverruns: 'boolean=false',
            overrunBillingMode: 'list:billingMode=period',
            overrunFundingSource: 'text=@code(source.cycle)',
            allowZeroAllocation: 'boolean=false',
            subItemReservationMode: 'list:reservationMode=declared',
            releaseOnInactive: 'boolean=false',
          },
        },
        // Une enveloppe qui réunit plusieurs sources : ce que chacune apporte. Son montant en est la somme.
        sources: { table: 'F_envelope_sources', shape: 'map', key: 'source', value: 'amountCents', type: 'bigint>=0' },
        // Ce que l'abandon a fait, gardé pour l'expliquer ensuite.
        abandonment: {
          table: 'F_envelope_abandonments', shape: 'one',
          fields: {
            regime: 'boolean', allocationBeforeCents: 'bigint', allocationAfterCents: 'bigint', releasedCents: 'bigint',
            cancelledOverrunCount: 'integer>=0', trimmedOverrunId: 'text', trimmedOverrunCents: 'bigint',
            cancelledRequestCount: 'integer>=0', refusedPendingOverrunCount: 'integer>=0', cancelledReturnCount: 'integer>=0',
          },
        },
      },
      indexes: [['targetType'], ['funderId']],
    },
  },
  lists: {
    envelopeStatus: {
      kind: 'envelope', field: 'status',
      values: {
        active: { label: { en: 'Active', fr: 'Active' }, groups: ['active'], initial: true },
        abandoned: { label: { en: 'Abandoned', fr: 'Abandonnée' }, groups: ['inactive', 'stopped'] },
        released: { label: { en: 'Released', fr: 'Libérée' }, groups: ['inactive', 'stopped', 'released'] },
        closed: { label: { en: 'Closed', fr: 'Clôturée' }, groups: ['inactive', 'finished'], terminal: true },
      },
      transitions: { active: ['abandoned', 'released', 'closed'], abandoned: ['active', 'closed'], released: ['active', 'closed'] },
    },
    // D'où vient l'argent. `multiple` se déduit des montants de `sources`. Liste ouverte : un hôte y ajoute les siennes.
    source: {
      open: true,
      values: {
        cycle: { label: { en: 'Cycle', fr: 'Cycle' }, groups: ['single'] },
        wealth: { code: 'patrimoine', label: { en: 'Wealth', fr: 'Patrimoine' }, groups: ['single'] },
        multiple: { code: 'multi', label: { en: 'Several sources', fr: 'Plusieurs sources' }, groups: ['multiple'] },
      },
    },
    // La santé d'une enveloppe, telle que la base la mesure.
    envelopeHealth: {
      values: {
        unallocated: { label: { en: 'No amount allocated yet', fr: 'Sans montant attribué' } },
        deficit: { label: { en: 'Granted overrun still to bill', fr: 'Dépassement accordé à facturer' } },
        atRisk: { code: 'at-risk', label: { en: 'More committed than the ceiling', fr: 'Plus engagé que le plafond' } },
        ok: { label: { en: 'Healthy', fr: 'Saine' } },
      },
    },
    // Les mots des règles d'une enveloppe : comment se mesure la consommation d'un sous-élément…
    costMode: {
      values: {
        timeLeft: { code: 'time-left', label: { en: 'Remaining time', fr: 'Temps restant' } },
        timeSpent: { code: 'time-spent', label: { en: 'Time spent', fr: 'Temps passé' } },
      },
    },
    // … ce que chaque sous-élément retire du disponible…
    reservationMode: {
      values: {
        declared: { label: { en: 'The declared share', fr: 'La part déclarée' } },
        covered: { label: { en: 'The greater of the share and what is paid or committed', fr: 'Le plus grand entre la part et ce qui est payé ou engagé' } },
      },
    },
    // … et ce que devient un dépassement accordé.
    billingMode: {
      values: {
        period: { code: 'cycle', label: { en: 'Billed at the end of the period', fr: 'Facturé en fin de période' } },
        none: { label: { en: 'Acquired at once, nothing to bill', fr: 'Acquis tout de suite, sans facturation' } },
      },
    },
    projectKind: {
      values: {
        consumption: { label: { en: 'Consumption', fr: 'Consommation' } },
        investment: { label: { en: 'Investment', fr: 'Investissement' } },
      },
    },
  },
  filters: {
    F_FUNC_envelope_stopped: ['envelopeStatus', 'stopped'],
    F_FUNC_source_multiple: ['source', 'multiple'],
  },
  settings: {
    'envelopes.allowZeroAllocation': {
      value: 'boolean=false', rule: 'allowZeroAllocation',
      label: { en: 'Envelope that starts at zero', fr: 'Enveloppe qui commence à 0 €' },
      purpose: { en: 'Yes: an envelope of zero is already active, its money comes later.', fr: 'Oui : une enveloppe à 0 € est déjà active, son argent vient ensuite. Non : elle n’est active qu’une fois un montant attribué.' },
    },
  },
  formulas: {
    'envelopes.ceiling': {
      expression: 'allocation + approved',
      label: { en: 'Ceiling', fr: 'Plafond' }, purpose: { en: 'The envelope plus the granted overruns.', fr: 'L’enveloppe augmentée des dépassements accordés.' },
      example: { given: { allocation: 2000, approved: 300 }, gives: 2300 },
    },
    'envelopes.available': {
      expression: 'ceiling - reserved - outsideItems',
      label: { en: 'Available', fr: 'Disponible' }, purpose: { en: 'The ceiling minus what the items reserve and, if the envelope counts them, the charges outside any item.', fr: 'Le plafond moins ce que réservent les sous-éléments et, si l’enveloppe les compte, les charges hors sous-élément.' },
      example: { given: { ceiling: 6000, reserved: 4650, outsideItems: 0 }, gives: 1350 },
    },
    'envelopes.provisionPerPeriod': {
      expression: 'if(periods > 0, roundUp(amount / periods), unknown())',
      label: { en: 'Periodic spread effort', fr: 'Effort périodique d’étalement' },
      purpose: { en: 'The envelope amount spread over the chosen number of periods, rounded up to the cent.', fr: 'Le montant de l’enveloppe réparti sur le nombre de périodes choisi, arrondi au centime supérieur.' },
      example: { given: { amount: 1200, periods: 6 }, gives: 200 },
    },
    'envelopes.earmarked': {
      expression: 'min(provisioned, max(0, ceiling - paid))',
      label: { en: 'Earmarked savings', fr: 'Épargne affectée' },
      purpose: { en: 'Cumulative provisioned savings still earmarked for the spread envelope, released automatically as real expenses are settled.', fr: 'Épargne cumulée encore affectée à l’enveloppe étalée, libérée automatiquement au fil des règlements réels.' },
      example: { given: { provisioned: 600, ceiling: 1200, paid: 200 }, gives: 600 },
    },
    'envelopes.periodProvision': {
      expression: 'if(perPeriod > 0, min(perPeriod, max(0, ceiling - paid - earmarked)), 0)',
      label: { en: 'Period provision', fr: 'Provision de la période' },
      purpose: { en: 'Periodic effort remaining to set aside in the current period, capped at what is neither paid nor already earmarked.', fr: 'Effort périodique restant à provisionner sur la période en cours, plafonné à ce qui n’est ni payé ni déjà affecté.' },
      example: { given: { perPeriod: 200, ceiling: 1200, paid: 200, earmarked: 400 }, gives: 200 },
    },
  },
  buses: {
    // Le conteneur de l'hôte (budget, compte, dossier) dont les mouvements dépensent l'enveloppe. Une enveloppe peut en avoir plusieurs ;
    // un conteneur n'appartient qu'à une enveloppe.
    F_EXT_0_links: {
      intake: { table: 'F_links', key: ['container_id'], indexes: [['envelope_id']] },
      columns: [['user_id', 'text'], ['envelope_id', 'text'], ['container_id', 'text']],
    },
  },
  pistons: ['F_EXT_1_rules', 'F_EXT_2_flows', 'F_EXT_4_envelopes'],
  readings: { envelopes: { piston: 'F_EXT_4_envelopes', position: 10 } },
  levers: {
    F_EXT_L_listTargets: { method: 'GET', path: '/targets', label: { en: 'What can be funded', fr: 'Ce qui peut être financé' } },
    F_EXT_L_listEnvelopes: { method: 'GET', path: '/envelopes', label: { en: 'List the envelopes', fr: 'Lister les enveloppes' } },
    F_EXT_L_createEnvelope: { method: 'POST', path: '/envelopes', label: { en: 'Open an envelope', fr: 'Ouvrir une enveloppe' } },
    F_EXT_L_readEnvelope: { method: 'GET', path: '/envelopes/:id', label: { en: 'Read an envelope', fr: 'Lire une enveloppe' } },
    F_EXT_L_updateEnvelope: { method: 'PUT', path: '/envelopes/:id', label: { en: 'Allocate or change an envelope', fr: 'Attribuer ou modifier une enveloppe' } },
  },
  messages: {
    'target.type': { en: 'The field {field} must be a valid target type (letters, digits, - or _).', fr: 'Le champ {field} doit être un type de cible valide (lettres, chiffres, - ou _).' },
    'envelope.abandonedLocked': { en: 'This envelope is abandoned: resume it before changing its funding.', fr: 'Cette enveloppe est abandonnée : reprenez-la avant de modifier son financement.' },
    'envelope.releasedLocked': { en: 'This envelope is released: resume it before changing its funding.', fr: 'Cette enveloppe est libérée : reprenez-la avant de modifier son financement.' },
    'envelope.closedLocked': { en: 'This envelope is closed and no longer accepts entries.', fr: 'Cette enveloppe est clôturée et ne reçoit plus d’écriture.' },
    'envelope.zeroOpening': { en: 'An envelope of zero could not settle any expense: give the planned amount, or leave the amount empty to allocate it later.', fr: 'Une enveloppe de 0 € ne permettrait de régler aucune dépense : indiquez le montant prévu, ou laissez le montant vide pour l’attribuer plus tard.' },
    'envelope.zeroAllocation': { en: 'An envelope of zero could not settle any expense: give the planned amount, or leave it without an envelope as long as it has nothing to pay.', fr: 'Une enveloppe de 0 € ne permettrait de régler aucune dépense : indiquez le montant prévu, ou laissez-la sans enveloppe tant qu’elle n’a rien à payer.' },
    'envelope.essential': { en: 'The “essential” choice is yes or no.', fr: 'Le choix « essentiel » est oui ou non.' },
    'envelope.severalSources': { en: 'This envelope gathers several sources: give what each one brings.', fr: 'Cette enveloppe réunit plusieurs sources : indiquez ce que chacune apporte.' },
    'envelope.singleSource': { en: 'This envelope has a single source: give its amount.', fr: 'Cette enveloppe n’a qu’une source : indiquez son montant.' },
    'envelope.sourceLocked': { en: 'This envelope has already settled expenses: its funding source is locked.', fr: 'Cette enveloppe a déjà servi à des règlements : sa source de financement est verrouillée.' },
    'envelope.underBilled': { en: 'The envelope cannot go below the overruns already billed ({billed}).', fr: 'L’enveloppe ne peut pas descendre sous les dépassements déjà facturés ({billed}).' },
    'envelope.sharesOverCeiling': { en: 'The allocated shares ({shares}) exceed {ceiling}: reduce some shares first, or keep an envelope of at least {minimum}.', fr: 'Les parts ventilées ({shares}) dépassent {ceiling} : réduisez d’abord des parts, ou gardez une enveloppe d’au moins {minimum}.' },
    'envelope.paidOverCeiling': { en: 'The expenses already settled on the envelope ({paid}) exceed {ceiling}: keep an envelope of at least {minimum}.', fr: 'Les dépenses déjà réglées sur l’enveloppe ({paid}) dépassent {ceiling} : gardez une enveloppe d’au moins {minimum}.' },
    'envelope.spreadNeedsAmount': { en: 'An envelope needs a positive amount before it can be spread over several periods.', fr: 'Une enveloppe doit avoir un montant positif pour être étalée sur plusieurs périodes.' },
    'envelope.spreadInvalid': { en: 'The spread plan must be an object with a positive number of periods, or null to remove it.', fr: 'L’étalement doit être un objet avec un nombre de périodes positif, ou null pour le retirer.' },
    'check.envelopes': { en: 'Consistency of envelopes, open requests and pending overruns', fr: 'Cohérence des enveloppes, des demandes ouvertes et des dépassements en attente' },
    'check.status': { en: 'Status “{status}” does not match abandonedAt ({date}).', fr: 'Statut « {status} » incohérent avec abandonedAt ({date}).' },
    'check.sources': { en: 'The sources of the envelope do not match its amount ({source}, number of sources written: {count}).', fr: 'Sources de l’enveloppe incohérentes avec son montant ({source}, nombre de sources écrites : {count}).' },
  },
};
