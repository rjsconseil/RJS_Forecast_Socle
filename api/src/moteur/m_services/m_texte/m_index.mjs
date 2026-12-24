// RJSF Texte Management (RJS Forecast Texte Management) — la porte d'entrée unique de la gestion du texte côté serveur.
// Méta-fonctionnalité TRANSVERSE du grand noyau, rangée dans la section Réglages (page Réglages › RJSF Texte Management) :
// elle ne sert aucun besoin métier, elle sert la capacité du socle à écrire ses écrans à partir des données de réglage
// (textes de l'interface, dictionnaire du socle). Notice pour qui code : docs/socle/rjsf-texte-management.md.
//
//   phrase(cle, valeurs)          une phrase du catalogue, composée (valeurs, termes du dictionnaire, accords)
//   terme(cle, forme, valeurs)    un terme du dictionnaire du socle sous une forme (le, un, pluriel, #nombre…)
//   accord(nombre, sing, plur)    le singulier ou le pluriel selon le nombre (règle du zéro réglable)
//   situation(cle, contexte)      la phrase du premier cas d'une situation déclarée qui s'applique (situations.mjs)
import { readFileSync } from 'node:fs';
import { m_cacheParametre } from '../../m_contexte.mjs';
import { fail } from '../../m_erreurs.mjs';
import { CLES_RENOMMEES, MOTS_PARAMETER, MOTS_ORIGINE, declarerTermesEmployes, motsComplets } from '../../m_reglages/m_vocabulaire.mjs';
import { auSingulier, cleEnVigueur, composer, ecrireTerme, nombreDe, REGLAGES_DU_MOTEUR_ORIGINE, trousDe } from '../../../../../shared/moteur/m_texte.mjs';
import { appliquerDictionnaire, appliquerNoms, dictionnaireDeLInterface, dictionnaireEnVigueur, OUTILS, parametreDuNomDe, reglagesEnVigueur, synchroniserTextes, TEXTES_DE_TOUT_LE_SITE, TEXTES_ORIGINE, TEXTES_PARAMETER, texteDuSite } from './m_catalogue.mjs';
import { situationsDeclarees } from './m_situations.mjs';

export * from './m_catalogue.mjs';
export { contenuDuSite, INTERFACES_A_PAQUET, paquetDeTextes } from './m_paquets.mjs';
export { composer, ecrireTerme, trousDe, FORMATS_DE_VALEUR, plurielDe, cleDeMot, cleGenerique, cleEnVigueur, migrerTrous, CLE_GENERIQUE, PREFIXE_TERME_STANDARD, FORMES_DE_TERME, REGLAGES_DU_MOTEUR_ORIGINE } from '../../../../../shared/moteur/m_texte.mjs';
export { SITUATIONS, situationsDeclarees, TONS } from './m_situations.mjs';
export { CONTENU_STANDARD, INTERFACES_SPECIFIQUES, FORKS, estInterfaceSpecifique, dansLInterface, interfaceCourante, parametreDesTextes, parametreDesMots } from './m_contenus.mjs';

/** Paramètres de RJSF Texte Management (Réglages › RJSF Texte Management). */
export const ACCORD_ZERO_PARAMETER = 'rjsf.texte.accordZero';
const ACCORDS_ZERO = [
  { value: 'singulier', label: 'Singulier : « 0 poste », « 0 plafond dépassé »' },
  { value: 'pluriel', label: 'Pluriel : « 0 postes », « 0 plafonds dépassés »' },
];

/** Le dictionnaire du socle tiré d'une liste de mots : clé stable → { mot, pluriel, genre }. */
export function dictionnaireDe(mots) {
  return Object.fromEntries(motsComplets(mots).map((m) => [m.cle, { mot: m.mot, genre: m.genre, ...(m.pluriel ? { pluriel: m.pluriel } : {}) }]));
}

/** Le dictionnaire d'origine (avant toute lecture de l'état). */
export const DICTIONNAIRE_ORIGINE = dictionnaireDe(MOTS_ORIGINE);

