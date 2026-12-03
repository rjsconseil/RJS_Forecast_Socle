// Vocabulaire de RJS_Forecast (Réglages › Vocabulaire) : les mots qui ont, dans le site, le sens que RJS_Forecast
// leur donne (un « poste », un « cycle », une « enveloppe »… ne veulent pas dire ici ce qu'ils disent ailleurs), et
// les verbes des boutons (un verbe, un sens). Paramètres globaux du grand noyau, lus par le serveur et par le site.
// Les valeurs d'origine reprennent le lore (docs/LORE-BPM.md) et les règles validées par Roosevelt (1/12/2026).
// Les mots refusés d'un mot (au singulier comme au pluriel) et les verbes écartés sont contrôlés dans les sources
// par `npm run vocabulaire`.
import { fail } from './errors.mjs';

export const MOTS_PARAMETER = 'vocabulaire.mots';
export const VERBES_PARAMETER = 'vocabulaire.verbes';

/** Familles des mots, dans l'ordre de la page (colonne de gauche). */
export const FAMILLES_DE_MOTS = ['Le projet de vie et ses cycles', 'Les dépenses et les postes', 'Le patrimoine', 'Les projets de la vie', 'Le site'];

const mot = (famille, motLu, definition, refuses = []) => ({ mot: motLu, famille, definition, refuses });

export const MOTS_ORIGINE = [
  mot(FAMILLES_DE_MOTS[0], 'Projet de vie', 'Le seul projet de chaque personne : à la fois son budget et la racine de tout le reste. Il dure autant que l’usage du site.'),
  mot(FAMILLES_DE_MOTS[0], 'Cycle', 'La suite des périodes du projet de vie, toutes de même longueur, qui commencent au même jour d’ancrage.'),
  mot(FAMILLES_DE_MOTS[0], 'Période', 'Un tour du cycle : on y saisit les entrées et les dépenses, puis on la clôture.'),
  mot(FAMILLES_DE_MOTS[0], 'Jour d’ancrage', 'Le jour du mois où commence chaque période du cycle.'),
  mot(FAMILLES_DE_MOTS[0], 'Échéance', 'Une entrée ou une dépense prévue à une date, pour un montant, avant d’être réglée.'),
  mot(FAMILLES_DE_MOTS[0], 'Clôture', 'La fermeture d’une période : son résultat rejoint le patrimoine et son bilan est enregistré. Ce qui est figé à la clôture ne change plus.'),
  mot(FAMILLES_DE_MOTS[0], 'Résultat', 'Ce qui reste d’une période : les entrées reçues moins les dépenses payées.'),
  mot(FAMILLES_DE_MOTS[0], 'Bilan', 'Le compte rendu d’une période close : ses chiffres, ses faits et ses faits marquants.'),
  mot(FAMILLES_DE_MOTS[0], 'Épargne visée', 'Ce que chaque période doit apporter au patrimoine. Un cycle clos se juge sur l’épargne visée figée à sa clôture.'),
  mot(FAMILLES_DE_MOTS[0], 'Météo', 'L’état du moment, lu dans les signaux du site : soleil, éclaircies, nuages ou orage.'),
  mot(FAMILLES_DE_MOTS[1], 'Entrée', 'Un montant qui arrive dans le projet de vie (salaire, remboursement…).'),
  mot(FAMILLES_DE_MOTS[1], 'Dépense', 'Un montant qui part du projet de vie, rangé dans un poste.'),
  mot(FAMILLES_DE_MOTS[1], 'Poste', 'Le rangement d’une dépense ou d’une entrée (logement, alimentation, loisirs…). Seul mot employé pour ce rangement.', ['centre de coût']),
  mot(FAMILLES_DE_MOTS[1], 'Plafond', 'Ce qu’un poste peut dépenser sur une période. Jamais bloquant : il colore les jauges.'),
  mot(FAMILLES_DE_MOTS[1], 'Indispensable', 'Une charge que la vie impose (loyer, énergie…), lue à part des charges courantes.'),
  mot(FAMILLES_DE_MOTS[2], 'Patrimoine', 'Ce que les résultats des périodes ont accumulé, depuis le point de départ.'),
  mot(FAMILLES_DE_MOTS[2], 'Point de départ', 'Le patrimoine au premier jour du suivi.'),
  mot(FAMILLES_DE_MOTS[2], 'Cap', 'Le patrimoine visé, vers lequel il grandit cycle après cycle.'),
  mot(FAMILLES_DE_MOTS[2], 'Objectif daté', 'Ce que le patrimoine doit permettre, et pour quand (apport, voyage, retraite…).'),
  mot(FAMILLES_DE_MOTS[2], 'Prélevé', 'Se dit d’une dépense de projet payée par le patrimoine, hors de tout cycle.'),
  mot(FAMILLES_DE_MOTS[3], 'Projet de la vie', 'Un projet financé par le projet de vie : un voyage, une cuisine, un vélo. Il en fait partie intégrante.'),
  mot(FAMILLES_DE_MOTS[3], 'Enveloppe', 'Le montant que le projet de vie attribue à un projet de la vie.'),
  mot(FAMILLES_DE_MOTS[3], 'Tâche', 'Un pas d’un projet ; elle peut naître sans projet et être rattachée plus tard.'),
  mot(FAMILLES_DE_MOTS[3], 'Part', 'Ce qu’une tâche reçoit de l’enveloppe de son projet.'),
  mot(FAMILLES_DE_MOTS[3], 'Accord', 'La réponse favorable à une demande de part ou de dépassement. Une tâche n’a qu’un seul accord.'),
  mot(FAMILLES_DE_MOTS[3], 'Dépassement', 'La demande d’un projet qui a besoin de plus que son enveloppe.'),
  mot(FAMILLES_DE_MOTS[4], 'Grand noyau', 'Les fonctionnalités communes à tout le site : noyau technique et middlewares communs, derrière une interface unique.'),
  mot(FAMILLES_DE_MOTS[4], 'Application autonome', 'L’application d’une section (Mon quotidien, Mes projets…), qui appelle le grand noyau et les fonctionnalités de sa section.'),
  mot(FAMILLES_DE_MOTS[4], 'Calcul de base', 'Un calcul nommé du registre, utilisé à l’identique partout où le site affiche ce chiffre.'),
];

