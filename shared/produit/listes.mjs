// Catalogue produit RJS Forecast des 22 listes système (enregistré dans le moteur pur `shared/moteur/m_listes.mjs`).
import { CATALOGUE_ETATS, valeursListeSysteme } from './etats.mjs';
import {
  CATALOGUE_LISTES,
  CODES_LISTES,
  lignesParamListes,
  listesDepuisLignes,
  m_enregistrerCatalogueListes,
} from '../moteur/m_listes.mjs';

export { CATALOGUE_LISTES, CODES_LISTES, lignesParamListes, listesDepuisLignes };

const v = (cle, libelle) => Object.freeze({ cle, libelle });

function depuisEtats(key, famille, label, cleListeEtat) {
  const def = CATALOGUE_ETATS.find((e) => e.cleListe === cleListeEtat);
  if (!def || !def.tables.length) throw new Error(`PARAM_listes : liste d'états introuvable « ${cleListeEtat} ».`);
  const [{ table: tableEtat, champ: champEtat }] = def.tables;
  return Object.freeze({
    key,
    famille,
    label,
    tableEtat,
    champEtat,
    valeurs: Object.freeze(valeursListeSysteme(cleListeEtat).map((x) => v(x.cle, x.libelle))),
  });
}

const liste = (key, famille, label, valeurs) =>
  Object.freeze({
    key,
    famille,
    label,
    tableEtat: null,
    champEtat: null,
    valeurs: Object.freeze(valeurs),
  });

