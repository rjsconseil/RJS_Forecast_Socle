// Calculs du serveur — famille Mes projets : avancement, temps passé et suivi des projets hors financement.
// Les calculs d'enveloppes, parts, dépassements et abandon vivent dans la famille Financement (financement.mjs).
import { declarerAgregat, declarerCalcul } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';
import { TEMPS_DE_TACHE } from './formes.mjs';

const F = 'Mes projets';
const e = (label, exemple, unite) => ({ label, exemple, ...(unite ? { unite } : {}) });

declarerAgregat({ key: 'projets.heuresPassees', famille: F, label: 'Heures passées (total)', unite: 'h', champs: ['spentHoursTotal'],
  description: 'Heures passées sur les tâches, comptées en centièmes d’heure pour des sommes exactes.',
  regle: 'Somme des heures passées de chaque tâche, en centièmes d’heure.', ligne: TEMPS_DE_TACHE, formule: 'arrondi(heures * 100)' });

declarerCalcul({ key: 'projets.avancement', famille: F, label: 'Avancement', unite: '%', decimales: 0, champs: ['completionPercent'],
  description: 'Tâches terminées rapportées à toutes les tâches du projet, arrondi à l’unité. Zéro sans tâche.',
  entrees: { terminees: e('Tâches terminées', 3, 'nombre'), taches: e('Tâches', 8, 'nombre') }, formule: 'si(taches > 0, terminees / taches * 100, 0)' });

declarerCalcul({ key: 'projets.tempsSurPrevu', famille: F, label: 'Consommé sur prévu', unite: '%', decimales: 0, champs: ['spentToPlannedPercent'],
  description: 'Heures passées rapportées aux heures prévues du projet, seulement quand toutes ses tâches ont une estimation.',
  entrees: { passees: e('Heures passées', 18, 'h'), prevues: e('Heures prévues', 40, 'h'), toutesEstimees: e('Toutes les tâches estimées (1 ou 0)', 1, 'nombre') }, formule: 'si(toutesEstimees == 1, si(prevues > 0, passees / prevues * 100, inconnu()), inconnu())' });

declarerCalcul({ key: 'projets.partDesProjetsTermines', famille: F, label: 'Progression globale', unite: '%', decimales: 0, champs: [],
  description: 'Projets terminés rapportés à tous les projets affichés, arrondi à l’unité. Zéro sans projet.',
  entrees: { termines: e('Projets terminés', 2, 'nombre'), projets: e('Projets', 5, 'nombre') }, formule: 'si(projets > 0, termines / projets * 100, 0)' });