const verbe = (verbeLu, sens, ecartes = []) => ({ verbe: verbeLu, sens, ecartes });

export const VERBES_ORIGINE = [
  verbe('Ouvrir', 'Afficher un objet ou une page pour le lire ou agir dessus.', ['Voir', 'Consulter', 'Examiner', 'Gérer', 'Piloter']),
  verbe('Saisir', 'Ajouter une entrée ou une dépense.', ['Saisir une charge']),
  verbe('Régler', 'Marquer une échéance payée ou reçue.', ['Traiter']),
  verbe('Créer', 'Faire naître un projet, une tâche, un objectif.'),
  verbe('Modifier', 'Changer un objet qui existe.'),
  verbe('Fixer', 'Donner sa valeur à un repère : ancrage du cycle, plafond, épargne visée, cap.', ['Définir', 'Ajuster', 'Configurer']),
  verbe('Attribuer', 'Donner une enveloppe à un projet, ou un complément.', ['Budgéter', 'Financer']),
  verbe('Répartir', 'Partager une enveloppe entre les tâches.'),
  verbe('Accorder', 'Répondre oui à une demande de part ou de dépassement.', ['Décider']),
  verbe('Refuser', 'Répondre non à une demande de part ou de dépassement.'),
  verbe('Avancer', 'Faire progresser une tâche ou un projet.', ['Faire avancer']),
  verbe('Rattacher', 'Relier une tâche à un projet.'),
  verbe('Reporter', 'Déplacer une date.'),
  verbe('Clôturer', 'Fermer une période et verser son résultat au patrimoine.'),
  verbe('Rapprocher', 'Comparer le cycle au solde du compte.'),
  verbe('Retirer', 'Ôter un objet de la vue sans en effacer l’histoire.'),
];