/** Les 22 listes système du socle, dans l'ordre de la page, par famille. */
const CATALOGUE_LISTES_PRODUIT = Object.freeze([
  depuisEtats('taches.statut', 'Projets et tâches', 'Statuts des tâches', 'statutTache'),
  liste('projets.priorite', 'Projets et tâches', 'Priorités des projets', [
    v('low', 'Basse'), v('medium', 'Moyenne'), v('high', 'Élevée'),
  ]),
  depuisEtats('demandes.statut', 'Projets et tâches', 'Statuts des demandes de part et de dépassement', 'statutDemande'),
  liste('projets.etatBudget', 'Projets et tâches', 'États du budget des projets', [
    v('unallocated', 'Sans budget attribué'), v('ok', 'Dans son budget'),
    v('at-risk', 'Engagé au-delà du budget'), v('deficit', 'En dépassement'),
  ]),
  liste('echeances.statut', 'Budget et cycles', 'Statuts des échéances', [
    v('settled', 'Réglé'), v('due', 'Du jour'), v('late', 'En retard'),
    v('pending', 'À venir'), v('unrealized', 'Non réalisé'),
  ]),
  depuisEtats('recurrences.cadence', 'Budget et cycles', 'Cadences', 'cadenceRetour'),
  liste('charges.nature', 'Budget et cycles', 'Natures des charges', [
    v('indispensable', 'Charges indispensables'), v('courante', 'Charges courantes'),
    v('projet', 'Charges des projets de la vie'),
  ]),
  liste('budget.famille', 'Budget et cycles', 'Cases du budget', [
    v('revenu.recurrent', 'Revenus : base récurrente'),
    v('revenu.ponctuel', 'Revenus ponctuels'),
    v('depense.recurrente.essentielle', 'Dépenses récurrentes essentielles'),
    v('depense.recurrente.non-essentielle', 'Dépenses récurrentes non essentielles'),
    v('depense.ponctuelle.essentielle', 'Dépenses non récurrentes essentielles'),
    v('depense.ponctuelle.non-essentielle', 'Dépenses non récurrentes non essentielles'),
  ]),
  depuisEtats('postes.sens', 'Budget et cycles', 'Sens des postes', 'sens'),
  liste('bilans.statut', 'Budget et cycles', 'États des cycles', [
    v('closed', 'Clos'), v('ended', 'Terminé, à clôturer'), v('current', 'En cours'),
  ]),
  liste('depenses.regroupement', 'Budget et cycles', 'Regroupements des dépenses', [
    v('center', 'Par poste'), v('nature', 'Par nature'), v('project', 'Par projet'),
    v('date', 'Par date prévue'), v('famille', 'Par case du budget'),
  ]),
  liste('cloture.etapes', 'Budget et cycles', 'Étapes de la clôture', [
    v('income', 'Entrées reçues'), v('charges', 'Charges réglées'),
    v('projects', 'Flux des projets'), v('decisions', 'Décisions de financement'),
  ]),
  liste('cloture.categories', 'Budget et cycles', 'Catégories du suivi de clôture', [
    v('daily', 'Argent du quotidien'), v('projects', 'Projets de la vie'),
    v('recurring', 'Budget récurrent'), v('caps', 'Plafonds et postes'),
    v('wealth', 'Cap et patrimoine'), v('cycle', 'Cycle et clôture'), v('other', 'Autres actions'),
  ]),
  liste('signaux.sante', 'Météo et signaux', 'États des signaux', [
    v('ok', 'En règle'), v('watch', 'À surveiller'), v('alert', 'En alerte'), v('unknown', 'À renseigner'),
  ]),
  liste('meteo.temps', 'Météo et signaux', 'Temps de la météo', [
    v('soleil', 'Ensoleillé'), v('eclaircies', 'Éclaircies'), v('nuages', 'Nuageux'), v('orage', 'Orageux'),
  ]),
  liste('previsions.nature', 'Météo et signaux', 'Natures des prévisions', [
    v('entree', 'Entrée'), v('depense', 'Dépense'), v('tache', 'Tâche'),
    v('cycle', 'Cycle'), v('facturation', 'Décision'), v('decision', 'Décision'),
  ]),
  liste('objectifs.couverture', 'Patrimoine', 'Couverture des objectifs datés', [
    v('funded', 'Finançable'), v('partial', 'Partiel'), v('unfunded', 'Non financé'),
    v('outOfHorizon', 'Hors horizon'), v('unknown', 'Non calculable'),
  ]),
  liste('calendrier.reperes', 'Calendrier et graphiques', 'Repères du calendrier', [
    v('start', 'Début ou date prévue'), v('due', 'Échéance'), v('point', 'Repère ponctuel'),
  ]),
  liste('calendrier.dispositions', 'Calendrier et graphiques', 'Dispositions des événements', [
    v('ligne', 'Une ligne'), v('deux-lignes', 'Deux lignes'), v('pastille', 'Pastille'),
  ]),
  liste('graphiques.forme', 'Calendrier et graphiques', 'Formes des graphiques', [
    v('combined', 'Combiné'), v('lines', 'Courbes'), v('bars', 'Barres'), v('area', 'Aire'),
    v('pie', 'Camembert'), v('donut', 'Anneau'), v('bar', 'Barre 100 %'),
  ]),
  liste('navigation.onglets', 'Navigation', 'Onglets de BPM-Astra (barre de titre)', [
    v('accueil', 'Mon projet de vie'), v('mouvements', 'Mouvements'), v('calendrier', 'Calendrier'),
    v('projets', 'Projets de la vie'), v('projets/:id', 'Fiche'), v('projets/:id/budget', 'Budget du projet'),
    v('projets/:id/taches', 'Tâches du projet'), v('financement/enveloppes', 'Règlements par cycle'),
    v('taches', 'Tâches'), v('budget', 'Budget récurrent'), v('plafonds', 'Plafonds'),
    v('plafonds/:poste', 'Poste'), v('plafonds/postes', 'Postes et revenus'),
    v('objectif', 'Objectif et projection'), v('objectif/echeances', 'Objectifs datés'),
    v('patrimoine', 'Patrimoine'), v('cloture', 'Clôture du cycle'),
    v('cloture/reglages', 'Ancrage du cycle'), v('bilans', 'Bilans'),
  ]),
  liste('navigation.groupesRecherche', 'Navigation', 'Groupes de la recherche rapide', [
    v('context', 'Dans ce contexte'), v('action', 'Actions'), v('pinned', 'Épinglés'),
    v('recent', 'Récents'), v('site', 'Tout le site'),
  ]),
]);


m_enregistrerCatalogueListes(CATALOGUE_LISTES_PRODUIT);
