// The modules a CHUB runs: the shared levels 0 to 2, and the applications of its lot. The database always holds every
// application's tables, so an application joins or leaves a CHUB by editing the topology and restarting that CHUB.
import { FICHES } from '../m_moteur/shared/m_registrations.mjs';
import { SOCLE_MODULES, SOCLE_N0_N2 } from '../api/src/modules/index.mjs';

/** Applications (level 3) that may join a CHUB. */
export const CHUB_APPLICATIONS = Object.freeze(FICHES.filter((f) => f.moteur === 'principal').map((f) => f.id));

export function modulesForChub({ delivery = 'demo', applications = null } = {}) {
  if (delivery === 'nue') return SOCLE_N0_N2;
  if (applications === null) return SOCLE_MODULES;
  const unknown = applications.filter((id) => !CHUB_APPLICATIONS.includes(id));
  if (unknown.length) throw new Error(`Application inconnue dans le lot du CHUB : ${unknown.join(', ')} (possibles : ${CHUB_APPLICATIONS.join(', ')}).`);
  const left = new Set(CHUB_APPLICATIONS.filter((id) => !applications.includes(id)));
  return SOCLE_MODULES.filter((m) => !left.has(m.id));
}
