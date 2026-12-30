// CODE D'INSTALLATION DU SITE — façade produit sur le rechargement autonome du moteur (`m_reload.mjs`),
// injectant les tables de détail (`schema/details.mjs`) et les migrations du site (`installation/migrations/`).
import { DETAILS } from '../schema/details.mjs';
import { MIGRATIONS } from './migrations/index.mjs';
import { m_reloadFrom } from '../../m_moteur/base-de-donnees/m_reload.mjs';

export function rechargerDepuis(ancienneUrl, neuve, plan, options = {}) {
  return m_reloadFrom(ancienneUrl, neuve, plan, {
    details: DETAILS,
    migrations: MIGRATIONS,
    ...options,
  });
}
