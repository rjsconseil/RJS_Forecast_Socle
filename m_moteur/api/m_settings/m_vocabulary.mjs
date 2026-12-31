// Vocabulaire de RJS_Forecast (Réglages › Vocabulaire) : les mots qui ont, dans le site, le sens que RJS_Forecast
// leur donne (un « poste », un « cycle », une « enveloppe »… ne veulent pas dire ici ce qu'ils disent ailleurs), et
// les verbes des boutons (un verbe, un sens). Paramètres globaux du grand noyau, lus par le serveur et par le site.
// Les valeurs d'origine reprennent le lore (docs/archives/historique-2026-11/LORE-BPM.md) et les règles validées par Roosevelt (1/12/2026).
// Les mots refusés d'un mot (au singulier comme au pluriel) et les verbes écartés sont contrôlés dans les sources
// par `npm run vocabulaire`.
import { existsSync, readFileSync } from 'node:fs';
import { fail } from '../m_errors.mjs';
import { CLE_GENERIQUE, cleDeMot, cleEnVigueur, cleGenerique } from '../../shared/m_text.mjs';

export const MOTS_PARAMETER = 'vocabulaire.mots';
export const VERBES_PARAMETER = 'vocabulaire.verbes';

// Le dictionnaire du socle d'origine (mots, clés stables, genres) est une donnée de RJSF Texte Management :
// shared/rjsf-texte/dictionnaire-du-socle.json, lu aussi par le site. Les valeurs d'origine reprennent le lore
// (docs/archives/historique-2026-11/LORE-BPM.md) et les règles validées par Roosevelt (1/12/2026).
const DICTIONNAIRE_URL = new URL('../../../shared/rjsf-texte/dictionnaire-du-socle.json', import.meta.url);
const DICTIONNAIRE = existsSync(DICTIONNAIRE_URL)
  ? JSON.parse(readFileSync(DICTIONNAIRE_URL, 'utf8'))
  : { familles: [], mots: [], clesRenommees: {} };

/** Familles des mots, dans l'ordre de la page (colonne de gauche). */
export const FAMILLES_DE_MOTS = DICTIONNAIRE.familles;

/** Mots d'origine : chacun a une clé générique figée (`cle`, TS_…, employée par les phrases à trous `{terme:TS_Poste}`),
 * un genre (m/f) et un pluriel facultatif : la valeur (le mot) peut changer sans casser les phrases. */
/** Anciennes clés des termes (ancienne → nouvelle) : un réglage enregistré avant un renommage de clé la suit. */
export const CLES_RENOMMEES = Object.freeze({ ...(DICTIONNAIRE.clesRenommees ?? {}) });

export const MOTS_ORIGINE = DICTIONNAIRE.mots.map(({ cle, mot, famille, definition, refuses, genre, pluriel }) => ({ cle, mot, famille, definition, refuses: refuses ?? [], genre, ...(pluriel ? { pluriel } : {}) }));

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

/** Clé lue dans un réglage : générique (TS_…), ou ancienne clé (réglage antérieur) que la lecture fait suivre. */
const CLE = /^(?:TS_[A-Z][A-Za-z0-9]{0,58}|[a-z][a-z0-9-]{0,59})$/;

/**
 * Clé générique d'un mot : la sienne (suivie si elle a été renommée), sinon celle du terme d'origine de même nom, sinon
 * tirée de son nom (réglages antérieurs aux clés génériques).
 */
const ORIGINE_PAR_NOM = new Map(MOTS_ORIGINE.map((m) => [cleDeMot(m.mot), m]));
const ORIGINE_PAR_CLE = new Map(MOTS_ORIGINE.map((m) => [m.cle, m]));
export function cleDuMot(m) {
  if (m.cle) {
    const c = cleEnVigueur(m.cle, CLES_RENOMMEES);
    return CLE_GENERIQUE.test(c) ? c : cleGenerique(m.mot);
  }
  return ORIGINE_PAR_NOM.get(cleDeMot(m.mot))?.cle ?? cleGenerique(m.mot);
}

/** Les mots complétés de leur clé et de leur genre (un réglage antérieur aux phrases à trous n'en avait pas). */
export function motsComplets(mots) {
  return mots.map((m) => {
    const cle = cleDuMot(m);
    return { ...m, cle, genre: m.genre ?? ORIGINE_PAR_CLE.get(cle)?.genre ?? 'm' };
  });
}

/** Clés des termes que les phrases d'origine du catalogue emploient : ces mots ne peuvent pas être retirés. */
let termesEmployes = () => new Set();
export function declarerTermesEmployes(fn) {
  termesEmployes = fn;
}

export function validateMots(v) {
  const ok = Array.isArray(v) && v.length >= 1 && v.length <= 200
    && v.every((m) => m && typeof m === 'object' && texte(m.mot, 60) && texte(m.definition, 400) && FAMILLES_DE_MOTS.includes(m.famille) && textes(m.refuses ?? [], 60)
      && (m.cle === undefined || (typeof m.cle === 'string' && CLE.test(m.cle)))
      && (m.genre === undefined || m.genre === 'm' || m.genre === 'f')
      && (m.pluriel === undefined || m.pluriel === '' || texte(m.pluriel, 60)));
  if (!ok) fail('VALIDATION', 'Vocabulaire : chaque mot a un nom (60 caractères au plus), une famille connue, une définition (400 au plus), des mots refusés facultatifs, un genre (m ou f) et un pluriel facultatifs.', { field: 'value' });
  const cles = new Set();
  for (const m of motsComplets(v)) {
    if (cles.has(m.cle)) fail('VALIDATION', `Vocabulaire : la clé « ${m.cle} » figure deux fois.`, { field: 'value' });
    cles.add(m.cle);
  }
  for (const cle of termesEmployes()) {
    if (!cles.has(cle)) fail('VALIDATION', `Vocabulaire : le terme « ${cle} » est employé par des phrases du site (RJSF Texte Management) : il peut être renommé, pas retiré.`, { field: 'value', cle });
  }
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
    mots: motsComplets(rows[0].value),
    verbes: rows[1].value,
    parameters: rows.map((r) => ({ key: r.key, label: r.label, description: r.description, value: r.value, defaultValue: r.defaultValue, revision: r.revision, origin: r.origin })),
  };
}
