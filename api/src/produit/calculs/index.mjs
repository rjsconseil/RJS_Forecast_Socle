// Catalogue des calculs du serveur, par famille (Réglages › Calculs de base). Le code qui calcule importe `calcul` et
// `agregat` d'ici : toutes les familles sont alors déclarées avant leur premier appel et avant leur inscription comme
// paramètres administrés.
import { m_declarerFamillesCalculs } from '../../moteur/m_reglages/m_calculs.mjs';
m_declarerFamillesCalculs(['Budget', 'Patrimoine', 'Financement', 'Mes projets', 'Cycle', 'Budget partagé', 'Budget Famille']);

import './budget.mjs';
import './patrimoine.mjs';
import './financement.mjs';
import './projets.mjs';
import './cycle.mjs';
import './partage.mjs';
import './famille.mjs';

export { agregat, calcul, calculsDeclares } from '../../moteur/m_reglages/m_calculs.mjs';
