// Catalogue des calculs du serveur, par famille (Réglages › Calculs de base). Le code qui calcule importe `calcul` et
// `agregat` d'ici : toutes les familles sont alors déclarées avant leur premier appel et avant leur inscription comme
// paramètres administrés.
import { m_declareCalculationFamilies } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';
import { FICHES, chargerFichier } from '../../../../m_moteur/shared/m_registrations.mjs';
m_declareCalculationFamilies(['Budget', 'Patrimoine', 'Financement', 'Mes projets', 'Cycle', 'Budget partagé']);

import './budget.mjs';
import './patrimoine.mjs';
import './financement.mjs';
import './projets.mjs';
import './cycle.mjs';
import './partage.mjs';

// Puis ceux de chaque application, dans l'ordre des fiches d'inscription (`shared/applications/`).
for (const { calculs } of FICHES) {
  if (!calculs) continue;
  m_declareCalculationFamilies([calculs.famille]);
  await chargerFichier(calculs.fichier);
}

export { agregat, calcul, calculsDeclares } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';
