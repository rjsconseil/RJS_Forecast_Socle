// Listes système du site (Réglages › Formats et listes › Listes système) : les listes de valeurs dont le code dépend
// (statuts, cadences, natures…). Leurs clés sont fixes — on ne peut ni en ajouter ni en retirer —, mais leur libellé
// et leur ordre se règlent pour tout le site. Un seul mécanisme pour toutes : chaque liste est déclarée ici une fois,
// avec ses valeurs d'origine ; les modules lisent la table vivante `listeSysteme(clé)` (mêmes objets partout, mis à
// jour quand le réglage change), le site lit `GET /api/reglages/listes` au démarrage.
// Les listes que l'on peut allonger (postes standard, indispensables) restent dans Listes du site ; une nouvelle liste
// de code s'ajoute ici, sans autre écriture.
import { fail } from './errors.mjs';
import { currentRuntime } from './runtime-context.mjs';

const v = (cle, libelle) => ({ cle, libelle });

/** Les listes système, dans l'ordre de la page, par famille. */
export const LISTES_SYSTEME = [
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
    valeurs: [v('accueil', 'Mon projet de vie'), v('mouvements', 'Mouvements'), v('calendrier', 'Calendrier'), v('projets', 'Projets de la vie'), v('projets/:id', 'Fiche'), v('projets/:id/budget', 'Budget du projet'), v('projets/:id/taches', 'Tâches du projet'), v('financement/enveloppes', 'Règlements par cycle'), v('taches', 'Tâches'), v('budget', 'Budget récurrent'), v('plafonds', 'Plafonds'), v('plafonds/:poste', 'Poste'), v('plafonds/postes', 'Postes et revenus'), v('objectif', 'Objectif et projection'), v('objectif/echeances', 'Objectifs datés'), v('patrimoine', 'Patrimoine'), v('cloture', 'Clôture du cycle'), v('cloture/reglages', 'Ancrage du cycle'), v('bilans', 'Bilans')] },
  { key: 'navigation.groupesRecherche', famille: 'Navigation', label: 'Groupes de la recherche rapide',
    valeurs: [v('context', 'Dans ce contexte'), v('action', 'Actions'), v('pinned', 'Épinglés'), v('recent', 'Récents'), v('site', 'Tout le site')] },
];

export const LISTE_PREFIX = 'liste.';
const parametre = (key) => LISTE_PREFIX + key;
/**
 * Listes déclarées par les applications autonomes (`reglages.listes` de leur donnees.json) : clé `aa.<appli>.<clé>`,
 * même mécanisme que les listes du socle (paramètre `liste.aa.<appli>.<clé>`, table vivante, page Formats et listes).
 */
const DES_APPLICATIONS = new Map();
/** Toutes les listes : celles du socle, puis celles des applications autonomes. */
export const toutesLesListes = () => [...LISTES_SYSTEME, ...DES_APPLICATIONS.values()];
const definition = (key) => {
  const d = toutesLesListes().find((l) => l.key === key);
  if (!d) throw new Error(`Liste système inconnue : ${key}`);
  return d;
};

/** Tables vivantes par défaut (fallback hors instance `socle`) et façades Proxy scopées à `currentRuntime()`. */
const TABLES = new Map(LISTES_SYSTEME.map((l) => [l.key, Object.fromEntries(l.valeurs.map((x) => [x.cle, x.libelle]))]));
const PROXIES = new Map();

const tableActive = (key) => currentRuntime()?.listes.get(key) ?? TABLES.get(key);

function proxyDe(key) {
  if (!PROXIES.has(key)) {
    PROXIES.set(key, new Proxy({}, {
      get(_t, prop) { return Reflect.get(tableActive(key), prop); },
      has(_t, prop) { return Reflect.has(tableActive(key), prop); },
      ownKeys() { return Reflect.ownKeys(tableActive(key)); },
      getOwnPropertyDescriptor(_t, prop) { return Reflect.getOwnPropertyDescriptor(tableActive(key), prop); },
    }));
  }
  return PROXIES.get(key);
}

/**
 * Déclare (ou redéclare) la liste d'une application autonome. Sa table vivante est créée aux valeurs d'origine ; le
 * paramètre qui la porte est enregistré par `registerListesSysteme` (ou tout de suite si `parameters` est donné).
 */