const texte = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const textes = (v, max) => Array.isArray(v) && v.length <= 20 && v.every((x) => texte(x, max));
const plie = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function validateMots(v) {
  const ok = Array.isArray(v) && v.length >= 1 && v.length <= 200
    && v.every((m) => m && typeof m === 'object' && texte(m.mot, 60) && texte(m.definition, 400) && FAMILLES_DE_MOTS.includes(m.famille) && textes(m.refuses ?? [], 60));
  if (!ok) fail('VALIDATION', 'Vocabulaire : chaque mot a un nom (60 caractères au plus), une famille connue, une définition (400 au plus) et des mots refusés facultatifs.', { field: 'value' });
  const vus = new Set();
  for (const m of v) {
    if (vus.has(plie(m.mot))) fail('VALIDATION', `Vocabulaire : le mot « ${m.mot} » figure deux fois.`, { field: 'value' });
    vus.add(plie(m.mot));
  }
  for (const m of v) for (const r of m.refuses ?? []) {
    if (vus.has(plie(r))) fail('VALIDATION', `Vocabulaire : « ${r} » ne peut pas être à la fois un mot du site et un mot refusé.`, { field: 'value' });
  }
}

export function validateVerbes(v) {
  const ok = Array.isArray(v) && v.length >= 1 && v.length <= 60
    && v.every((x) => x && typeof x === 'object' && texte(x.verbe, 30) && /^\p{Lu}/u.test(x.verbe) && texte(x.sens, 300) && textes(x.ecartes ?? [], 40));
  if (!ok) fail('VALIDATION', 'Verbes : chaque verbe commence par une majuscule, a un sens (300 caractères au plus) et des verbes écartés facultatifs.', { field: 'value' });
  const verbes = new Set(v.map((x) => plie(x.verbe)));
  if (verbes.size !== v.length) fail('VALIDATION', 'Verbes : un verbe figure deux fois.', { field: 'value' });
  for (const x of v) for (const e of x.ecartes ?? []) {
    if (verbes.has(plie(e))) fail('VALIDATION', `Verbes : « ${e} » ne peut pas être à la fois un verbe du site et un verbe écarté.`, { field: 'value' });
  }
}

export const VOCABULAIRE_PARAMETERS = [
  { key: MOTS_PARAMETER, type: 'list', default: MOTS_ORIGINE, validate: validateMots,
    label: 'Mots de RJS_Forecast',
    description: 'Les mots qui ont dans le site le sens que RJS_Forecast leur donne, avec leur définition et les mots à ne pas employer à leur place.' },
  { key: VERBES_PARAMETER, type: 'list', default: VERBES_ORIGINE, validate: validateVerbes,
    label: 'Verbes des boutons',
    description: 'Un verbe, un sens : tout bouton commence par l’un de ces verbes. Les verbes écartés doublaient l’un d’eux.' },
];

export function registerVocabulaire(parameters) {
  for (const def of VOCABULAIRE_PARAMETERS) parameters.register({ ...def, module: 'administration', group: 'Vocabulaire' });
}

/** Le vocabulaire en vigueur, et les paramètres qui le portent (pour la page de réglage). */
export function vocabulaireOf(parameters, state) {
  const p = (key) => parameters.effective(state, key);
  const rows = [p(MOTS_PARAMETER), p(VERBES_PARAMETER)];
  return {
    familles: FAMILLES_DE_MOTS,
    mots: rows[0].value,
    verbes: rows[1].value,
    parameters: rows.map((r) => ({ key: r.key, label: r.label, description: r.description, value: r.value, defaultValue: r.defaultValue, revision: r.revision, origin: r.origin })),
  };
}
