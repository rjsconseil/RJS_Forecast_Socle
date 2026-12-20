// Source unique des états, listes fermées et transitions autorisées du socle (modèle PARAM_formules étendu aux
// cycles de vie, Lot S3c). Une seule déclaration ici alimente simultanément :
//   1. les tables PostgreSQL `PARAM_etats` et `PARAM_transitions` (peuplées à l'installation par `installer.mjs`) ;
//   2. les contraintes CHECK `g_<table>_<champ>_liste` (`base-de-donnees/schema/declarations.mjs`) ;
//   3. les filtres SQL IMMUTABLE (`base-de-donnees/objets/00-filtres.sql`, synchronisés depuis `PARAM_etats`) ;
//   4. les constantes, prédicats, listes système (`api/src/socle/listes-systeme.mjs`) et gardes de transition OM
//      (`api/src/socle/object-management/object-manager.mjs`).

const etat = (code, libelle, { groupes = [], initial = false, terminal = false } = {}) =>
  Object.freeze({ code, libelle, groupes: Object.freeze([...groupes]), initial, terminal });

/**
 * Catalogue canonique des listes fermées et états d'entités du socle.
 * Chaque entrée porte :
 *  - `cleListe`     : clé canonique (reprise par `LISTES_GARANTIES`) ;
 *  - `entite`       : nom fonctionnel de l'entité ou du domaine ;
 *  - `tables`       : couples `{ table, champ }` PostgreSQL gouvernés par cette liste ;
 *  - `listeSysteme` : clé optionnelle dans `LISTES_SYSTEME` (Réglages › Listes système) ;
 *  - `valeurs`      : états ordonnés `{ code, libelle, groupes, initial, terminal }`.
 */