export function declarerListeDApplication(def, parameters = null) {
  if (!/^aa\.[a-z][a-z0-9-]*\.[a-z][A-Za-z0-9]*$/.test(def.key ?? '')) throw new Error(`Liste d'application : clé invalide (${def.key}).`);
  if (LISTES_SYSTEME.some((l) => l.key === def.key)) throw new Error(`Liste d'application : la clé ${def.key} est prise par le socle.`);
  const d = { key: def.key, famille: def.famille, label: def.label, valeurs: def.valeurs.map((x) => v(x.cle, x.libelle)), application: def.application };
  DES_APPLICATIONS.set(d.key, d);
  if (!TABLES.has(d.key)) TABLES.set(d.key, {});
  remplirDans(TABLES, d.key, d.valeurs);
  if (parameters && !parameters.defs.has(parametre(d.key))) enregistrer(parameters, d);
  return d;
}

/** La table vivante d'une liste système : `{ clé: libellé }`, scopée à l'instance `socle` active. */
export function listeSysteme(key) {
  definition(key);
  return proxyDe(key);
}

/** Réécrit une table dans la map cible, dans l'ordre donné. */
function remplirDans(map, key, valeurs) {
  let table = map.get(key);
  if (!table) { table = {}; map.set(key, table); }
  for (const k of Object.keys(table)) delete table[k];
  for (const x of valeurs) table[x.cle] = x.libelle;
}

/**
 * Une liste réglée, alignée sur les valeurs du code : une valeur retirée du code disparaît (même si un réglage
 * l'avait gardée), une valeur ajoutée prend son libellé d'origine. L'ordre réglé est conservé.
 */
export function alignerSurLOrigine(valeurs, origine) {
  const cles = new Set(origine.map((x) => x.cle));
  const gardees = (Array.isArray(valeurs) ? valeurs : []).filter((x) => x && cles.has(x.cle));
  const vues = new Set(gardees.map((x) => x.cle));
  return [...gardees, ...origine.filter((x) => !vues.has(x.cle))];
}

function validateur(key) {
  const cles = definition(key).valeurs.map((x) => x.cle);
  return (value) => {
    const ok = Array.isArray(value) && value.length === cles.length
      && value.every((x) => x && typeof x === 'object' && typeof x.cle === 'string' && typeof x.libelle === 'string' && x.libelle.trim() && x.libelle.length <= 80)
      && new Set(value.map((x) => x.cle)).size === cles.length && cles.every((c) => value.some((x) => x.cle === c));
    if (!ok) fail('VALIDATION', 'Liste système : les mêmes valeurs qu’à l’origine (on ne peut ni en ajouter ni en retirer), chacune avec un libellé de 80 caractères au plus.', { field: 'value', cles });
  };
}

function enregistrer(parameters, l) {
  parameters.register({ key: parametre(l.key), type: 'list', default: l.valeurs, validate: validateur(l.key), module: l.application ? 'applications' : 'administration', group: 'Listes système',
    label: l.label, description: `Liste système « ${l.label} » : libellés et ordre réglables, valeurs fixes (le code en dépend).` });
}

export function registerListesSysteme(parameters) {
  for (const l of toutesLesListes()) enregistrer(parameters, l);
}

let fallbackSignature = null;
/**
 * Aligne les tables vivantes sur les réglages de l'état lu (scopées à l'instance `socle` active).
 */
export function synchroniserListes(parameters, state) {
  if (!parameters.defs.has(parametre(LISTES_SYSTEME[0].key))) return;
  const listes = toutesLesListes().filter((l) => parameters.defs.has(parametre(l.key)));
  const s = listes.map((l) => `${l.key}:${state.parameters?.[parametre(l.key)]?.revision ?? 0}`).join('|');
  const rt = currentRuntime();
  if (rt) {
    if (s === rt.listesSig) return;
    rt.listesSig = s;
    for (const l of listes) remplirDans(rt.listes, l.key, alignerSurLOrigine(parameters.value(state, parametre(l.key)), l.valeurs));
    return;
  }
  if (s === fallbackSignature) return;
  fallbackSignature = s;
  for (const l of listes) remplirDans(TABLES, l.key, alignerSurLOrigine(parameters.value(state, parametre(l.key)), l.valeurs));
}

/** Remet les tables d'origine (nouveau socle, tests). */
export function reinitialiserListes() {
  const rt = currentRuntime();
  if (rt) {
    rt.listesSig = null;
    rt.listes.clear();
    return;
  }
  fallbackSignature = null;
  for (const l of toutesLesListes()) remplirDans(TABLES, l.key, l.valeurs);
}

/** Les listes système en vigueur, et les paramètres qui les portent (pour la page de réglage et le site). */
export function listesSystemeOf(parameters, state) {
  return {
    listes: toutesLesListes().filter((l) => parameters.defs.has(parametre(l.key))).map((l) => {
      const p = parameters.effective(state, parametre(l.key));
      return { key: l.key, famille: l.famille, label: l.label, valeurs: alignerSurLOrigine(p.value, l.valeurs), origine: l.valeurs, parameter: { key: p.key, revision: p.revision, origin: p.origin } };
    }),
  };
}
