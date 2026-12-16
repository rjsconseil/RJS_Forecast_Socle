// Seuils et règles de décision pour tout le site (Réglages › Paramètres du site › Seuils et règles) : des paramètres
// globaux du grand noyau, lus par le serveur (niveaux des plafonds, météo, horizons) et par le site au démarrage
// (couleur des jauges). Un seul jeu de niveaux colore toutes les jauges : plafonds, clôture, postes.
// Les valeurs d'origine sont celles que le code utilisait jusque-là (plafonds 50 / 75 / 90 %, orage à 2 alertes,
// prévisions à 30 jours, objectifs à 365 jours, retard à 25 points, épargne atteinte à 100 %).
import { fail } from './errors.mjs';
import { currentRuntime } from './runtime-context.mjs';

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

/** Bornes d'une saisie en % ou en années : `{ min, max }` entiers dans [limiteMin, limiteMax], min < max. */
export const validateBornes = (label, limiteMin, limiteMax) => (v) => {
  const ok = v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 2
    && ['min', 'max'].every((k) => Number.isInteger(v[k]) && v[k] >= limiteMin && v[k] <= limiteMax);
  if (!ok) fail('VALIDATION', `${label} : un minimum et un maximum entiers entre ${limiteMin} et ${limiteMax}.`, { field: 'value' });
  if (!(v.min < v.max)) fail('VALIDATION', `${label} : le minimum doit être inférieur au maximum.`, { field: 'value' });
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
  { key: 'seuil.parcours.clotureProche', field: 'clotureProche', type: 'integer', min: 0, max: 15, default: 3, unit: 'jours',
    label: 'Parcours : clôture proche',
    description: 'Nombre de jours avant la fin du cycle à partir duquel l’étape « Clôturer le cycle » du parcours passe « à surveiller » (0 : seulement le dernier jour).' },
  { key: 'seuil.epargne.atteinte', field: 'epargneAtteinte', type: 'integer', min: 50, max: 150, default: 100, unit: '%',
    label: 'Épargne visée atteinte',
    description: 'Part de l’épargne visée à partir de laquelle un cycle est jugé réussi (jauge d’épargne des bilans).' },
  // Bornes de saisie et horizons : les limites que les formulaires et le serveur appliquent aux hypothèses.
  { key: 'borne.rendement', field: 'borneRendement', type: 'object', default: { min: -50, max: 50 }, validate: validateBornes('Rendement annuel', -100, 100), unit: '%', group: 'Bornes de saisie',
    label: 'Rendement annuel : valeurs admises',
    description: 'Plus petit et plus grand rendement annuel (en %) qu’on peut saisir dans les hypothèses du patrimoine et des perspectives.' },
  { key: 'borne.inflation', field: 'borneInflation', type: 'object', default: { min: -20, max: 50 }, validate: validateBornes('Inflation annuelle', -100, 100), unit: '%', group: 'Bornes de saisie',
    label: 'Inflation annuelle : valeurs admises',
    description: 'Plus petite et plus grande inflation annuelle (en %) qu’on peut saisir dans les hypothèses du patrimoine et des perspectives.' },
  { key: 'borne.horizon', field: 'borneHorizon', type: 'object', default: { min: 1, max: 80 }, validate: validateBornes('Horizon de projection', 1, 200), unit: 'ans', group: 'Bornes de saisie',
    label: 'Horizon de projection : valeurs admises',
    description: 'Plus court et plus long horizon (en années) qu’on peut choisir pour projeter le patrimoine.' },
  { key: 'defaut.projection.horizon', field: 'defautHorizon', type: 'integer', min: 1, max: 200, default: 20, unit: 'ans', group: 'Bornes de saisie',
    label: 'Horizon de projection par défaut',
    description: 'Horizon (en années) proposé tant que la personne n’a pas choisi le sien dans ses hypothèses du patrimoine.' },
  { key: 'defaut.projection.inflation', field: 'defautInflation', type: 'number', min: -100, max: 100, default: 2, unit: '%', group: 'Bornes de saisie',
    label: 'Inflation par défaut',
    description: 'Inflation annuelle (en %) proposée tant que la personne n’a pas saisi la sienne dans ses hypothèses du patrimoine.' },
  { key: 'seuil.report.cycles', field: 'reportCycles', type: 'integer', min: 1, max: 120, default: 24, unit: 'cycles', group: 'Bornes de saisie',
    label: 'Report d’un point de clôture',
    description: 'Nombre de cycles à venir vers lesquels un point de clôture peut être reporté (24 : deux ans de cycles mensuels).' },
  { key: 'seuil.horizon.engage', field: 'horizonEngage', type: 'integer', min: 30, max: 1825, default: 365, unit: 'jours', group: 'Bornes de saisie',
    label: 'Engagé d’une récurrence sans fin',
    description: 'Nombre de jours d’occurrences à venir comptés comme engagés pour une récurrence sans date de fin (charges d’un projet).' },
  { key: 'seuil.calendrier.fenetre', field: 'fenetreCalendrier', type: 'integer', min: 31, max: 1000, default: 400, unit: 'jours', group: 'Bornes de saisie',
    label: 'Fenêtre du calendrier',
    description: 'Nombre de jours au plus qu’un calendrier lit en une fois (vue année comprise).' },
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

/**
 * Limites de structure : bornes gardées dans le code (décision du 4 décembre 2026), parce qu'elles tiennent à la forme
 * des données et non à un choix de gestion. Elles ne se règlent pas ; Réglages les montre en lecture seule.
 */
export const LIMITES_DE_STRUCTURE = Object.freeze([
  Object.freeze({ cle: 'cycle.jourDAncrage', label: 'Jour d’ancrage d’un cycle', min: 1, max: 28, unit: 'jour du mois',
    raison: 'Un jour qui existe dans tous les mois, février compris : chaque cycle commence à la même date.' }),
  Object.freeze({ cle: 'objectif.periodesSurplus', label: 'Périodes d’un objectif de surplus', min: 1, max: 600, unit: 'périodes',
    raison: 'Cinquante ans de cycles mensuels au plus : au-delà, un objectif ne se suit plus période par période.' }),
]);

/** Une limite de structure, d'après sa clé. */
export function limiteDeStructure(cle) {
  const l = LIMITES_DE_STRUCTURE.find((x) => x.cle === cle);
  if (!l) throw new Error(`Limite de structure inconnue : ${cle}`);
  return l;
}

export function registerSeuils(parameters) {
  for (const { field, ...def } of SEUIL_PARAMETERS) parameters.register({ group: 'Seuils et règles', ...def, module: 'administration' });
  reinitialiserSeuils();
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
    limites: LIMITES_DE_STRUCTURE,
  };
}

