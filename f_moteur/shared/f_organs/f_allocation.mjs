// F8 — RÉPARTITION (moteur orienté Forecast) : parts des sous-éléments, réserve, temps prévu et passé, jauges, sources.
export const F_ALLOCATION = {
  code: 'F8',
  id: 'allocation',
  part: 'forecast',
  label: { en: 'Allocation', fr: 'Répartition' },
  purpose: {
    en: 'Splits an envelope between its items and its sources, and measures what each one still has.',
    fr: 'Répartit une enveloppe entre ses sous-éléments et ses sources, et mesure ce qu’il reste à chacun.',
  },
  requires: ['envelopes'],
  settings: {
    'allocation.reservationMode': {
      value: 'list:reservationMode=declared', rule: 'subItemReservationMode',
      label: { en: 'What each item reserves', fr: 'Ce que chaque sous-élément réserve' },
      purpose: { en: 'What an item takes from the available amount: its declared share, or what really covers it.', fr: 'Ce qu’un sous-élément retire du disponible de l’enveloppe : sa part déclarée, ou ce qui la couvre vraiment.' },
    },
  },
  formulas: {
    'allocation.reservedByItem': {
      expression: 'max(share, paid + engaged)',
      label: { en: 'Reserved', fr: 'Réservé' }, purpose: { en: 'The share of an item, or what is paid and committed when that exceeds it.', fr: 'La part d’un sous-élément, ou ce qui y est réglé et engagé quand cela la dépasse.' },
      example: { given: { share: 1450, paid: 1450, engaged: 200 }, gives: 1650 },
    },
    'allocation.shares': {
      expression: 'amount',
      label: { en: 'Shares', fr: 'Parts' }, purpose: { en: 'What each share adds to the total of the envelope.', fr: 'Ce que chaque part ajoute au total de l’enveloppe.' },
      example: { given: { amount: 450 }, gives: 450 },
    },
    'allocation.requestTopUp': {
      expression: 'max(0, requested - ifUnknown(share, 0))',
      label: { en: 'Requested top-up', fr: 'Complément demandé' }, purpose: { en: 'What a request adds to the share already granted (zero if it does not raise it).', fr: 'Ce qu’une demande ajoute à la part déjà accordée (zéro si elle ne l’augmente pas).' },
      example: { given: { requested: 600, share: 450 }, gives: 150 },
    },
    'allocation.restByUnits': {
      expression: 'if(plannedUnits > 0, round(share * (1 - spentUnits / plannedUnits)), unknown())',
      label: { en: 'Remaining budget', fr: 'Budget restant' }, purpose: { en: 'The share × (planned − spent) / planned. Negative when the plan is exceeded, unknown without a plan.', fr: 'La part × (prévu − passé) / prévu. Négatif quand le prévu est dépassé, inconnu sans prévu.' },
      example: { given: { share: 450, plannedUnits: 10, spentUnits: 4 }, gives: 270 },
    },
    'allocation.spentUnitsCost': {
      expression: 'round(unitRate * spentUnits)',
      label: { en: 'Consumed budget', fr: 'Budget consommé' }, purpose: { en: 'Rate × spent units. Unknown without a rate.', fr: 'Taux × unités passées. Inconnu sans taux.' },
      example: { given: { unitRate: 45, spentUnits: 4 }, gives: 180 },
    },
    'allocation.unitsRemaining': {
      expression: 'if(plannedUnits > 0, (1 - spentUnits / plannedUnits) * 100, unknown())', decimals: 1, unit: '%',
      label: { en: 'Remaining units in %', fr: 'Unités restantes en %' }, purpose: { en: 'Part of the plan that remains. Unknown without a plan.', fr: 'Part du prévu qui reste. Inconnu sans prévu.' },
      example: { given: { plannedUnits: 10, spentUnits: 4 }, gives: 60 },
    },
    'allocation.unitsConsumed': {
      expression: 'if(plannedUnits > 0, spentUnits / plannedUnits * 100, unknown())', decimals: 1, unit: '%',
      label: { en: 'Consumed units in %', fr: 'Unités consommées en %' }, purpose: { en: 'Spent units over planned units. Unknown without a plan.', fr: 'Unités passées rapportées aux unités prévues. Inconnu sans prévu.' },
      example: { given: { plannedUnits: 10, spentUnits: 4 }, gives: 40 },
    },
    'allocation.consumedValue': {
      expression: 'share - rest',
      label: { en: 'Consumed units (value)', fr: 'Unités consommées (valeur)' }, purpose: { en: 'The share minus its remaining budget.', fr: 'La part moins son budget restant.' },
      example: { given: { share: 450, rest: 270 }, gives: 180 },
    },
    'allocation.purchaseConsumption': {
      expression: 'if(share > 0, percent(paid, share), unknown())', decimals: 1, unit: '%',
      label: { en: 'Purchases settled on the share', fr: 'Achats réglés sur la part' }, purpose: { en: 'Settled purchases over the share. Unknown without a positive share.', fr: 'Achats réglés rapportés à la part. Inconnu sans part positive.' },
      example: { given: { paid: 120, share: 450 }, gives: 26.7 },
    },
    'allocation.cashRemaining': {
      expression: 'share - paid',
      label: { en: 'Cash remaining', fr: 'Reste en trésorerie' }, purpose: { en: 'The share minus its settled purchases. Unknown without a share.', fr: 'La part moins ses achats réglés. Inconnu sans part.' },
      example: { given: { share: 450, paid: 120 }, gives: 330 },
    },
    'allocation.unusedShare': {
      expression: 'ifUnknown(if(done == 1, if(open <= 0, if(paid < share, share - paid, 0), 0), 0), 0)',
      label: { en: 'Unused share', fr: 'Part inutilisée' }, purpose: { en: 'Share of a finished item, without open expense, that was not spent: to give back to the envelope.', fr: 'Part d’un sous-élément terminé, sans dépense ouverte, qui n’a pas été dépensée : à rendre à l’enveloppe.' },
      example: { given: { done: 1, open: 0, share: 450, paid: 400 }, gives: 50 },
    },
    'allocation.sourceRemaining': {
      expression: 'max(0, planned - paid)',
      label: { en: 'Left to take from the source', fr: 'Reste à prendre sur la source' }, purpose: { en: 'What an envelope can still take from one of its sources.', fr: 'Ce qu’une enveloppe peut encore prendre sur une de ses sources.' },
      example: { given: { planned: 4000, paid: 1450 }, gives: 2550 },
    },
  },
  buses: {
    // Les sous-éléments que l'hôte finance dans une enveloppe : leur part, leurs unités (heures, jours) et s'ils sont terminés.
    // Un identifiant ne sert qu'une fois dans une même enveloppe.
    F_EXT_0_items: {
      intake: { table: 'F_items', key: ['envelope_id', 'item_id'] },
      columns: [
        ['user_id', 'text'], ['envelope_id', 'text'], ['item_type', 'text'], ['item_id', 'text'], ['share_cents', 'bigint'],
        ['planned_units', 'numeric', 'NULL'], ['spent_units', 'numeric', 'NULL'], ['done', 'boolean', 'false'],
        ['stored_gauge_cents', 'bigint', 'NULL'], ['stored_spent_cents', 'bigint', 'NULL'],
      ],
    },
  },
  pistons: ['F_EXT_3_balances', 'F_EXT_4_item_balances', 'F_EXT_4_sources', 'F_EXT_5_items'],
  readings: {
    items: { piston: 'F_EXT_5_items', position: 20 },
    balances: { piston: 'F_EXT_4_item_balances', position: 25 },
    sources: { piston: 'F_EXT_4_sources', position: 50 },
  },
};
