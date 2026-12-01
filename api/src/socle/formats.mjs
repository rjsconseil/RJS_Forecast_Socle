// Formats des chiffres pour tout le site (Réglage du site › Formats) : des paramètres globaux du grand noyau, lus par
// le site au démarrage. Deux styles de montant : « tableau » (tableaux et saisies) et « carte » (grandes cartes et
// projections). Les valeurs d'origine suivent la règle de Roosevelt du 1/12/2026 : centimes dans les tableaux et les
// saisies, euro arrondi dans les grandes cartes et les projections, pourcentages à une décimale, virgule.
import { fail } from './errors.mjs';

export const FORMAT_PARAMETERS = [
  { key: 'format.montant.tableau.decimales', field: 'tableauDecimales', type: 'integer', min: 0, max: 2, default: 2,
    label: 'Montants des tableaux et des saisies : décimales', description: 'Nombre de décimales des montants dans les tableaux, les listes et les saisies (2 = centimes).' },
  { key: 'format.montant.carte.decimales', field: 'carteDecimales', type: 'integer', min: 0, max: 2, default: 0,
    label: 'Montants des grandes cartes et des projections : décimales', description: 'Nombre de décimales des montants mis en avant (cartes de synthèse, projections). 0 = euro arrondi.' },
  { key: 'format.pourcentage.decimales', field: 'pourcentageDecimales', type: 'integer', min: 0, max: 2, default: 1,
    label: 'Pourcentages : décimales au plus', description: 'Nombre maximal de décimales des pourcentages (20,5 % avec 1).' },
  { key: 'format.separateur.decimal', field: 'separateurDecimal', type: 'text', default: ',',
    label: 'Séparateur décimal', description: 'Virgule (« 20,5 ») ou point (« 20.5 »).',
    validate: (v) => { if (![',', '.'].includes(v)) fail('VALIDATION', 'Séparateur décimal : « , » ou « . ».', { field: 'value' }); } },
  { key: 'format.separateur.milliers', field: 'separateurMilliers', type: 'text', default: 'espace',
    label: 'Séparateur des milliers', description: 'Espace (« 10 266 »), aucun (« 10266 ») ou point (« 10.266 »).',
    validate: (v, state, socle) => {
      if (!['espace', 'aucun', 'point'].includes(v)) fail('VALIDATION', 'Séparateur des milliers : espace, aucun ou point.', { field: 'value' });
      if (v === 'point' && socle.parameters.value(state, 'format.separateur.decimal') === '.') fail('VALIDATION', 'Le point est déjà le séparateur décimal.', { field: 'value' });
    } },
  { key: 'format.pourcentage.espace', field: 'espaceAvantPourcentage', type: 'boolean', default: true,
    label: 'Espace avant « % »', description: '« 20,5 % » (oui) ou « 20,5% » (non).' },
];

export function registerFormats(parameters) {
  for (const { field, ...def } of FORMAT_PARAMETERS) parameters.register({ ...def, module: 'administration', group: 'Formats des chiffres' });
}

/** Les formats effectifs, et les paramètres qui les portent (pour la page de réglage). */
export function formatsOf(parameters, state) {
  const rows = FORMAT_PARAMETERS.map((d) => ({ field: d.field, p: parameters.effective(state, d.key) }));
  return {
    formats: Object.fromEntries(rows.map(({ field, p }) => [field, p.value])),
    parameters: rows.map(({ field, p }) => ({ key: p.key, field, label: p.label, description: p.description, value: p.value, defaultValue: p.defaultValue, revision: p.revision, origin: p.origin })),
  };
}