export const CATALOGUE_ETATS = Object.freeze([
  Object.freeze({
    cleListe: 'sens',
    entite: 'flux',
    listeSysteme: 'postes.sens',
    tables: Object.freeze([
      { table: 'MQ_operations', champ: 'direction' },
      { table: 'MB_recurrences', champ: 'direction' },
      { table: 'MB_cost_centers', champ: 'direction' },
      { table: 'MB_charge_categories', champ: 'direction' },
    ]),
    valeurs: Object.freeze([
      etat('income', 'Revenu'),
      etat('charge', 'Charge'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutMouvement',
    entite: 'operation',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'MQ_operations', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('planned', 'Prévu', { groupes: ['compte', 'ouvert'], initial: true }),
      etat('realized', 'Réglé', { groupes: ['compte', 'regle'], initial: true }),
      etat('cancelled', 'Annulé', { groupes: ['annule'] }),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutSaisie',
    entite: 'operation',
    listeSysteme: null,
    tables: Object.freeze([
      { table: 'MQ_operations', champ: 'entryStatus' },
      { table: 'MQ_operations', champ: 'cancelledFrom' },
    ]),
    valeurs: Object.freeze([
      etat('planned', 'Prévu'),
      etat('realized', 'Réglé'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutTache',
    entite: 'task',
    listeSysteme: 'taches.statut',
    tables: Object.freeze([{ table: 'MP_tasks', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('todo', 'À faire', { groupes: ['ouverte'], initial: true }),
      etat('blocked', 'À prioriser', { groupes: ['ouverte', 'bloquee'] }),
      etat('doing', 'En cours', { groupes: ['ouverte'] }),
      etat('done', 'Terminée', { groupes: ['terminee'] }),
    ]),
  }),
  Object.freeze({
    cleListe: 'cadence',
    entite: 'recurrence',
    listeSysteme: null,
    tables: Object.freeze([
      { table: 'MB_recurrences', champ: 'cadence' },
      { table: 'PT_patrimoines', champ: 'contributionCadence' },
    ]),
    valeurs: Object.freeze([
      etat('weekly', 'Hebdomadaire'),
      etat('monthly', 'Mensuelle'),
      etat('yearly', 'Annuelle'),
    ]),
  }),
  Object.freeze({
    cleListe: 'cadenceRetour',
    entite: 'envelopeReturn',
    listeSysteme: 'recurrences.cadence',
    tables: Object.freeze([{ table: 'FN_envelope_returns', champ: 'cadence' }]),
    valeurs: Object.freeze([
      etat('once', 'Ponctuelle'),
      etat('weekly', 'Hebdomadaire'),
      etat('monthly', 'Mensuelle'),
      etat('yearly', 'Annuelle'),
    ]),
  }),
  Object.freeze({
    cleListe: 'source',
    entite: 'financement',
    listeSysteme: null,
    tables: Object.freeze([
      { table: 'MQ_operations', champ: 'fundingSource' },
      { table: 'MQ_operations', champ: 'plannedFundingSource' },
      { table: 'CL_closure_projects', champ: 'fundingSource' },
      { table: 'FN_envelopes', champ: 'fundingSource' },
    ]),
    valeurs: Object.freeze([
      etat('cycle', 'Cycle'),
      etat('patrimoine', 'Patrimoine'),
    ]),
  }),
  Object.freeze({
    cleListe: 'roleBudget',
    entite: 'budget',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'MB_budgets', champ: 'role' }]),
    valeurs: Object.freeze([
      etat('life', 'Projet de vie', { groupes: ['vie'] }),
      etat('standard', 'Projet de la vie', { groupes: ['projet'] }),
    ]),
  }),
  Object.freeze({
    cleListe: 'roleCompte',
    entite: 'credential',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'SY_credentials', champ: 'role' }]),
    valeurs: Object.freeze([
      etat('admin', 'Administrateur'),
      etat('member', 'Membre'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutEnveloppe',
    entite: 'envelope',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'FN_envelopes', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('active', 'Active', { groupes: ['active'], initial: true }),
      etat('abandoned', 'Abandonnée', { groupes: ['inactive'] }),
      etat('closed', 'Clôturée', { groupes: ['inactive', 'terminee'], terminal: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'modeCoutTache',
    entite: 'envelope',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'FN_envelopes', champ: 'taskCostMode' }]),
    valeurs: Object.freeze([
      etat('time-left', 'Temps restant'),
      etat('time-spent', 'Temps passé'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutDepassement',
    entite: 'envelopeOverrun',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'FN_envelope_overruns', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('pending', 'En attente de décision', { groupes: ['en_attente', 'ouverte'], initial: true }),
      etat('approved', 'Autorisé · moyens réservés, sans dépense', { groupes: ['accorde', 'engage'] }),
      etat('refused', 'Refusé', { groupes: ['clos'], terminal: true }),
      etat('billed', 'Consolidé dans l’enveloppe, sans dépense', { groupes: ['facture', 'engage', 'clos'], terminal: true }),
      etat('cancelled', 'Annulé · enveloppe abandonnée ou clôturée', { groupes: ['annule', 'clos'], terminal: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'raisonDepassement',
    entite: 'envelopeOverrun',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'FN_envelope_overruns', champ: 'reason' }]),
    valeurs: Object.freeze([
      etat('ventilation', 'Part de budget d’un sous-élément'),
      etat('reglement', 'Règlement d’une dépense'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutDemande',
    entite: 'envelopeRequest',
    listeSysteme: 'demandes.statut',
    tables: Object.freeze([{ table: 'FN_envelope_requests', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('pending', 'À valider par le projet', { groupes: ['ouverte'], initial: true }),
      etat('awaiting-life', 'Autorisation du budget du projet de vie attendue', { groupes: ['ouverte'] }),
      etat('approved', 'Montant accordé', { groupes: ['clos'], terminal: true }),
      etat('refused', 'Demande refusée', { groupes: ['clos'], terminal: true }),
      etat('cancelled', 'Demande annulée', { groupes: ['annule', 'clos'], terminal: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutPlafond',
    entite: 'budgetCap',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'MB_budget_caps', champ: 'state' }]),
    valeurs: Object.freeze([
      etat('active', 'Actif', { groupes: ['actif'], initial: true }),
      etat('pending', 'En attente', { groupes: ['en_attente'], initial: true }),
      etat('removed', 'Retiré', { groupes: ['retire'] }),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutDecisionCloture',
    entite: 'closingDecision',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'CL_closing_decisions', champ: 'state' }]),
    valeurs: Object.freeze([
      etat('active', 'Active', { groupes: ['actif'], initial: true }),
      etat('cancelled', 'Annulée', { groupes: ['annule'] }),
      etat('applied', 'Appliquée', { groupes: ['applique'], terminal: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'typeObjectif',
    entite: 'lifeGoal',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'PT_life_goals', champ: 'type' }]),
    valeurs: Object.freeze([
      etat('etudes', 'Études'),
      etat('retraite', 'Retraite'),
      etat('achat', 'Achat'),
      etat('securite', 'Sécurité'),
      etat('transmission', 'Transmission'),
      etat('autre', 'Autre'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutCycle',
    entite: 'cycleLink',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'CL_cycle_links', champ: 'state' }]),
    valeurs: Object.freeze([
      etat('active', 'Actif', { groupes: ['actif'], initial: true }),
      etat('to_configure', 'À configurer', { groupes: ['a_configurer'], initial: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'frequenceCycle',
    entite: 'cycleLink',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'CL_cycle_links', champ: 'frequency' }]),
    valeurs: Object.freeze([
      etat('monthly', 'Mensuelle'),
    ]),
  }),
]);

/** Génère toutes les paires dirigées (a → b, a ≠ b) pour un graphe d'états librement commutables. */
function transitionsLibres(table, champ, condition) {
  const def = CATALOGUE_ETATS.find((e) => e.tables.some((t) => t.table === table && t.champ === champ));
  if (!def) throw new Error('PARAM_etats : champ inconnu ' + table + '.' + champ);
  const codes = def.valeurs.map((v) => v.code);
  const out = [];
  for (const depuis of codes) {
    for (const vers of codes) {
      if (depuis !== vers) out.push(Object.freeze({ table, champ, depuis, vers, condition }));
    }
  }
  return out;
}

/** Catalogue canonique des transitions d'état légales (`PARAM_transitions`). */
export const CATALOGUE_TRANSITIONS = Object.freeze([
  // Mouvements (MQ_operations.status)
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'planned', vers: 'realized', condition: 'règlement d’une prévision' }),
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'planned', vers: 'cancelled', condition: 'annulation ou report d’une prévision' }),
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'realized', vers: 'planned', condition: 'annulation d’un règlement en période ouverte' }),
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'realized', vers: 'cancelled', condition: 'annulation d’une saisie réglée' }),
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'cancelled', vers: 'planned', condition: 'rétablissement d’une occurrence écartée' }),

  // Tâches (MP_tasks.status — transitions libres entre les 4 colonnes d'avancement)
  ...transitionsLibres('MP_tasks', 'status', 'changement d’avancement de la tâche'),

  // Enveloppes Financement (FN_envelopes.status — `closed` est terminal)
  Object.freeze({ table: 'FN_envelopes', champ: 'status', depuis: 'active', vers: 'abandoned', condition: 'abandon de l’enveloppe' }),
  Object.freeze({ table: 'FN_envelopes', champ: 'status', depuis: 'active', vers: 'closed', condition: 'clôture définitive sans dépassement accordé non facturé' }),
  Object.freeze({ table: 'FN_envelopes', champ: 'status', depuis: 'abandoned', vers: 'active', condition: 'reprise d’une enveloppe abandonnée' }),
  Object.freeze({ table: 'FN_envelopes', champ: 'status', depuis: 'abandoned', vers: 'closed', condition: 'clôture définitive d’une enveloppe abandonnée' }),

  // Dépassements Financement (FN_envelope_overruns.status — `refused`, `billed`, `cancelled` sont terminaux)
  Object.freeze({ table: 'FN_envelope_overruns', champ: 'status', depuis: 'pending', vers: 'approved', condition: 'autorisation du dépassement' }),
  Object.freeze({ table: 'FN_envelope_overruns', champ: 'status', depuis: 'pending', vers: 'refused', condition: 'refus du dépassement ou abandon/clôture' }),
  Object.freeze({ table: 'FN_envelope_overruns', champ: 'status', depuis: 'pending', vers: 'cancelled', condition: 'annulation directe de la demande de dépassement' }),
  Object.freeze({ table: 'FN_envelope_overruns', champ: 'status', depuis: 'approved', vers: 'billed', condition: 'consolidation/facturation dans l’enveloppe' }),
  Object.freeze({ table: 'FN_envelope_overruns', champ: 'status', depuis: 'approved', vers: 'cancelled', condition: 'abandon de l’enveloppe' }),

  // Demandes de part Financement (FN_envelope_requests.status — `approved`, `refused`, `cancelled` sont terminaux)
  Object.freeze({ table: 'FN_envelope_requests', champ: 'status', depuis: 'pending', vers: 'approved', condition: 'part accordée dans le plafond' }),
  Object.freeze({ table: 'FN_envelope_requests', champ: 'status', depuis: 'pending', vers: 'awaiting-life', condition: 'dépassement ouvert en attente du budget de vie' }),
  Object.freeze({ table: 'FN_envelope_requests', champ: 'status', depuis: 'pending', vers: 'refused', condition: 'demande refusée' }),
  Object.freeze({ table: 'FN_envelope_requests', champ: 'status', depuis: 'pending', vers: 'cancelled', condition: 'demande annulée ou abandon/clôture' }),
  Object.freeze({ table: 'FN_envelope_requests', champ: 'status', depuis: 'awaiting-life', vers: 'approved', condition: 'dépassement lié autorisé et plafond suffisant' }),
  Object.freeze({ table: 'FN_envelope_requests', champ: 'status', depuis: 'awaiting-life', vers: 'pending', condition: 'ventilation modifiée après autorisation : à réexaminer' }),
  Object.freeze({ table: 'FN_envelope_requests', champ: 'status', depuis: 'awaiting-life', vers: 'refused', condition: 'dépassement lié refusé ou demande refusée' }),
  Object.freeze({ table: 'FN_envelope_requests', champ: 'status', depuis: 'awaiting-life', vers: 'cancelled', condition: 'demande ou dépassement annulé, ou abandon/clôture' }),

  // Liaisons de cycle (CL_cycle_links.state)
  Object.freeze({ table: 'CL_cycle_links', champ: 'state', depuis: 'to_configure', vers: 'active', condition: 'configuration du jour d’ancrage et de la date de début' }),
  Object.freeze({ table: 'CL_cycle_links', champ: 'state', depuis: 'active', vers: 'to_configure', condition: 'remise en configuration du cycle' }),

  // Plafonds de postes (MB_budget_caps.state)
  ...transitionsLibres('MB_budget_caps', 'state', 'gestion du plafond de poste'),

  // Décisions de clôture (CL_closing_decisions.state — `applied` est terminal)
  Object.freeze({ table: 'CL_closing_decisions', champ: 'state', depuis: 'active', vers: 'cancelled', condition: 'retrait d’un report' }),
  Object.freeze({ table: 'CL_closing_decisions', champ: 'state', depuis: 'active', vers: 'applied', condition: 'finalisation de la clôture du cycle' }),
  Object.freeze({ table: 'CL_closing_decisions', champ: 'state', depuis: 'cancelled', vers: 'active', condition: 'nouveau report du même point' }),
]);

const PAR_CLE = new Map(CATALOGUE_ETATS.map((e) => [e.cleListe, e]));
if (PAR_CLE.size !== CATALOGUE_ETATS.length) throw new Error('PARAM_etats : clé de liste dupliquée');
for (const def of CATALOGUE_ETATS) for (const t of def.tables) Object.freeze(t);

/** Carte `{ cleListe: [...codes] }` alimentant `LISTES_GARANTIES` (`declarations.mjs`). */
export const LISTES_ETATS = Object.freeze(
  Object.fromEntries(CATALOGUE_ETATS.map((e) => [e.cleListe, Object.freeze(e.valeurs.map((v) => v.code))])),
);

/** Tableau figé des codes admis pour une clé de liste du catalogue (`'statutTache'`, `'source'`, etc.). */
export function codesDe(cleListe) {
  const codes = LISTES_ETATS[cleListe];
  if (!codes) throw new Error(`Liste d’états inconnue : ${cleListe}`);
  return codes;
}

/** Libellés `{ code: libelle }` pour une clé de liste du catalogue. */
export function libellesDe(cleListe) {
  const def = PAR_CLE.get(cleListe);
  if (!def) throw new Error(`Liste d’états inconnue : ${cleListe}`);
  return Object.freeze(Object.fromEntries(def.valeurs.map((v) => [v.code, v.libelle])));
}

/** Valeurs `{ cle, libelle }[]` prêtes pour `LISTES_SYSTEME` (`api/src/socle/listes-systeme.mjs`). */
export function valeursListeSysteme(cleListe) {
  const def = PAR_CLE.get(cleListe);
  if (!def) throw new Error(`Liste d’états inconnue : ${cleListe}`);
  return def.valeurs.map((v) => ({ cle: v.code, libelle: v.libelle }));
}

const GROUPES_PAR_CHAMP = new Map();
for (const def of CATALOGUE_ETATS) {
  for (const { table, champ } of def.tables) {
    const cle = `${table}.${champ}`;
    const parGroupe = new Map();
    for (const v of def.valeurs) {
      for (const g of v.groupes) {
        if (!parGroupe.has(g)) parGroupe.set(g, new Set());
        parGroupe.get(g).add(v.code);
      }
    }
    GROUPES_PAR_CHAMP.set(cle, parGroupe);
  }
}

/** Codes d'un groupe logique (ex. `valeursDeGroupe('FN_envelope_requests', 'status', 'ouverte')`). */
export function valeursDeGroupe(table, champ, groupe) {
  const set = GROUPES_PAR_CHAMP.get(`${table}.${champ}`)?.get(groupe);
  return set ? Object.freeze([...set]) : Object.freeze([]);
}

/** Vrai si `code` appartient au groupe logique `groupe` sur `(table, champ)`. */
export function estDansGroupe(table, champ, code, groupe) {
  return Boolean(code && GROUPES_PAR_CHAMP.get(`${table}.${champ}`)?.get(groupe)?.has(code));
}

// Même contrat que PROC_synchroniser_filtre_etat pour les prédicats JavaScript. Une faute dans la clé
// d'un groupe déclaré doit être visible dès le chargement du module, jamais assimilée à une liste vide.
export function predicatDeGroupe(table, champ, groupe) {
  const codes = GROUPES_PAR_CHAMP.get(table + '.' + champ)?.get(groupe);
  if (!codes) throw new Error('PARAM_etats : groupe inconnu ' + [table, champ, groupe].join('.'));
  return (code) => codes.has(code);
}

// Validation à la compilation du catalogue. Une machine incomplète ne doit jamais protéger les écritures
// d'un côté de l'interface seulement, ni autoriser un retour depuis un état terminal.
export function indexerTransitions(etats, transitions) {
  const champs = new Map();
  for (const def of etats) {
    const codes = new Map(def.valeurs.map((v) => [v.code, v]));
    if (!codes.size || codes.size !== def.valeurs.length) throw new Error('PARAM_etats : codes absents ou dupliqués dans ' + def.cleListe);
    for (const { table, champ } of def.tables) {
      const cle = table + '.' + champ;
      if (champs.has(cle)) throw new Error('PARAM_etats : champ dupliqué ' + cle);
      champs.set(cle, codes);
    }
  }
  const index = new Map();
  for (const { table, champ, depuis, vers } of transitions) {
    const cle = table + '.' + champ;
    const codes = champs.get(cle);
    const trajet = cle + ' ' + depuis + ' → ' + vers;
    if (!codes?.has(depuis) || !codes.has(vers)) throw new Error('PARAM_transitions : état inconnu ' + trajet);
    if (codes.get(depuis).terminal) throw new Error('PARAM_transitions : départ terminal ' + trajet);
    if (!index.has(cle)) index.set(cle, new Map());
    const sorties = index.get(cle);
    if (!sorties.has(depuis)) sorties.set(depuis, new Set());
    if (depuis === vers || sorties.get(depuis).has(vers)) throw new Error('PARAM_transitions : transition redondante ' + trajet);
    sorties.get(depuis).add(vers);
  }
  for (const [cle, sorties] of index) {
    const codes = champs.get(cle);
    const visites = new Set([...codes.values()].filter((v) => v.initial).map((v) => v.code));
    for (const depuis of visites) {
      for (const vers of sorties.get(depuis) ?? []) visites.add(vers);
    }
    for (const code of codes.keys()) {
      if (!visites.has(code)) throw new Error('PARAM_transitions : état inaccessible ' + cle + ' ' + code);
      if (!sorties.has(code) && !codes.get(code).terminal) throw new Error('PARAM_transitions : état sans issue ' + cle + ' ' + code);
    }
  }
  return index;
}

const TRANSITIONS_PAR_CHAMP = indexerTransitions(CATALOGUE_ETATS, CATALOGUE_TRANSITIONS);

/** Liste des champs d'une table gouvernés par une machine à états dans `CATALOGUE_TRANSITIONS`. */
export function champsTransitionDe(table) {
  const out = [];
  for (const cle of TRANSITIONS_PAR_CHAMP.keys()) {
    if (cle.startsWith(`${table}.`)) out.push(cle.slice(table.length + 1));
  }
  return out;
}

/** Vrai si le passage `depuis → vers` est autorisé sur `(table, champ)` (une absence de changement est toujours permise). */
export function transitionPermise(table, champ, depuis, vers) {
  if (depuis === vers) return true;
  const parDepuis = TRANSITIONS_PAR_CHAMP.get(`${table}.${champ}`);
  if (!parDepuis) return true;
  return Boolean(parDepuis.get(depuis)?.has(vers));
}

/** Lignes prêtes à insérer dans la table PostgreSQL `PARAM_etats`. */
export function lignesParamEtats() {
  const lignes = [];
  for (const def of CATALOGUE_ETATS) {
    for (const { table, champ } of def.tables) {
      def.valeurs.forEach((v, idx) => {
        lignes.push({
          entite: def.entite,
          table,
          champ,
          code: v.code,
          cleListe: def.cleListe,
          libelle: v.libelle,
          groupes: [...v.groupes],
          ordre: idx + 1,
          initial: v.initial,
          terminal: v.terminal,
        });
      });
    }
  }
  return lignes;
}

/** Lignes prêtes à insérer dans la table PostgreSQL `PARAM_transitions`. */
export function lignesParamTransitions() {
  return CATALOGUE_TRANSITIONS.map((t) => ({ ...t }));
}
