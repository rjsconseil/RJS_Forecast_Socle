#!/usr/bin/env node
// RJSF Texte Management — les termes standard dans le catalogue : le texte se gère selon sa SOURCE.
//
// Un mot standard voulu comme tel s'écrit par sa clé générique ({terme:TS_Poste}) et suit le dictionnaire. Un mot écrit en
// clair est de la LANGUE COURANTE : il n'est jamais remplacé, même s'il s'écrit comme un terme standard. Qui écrit un texte
// (Roosevelt, ou Claude qui code) choisit : terme standard quand le mot a le sens que RJS_Forecast lui donne, langue
// courante sinon (« à part », « le poste de travail »…). Ce script n'impose rien : il aide à choisir.
//
//   npm run rjsf:termes                          liste les textes qui écrivent en clair un mot du dictionnaire (à relire)
//   npm run rjsf:termes -- --convertir=a.b,c.d   met en trous les mots standard de ces textes (article compris :
//                                                « le poste » → {terme:TS_Poste|le}) et note les ambiguïtés (Débug)
//   npm run rjsf:termes -- --verifier            échoue si un trou de terme du catalogue n'est pas une clé générique du
//                                                dictionnaire (CI) ; les mots en clair sont comptés, pas refusés
//
// Un remplacement est toujours fait. Il est noté ambigu quand l'affichage avec le dictionnaire d'origine n'est plus
// exactement le texte d'avant (majuscule au milieu d'une phrase, article d'un autre genre, apostrophe droite…) ou quand
// le mot a plusieurs sens dans la langue (« part », « accord », « entrée »…) : à relire, le terme se règle dans
// Réglages › Vocabulaire.
import { readFileSync, writeFileSync } from 'node:fs';
import { ecrireCatalogueDuSite } from '../api/src/moteur/m_services/m_texte/m_catalogue_du_site.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composer, plurielDe, trousDe } from '../shared/moteur/m_texte.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const ROOT = join(ICI, '..');
const DOSSIER = join(ROOT, 'api', 'src', 'socle', 'rjsf-texte');
const CATALOGUE = join(DOSSIER, 'contenus', 'standard', 'textes-du-site.json');
const DICTIONNAIRE = join(ROOT, 'shared', 'rjsf-texte', 'dictionnaire-du-socle.json');
const AMBIGUITES = join(DOSSIER, 'contenus', 'standard', 'ambiguites.json');

/** Mots qui ont aussi un sens courant hors du socle : chaque emploi est à relire. */
export const MOTS_A_PLUSIEURS_SENS = Object.freeze({
  TS_Accord: 'aussi « être d’accord », accord grammatical',
  TS_Cap: 'aussi une direction, un seuil franchi',
  TS_Entree: 'aussi l’entrée d’un menu, d’une liste ou d’un champ',
  TS_Indispensable: 'aussi l’adjectif courant « nécessaire »',
  TS_Part: 'aussi « une partie de », « à part », « de part et d’autre »',
  TS_Periode: 'aussi une durée quelconque',
  TS_Poste: 'aussi un poste de travail, le courrier',
  TS_Preleve: 'aussi le participe « prélevé sur un compte »',
  TS_Resultat: 'aussi le résultat d’une recherche ou d’un calcul',
});