/** Clés des termes que les phrases d'origine du catalogue emploient (ces mots du dictionnaire ne peuvent pas être retirés). */
export const TERMES_EMPLOYES = new Set(TEXTES_DE_TOUT_LE_SITE.flatMap((t) => [...trousDe(t.texte).termes]));

appliquerDictionnaire(DICTIONNAIRE_ORIGINE);
declarerTermesEmployes(() => TERMES_EMPLOYES);

export function registerRjsfTexte(parameters) {
  parameters.register({ key: ACCORD_ZERO_PARAMETER, type: 'text', default: REGLAGES_DU_MOTEUR_ORIGINE.accordZero,
    module: 'administration', group: 'RJSF Texte Management', label: 'Accord du zéro',
    description: 'Comment les phrases à trous accordent un nombre nul : au singulier (« 0 poste », l’usage en français) ou au pluriel.',
    choices: ACCORDS_ZERO.map((c) => c.value), choiceLabels: Object.fromEntries(ACCORDS_ZERO.map((c) => [c.value, c.label])),
    validate: (v) => { if (!ACCORDS_ZERO.some((c) => c.value === v)) fail('VALIDATION', 'Accord du zéro : singulier ou pluriel.', { field: 'value' }); } });
}

const m_cacheRjsf = m_cacheParametre('m_rjsf_texte_dict');

/** Aligne le dictionnaire et les réglages en vigueur sur l'état lu (une comparaison de révisions tant que rien ne change). */
export function synchroniserRjsfTexte(parameters, state) {
  synchroniserTextes(parameters, state);
  // Noms réglés des champs, calculs et saisies ({nom:…}) : ne capture que `state.parameters` (jamais la partition
  // utilisateur complète) pour ne pas retenir de données métier hors du cache LRU (REV-09).
  const paramsOnly = { parameters: state.parameters };
  appliquerNoms((cle) => {
    const p = parametreDuNomDe(cle);
    return p && parameters.defs.has(p) ? parameters.value(paramsOnly, p) : undefined;
  });
  if (!parameters.defs.has(MOTS_PARAMETER) || !parameters.defs.has(ACCORD_ZERO_PARAMETER)) return;
  const sig = `${state.parameters?.[MOTS_PARAMETER]?.revision ?? 0}:${state.parameters?.[ACCORD_ZERO_PARAMETER]?.revision ?? 0}`;
  m_cacheRjsf.synchroniser(sig, () => {
    appliquerDictionnaire(dictionnaireDe(parameters.value(state, MOTS_PARAMETER)), { accordZero: parameters.value(state, ACCORD_ZERO_PARAMETER) });
  });
}

export function reinitialiserRjsfTexte() {
  m_cacheRjsf.reinitialiser();
  appliquerDictionnaire(DICTIONNAIRE_ORIGINE);
  appliquerNoms(null);
}

/** Une phrase du catalogue, composée (alias parlant de texteDuSite). */
export const phrase = (cle, valeurs = {}) => texteDuSite(cle, valeurs);

/** Un terme standard du dictionnaire du socle, par sa clé générique (TS_…), sous une forme (« le », « un », « pluriel », « #nombre »…). Clé inconnue : erreur. */
export function terme(cle, forme = 'singulier', valeurs = {}) {
  const t = dictionnaireDeLInterface()[cleEnVigueur(cle, CLES_RENOMMEES)];
  if (!t) throw new Error(`Terme du dictionnaire inconnu : ${cle}`);
  return ecrireTerme(t, forme, valeurs, reglagesEnVigueur());
}

/** Le singulier ou le pluriel selon le nombre. */
export const accord = (nombre, singulier, pluriel) => (auSingulier(nombreDe(nombre), reglagesEnVigueur()) ? singulier : pluriel);

