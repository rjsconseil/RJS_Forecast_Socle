// CODE D'INSTALLATION DU SITE — façade produit sur le rechargement autonome du moteur (`m_recharger.mjs`),
// injectant les tables de détail (`schema/details.mjs`) et les migrations du site (`installation/migrations/`).
import { DETAILS } from '../schema/details.mjs';
import { MIGRATIONS } from './migrations/index.mjs';
import { m_rechargerDepuis } from '../moteur/m_recharger.mjs';

export function rechargerDepuis(ancienneUrl, neuve, plan, options = {}) {
  return m_rechargerDepuis(ancienneUrl, neuve, plan, {
    details: DETAILS,
    migrations: MIGRATIONS,
    ...options,
  });
}
