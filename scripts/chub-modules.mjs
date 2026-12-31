// The modules a CHUB runs: the shared levels 0 to 2, and the applications of its lot. The database always holds every
// application's tables, so an application joins or leaves a CHUB by editing the topology and restarting that CHUB.
import { SOCLE_MODULES, SOCLE_N0_N2 } from '../api/src/modules/index.mjs';
import { CHUB_APPLICATIONS, resolveChubApplications } from './chub-applications.mjs';

export { CHUB_APPLICATIONS, resolveChubApplications };

export function modulesForChub({ delivery = 'demo', applications = null } = {}) {
  const activeApps = resolveChubApplications({ delivery, applications });
  if (delivery === 'nue' || activeApps.length === 0) return SOCLE_N0_N2;
  if (applications === null || applications === undefined) return SOCLE_MODULES;
  const kept = new Set(activeApps);
  const left = new Set(CHUB_APPLICATIONS.filter((id) => !kept.has(id)));
  return SOCLE_MODULES.filter((m) => !left.has(m.id));
}
