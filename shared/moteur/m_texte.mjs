// RJSF Texte Management — le moteur des phrases à trous (RJS Forecast Texte Management).
// Fonctionnalité transverse du grand noyau, rangée dans la section Réglages : elle ne sert aucun besoin métier, elle
// sert la capacité du socle à écrire ses écrans. Ce fichier est PUR (aucun import) : le serveur l'emploie tel quel et le
// site l'importe aussi (web/src/app/core/rjsf-texte), pour que les deux écrivent exactement la même phrase.
//
// Une phrase du catalogue (textes-du-site.json) peut porter trois sortes de trous :
//   {montant}                       une VALEUR donnée par le code (montant déjà formaté, date, nom…)
//   {terme:TS_Poste}                un TERME STANDARD du dictionnaire du socle (Réglages › Vocabulaire), par sa CLÉ
//                                   GÉNÉRIQUE : préfixe TS_ (terme standard) + le mot d'origine sans accent ni espace.
//                                   La clé est figée ; sa VALEUR (le mot affiché) se règle. En minuscule ;
//                                   {Terme:TS_Poste} l'écrit avec une majuscule initiale ;
//   {terme:TS_Poste|forme}          forme : singulier, pluriel, le, les, un, des, de, du, au, ou #valeur (accord au nombre)
// Un mot écrit en clair dans une phrase est de la LANGUE COURANTE : le moteur ne le touche jamais, même s'il s'écrit
// comme un terme standard. Seul un trou {terme:TS_…} suit le dictionnaire.
//   {accord:nombre|singulier|pluriel}  l'accord au nombre : « 1 plafond dépassé », « 3 plafonds dépassés »
// Les trous branchés sur les autres réglages (le moteur reste pur : le site et le serveur lui passent leurs « outils »,
// lus dans les réglages en vigueur) :
//   {montant|montant}               une valeur BRUTE mise en forme selon Réglages › Formats et listes : montant (centimes),
//                                   montant-carte (centimes, euro arrondi), euros, pourcentage, nombre, date, heure
//   {nom:champ.paidCents}           le NOM réglé d'un champ, d'un calcul ou d'une saisie (Réglages › Calculs) ;
//                                   en minuscule (un sigle garde ses majuscules), {Nom:…} avec une majuscule initiale. Clés : <métrique>, <calcul>, champ.<champ>, saisie.<champ>
//   {liste:cadences|cadence}        le LIBELLÉ réglé de la valeur `cadence` dans une liste système (Formats et listes)
// La casse se lit dans le trou : {terme:…} en minuscule (un sigle garde ses majuscules), {Terme:…} avec une majuscule
// initiale, article compris (« L’échéance »). Les articles suivent le genre du terme
// (« le poste », « la période », « l’échéance »). Un trou dont la valeur n'est pas donnée reste écrit tel quel : l'erreur
// se voit ; une valeur vide (null) ne s'écrit pas ; un accord sur un nombre illisible prend le pluriel.

/** Formes qu'un trou de terme peut demander. */
export const FORMES_DE_TERME = Object.freeze(['singulier', 'pluriel', 'le', 'les', 'un', 'des', 'de', 'du', 'au']);

/** Réglages du moteur d'origine (Réglages › RJSF Texte Management). */
export const REGLAGES_DU_MOTEUR_ORIGINE = Object.freeze({ accordZero: 'singulier' });

/** Formats qu'un trou de valeur peut demander (Réglages › Formats et listes). */
export const FORMATS_DE_VALEUR = Object.freeze(['montant', 'montant-carte', 'euros', 'pourcentage', 'nombre', 'date', 'heure']);

const TROU = new RegExp(String.raw`\{(?:`
  + String.raw`(?<terme>[Tt]erme):(?<cle>[A-Za-z][A-Za-z0-9_-]*)(?:\|(?<forme>[#A-Za-z]+))?`
  + String.raw`|accord:(?<nombre>[A-Za-z]+)\|(?<sing>[^|{}]*)\|(?<plur>[^|{}]*)`
  + String.raw`|(?<nomDe>[Nn]om):(?<nom>[A-Za-z][A-Za-z0-9_.-]*)`
  + String.raw`|liste:(?<liste>[A-Za-z][A-Za-z0-9_.-]*)\|(?<valeurDeListe>[A-Za-z]+)`
  + String.raw`|(?<valeur>[A-Za-z]+)(?:\|(?<format>[a-z][a-z-]*))?`
  + String.raw`)\}`, 'g');
