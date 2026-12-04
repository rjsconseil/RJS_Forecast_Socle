#!/usr/bin/env node
// RJSF Texte Management — les mots du dictionnaire du socle écrits en trous {terme:…} dans tout le catalogue.
//
//   npm run rjsf:termes                 remplace, dans textes-du-site.json, chaque mot du dictionnaire écrit en clair par
//                                       son trou (article compris : « le poste » → {terme:poste|le}) et met à jour la liste
//                                       des ambiguïtés (ambiguites.json), montrée dans Réglages › RJSF Texte Management › Débug.
//   npm run rjsf:termes -- --verifier   échoue si un texte du catalogue écrit encore un mot du dictionnaire en clair (CI).
//
// Un remplacement est toujours fait. Il est noté ambigu quand l'affichage avec le dictionnaire d'origine n'est plus
// exactement le texte d'avant (majuscule au milieu d'une phrase, article d'un autre genre, apostrophe droite…) ou quand
// le mot a plusieurs sens dans la langue (« part », « accord », « entrée »…) : à relire, le terme se règle dans
// Réglages › Vocabulaire.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composer, plurielDe } from '../api/src/socle/rjsf-texte/moteur.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const DOSSIER = join(ICI, '..', 'api', 'src', 'socle', 'rjsf-texte');
const CATALOGUE = join(DOSSIER, 'textes-du-site.json');
const DICTIONNAIRE = join(DOSSIER, 'dictionnaire-du-socle.json');
const AMBIGUITES = join(DOSSIER, 'ambiguites.json');

/** Mots qui ont aussi un sens courant hors du socle : chaque emploi est à relire. */
export const MOTS_A_PLUSIEURS_SENS = Object.freeze({
  accord: 'aussi « être d’accord », accord grammatical',
  cap: 'aussi une direction, un seuil franchi',
  entree: 'aussi l’entrée d’un menu, d’une liste ou d’un champ',
  indispensable: 'aussi l’adjectif courant « nécessaire »',
  part: 'aussi « une partie de », « à part », « de part et d’autre »',
  periode: 'aussi une durée quelconque',
  poste: 'aussi un poste de travail, le courrier',
  preleve: 'aussi le participe « prélevé sur un compte »',
  resultat: 'aussi le résultat d’une recherche ou d’un calcul',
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

function principal() {
  const verifier = process.argv.includes('--verifier');
  const catalogue = JSON.parse(readFileSync(CATALOGUE, 'utf8'));
  const { mots } = JSON.parse(readFileSync(DICTIONNAIRE, 'utf8'));
  const dico = formesDuDictionnaire(mots);
  const enClair = [];
  const ambiguites = [];
  for (const t of catalogue.textes) {
    const { texte, employes, articlesEnClair } = remplacerTermes(t.texte, dico);
    if (texte === t.texte) continue;
    enClair.push(t.cle);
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
    if (enClair.length) {
      console.error(`✗ ${enClair.length} texte(s) écrivent un mot du dictionnaire en clair (npm run rjsf:termes) :\n  ${enClair.slice(0, 20).join('\n  ')}`);
      process.exit(1);
    }
    console.log('✓ Les mots du dictionnaire du socle sont tous écrits en trous {terme:…}.');
    return;
  }
  if (!enClair.length) { console.log('Rien à remplacer.'); return; }
  writeFileSync(CATALOGUE, `${JSON.stringify(catalogue, null, 2)}\n`);
  // Les ambiguïtés déjà relevées restent ; les nouvelles s'ajoutent (une par texte, terme et raison).
  const anciennes = (() => { try { return JSON.parse(readFileSync(AMBIGUITES, 'utf8')).ambiguites; } catch { return []; } })();
  const cleDe = (a) => `${a.cle}|${a.terme}|${a.raison}`;
  const toutes = new Map([...anciennes, ...ambiguites].map((a) => [cleDe(a), a]));
  const existantes = new Set(catalogue.textes.map((t) => t.cle));
  writeFileSync(AMBIGUITES, `${JSON.stringify({
    $commentaire: 'Ambiguïtés relevées par npm run rjsf:termes, montrées dans Réglages › RJSF Texte Management › Débug. « affichage » : le texte s’affiche autrement qu’avant avec le dictionnaire d’origine ; « sens » : le mot a aussi un sens courant hors du socle ; « genre » : un mot écrit à côté du terme (article, « sa », « cette »…) ne suivra pas son genre s’il est renommé. À relire ; le terme se règle dans Réglages › Vocabulaire, le texte dans Textes de l’interface.',
    ambiguites: [...toutes.values()].filter((a) => existantes.has(a.cle)).sort((a, b) => a.raison.localeCompare(b.raison) || a.cle.localeCompare(b.cle)),
  }, null, 2)}\n`);
  console.log(`${enClair.length} textes mis en trous {terme:…} ; ${ambiguites.length} ambiguïtés notées.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
