// Catalogue des calculs du serveur, par famille (Réglages › Calculs de base). Le code qui calcule importe `calcul` et
// `agregat` d'ici : toutes les familles sont alors déclarées avant leur premier appel et avant leur inscription comme
// paramètres administrés.
import { m_declarerFamillesCalculs } from '../../moteur/m_reglages/m_calculs.mjs';
import { FICHES, chargerFichier } from '../../../../shared/moteur/m_inscriptions.mjs';
m_declarerFamillesCalculs(['Budget', 'Patrimoine', 'Financement', 'Mes projets', 'Cycle', 'Budget partagé']);

import './budget.mjs';
import './patrimoine.mjs';
import './financement.mjs';
import './projets.mjs';
import './cycle.mjs';
import './partage.mjs';

// Puis ceux de chaque application, dans l'ordre des fiches d'inscription (`shared/applications/`).
for (const { calculs } of FICHES) {
  if (!calculs) continue;
  m_declarerFamillesCalculs([calculs.famille]);
  await chargerFichier(calculs.fichier);
}

export { agregat, calcul, calculsDeclares } from '../../moteur/m_reglages/m_calculs.mjs';
