// F6 — TEMPS ET FLUX (moteur orienté Forecast) : échéances répétées, horizon d'engagement, mouvements lus une seule fois.
export const F_TIME = {
  code: 'F6',
  id: 'time',
  part: 'forecast',
  label: { en: 'Time and flows', fr: 'Temps et flux' },
  purpose: {
    en: 'Projects the repeated due dates over the commitment horizon and reads the host’s movements once.',
    fr: 'Projette les échéances répétées sur l’horizon d’engagement et lit une seule fois les mouvements de l’hôte.',
  },
  requires: ['calculations'],
  // La période d'un jour (cycle, mois, exercice) vient de l'hôte ; sans elle, rien n'attend une fin de période.
  sockets: { F_EXT_T_period: 'single' },
  scripts: { functions: 'f_time' },
  lists: {
    direction: {
      values: {
        income: { label: { en: 'Income', fr: 'Revenu' } },
        charge: { label: { en: 'Charge', fr: 'Charge' } },
      },
    },
    // Ce que fait un mouvement : il dépense l'enveloppe, ou il remplit une de ses réserves sans rien dépenser.
    flowKind: {
      values: {
        spending: { label: { en: 'Spending', fr: 'Dépense' } },
        funding: { label: { en: 'Funding', fr: 'Alimentation' } },
      },
    },
    // À quel rythme une dépense se répète.
    cadence: {
      values: {
        daily: { label: { en: 'Daily', fr: 'Quotidienne' } },
        weekly: { label: { en: 'Weekly', fr: 'Hebdomadaire' } },
        monthly: { label: { en: 'Monthly', fr: 'Mensuelle' } },
        quarterly: { label: { en: 'Quarterly', fr: 'Trimestrielle' } },
        yearly: { label: { en: 'Yearly', fr: 'Annuelle' } },
      },
    },
  },
  settings: {
    'time.horizonDays': {
      value: 'integer>=1=365',
      label: { en: 'Commitment horizon', fr: 'Horizon d’engagement' },
      purpose: { en: 'Number of days over which an endless repetition is counted as committed.', fr: 'Nombre de jours sur lesquels une répétition sans fin compte comme engagée.' },
    },
  },
  // `intake` : la boîte d'entrée du moteur, pour un hôte qui verse ses lignes au lieu de brancher ses tables.
  buses: {
    // Mouvements réels ou prévus de l'hôte. `target_id` : ce que le mouvement finance quand ce n'est pas son conteneur.
    // `counted` : faux pour un mouvement annulé, qui garde pourtant la place de son échéance.
    F_EXT_0_movements: {
      intake: { table: 'F_movements', key: ['id'], indexes: [['container_id', 'series_id', 'occurrence_date']] },
      columns: [
        ['user_id', 'text'], ['id', 'text'], ['container_id', 'text'], ['target_id', 'text', 'NULL'],
        ['item_type', 'text'], ['item_id', 'text'], ['direction', 'text'], ['flow_kind', 'text', '@code(flowKind.spending)'],
        ['amount_cents', 'bigint'], ['planned_amount_cents', 'bigint'], ['imputation_date', 'date'], ['effective_date', 'date'],
        ['settled', 'boolean'], ['counted', 'boolean', 'true'], ['shared', 'boolean', 'false'], ['funding_source', 'text', 'NULL'],
        ['series_id', 'text', 'NULL'], ['occurrence_date', 'date', 'NULL'],
      ],
    },
    // Dépenses répétées de l'hôte : celles qui n'ont pas encore de mouvement sont projetées.
    F_EXT_0_series: {
      intake: { table: 'F_series', key: ['id'] },
      columns: [
        ['user_id', 'text'], ['id', 'text'], ['container_id', 'text'], ['item_type', 'text'], ['item_id', 'text'], ['direction', 'text'],
        ['amount_cents', 'bigint'], ['cadence', 'text'], ['start_date', 'date'], ['end_date', 'date'], ['cancelled_on', 'date', 'NULL'],
        ['funding_source', 'text', 'NULL'],
      ],
    },
  },
  pistons: ['F_EXT_1_movements'],
};
