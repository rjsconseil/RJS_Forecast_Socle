// Les réglages propres à Budget Famille, et ce qu'elle attend du cycle quand elle montre ses pages.
const CLE_PAR_DEFAUT = 'famille.cleRepartitionParDefaut';

export const familleParametres = [
  {
    // Les autres clés demandent une saisie par membre : elles se choisissent une fois le foyer créé.
    key: CLE_PAR_DEFAUT, group: 'Budget Famille', type: 'text', scope: 'global', default: 'parts_egales',
    choices: ['parts_egales', 'prorata'], choiceLabels: { parts_egales: 'À parts égales', prorata: 'Selon les revenus de chacun' },
    label: 'Répartition proposée à un nouveau foyer',
    description: 'La façon de partager les dépenses, déjà choisie quand une famille crée son foyer. Elle peut la changer tout de suite ou plus tard. Les foyers qui existent ne changent pas.',
  },
];

/** La clé de répartition d'un foyer qui n'en choisit pas. */
export const clePourUnNouveauFoyer = (socle, etat) => socle.parameters.value(etat, CLE_PAR_DEFAUT);

/** L'application clôt-elle ses cycles ? Réglé pour elle sur la page du module Cycle. */
export const cloturesActives = (socle, etat) => socle.profilApplication(etat).cycle['cycle.gestionCycleActive'] !== false;

/** Les cadences de cycle autorisées pour l'application (réglées sur la page du module Cycle). */
export const cadencesAutoriseesDe = (socle, etat) => String(socle.profilApplication(etat).cycle['cycle.cadencesAutorisees'] ?? 'monthly')
  .split(',').map((s) => s.trim()).filter(Boolean);

const ALERTE_CLOTURE = 'cloture';
/** Ce que la base signale pour le foyer, sans les clôtures quand l'application n'en tient pas. */
export const alertesEnVigueur = (socle, etat, alertes) => (cloturesActives(socle, etat) ? alertes : alertes.filter((a) => a.type !== ALERTE_CLOTURE));
