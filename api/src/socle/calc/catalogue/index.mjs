// Catalogue des calculs du serveur, par famille (Réglages › Calculs de base). Le code qui calcule importe `calcul` et
// `agregat` d'ici : toutes les familles sont alors déclarées avant leur premier appel et avant leur inscription comme
// paramètres administrés.
import './budget.mjs';

export { agregat, calcul } from '../calculs-serveur.mjs';
