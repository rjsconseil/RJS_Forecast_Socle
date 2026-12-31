// Formats des chiffres pour tout le site (Réglage du site › Formats) : des paramètres globaux du grand noyau, lus par
// le site au démarrage. Deux styles de montant : « tableau » (tableaux et saisies) et « carte » (grandes cartes et
// projections). Les valeurs d'origine suivent la règle de Roosevelt du 1/12/2026 : centimes dans les tableaux et les
// saisies, euro arrondi dans les grandes cartes et les projections, pourcentages à une décimale, virgule.
import { fail } from '../m_errors.mjs';
import { appliquerFormats } from './m_number_format.mjs';
import { m_settingCache } from '../m_context.mjs';

const DECIMALES = [0, 1, 2].map((n) => ({ value: n, label: String(n) }));
const valeurEffective = (socle, state, key, userId) => (
  userId ? socle.parameters.effectivePourProfil(state, key, userId).value : socle.parameters.value(state, key)
);

export const FORMAT_PARAMETERS = [
  { key: 'format.montant.tableau.decimales', field: 'tableauDecimales', type: 'integer', min: 0, max: 2, default: 2, choix: DECIMALES,
    label: 'Montants des tableaux et des saisies : décimales', description: 'Nombre de décimales des montants dans les tableaux, les listes et les saisies (2 = centimes).' },
  { key: 'format.montant.carte.decimales', field: 'carteDecimales', type: 'integer', min: 0, max: 2, default: 0, choix: DECIMALES,
    label: 'Montants des grandes cartes et des projections : décimales', description: 'Nombre de décimales des montants mis en avant (cartes de synthèse, projections). 0 = euro arrondi.' },
  { key: 'format.pourcentage.decimales', field: 'pourcentageDecimales', type: 'integer', min: 0, max: 2, default: 1, choix: DECIMALES,
    label: 'Pourcentages : décimales au plus', description: 'Nombre maximal de décimales des pourcentages (20,5 % avec 1).' },
  { key: 'format.separateur.decimal', field: 'separateurDecimal', type: 'text', default: ',', choix: [{ value: ',', label: 'Virgule (20,5)' }, { value: '.', label: 'Point (20.5)' }],
    label: 'Séparateur décimal', description: 'Virgule (« 20,5 ») ou point (« 20.5 »).',
    validate: (v, state, socle, { userId = null } = {}) => {
      if (![',', '.'].includes(v)) fail('VALIDATION', 'Séparateur décimal : « , » ou « . ».', { field: 'value' });
      if (v === '.' && valeurEffective(socle, state, 'format.separateur.milliers', userId) === 'point') fail('VALIDATION', 'Le point est déjà le séparateur des milliers.', { field: 'value' });
    } },
  { key: 'format.separateur.milliers', field: 'separateurMilliers', type: 'text', default: 'espace', choix: [{ value: 'espace', label: 'Espace (10 266)' }, { value: 'aucun', label: 'Aucun (10266)' }, { value: 'point', label: 'Point (10.266)' }],
    label: 'Séparateur des milliers', description: 'Espace (« 10 266 »), aucun (« 10266 ») ou point (« 10.266 »).',
    validate: (v, state, socle, { userId = null } = {}) => {
      if (!['espace', 'aucun', 'point'].includes(v)) fail('VALIDATION', 'Séparateur des milliers : espace, aucun ou point.', { field: 'value' });
      if (v === 'point' && valeurEffective(socle, state, 'format.separateur.decimal', userId) === '.') fail('VALIDATION', 'Le point est déjà le séparateur décimal.', { field: 'value' });
    } },
  { key: 'format.pourcentage.espace', field: 'espaceAvantPourcentage', type: 'boolean', default: true, choix: [{ value: true, label: 'Oui (20,5 %)' }, { value: false, label: 'Non (20,5%)' }],
    label: 'Espace avant « % »', description: '« 20,5 % » (oui) ou « 20,5% » (non).' },
  { key: 'format.date.style', field: 'dateStyle', type: 'text', default: 'court', choix: [{ value: 'court', label: 'Court (3 nov. 2026)' }, { value: 'long', label: 'Long (3 novembre 2026)' }, { value: 'numerique', label: 'Numérique (03/11/2026)' }],
    label: 'Dates', description: '« 3 nov. 2026 » (court), « 3 novembre 2026 » (long) ou « 03/11/2026 » (numérique).',
    validate: (v) => { if (!['court', 'long', 'numerique'].includes(v)) fail('VALIDATION', 'Dates : court, long ou numérique.', { field: 'value' }); } },
  { key: 'format.montant.abreger', field: 'abregerGrandsMontants', type: 'boolean', default: true, choix: [{ value: true, label: 'Abrégés (12,3 k€)' }, { value: false, label: 'En entier (12 300 €)' }],
    label: 'Grands montants des graphiques', description: 'Abrégés sur les axes des graphiques (« 12,3 k€ », « 1,2 M€ ») ou écrits en entier (« 12 300 € »).' },
  { key: 'format.heure.style', field: 'heureStyle', type: 'text', default: 'h', choix: [{ value: 'h', label: 'À la française (14 h 05)' }, { value: 'deux-points', label: 'Deux-points (14:05)' }],
    label: 'Heures', description: '« 14 h 05 » (à la française) ou « 14:05 » (deux-points), partout où le site écrit une heure.',
    validate: (v) => { if (!['h', 'deux-points'].includes(v)) fail('VALIDATION', 'Heures : h ou deux-points.', { field: 'value' }); } },
];

