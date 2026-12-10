import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/**
 * Listes système du site (Réglages › Formats et listes) : les listes de valeurs dont le code dépend (statuts,
 * cadences, natures…). Clés fixes, libellés et ordre réglables pour tout le site. Mêmes listes et mêmes valeurs
 * d'origine que le grand noyau (api/src/socle/listes-systeme.mjs ; un test de l'API vérifie qu'elles concordent).
 * Chaque écran lit la table vivante `listeDuSite(clé)` ; le site la règle au démarrage (GET /api/reglages/listes).
 */
export interface ValeurDeListe { cle: string; libelle: string }
export interface ListeSysteme { key: string; famille: string; label: string; valeurs: ValeurDeListe[] }

const v = (cle: string, libelle: string): ValeurDeListe => ({ cle, libelle });

/** Les listes système, dans l'ordre de la page, par famille. */
export const LISTES_SYSTEME: ListeSysteme[] = [
  { key: 'taches.statut', famille: 'Projets et tâches', label: 'Statuts des tâches',
    valeurs: [v('todo', 'À faire'), v('blocked', 'À prioriser'), v('doing', 'En cours'), v('done', 'Terminée')] },
  { key: 'projets.priorite', famille: 'Projets et tâches', label: 'Priorités des projets',
    valeurs: [v('low', 'Basse'), v('medium', 'Moyenne'), v('high', 'Élevée')] },
  { key: 'demandes.statut', famille: 'Projets et tâches', label: 'Statuts des demandes de part et de dépassement',
    valeurs: [v('pending', 'À valider par le projet'), v('awaiting-life', 'Autorisation du budget du projet de vie attendue'), v('approved', 'Montant accordé'), v('refused', 'Demande refusée'), v('cancelled', 'Demande annulée')] },
  { key: 'projets.etatBudget', famille: 'Projets et tâches', label: 'États du budget des projets',
    valeurs: [v('unallocated', 'Sans budget attribué'), v('ok', 'Dans son budget'), v('at-risk', 'Engagé au-delà du budget'), v('deficit', 'En dépassement')] },
  { key: 'echeances.statut', famille: 'Budget et cycles', label: 'Statuts des échéances',
    valeurs: [v('settled', 'Réglé'), v('due', 'Du jour'), v('late', 'En retard'), v('pending', 'À venir'), v('unrealized', 'Non réalisé')] },
  { key: 'recurrences.cadence', famille: 'Budget et cycles', label: 'Cadences',
    valeurs: [v('once', 'Ponctuelle'), v('weekly', 'Hebdomadaire'), v('monthly', 'Mensuelle'), v('yearly', 'Annuelle')] },
  { key: 'charges.nature', famille: 'Budget et cycles', label: 'Natures des charges',
    valeurs: [v('indispensable', 'Charges indispensables'), v('courante', 'Charges courantes'), v('projet', 'Charges des projets de la vie')] },
  { key: 'budget.famille', famille: 'Budget et cycles', label: 'Cases du budget',
    valeurs: [v('revenu.recurrent', 'Revenus : base récurrente'), v('revenu.ponctuel', 'Revenus ponctuels'), v('depense.recurrente.essentielle', 'Dépenses récurrentes essentielles'), v('depense.recurrente.non-essentielle', 'Dépenses récurrentes non essentielles'), v('depense.ponctuelle.essentielle', 'Dépenses non récurrentes essentielles'), v('depense.ponctuelle.non-essentielle', 'Dépenses non récurrentes non essentielles')] },
  { key: 'postes.sens', famille: 'Budget et cycles', label: 'Sens des postes',
    valeurs: [v('income', 'Revenu'), v('charge', 'Charge')] },
  { key: 'bilans.statut', famille: 'Budget et cycles', label: 'États des cycles',
    valeurs: [v('closed', 'Clos'), v('ended', 'Terminé, à clôturer'), v('current', 'En cours')] },
  { key: 'depenses.regroupement', famille: 'Budget et cycles', label: 'Regroupements des dépenses',
    valeurs: [v('center', 'Par poste'), v('nature', 'Par nature'), v('project', 'Par projet'), v('date', 'Par date prévue'), v('famille', 'Par case du budget')] },
  { key: 'cloture.etapes', famille: 'Budget et cycles', label: 'Étapes de la clôture',
    valeurs: [v('income', 'Entrées reçues'), v('charges', 'Charges réglées'), v('projects', 'Flux des projets'), v('decisions', 'Décisions de financement')] },
  { key: 'cloture.categories', famille: 'Budget et cycles', label: 'Catégories du suivi de clôture',
    valeurs: [v('daily', 'Argent du quotidien'), v('projects', 'Projets de la vie'), v('recurring', 'Budget récurrent'), v('caps', 'Plafonds et postes'), v('wealth', 'Cap et patrimoine'), v('cycle', 'Cycle et clôture'), v('other', 'Autres actions')] },
  { key: 'signaux.sante', famille: 'Météo et signaux', label: 'États des signaux',
    valeurs: [v('ok', 'En règle'), v('watch', 'À surveiller'), v('alert', 'En alerte'), v('unknown', 'À renseigner')] },
  { key: 'meteo.temps', famille: 'Météo et signaux', label: 'Temps de la météo',
    valeurs: [v('soleil', 'Ensoleillé'), v('eclaircies', 'Éclaircies'), v('nuages', 'Nuageux'), v('orage', 'Orageux')] },
  { key: 'previsions.nature', famille: 'Météo et signaux', label: 'Natures des prévisions',
    valeurs: [v('entree', 'Entrée'), v('depense', 'Dépense'), v('tache', 'Tâche'), v('cycle', 'Cycle'), v('facturation', 'Décision'), v('decision', 'Décision')] },
  { key: 'objectifs.couverture', famille: 'Patrimoine', label: 'Couverture des objectifs datés',
    valeurs: [v('funded', 'Finançable'), v('partial', 'Partiel'), v('unfunded', 'Non financé'), v('outOfHorizon', 'Hors horizon'), v('unknown', 'Non calculable')] },
  { key: 'calendrier.reperes', famille: 'Calendrier et graphiques', label: 'Repères du calendrier',
    valeurs: [v('start', 'Début ou date prévue'), v('due', 'Échéance'), v('point', 'Repère ponctuel')] },
  { key: 'calendrier.dispositions', famille: 'Calendrier et graphiques', label: 'Dispositions des événements',
    valeurs: [v('ligne', 'Une ligne'), v('deux-lignes', 'Deux lignes'), v('pastille', 'Pastille')] },
  { key: 'graphiques.forme', famille: 'Calendrier et graphiques', label: 'Formes des graphiques',
    valeurs: [v('combined', 'Combiné'), v('lines', 'Courbes'), v('bars', 'Barres'), v('area', 'Aire'), v('pie', 'Camembert'), v('donut', 'Anneau'), v('bar', 'Barre 100 %')] },
  { key: 'navigation.onglets', famille: 'Navigation', label: 'Onglets de BPM-Astra (barre de titre)',
    valeurs: [v('accueil', 'Mon projet de vie'), v('mouvements', 'Mouvements'), v('mouvements/echeances', 'Échéances'), v('calendrier', 'Calendrier'), v('calendrier/agenda', 'Agenda'), v('projets', 'Projets de la vie'), v('projets/:id', 'Fiche'), v('projets/:id/budget', 'Budget du projet'), v('projets/:id/taches', 'Tâches du projet'), v('financement/enveloppes', 'Règlements par cycle'), v('taches', 'Tâches'), v('budget', 'Budget récurrent'), v('plafonds', 'Plafonds'), v('plafonds/:poste', 'Poste'), v('plafonds/postes', 'Postes et revenus'), v('objectif', 'Objectif et projection'), v('objectif/echeances', 'Objectifs datés'), v('patrimoine', 'Patrimoine'), v('cloture', 'Clôture du cycle'), v('cloture/reglages', 'Ancrage du cycle'), v('bilans', 'Bilans')] },
  { key: 'navigation.groupesRecherche', famille: 'Navigation', label: 'Groupes de la recherche rapide',
    valeurs: [v('context', 'Dans ce contexte'), v('action', 'Actions'), v('pinned', 'Épinglés'), v('recent', 'Récents'), v('site', 'Tout le site')] },
];
const TABLES = new Map<string, Record<string, string>>(LISTES_SYSTEME.map((l) => [l.key, Object.fromEntries(l.valeurs.map((x) => [x.cle, x.libelle]))]));

