import { inject } from '@angular/core';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import type { CompteMembre, Equilibre, LectureMembres, Membre } from './famille-modeles';
import { relaisLecture, renseignes } from './famille-relais';

/** Un membre et ses comptes du cycle : ce qu'il doit, ce qu'on lui doit. */
export interface MembreVue { membre: Membre; compte: CompteMembre | null; doit: Equilibre[]; attend: Equilibre[] }
const membreVu = (membre: Membre, { comptes, equilibre }: LectureMembres): MembreVue => ({
  membre, compte: comptes.find((c) => c.membreId === membre.id) ?? null, doit: equilibre.filter((e) => e.deId === membre.id), attend: equilibre.filter((e) => e.versId === membre.id),
});
/** Un parent voit toujours tout le budget ; les autres, selon ce qui a été choisi pour eux. */
export const voitToutLeBudget = (m: Membre): boolean => ['parent_pilote', 'co_pilote'].includes(m.role) || m.vueBudget === 'complete';

export function relaisMembres() {
  const cycle = inject(TamponContextePage).q('cycle');
  return relaisLecture('CHUB.FAMILLE.MEMBRES.LIRE', () => renseignes({ cycle: cycle() }), (brut) => {
    const presents = brut.membres.filter((m) => m.statut !== 'retire');
    return {
      ...brut, contributeurs: brut.membres.filter((m) => m.contribue && m.statut === 'actif'), presents: presents.map((m) => membreVu(m, brut)), partis: brut.membres.filter((m) => m.statut === 'retire'),
    };
  });
}
