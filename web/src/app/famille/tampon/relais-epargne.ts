import { inject } from '@angular/core';
import { BpmPageContext } from '../../platform/page-context';
import { relaisLecture, renseignes } from './famille-relais';

export const relaisPatrimoine = () => relaisLecture('CHUB.FAMILLE.PATRIMOINE.LIRE');
export const relaisBilans = () => relaisLecture('CHUB.FAMILLE.BILANS.LIRE', () => ({}), (brut) => ({
  annees: brut.annees.map((annee) => ({ ...annee, detail: brut.cycles.filter((c) => c.annee === annee.id) })),
}));
export function relaisCloture() {
  const cycle = inject(BpmPageContext).q('cycle');
  return relaisLecture('CHUB.FAMILLE.CLOTURE.LIRE', () => renseignes({ cycle: cycle() }));
}