// ---------- table vivante (code sans accès aux paramètres, scopée à l'instance socle active) ----------

const FALLBACK_EN_VIGUEUR = new Map();
let fallbackSignature = null;
const activeSeuils = () => currentRuntime()?.seuils ?? FALLBACK_EN_VIGUEUR;

/** La valeur en vigueur d'un seuil, pour le code qui n'a pas les paramètres sous la main (alignée à chaque lecture). */
export function seuilEnVigueur(field) {
  const map = activeSeuils();
  if (map.has(field)) return map.get(field);
  const def = SEUIL_PARAMETERS.find((d) => d.field === field);
  if (!def) throw new Error(`Seuil inconnu : ${field}`);
  return def.default;
}

/** Aligne la table vivante sur les réglages de l'état lu (une comparaison de révisions tant que rien ne change). */
export function synchroniserSeuils(parameters, state) {
  const defs = SEUIL_PARAMETERS.filter((d) => parameters.defs.has(d.key));
  const s = defs.map((d) => `${d.key}:${state.parameters?.[d.key]?.revision ?? 0}`).join('|');
  const rt = currentRuntime();
  if (rt) {
    if (s === rt.seuilsSig) return;
    rt.seuilsSig = s;
    for (const d of defs) rt.seuils.set(d.field, parameters.value(state, d.key));
    return;
  }
  if (s === fallbackSignature) return;
  fallbackSignature = s;
  for (const d of defs) FALLBACK_EN_VIGUEUR.set(d.field, parameters.value(state, d.key));
}

/** Remet les valeurs d'origine (nouveau socle, tests). */
export function reinitialiserSeuils() {
  const rt = currentRuntime();
  if (rt) {
    rt.seuilsSig = null;
    rt.seuils.clear();
    return;
  }
  fallbackSignature = null;
  FALLBACK_EN_VIGUEUR.clear();
}

/** Contrôle une saisie en % (ou en années) contre ses bornes réglées : `{ min, max }`. */
export function dansLesBornes(field, champ, n) {
  const { min, max } = seuilEnVigueur(field);
  if (n < min || n > max) fail('VALIDATION', `Le champ ${champ} doit être entre ${min} et ${max}.`, { field: champ, min, max });
  return n;
}

/** Niveaux des jauges en vigueur (plafonds, postes, clôture) : `{ mid, high, near }` en %. */
export const jaugesOf = (socle, state) => seuilOf(socle.parameters, state, 'jauges');
