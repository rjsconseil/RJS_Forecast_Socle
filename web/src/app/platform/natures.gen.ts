// Fichier généré automatiquement par `scripts/generer-contrats-chub.mjs` depuis les natures déclarées par les modules.
// Ne pas éditer à la main : relancer `npm run chub:contrats`.

/** Natures d'objet, par préfixe d'identifiant (les mêmes que le registre de l'API). */
export const KIND_OF_PREFIX: Readonly<Record<string, string>> = {
  usr: 'user',
  crd: 'credential',
  prj: 'coreProject',
  tsk: 'task',
  calp: 'calendarPreference',
  env: 'envelope',
  fno: 'envelopeOverrun',
  fnr: 'envelopeRequest',
  fnx: 'envelopeReturn',
  bud: 'budget',
  bcap: 'budgetCap',
  cc: 'costCenter',
  cat: 'chargeCategory',
  op: 'operation',
  rec: 'recurrence',
  obj: 'lifeGoal',
  pat: 'patrimoine',
  cap: 'capitalization',
  bpm: 'bpmComposition',
  cyc: 'cycleLink',
  cyp: 'cyclePeriod',
  clo: 'closure',
  cldc: 'closingDecision',
};
