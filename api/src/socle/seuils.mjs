// Seuils et règles de décision pour tout le site (Réglages › Paramètres du site › Seuils et règles) : des paramètres
// globaux du grand noyau, lus par le serveur (niveaux des plafonds, météo, horizons) et par le site au démarrage
// (couleur des jauges). Un seul jeu de niveaux colore toutes les jauges : plafonds, clôture, postes.
// Les valeurs d'origine sont celles que le code utilisait jusque-là (plafonds 50 / 75 / 90 %, orage à 2 alertes,
// prévisions à 30 jours, objectifs à 365 jours, retard à 25 points, épargne atteinte à 100 %).
import { fail } from './errors.mjs';

export const JAUGES_PARAMETER = 'seuil.jauges';

/** Les trois seuils (en % du plafond ou de l'objectif) qui séparent les niveaux d'une jauge, croissants. */
export function validateJauges(v) {
  const ok = v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 3
    && ['mid', 'high', 'near'].every((k) => Number.isInteger(v[k]) && v[k] >= 1 && v[k] <= 100);
  if (!ok) fail('VALIDATION', 'Niveaux des jauges : trois pourcentages entiers entre 1 et 100.', { field: 'value' });
  if (!(v.mid < v.high && v.high < v.near)) fail('VALIDATION', 'Niveaux des jauges : chaque seuil doit dépasser le précédent.', { field: 'value' });
}

export const COULEURS_PARAMETER = 'couleur.signaux';

/**
 * Palettes de couleurs réglables pour tout le site : pour chaque couleur, « #rrggbb » ou vide (couleur d'origine du
 * thème, claire ou sombre). Le site les pose sur ses jetons de style (core/seuils.ts) ; le contrôle des couleurs
 * (`npm run controle:couleurs`) empêche les couleurs écrites en dur hors des jetons.
 */
export const PALETTES = {
  signaux: { label: 'Couleurs des signaux', noms: 'succès, attention et danger', champs: ['succes', 'attention', 'danger'] },
  jauges: { label: 'Couleurs des niveaux des jauges', noms: 'bas, moyen, haut, proche et dépassé', champs: ['bas', 'moyen', 'haut', 'proche', 'depasse'] },
  sections: { label: 'Couleurs des sections', noms: 'Mon quotidien, Mes projets, Mon budget, Patrimoine et Cycles', champs: ['quotidien', 'projets', 'budget', 'patrimoine', 'cycles'] },
  calendrier: { label: 'Couleurs du calendrier', noms: 'positif, négatif et neutre', champs: ['positif', 'negatif', 'neutre'] },
};
const vide = (palette) => Object.fromEntries(PALETTES[palette].champs.map((c) => [c, '']));