const VOYELLE = /^[aeiouyhàâäéèêëîïôöùûüœæ]/i;
const PREPOSITION = /^(de|du|des|d’|d'|à|au|aux|en|sur|pour)$/i;
const APOSTROPHE = '’';

/** Le texte en minuscule initiale, sauf un sigle (deux majuscules de suite). */
const minuscule = (t) => (/^\p{Lu}\p{Lu}/u.test(t) ? t : t.charAt(0).toLocaleLowerCase('fr') + t.slice(1));
const majuscule = (t) => t.charAt(0).toLocaleUpperCase('fr') + t.slice(1);

/** Pluriel d'un mot seul (règle générale du français ; une exception se règle par le champ `pluriel` du terme). */
function pluralMot(m) {
  if (/[sxz]$/i.test(m)) return m;
  if (/(au|eau|eu)$/i.test(m)) return m + 'x';
  return m + 's';
}

/** Pluriel d'un terme : chaque mot jusqu'à la première préposition (« projet de vie » → « projets de vie »). */
export function plurielDe(terme) {
  if (terme.pluriel) return terme.pluriel;
  const mots = terme.mot.split(' ');
  let fini = false;
  return mots.map((m) => {
    if (fini || PREPOSITION.test(m) || /^d[’']/i.test(m)) { fini = true; return m; }
    return pluralMot(m);
  }).join(' ');
}

/** Nombre lu dans une valeur (nombre, ou texte « 1 234,5 »). NaN si illisible. */
export function nombreDe(v) {
  if (typeof v === 'number') return v;
  const t = String(v ?? '').replace(/[\s  ]/g, '').replace(/[^\d,.-]/g, '').replace(',', '.');
  return t === '' ? NaN : Number(t);
}

/** Le nombre demande-t-il le singulier ? En français : 0 et 1 (le zéro se règle). */
export function auSingulier(n, reglages = REGLAGES_DU_MOTEUR_ORIGINE) {
  const a = Math.abs(n);
  if (a === 0) return reglages.accordZero !== 'pluriel';
  return a < 2;
}

/** Écrit un terme du dictionnaire sous la forme demandée, en minuscule (la majuscule se demande par {Terme:…}). */
export function ecrireTerme(terme, forme = 'singulier', valeurs = {}, reglages = REGLAGES_DU_MOTEUR_ORIGINE) {
  const f = terme.genre === 'f';
  const sing = minuscule(terme.mot);
  const plur = minuscule(plurielDe(terme));
  const elide = VOYELLE.test(sing);
  if (forme.startsWith('#')) {
    const n = nombreDe(valeurs[forme.slice(1)]);
    return !Number.isNaN(n) && auSingulier(n, reglages) ? sing : plur;
  }
  switch (forme) {
    case 'pluriel': return plur;
    case 'le': return elide ? `l${APOSTROPHE}${sing}` : `${f ? 'la' : 'le'} ${sing}`;
    case 'les': return `les ${plur}`;
    case 'un': return `${f ? 'une' : 'un'} ${sing}`;
    case 'des': return `des ${plur}`;
    case 'de': return elide ? `d${APOSTROPHE}${sing}` : `de ${sing}`;
    case 'du': return elide ? `de l${APOSTROPHE}${sing}` : `${f ? 'de la' : 'du'} ${sing}`;
    case 'au': return elide ? `à l${APOSTROPHE}${sing}` : `${f ? 'à la' : 'au'} ${sing}`;
    default: return sing;
  }
}

/**
 * Compose une phrase à trous.
 * @param texte     la phrase (du catalogue, en vigueur)
 * @param valeurs   les valeurs données par le code, par nom
 * @param termes    le dictionnaire : clé → { mot, pluriel?, genre? }
 * @param reglages  les réglages du moteur ({ accordZero })
 * @param outils    les réglages des autres pages, lus par le site ou le serveur : `formater(format, valeur)` (Formats),
 *                  `nom(cle)` (Calculs : noms réglés), `liste(cle, valeur)` (Listes : libellés réglés). Un outil absent
 *                  ou sans réponse : la valeur telle quelle, le trou de nom ou de liste reste écrit (l'erreur se voit).
 */
export function composer(texte, valeurs = {}, termes = {}, reglages = REGLAGES_DU_MOTEUR_ORIGINE, outils = {}) {
  let out = '';
  let dernier = 0;
  for (const m of String(texte).matchAll(TROU)) {
    out += texte.slice(dernier, m.index);
    dernier = m.index + m[0].length;
    const g = m.groups;
    if (g.valeur) {
      // Valeur absente : le trou reste écrit (l'erreur se voit) ; valeur vide (null, undefined) : rien, comme {{ }} d'Angular.
      if (!Object.hasOwn(valeurs, g.valeur)) { out += m[0]; continue; }
      const v = valeurs[g.valeur];
      if (v === null || v === undefined) continue;
      const mise = g.format && FORMATS_DE_VALEUR.includes(g.format) && outils.formater ? outils.formater(g.format, v) : undefined;
      out += mise ?? String(v);
    } else if (g.nombre) {
      const n = nombreDe(valeurs[g.nombre]);
      // Nombre illisible (valeur pas encore chargée) : le pluriel, la forme générale.
      out += !Number.isNaN(n) && auSingulier(n, reglages) ? g.sing : g.plur;
    } else if (g.terme) {
      const t = termes[g.cle];
      if (!t) { out += m[0]; continue; }
      const ecrit = ecrireTerme(t, g.forme ?? 'singulier', valeurs, reglages);
      out += g.terme === 'Terme' ? majuscule(ecrit) : ecrit;
    } else if (g.nomDe) {
      const n = outils.nom?.(g.nom);
      out += n ? (g.nomDe === 'Nom' ? majuscule(n) : minuscule(n)) : m[0];
    } else if (g.liste) {
      if (!Object.hasOwn(valeurs, g.valeurDeListe)) { out += m[0]; continue; }
      const v = valeurs[g.valeurDeListe];
      if (v === null || v === undefined) continue;
      out += outils.liste?.(g.liste, String(v)) ?? String(v);
    }
  }
  return out + texte.slice(dernier);
}

/**
 * Les trous d'une phrase : valeurs demandées au code, termes du dictionnaire, accords, formes inconnues, et les trous
 * branchés sur les autres réglages (formats demandés par valeur, noms de Calculs, listes).
 */
export function trousDe(texte) {
  const valeurs = new Set();
  const termes = new Set();
  const formesInconnues = [];
  const formats = new Map();
  const formatsInconnus = [];
  const noms = new Set();
  const listes = new Map();
  let accords = 0;
  for (const m of String(texte).matchAll(TROU)) {
    const g = m.groups;
    if (g.valeur) {
      valeurs.add(g.valeur);
      if (g.format) {
        if (FORMATS_DE_VALEUR.includes(g.format)) formats.set(g.valeur, g.format);
        else formatsInconnus.push(g.format);
      }
    } else if (g.nombre) { valeurs.add(g.nombre); accords += 1; }
    else if (g.terme) {
      termes.add(g.cle);
      if (g.forme?.startsWith('#')) valeurs.add(g.forme.slice(1));
      else if (g.forme && !FORMES_DE_TERME.includes(g.forme)) formesInconnues.push(g.forme);
    } else if (g.nomDe) noms.add(g.nom);
    else if (g.liste) { valeurs.add(g.valeurDeListe); listes.set(g.valeurDeListe, g.liste); }
  }
  return { valeurs, termes, accords, formesInconnues, formats, formatsInconnus, noms, listes };
}

/** Clé stable d'un mot du dictionnaire, tirée de son nom (« Jour d’ancrage » → « jour-d-ancrage »). */
export const cleDeMot = (mot) => String(mot).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'mot';

/** Préfixe des clés génériques des termes standard. */
export const PREFIXE_TERME_STANDARD = 'TS_';

/** Forme d'une clé générique : TS_ puis des lettres et chiffres sans accent (« TS_Cycle », « TS_JourDAncrage »). */
export const CLE_GENERIQUE = /^TS_[A-Z][A-Za-z0-9]{0,58}$/;

/** Clé générique d'un mot, tirée de son nom au départ (« Jour d’ancrage » → « TS_JourDAncrage »). */
export function cleGenerique(mot) {
  const parties = String(mot).normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  return PREFIXE_TERME_STANDARD + (parties.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('') || 'Mot');
}

/** La clé en vigueur d'une clé lue, en suivant les clés renommées (ancienne → nouvelle, version après version). */
export function cleEnVigueur(cle, renommees = {}) {
  let c = cle;
  for (let i = 0; i < 20 && Object.hasOwn(renommees, c); i += 1) c = renommees[c];
  return c;
}

/** Une phrase dont les trous de terme portent les clés en vigueur (un texte réglé avant un renommage de clé). */
export function migrerTrous(texte, renommees = {}) {
  return String(texte).replace(/\{([Tt]erme):([A-Za-z][A-Za-z0-9_-]*)/g, (brut, t, cle) => {
    const c = cleEnVigueur(cle, renommees);
    return c === cle ? brut : `{${t}:${c}`;
  });
}

