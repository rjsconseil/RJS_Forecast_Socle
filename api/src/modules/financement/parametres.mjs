// Les comportements du moteur de financement qui changent selon qui s'en sert. Chaque application les règle pour elle (page
// d'administration de Financement) ; sans application, une enveloppe suit la valeur du module.
//  · `financementReglesEnveloppe` : copiées dans `FN_envelope_rules` à la création de chaque enveloppe (elles ne changent pas
//    les enveloppes déjà créées) ;
//  · `financementOptionsModule` : leviers de module lus à chaud par application (projection, étalement, investissement).
const comportement = (def) => ({ group: 'Financement', scope: 'global', modulableParApplication: true, ...def });

export const financementReglesEnveloppe = [
  comportement({
    key: 'financement.allowMultiplePendingOverruns', type: 'boolean', default: false,
    label: 'Plusieurs demandes de dépassement à la fois',
    description: 'Oui : plusieurs dépassements peuvent attendre une décision sur la même enveloppe. Non : il faut décider du premier avant d’en demander un autre.',
  }),
  comportement({
    key: 'financement.overrunBillingMode', type: 'text', default: 'cycle',
    choices: ['cycle', 'none'], choiceLabels: { cycle: 'Facturé en fin de cycle', none: 'Acquis tout de suite, sans facturation' },
    label: 'Ce que devient un dépassement accordé',
    description: 'Facturé en fin de cycle : il est repris sur le cycle à sa clôture. Acquis tout de suite : il agrandit l’enveloppe, rien n’est à facturer.',
  }),
  comportement({
    key: 'financement.overrunFundingSource', type: 'text', default: 'cycle',
    choices: ['cycle', 'patrimoine', 'cagnotte'], choiceLabels: { cycle: 'Le cycle', patrimoine: 'Le patrimoine', cagnotte: 'La cagnotte' },
    label: 'Qui paie un dépassement accordé',
    description: 'La source à laquelle s’ajoute un dépassement accordé, quand une enveloppe en a plusieurs.',
  }),
  comportement({
    key: 'financement.allowZeroAllocation', type: 'boolean', default: false,
    label: 'Enveloppe qui commence à 0 €',
    description: 'Oui : une enveloppe à 0 € est déjà active, son argent vient ensuite. Non : elle n’est active qu’une fois un montant attribué.',
  }),
  comportement({
    key: 'financement.subItemReservationMode', type: 'text', default: 'declared',
    choices: ['declared', 'covered'], choiceLabels: { declared: 'La part déclarée', covered: 'Le plus grand entre la part et ce qui est payé ou engagé' },
    label: 'Ce que chaque sous-élément réserve',
    description: 'Ce qu’une tâche ou une ligne retire du disponible de l’enveloppe : sa part déclarée, ou ce qui la couvre vraiment.',
  }),
  comportement({
    key: 'financement.releaseOnInactive', type: 'boolean', default: false,
    label: 'Rendre l’argent non dépensé d’une enveloppe arrêtée',
    description: 'Oui : tant que l’enveloppe est arrêtée, son plafond est ce qui a été payé ; ses montants prévus reviennent à la reprise. Non : ils restent réservés.',
  }),
];

export const financementOptionsModule = [
  comportement({
    key: 'financement.reserverEnveloppeSurPrevu', type: 'boolean', default: false,
    label: 'Réserver le reliquat d’enveloppe sur le solde prévu',
    description: 'Oui : le reliquat non encore payé ni déjà saisi des enveloppes financées par le cycle est retranché du solde prévu de prudence (zéro double comptage, sans modifier le résultat réalisé ni la clôture). Non : seuls les achats saisis sur les tâches comptent dans le prévu.',
  }),
  comportement({
    key: 'financement.etalementActif', type: 'boolean', default: false,
    label: 'Étalement et provisionnement multi-cycles d’enveloppe',
    description: 'Oui : une enveloppe peut être étalée sur plusieurs périodes (effort périodique intégré aux directives, épargne affectée figée à la clôture sans modifier le résultat réalisé, et libérée automatiquement au fil des règlements). Non : l’étalement est refusé et les directives/clôtures restent inchangées.',
  }),
  comportement({
    key: 'financement.modeInvestissementActif', type: 'boolean', default: false,
    label: 'Mode investissement sur les enveloppes de projets',
    description: 'Oui : un projet financé peut être qualifié en investissement (nature « investment ») en lien avec la création d’un actif au patrimoine. Non : tous les projets restent en mode consommation standard.',
  }),
];

export const financementParametres = [
  ...financementReglesEnveloppe,
  ...financementOptionsModule,
];
