// Ce que BPM dit de lui-même au socle : la signature de ses appels, les middlewares qui le servent (directement, ou à travers
// un autre comme le cycle derrière le budget), et ce qu'il attend de chacun. Le profil ne porte que des comportements
// communs à tous ses appels ; il s'ajuste ensuite dans la page d'administration de chaque module.
export const bpmServices = {
  signature: 'sig:app:mon-projet-de-vie',
  servicesAppeles: ['budget', 'patrimoine', 'financement', 'calendar', 'cycle'],
  profilServices: {
    // Chaque application clôt ses cycles, en cadence mensuelle par défaut.
    cycle: {
      'cycle.gestionCycleActive': true,
      'cycle.cadenceCycleDefaut': 'monthly',
      'cycle.cadencesAutorisees': 'monthly',
    },
    // Comportements actuels préservés par défaut (activables depuis /admin/Budget).
    budget: {
      'budget.consolidationActive': false,
      'budget.categoriesChargesActives': false,
    },
    patrimoine: {
      'patrimoine.actifsActifs': false,
    },
    // Un projet de la vie se finance sur le cycle : un seul dépassement à la fois, facturé en fin de cycle.
    financement: {
      'financement.allowMultiplePendingOverruns': false,
      'financement.overrunBillingMode': 'cycle',
      'financement.overrunFundingSource': 'cycle',
      'financement.allowZeroAllocation': false,
      'financement.subItemReservationMode': 'declared',
      'financement.releaseOnInactive': false,
      'financement.reserverEnveloppeSurPrevu': false,
      'financement.etalementActif': false,
      'financement.modeInvestissementActif': false,
    },
  },
};