/** Valide une palette : chacune de ses couleurs, « #rrggbb » ou rien. */
export const validatePalette = (palette) => (v) => {
  const { label, noms, champs } = PALETTES[palette];
  const ok = v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === champs.length
    && champs.every((k) => v[k] === '' || (typeof v[k] === 'string' && /^#[0-9a-f]{6}$/i.test(v[k])));
  if (!ok) fail('VALIDATION', `${label} : pour ${noms}, une couleur « #rrggbb » ou rien (couleur d’origine).`, { field: 'value' });
};
export const validateCouleurs = validatePalette('signaux');

/**
 * Palette du site : les couleurs que les écrans lisent par leurs jetons `--palette-…` (web/src/styles/fondations/_palette.scss).
 * Réglage : pour chaque jeton changé, « #rrggbb » (ou « #rrggbbaa » pour garder une opacité) ; un jeton absent garde sa
 * couleur d'origine.
 */
export const validatePaletteDuSite = (v) => {
  const ok = v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 500
    && Object.entries(v).every(([k, c]) => /^palette-[a-z0-9-]{1,60}$/.test(k) && typeof c === 'string' && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(c));
  if (!ok) fail('VALIDATION', 'Palette du site : pour chaque couleur changée, son jeton (palette-…) et une couleur « #rrggbb » ou « #rrggbbaa ».', { field: 'value' });
};

export const SEUIL_PARAMETERS = [
  { key: JAUGES_PARAMETER, field: 'jauges', type: 'object', default: { mid: 50, high: 75, near: 90 }, validate: validateJauges, unit: '%',
    label: 'Niveaux des jauges',
    description: 'Part consommée (d’un plafond, d’un budget ou d’une enveloppe) à partir de laquelle une jauge change de couleur : vert, puis bleu, jaune et orange. Au-delà de 100 %, la jauge est rouge (dépassement). Le seuil orange fait aussi dire qu’un poste est « proche du plafond ».' },
  { key: 'seuil.meteo.orage', field: 'meteoOrage', type: 'integer', min: 1, max: 10, default: 2, unit: 'signaux',
    label: 'Météo : alertes pour l’orage',
    description: 'Nombre de signaux en alerte à partir duquel la météo passe à l’orage (en dessous, une alerte donne un temps nuageux).' },
  { key: 'seuil.horizon.previsions', field: 'horizonPrevisions', type: 'integer', min: 7, max: 120, default: 30, unit: 'jours',
    label: 'Horizon des prévisions',
    description: 'Nombre de jours que la météo regarde devant elle pour annoncer les échéances et les tâches à venir.' },
  { key: 'seuil.horizon.objectifs', field: 'horizonObjectifs', type: 'integer', min: 30, max: 1825, default: 365, unit: 'jours',
    label: 'Horizon des objectifs',
    description: 'Nombre de jours pendant lesquels un objectif daté est annoncé dans la météo avant son échéance.' },
  { key: 'seuil.retard.ecart', field: 'retardEcart', type: 'integer', min: 1, max: 100, default: 25, unit: 'points',
    label: 'Retard d’un projet',
    description: 'Écart, en points, entre le temps écoulé et l’avancement au-delà duquel un projet est dit « en retard ».' },
  { key: 'seuil.epargne.atteinte', field: 'epargneAtteinte', type: 'integer', min: 50, max: 150, default: 100, unit: '%',
    label: 'Épargne visée atteinte',
    description: 'Part de l’épargne visée à partir de laquelle un cycle est jugé réussi (jauge d’épargne des bilans).' },
  { key: COULEURS_PARAMETER, field: 'couleurs', type: 'object', default: { succes: '', attention: '', danger: '' }, validate: validateCouleurs, group: 'Couleurs des signaux',
    label: 'Couleurs des signaux',
    description: 'Couleur du texte et des marques de chaque signal dans tout le site : succès (vert), attention (jaune-orangé), danger (rouge). Sans couleur choisie, chaque thème (clair ou sombre) garde la sienne.' },
  { key: 'couleur.jauges', field: 'couleursJauges', type: 'object', default: vide('jauges'), validate: validatePalette('jauges'), group: 'Couleurs',
    label: 'Couleurs des niveaux des jauges',
    description: 'Couleur de chaque niveau d’une jauge (plafonds, clôture, postes) : bas (vert), moyen (bleu), haut (jaune), proche du plafond (orange), dépassé (rouge). Sans couleur choisie, chaque thème garde la sienne.' },
  { key: 'couleur.sections', field: 'couleursSections', type: 'object', default: vide('sections'), validate: validatePalette('sections'), group: 'Couleurs',
    label: 'Couleurs des sections',
    description: 'Teinte de chaque section du site (menu, bandeau, liens, fonds légers) : Mon quotidien, Mes projets, Mon budget, Patrimoine et Cycles. Les nuances (survol, fond, filet) se déduisent de la couleur choisie.' },
  { key: 'couleur.calendrier', field: 'couleursCalendrier', type: 'object', default: vide('calendrier'), validate: validatePalette('calendrier'), group: 'Couleurs',
    label: 'Couleurs du calendrier',
    description: 'Couleurs d’état du calendrier : positif (gain, solde positif), négatif (dépassement, solde négatif) et neutre (jour courant, repères). Elles priment sur le style choisi pour le calendrier.' },
  { key: 'couleur.palette', field: 'couleursPalette', type: 'object', default: {}, validate: validatePaletteDuSite, group: 'Couleurs',
    label: 'Palette du site',
    description: 'Toutes les autres couleurs des écrans (fonds, filets, textes, ombres), rangées par famille : chacune se change ici pour tout le site. Une couleur non changée garde sa valeur d’origine.' },
];

export function registerSeuils(parameters) {
  for (const { field, ...def } of SEUIL_PARAMETERS) parameters.register({ group: 'Seuils et règles', ...def, module: 'administration' });
}

/** Un seuil effectif, d'après son champ (`jauges`, `meteoOrage`…). Avant l'enregistrement, la valeur d'origine. */
export function seuilOf(parameters, state, field) {
  const def = SEUIL_PARAMETERS.find((d) => d.field === field);
  if (!def) throw new Error(`Seuil inconnu : ${field}`);
  return parameters.defs.has(def.key) ? parameters.value(state, def.key) : def.default;
}

/** Les seuils effectifs, et les paramètres qui les portent (pour la page de réglage). */
export function seuilsOf(parameters, state) {
  const rows = SEUIL_PARAMETERS.map((d) => ({ field: d.field, p: parameters.effective(state, d.key) }));
  return {
    seuils: Object.fromEntries(rows.map(({ field, p }) => [field, p.value])),
    parameters: rows.map(({ field, p }) => ({ key: p.key, field, label: p.label, description: p.description, unit: p.unit ?? null, value: p.value, defaultValue: p.defaultValue, revision: p.revision, origin: p.origin })),
  };
}

/** Niveaux des jauges en vigueur (plafonds, postes, clôture) : `{ mid, high, near }` en %. */
export const jaugesOf = (socle, state) => seuilOf(socle.parameters, state, 'jauges');