/** Compose un texte libre avec le dictionnaire et les réglages en vigueur (essai de la page de réglage). */
export const composerEnVigueur = (texte, valeurs = {}) => composer(texte, valeurs, dictionnaireDeLInterface(), reglagesEnVigueur(), OUTILS);

/**
 * Les ambiguïtés relevées quand les mots du dictionnaire ont été écrits en trous (npm run rjsf:termes) : montrées dans
 * Réglages › RJSF Texte Management › Débug. raison : « sens » (mot à plusieurs sens), « genre » (un mot écrit à côté
 * du terme ne suit pas son genre), « affichage » (le texte ne s'écrit plus exactement comme avant).
 */
const CLES_D_ORIGINE = new Set(TEXTES_ORIGINE.map((t) => t.cle));
export const AMBIGUITES = Object.freeze(JSON.parse(readFileSync(new URL('../../../produit/textes/contenus/standard/ambiguites.json', import.meta.url), 'utf8')).ambiguites
  .filter((a) => CLES_D_ORIGINE.has(a.cle)));

const MOTEURS = new Map();

/**
 * Déclare une situation au moteur : ses cas, dans l'ordre (le premier qui s'applique l'emporte). Chaque cas :
 * `{ cle, si(contexte) → booléen, texte: 'clé du catalogue', ton?, valeurs?(contexte) → valeurs de la phrase }`.
 * Un dernier cas `si: () => true` sert de cas par défaut. Les phrases se déclarent dans textes-du-site.json.
 */
export function declarerSituation(cle, cas) {
  if (!Array.isArray(cas) || !cas.length || cas.some((c) => typeof c.si !== 'function' || !TEXTES_ORIGINE.some((t) => t.cle === c.texte))) {
    throw new Error(`Situation « ${cle} » : chaque cas a une condition si() et une phrase du catalogue.`);
  }
  MOTEURS.set(cle, cas);
}

/**
 * La phrase d'une situation déclarée : le premier cas dont la condition s'applique au contexte, composé avec les valeurs
 * que le cas tire du contexte (ou le contexte lui-même). `null` si aucun cas ne s'applique.
 */
export function situation(cle, contexte = {}) {
  const cas = MOTEURS.get(cle);
  if (!cas) throw new Error(`Situation inconnue du moteur : ${cle}`);
  for (const c of cas) {
    if (c.si(contexte)) return { cas: c.cle ?? c.texte, ton: c.ton ?? null, texte: texteDuSite(c.texte, c.valeurs ? c.valeurs(contexte) : contexte) };
  }
  return null;
}

/** Ce que la page Réglages › RJSF Texte Management affiche, d'après l'état lu. */
export function rjsfTexteOf(parameters, state) {
  synchroniserRjsfTexte(parameters, state);
  const p = parameters.effective(state, ACCORD_ZERO_PARAMETER);
  const dict = dictionnaireEnVigueur();
  const textes = parameters.value(state, TEXTES_PARAMETER);
  const emplois = {};
  let aTrous = 0;
  let accords = 0;
  for (const t of textes) {
    const tr = trousDe(t.texte);
    if (tr.valeurs.size || tr.termes.size || tr.accords) aTrous += 1;
    accords += tr.accords;
    for (const c of tr.termes) emplois[c] = (emplois[c] ?? 0) + 1;
  }
  return {
    termes: Object.entries(dict).map(([cle, t]) => ({ cle, ...t, formes: { le: ecrireTerme(t, 'le'), un: ecrireTerme(t, 'un'), pluriel: ecrireTerme(t, 'pluriel') }, emplois: emplois[cle] ?? 0 })),
    situations: situationsDeclarees((cle) => texteDuSite(cle)),
    chiffres: { textes: textes.length, aTrous, accords, termesEmployes: Object.keys(emplois).length },
    debug: AMBIGUITES,
    reglages: [{ key: p.key, label: p.label, description: p.description, value: p.value, defaultValue: p.defaultValue, revision: p.revision, origin: p.origin, choices: p.choices, choiceLabels: p.choiceLabels }],
  };
}