/** La table vivante d'une liste système : `{ clé: libellé }` dans l'ordre réglé, mise à jour en place. */
export function listeDuSite<K extends string = string>(key: string): Record<K, string> {
  const table = TABLES.get(key);
  if (!table) throw new Error(`Liste système inconnue : ${key}`);
  return table as Record<K, string>;
}

/** Clé d'une liste déclarée par une application autonome (`reglages.listes` de son donnees.json). */
export const cleDeListeDApplication = (app: string, cle: string) => `aa.${app}.${cle}`;

/**
 * La table vivante d'une liste d'application autonome : `{ clé: libellé }` dans l'ordre réglé (Réglages › Formats et
 * listes). `origine` : les valeurs de son donnees.json, servies tant que le réglage n'est pas lu.
 */
export function listeDApplication<K extends string = string>(app: string, cle: string, origine: ValeurDeListe[]): Record<K, string> {
  const key = cleDeListeDApplication(app, cle);
  let table = TABLES.get(key);
  if (!table) {
    table = Object.fromEntries(origine.map((x) => [x.cle, x.libelle]));
    TABLES.set(key, table);
  }
  return table as Record<K, string>;
}

/** Remplace en place les libellés et l'ordre des listes lues (les autres gardent leur valeur). */
export function applyListes(listes: { key: string; valeurs: ValeurDeListe[] }[] | null | undefined) {
  for (const l of listes ?? []) {
    let table = TABLES.get(l.key);
    // Liste d'une application autonome lue avant que l'écran ne la demande : sa table est créée ici.
    if (!table && l.key.startsWith('aa.')) TABLES.set(l.key, (table = {}));
    if (!table) continue;
    for (const k of Object.keys(table)) delete table[k];
    for (const x of l.valeurs) table[x.cle] = x.libelle;
  }
}

/** Remet les valeurs d'origine (tests). */
export function reinitialiserListes() {
  applyListes(LISTES_SYSTEME);
}

/** Réponse de GET /api/reglages/listes. */
export interface ListesSystemeResponse {
  listes: (ListeSysteme & { origine: ValeurDeListe[]; parameter: { key: string; revision: number; origin: string } })[];
}

/** Listes système lues au démarrage, avant le premier affichage ; sans réponse, les valeurs d'origine restent. */
@Injectable({ providedIn: 'root' })
export class ListesSystemeService {
  private readonly http = inject(HttpClient);

  async load(): Promise<ListesSystemeResponse | null> {
    try {
      const r = await firstValueFrom(this.http.get<ListesSystemeResponse>('/api/reglages/listes'));
      applyListes(r.listes);
      return r;
    } catch {
      return null;
    }
  }
}