const ARTICLES = [
  ['de la ', 'du'], ['à la ', 'au'], ['de l’', 'du'], ['à l’', 'au'], ['de l\'', 'du'], ['à l\'', 'au'],
  ['les ', 'les'], ['des ', 'des'], ['aux ', null], ['du ', 'du'], ['au ', 'au'], ['le ', 'le'], ['la ', 'le'],
  ['une ', 'un'], ['un ', 'un'], ['de ', 'de'], ['l’', 'le'], ['l\'', 'le'], ['d’', 'de'], ['d\'', 'de'],
];
const FORME_AU_PLURIEL = new Set(['les', 'des']);
const echappe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Dictionnaire de travail : clé → { mot, genre, pluriel? } et la table des formes écrites → [clé, pluriel ?]. */
export function formesDuDictionnaire(mots) {
  const termes = {};
  const formes = new Map();
  for (const m of mots) {
    termes[m.cle] = { mot: m.mot, genre: m.genre, ...(m.pluriel ? { pluriel: m.pluriel } : {}) };
    const sing = m.mot.toLocaleLowerCase('fr');
    const plur = plurielDe(m).toLocaleLowerCase('fr');
    formes.set(sing, [m.cle, false]);
    if (plur !== sing) formes.set(plur, [m.cle, true]);
  }
  const alternatives = [...formes.keys()].sort((a, b) => b.length - a.length).map((f) => echappe(f).replace(/’/g, '[’\']'));
  const articles = ARTICLES.map(([a]) => echappe(a)).join('|');
  const motif = new RegExp(`(?<![\\p{L}\\p{N}])(${articles})?(${alternatives.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  return { termes, formes, motif };
}

const enMajuscule = (t) => t.charAt(0) !== t.charAt(0).toLocaleLowerCase('fr');
/** Articles qui changent avec le genre du terme : gardés en clair, ils ne suivraient pas un terme renommé. */
const ARTICLES_GENRES = new Set(['le', 'un', 'du', 'au']);

/**
 * Le trou qui remplace un mot trouvé, avec son article quand il lui correspond. La casse du texte est gardée :
 * {Terme:…} si le texte commençait par une majuscule. Rend aussi l'article resté en clair qui dépend du genre.
 */
function trou(article, ecrit, formes) {
  const [cle, auPluriel] = formes.get(ecrit.toLocaleLowerCase('fr').replace(/'/g, '’'));
  const forme = article ? ARTICLES.find(([x]) => x === article.toLocaleLowerCase('fr'))?.[1] : undefined;
  // « le Patrimoine » : un mot écrit avec sa majuscule après un article ne tient pas dans un seul trou.
  const ensemble = forme && FORME_AU_PLURIEL.has(forme) === auPluriel && !enMajuscule(ecrit);
  if (ensemble) return { texte: `{${enMajuscule(article) ? 'Terme' : 'terme'}:${cle}|${forme}}`, cle };
  const seul = `{${enMajuscule(ecrit) ? 'Terme' : 'terme'}:${cle}${auPluriel ? '|pluriel' : ''}}`;
  return { texte: (article ?? '') + seul, cle, articleEnClair: ARTICLES_GENRES.has(forme) ? article.trim() : null };
}

/** Mots écrits juste avant un terme qui changent avec son genre (« sa clôture », « cette période ») : à relire si on le renomme. */
const ACCORDE_AU_GENRE = /(?<![\p{L}])(sa|son|ma|mon|ta|ton|ce|cet|cette|aucun|aucune|quel|quelle|nouveau|nouvel|nouvelle|premier|première|dernier|dernière|seul|seule|tout|toute|prochain|prochaine)\s+$/iu;

/** Remplace les mots du dictionnaire hors des trous existants. Rend le texte, les clés employées et les articles en clair. */
export function remplacerTermes(texte, { formes, motif }) {
  const employes = [];
  const articlesEnClair = [];
  const sortie = String(texte).split(/(\{[^{}]*\})/).map((morceau, i) => {
    if (i % 2 === 1) return morceau; // un trou existant ({valeur}, {accord:…}, {terme:…}) reste tel quel
    return morceau.replace(motif, (_, article, ecrit, position) => {
      const t = trou(article, ecrit, formes);
      employes.push(t.cle);
      if (t.articleEnClair) articlesEnClair.push([t.cle, `${t.articleEnClair} ${ecrit}`]);
      const avant = !article && morceau.slice(0, position).match(ACCORDE_AU_GENRE);
      if (avant) articlesEnClair.push([t.cle, `${avant[1]} ${ecrit}`]);
      return t.texte;
    });
  }).join('');
  return { texte: sortie, employes, articlesEnClair };
}

/** Les trous de terme d'un texte qui ne nomment pas une clé générique du dictionnaire. */
export function termesInconnus(texte, cles) {
  return [...trousDe(texte).termes].filter((c) => !cles.has(c));
}

function principal() {
  const verifier = process.argv.includes('--verifier');
  const aConvertir = new Set((process.argv.find((a) => a.startsWith('--convertir='))?.slice('--convertir='.length) ?? '').split(',').filter(Boolean));
  const catalogue = JSON.parse(readFileSync(CATALOGUE, 'utf8'));
  const { mots } = JSON.parse(readFileSync(DICTIONNAIRE, 'utf8'));
  const dico = formesDuDictionnaire(mots);
  const cles = new Set(mots.map((m) => m.cle));
  const enClair = [];
  const inconnus = [];
  const ambiguites = [];
  for (const t of catalogue.textes) {
    for (const c of termesInconnus(t.texte, cles)) inconnus.push(`${t.cle} : {terme:${c}}`);
    const { texte, employes, articlesEnClair } = remplacerTermes(t.texte, dico);
    if (texte === t.texte) continue;
    enClair.push(t.cle);
    if (!aConvertir.has(t.cle)) continue;
    // L'apostrophe droite devient typographique (’) : ce n'est pas une ambiguïté.
    const droite = (x) => x.replace(/’/g, '\'');
    const avant = droite(composer(t.texte, {}, dico.termes));
    const apres = droite(composer(texte, {}, dico.termes));
    for (const cle of new Set(employes)) {
      if (MOTS_A_PLUSIEURS_SENS[cle]) ambiguites.push({ cle: t.cle, terme: cle, raison: 'sens', detail: MOTS_A_PLUSIEURS_SENS[cle], avant: t.texte });
    }
    for (const [cle, ecrit] of articlesEnClair) {
      ambiguites.push({ cle: t.cle, terme: cle, raison: 'genre', detail: `« ${ecrit} » : le mot qui précède reste écrit, il ne suivra pas le genre d’un terme renommé`, avant: t.texte });
    }
    if (avant !== apres) ambiguites.push({ cle: t.cle, terme: [...new Set(employes)].join(', '), raison: 'affichage', avant, apres });
    t.texte = texte;
  }
  if (verifier) {
    if (inconnus.length) {
      console.error(`✗ ${inconnus.length} trou(s) de terme ne nomment pas une clé générique du dictionnaire (TS_…) :\n  ${inconnus.slice(0, 20).join('\n  ')}`);
      process.exit(1);
    }
    console.log(`✓ Chaque trou de terme nomme une clé générique du dictionnaire. ${enClair.length} texte(s) écrivent aussi un de ses mots en clair : langue courante, jamais remplacée.`);
    return;
  }
  if (!aConvertir.size) {
    console.log(`${enClair.length} texte(s) écrivent un mot du dictionnaire en clair (langue courante tant qu'on ne les convertit pas) :\n  ${enClair.join('\n  ')}`);
    console.log('Pour en faire des termes standard : npm run rjsf:termes -- --convertir=<clé du texte>[,<clé>…]');
    return;
  }
  const inconnues = [...aConvertir].filter((c) => !catalogue.textes.some((t) => t.cle === c));
  if (inconnues.length) { console.error(`✗ Textes inconnus : ${inconnues.join(', ')}`); process.exit(1); }
  if (!ambiguites.length && !enClair.some((c) => aConvertir.has(c))) { console.log('Rien à convertir.'); return; }
  writeFileSync(CATALOGUE, `${JSON.stringify(catalogue, null, 2)}\n`);
  ecrireCatalogueDuSite(catalogue);
  // Les ambiguïtés déjà relevées restent ; les nouvelles s'ajoutent (une par texte, terme et raison).
  const anciennes = (() => { try { return JSON.parse(readFileSync(AMBIGUITES, 'utf8')).ambiguites; } catch { return []; } })();
  const cleDe = (a) => `${a.cle}|${a.terme}|${a.raison}`;
  const toutes = new Map([...anciennes, ...ambiguites].map((a) => [cleDe(a), a]));
  const existantes = new Set(catalogue.textes.map((t) => t.cle));
  writeFileSync(AMBIGUITES, `${JSON.stringify({
    $commentaire: 'Ambiguïtés relevées par npm run rjsf:termes, montrées dans Réglages › RJSF Texte Management › Débug. « affichage » : le texte s’affiche autrement qu’avant avec le dictionnaire d’origine ; « sens » : le mot a aussi un sens courant hors du socle ; « genre » : un mot écrit à côté du terme (article, « sa », « cette »…) ne suivra pas son genre s’il est renommé. À relire ; le terme se règle dans Réglages › Vocabulaire, le texte dans Textes de l’interface.',
    ambiguites: [...toutes.values()].filter((a) => existantes.has(a.cle)).sort((a, b) => a.raison.localeCompare(b.raison) || a.cle.localeCompare(b.cle)),
  }, null, 2)}\n`);
  console.log(`${enClair.filter((c) => aConvertir.has(c)).length} texte(s) mis en trous {terme:TS_…} ; ${ambiguites.length} ambiguïté(s) notée(s).`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