export function registerFormats(parameters) {
  // Portée `profil` : chaque profil peut garder sa façon de lire les chiffres (Mon compte › Mes préférences).
  for (const { field, choix, ...def } of FORMAT_PARAMETERS) {
    // Un format écrit en texte n'admet que ses choix : l'administration les propose, avec un exemple de lecture.
    const choices = def.type === 'text' ? { choices: choix.map((c) => c.value), choiceLabels: Object.fromEntries(choix.map((c) => [c.value, c.label])) } : {};
    parameters.register({ ...def, ...choices, module: 'administration', group: 'Formats des chiffres', scope: 'profil' });
  }
}

/** Les choix proposés pour un format (préférences des profils), avec un exemple de lecture. */
export const choixDuFormat = (key) => FORMAT_PARAMETERS.find((d) => d.key === key)?.choix ?? null;

const m_cache = m_settingCache('m_formats_sync');
/** Aligne les formats du serveur sur les réglages de l'état lu (scopés à l'instance active). */
export function synchroniserFormats(parameters, state) {
  if (!parameters.defs.has(FORMAT_PARAMETERS[0].key)) return;
  const sig = FORMAT_PARAMETERS.map((d) => state.parameters?.[d.key]?.revision ?? 0).join('|');
  m_cache.synchroniser(sig, () => {
    appliquerFormats(Object.fromEntries(FORMAT_PARAMETERS.map((d) => [d.field, parameters.value(state, d.key)])));
  });
}

/** Remet les formats d'origine côté serveur (nouveau socle, tests). */
export function reinitialiserFormats() {
  m_cache.reinitialiser();
  appliquerFormats(null);
}

/**
 * Les formats effectifs, et les paramètres qui les portent (pour la page de réglage). `userId` : ceux d'un profil
 * (ses préférences, sinon la valeur du site) ; sans profil, ceux du site.
 */
export function formatsOf(parameters, state, userId = null) {
  const rows = FORMAT_PARAMETERS.map((d) => ({ field: d.field, p: userId ? parameters.effectivePourProfil(state, d.key, userId) : parameters.effective(state, d.key) }));
  return {
    formats: Object.fromEntries(rows.map(({ field, p }) => [field, p.value])),
    parameters: rows.map(({ field, p }) => ({ key: p.key, field, label: p.label, description: p.description, value: p.value, defaultValue: p.defaultValue, revision: p.revision, origin: p.origin })),
  };
}
