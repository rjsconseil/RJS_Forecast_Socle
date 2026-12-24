// Ce que Budget Famille dit de lui-même au socle : la signature de ses appels, les middlewares qui le servent, et ce qu'il
// attend de chacun. Le profil ne porte que des comportements communs à tous ses appels : le jour où commence le cycle d'un
// foyer, une enveloppe ou un montant restent des données de l'application.
export const familleServices = {
  signature: 'sig:app:famille',
  servicesAppeles: ['budget', 'patrimoine', 'financement'],
  profilServices: {
    // Un projet de famille se finance à plusieurs : chacun peut demander, un accord vaut tout de suite, une enveloppe peut
    // commencer à 0 €, et ce qu'un projet arrêté n'a pas dépensé redevient disponible.
    financement: {
      'financement.allowMultiplePendingOverruns': true,
      'financement.overrunBillingMode': 'none',
      'financement.overrunFundingSource': 'cycle',
      'financement.allowZeroAllocation': true,
      'financement.subItemReservationMode': 'covered',
      'financement.releaseOnInactive': true,
    },
  },
};
