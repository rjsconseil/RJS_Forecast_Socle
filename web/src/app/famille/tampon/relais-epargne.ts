import { inject } from '@angular/core';
import { BpmPageContext } from '../../platform/page-context';
import { relaisLecture, renseignes } from './famille-relais';

export const relaisPatrimoine = () => relaisLecture('CHUB.FAMILLE.PATRIMOINE.LIRE');
export function relaisBilans() {
  const cycle = inject(BpmPageContext).q('cycle');
  return relaisLecture('CHUB.FAMILLE.BILANS.LIRE', () => renseignes({ cycle: cycle() }));
}
export function relaisCloture() {
  const cycle = inject(BpmPageContext).q('cycle');
  return relaisLecture('CHUB.FAMILLE.CLOTURE.LIRE', () => renseignes({ cycle: cycle() }));
}
