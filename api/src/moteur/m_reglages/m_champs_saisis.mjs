// Champs saisis (Réglages › Calculs › Champs saisis) : chaque entrée que le site demande à l'utilisateur, l'équivalent du
// dictionnaire des champs (champs.mjs) pour ce qui n'est pas calculé mais saisi.
//
// Tiré du dépôt à chaque lecture, comme le dictionnaire des champs : rien à recopier quand un formulaire change.
//   1. Les entrées : chaque contrôle d'entrée du serveur (validation.mjs : text, date, money, integer, oneOf, hours) appelé
//      par un module, avec ce qu'il accepte (longueur, bornes, signe, choix possibles) et la ligne qui le fait.
//   2. Le nom et la description de chaque entrée sont déclarés ici une fois et réglables (paramètres `saisie-label.<champ>`
//      et `saisie-description.<champ>`). Un nombre saisi qui sert de source à un calcul garde UN seul nom : celui du
//      dictionnaire des champs (`metric-label.champ.<champ>`), si bien que le renommer ici le renomme aussi dans les calculs.
//   3. Les écrans de saisie : les composants du site qui envoient ce champ au serveur (clé d'objet dans un écran qui appelle
//      l'API, ou contrôle de formulaire nommé), rattachés ensuite aux pages par la carte des réglages.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LISTES_ETATS } from '../../../../shared/moteur/m_etats.mjs';
import { CHAMPS } from './m_champs.mjs';
import { manifestSection, webAppDir } from '../m_services/m_manifeste.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const API_DIR = path.join(root, 'api/src/modules');
export const WEB_DIR = path.join(root, 'web/src/app');

export const SAISIE_LABEL_PREFIX = 'saisie-label.';
export const SAISIE_DESCRIPTION_PREFIX = 'saisie-description.';

/** Registre vivant des entrées saisies (peuplé par le produit via `m_enregistrerSaisies`, 0 donnée métier dans le moteur). */
export const SAISIES = {};

/** Enregistre un dictionnaire de saisies `{ champ: { nom, description } }`. */
export function m_enregistrerSaisies(dict) {
  Object.assign(SAISIES, dict);
}

/** Les contrôles d'entrée du serveur (validation.mjs) et la nature de ce qu'ils acceptent. */
export const TYPES_DE_SAISIE = {
  text: 'Texte',
  date: 'Date',
  money: 'Montant',
  integer: 'Nombre entier',
  oneOf: 'Choix dans une liste',
  hours: 'Heures',
};
const NUMERIQUES = new Set(['money', 'integer', 'hours']);

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rel = (file) => path.relative(root, file).split(path.sep).join('/');

/** Le champ d'un premier argument : `'amount'`, `f('amount')`, `` `entries[${i}].cadence` `` → cadence, `` `caps.${ref}` `` → caps. */
export function champDeLArgument(arg) {
  const a = arg.trim();
  const simple = a.match(/^(?:\w+\()?'([A-Za-z][A-Za-z0-9]*)'\)?$/);
  if (simple) return simple[1];
  if (a.startsWith('`')) {
    const ids = a.slice(1, -1).replace(/\$\{[^}]*\}/g, '').match(/[A-Za-z][A-Za-z0-9]*/g);
    return ids?.at(-1) ?? null;
  }
  return null;
}

/** Les arguments de premier niveau d'un appel, à partir de la parenthèse ouvrante (texte sur une ou plusieurs lignes). */
export function argumentsDeLAppel(src, ouvrante) {
  const args = [];
  let profondeur = 0;
  let courant = '';
  let chaine = null;
  for (let i = ouvrante + 1; i < src.length; i++) {
    const c = src[i];
    if (chaine) { courant += c; if (c === chaine && src[i - 1] !== '\\') chaine = null; continue; }
    if (c === '\'' || c === '"' || c === '`') { chaine = c; courant += c; continue; }
    if ('([{'.includes(c)) profondeur++;
    if (')]}'.includes(c)) { if (profondeur === 0) { args.push(courant.trim()); return args; } profondeur--; }
    if (c === ',' && profondeur === 0) { args.push(courant.trim()); courant = ''; continue; }
    courant += c;
  }
  return args;
}

/** Les options d'un contrôle (`{ required: true, max: 200 }`) : seules les valeurs écrites en clair sont lues. */
export function optionsDe(texte = '') {
  /** @type {Record<string, boolean|number>} */
  const o = {};
  for (const m of texte.matchAll(/\b(required|nullable|signed|positive)\s*:\s*(true|false)/g)) o[m[1]] = m[2] === 'true';
  for (const m of texte.matchAll(/\b(min|max)\s*:\s*(-?[\d_]+)/g)) o[m[1]] = Number(m[2].replace(/_/g, ''));
  return o;
}

/** Les valeurs d'un tableau de chaînes écrit en clair (`['a', 'b', ...X]`), et les constantes qu'il étale. */
export function valeursDuTableau(expr) {
  const m = expr.match(/^\[([\s\S]*)\]$/);
  if (!m) return null;
  return {
    valeurs: [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]),
    constantes: [...m[1].matchAll(/\.\.\.([A-Z_][A-Z0-9_]*)/g)].map((x) => x[1]),
  };
}

/** Ce qu'accepte un contrôle, en clair : « Texte de 200 caractères au plus, obligatoire », « Nombre entier de 1 à 28 »… */
export function valeursPossibles(type, o, choix) {
  const parts = [];
  if (type === 'text') parts.push(o.max !== undefined && o.max < 20000 ? `Texte de ${o.max} caractères au plus` : 'Texte libre');
  if (type === 'date') parts.push('Date civile (AAAA-MM-JJ), le jour doit exister');
  if (type === 'money') {
    parts.push('Montant en euros, deux décimales au plus');
    parts.push(o.signed ? 'négatif possible' : o.positive ? 'strictement positif' : 'zéro ou plus');
  }
  if (type === 'integer') parts.push(o.min !== undefined && o.max !== undefined ? `Nombre entier de ${o.min} à ${o.max}` : 'Nombre entier');
  if (type === 'hours') parts.push('Nombre d’heures de 0 à 100 000, deux décimales');
  if (type === 'oneOf') parts.push(choix?.length ? `Un choix parmi : ${choix.join(', ')}` : 'Un choix dans une liste du site');
  if (o.required) parts.push('obligatoire');
  if (o.nullable) parts.push('peut rester inconnu');
  return parts.join(', ');
}

/** Les tableaux de chaînes déclarés en constante dans le serveur (`const CADENCES = ['monthly', …]` ou `codesDe('…')`). */
function constantesDuServeur(fichiers) {
  const out = new Map();
  for (const f of fichiers) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\bconst ([A-Z_][A-Z0-9_]*)\s*=\s*(?:Object\.freeze\()?\[([^\]]*)\]/g)) {
      const valeurs = [...m[2].matchAll(/'([^']*)'/g)].map((x) => x[1]);
      if (valeurs.length && !out.has(m[1])) out.set(m[1], valeurs);
    }
    for (const m of src.matchAll(/\bconst ([A-Z_][A-Z0-9_]*)\s*=\s*codesDe\('([^']+)'\)/g)) {
      const valeurs = LISTES_ETATS[m[2]];
      if (valeurs?.length && !out.has(m[1])) out.set(m[1], [...valeurs]);
    }
  }
  return out;
}

const CACHE_RELEVES = new Map();
const CACHE_ECRANS = new Map();

/** Chaque appel d'un contrôle d'entrée par un module du serveur (lu depuis le manifeste en production). */
export function relevesDesSaisies(apiDir = API_DIR, { fresh = false } = {}) {
  if (!fresh && apiDir === API_DIR) {
    const precomputed = manifestSection('relevesSaisies');
    if (Array.isArray(precomputed)) return precomputed;
  }
  if (!fresh && CACHE_RELEVES.has(apiDir)) return CACHE_RELEVES.get(apiDir);
  const fichiers = walk(apiDir).filter((f) => f.endsWith('.mjs'));
  const constantes = constantesDuServeur(fichiers);
  const releves = [];
  for (const f of fichiers) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?<![.\w])(text|date|money|integer|oneOf|hours)\(/g)) {
      const args = argumentsDeLAppel(src, m.index + m[0].length - 1);
      const champ = champDeLArgument(args[0] ?? '');
      if (!champ) continue;
      const type = m[1];
      const o = optionsDe(type === 'oneOf' ? '' : args[2] ?? '');
      let choix = null;
      if (type === 'oneOf') {
        const t = valeursDuTableau(args[2] ?? '');
        if (t) choix = [...t.valeurs, ...t.constantes.flatMap((c) => constantes.get(c) ?? [c])];
        else if (constantes.has(args[2])) choix = constantes.get(args[2]);
        if (args[3] === undefined) o.required = true;
      }
      releves.push({
        champ, type, options: o, choix,
        module: rel(f).split('/')[3] ?? null,
        fichier: rel(f), ligne: src.slice(0, m.index).split('\n').length,
      });
    }
  }
  if (!fresh) CACHE_RELEVES.set(apiDir, releves);
  return releves;
}

/** Le champ du dictionnaire qui reprend un nombre saisi (`amount` → `amountCents`), quand il sert de source à un calcul. */
export function champDuDictionnaire(champ, type) {
  if (!NUMERIQUES.has(type)) return null;
  return [champ + 'Cents', champ].find((c) => CHAMPS[c]) ?? null;
}

/** Le titre du bloc où se trouve une saisie : le dernier intitulé (h1–h4, légende) tiré des textes du site avant elle. */
export function titreAvant(src, place) {
  let cle = null;
  for (const m of src.slice(0, place).matchAll(/<(?:h[1-4]|legend)\b[^>]*>\s*\{\{\s*'((?:libelle|aide)\.[^']+)'\s*\|\s*texte\b/g)) cle = m[1];
  return cle;
}

/** Les écrans du site qui envoient un champ au serveur : contrôle de formulaire nommé, ou clé d'objet dans un écran qui appelle l'API. */
export function ecransDeSaisie(champs, webDir, { fresh = false } = {}) {
  if (webDir === undefined) {
    const fromManifest = manifestSection('saisiesEcrans', { fresh });
    if (fromManifest) return new Map(champs.map((c) => [c, fromManifest[c] ?? []]));
  }
  const dir = webDir ?? webAppDir();
  const cleCache = `${dir}\0${champs.join(',')}`;
  if (!fresh && CACHE_ECRANS.has(cleCache)) return CACHE_ECRANS.get(cleCache);
  const out = new Map(champs.map((c) => [c, []]));
  if (!fs.existsSync(dir)) return out;
  const fichiers = walk(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
  for (const f of fichiers) {
    let src = fs.readFileSync(f, 'utf8');
    if (!/@Component\(/.test(src)) continue;
    const html = src.match(/templateUrl:\s*'([^']+)'/)?.[1];
    if (html) { const h = path.resolve(path.dirname(f), html); if (fs.existsSync(h)) src += '\n' + fs.readFileSync(h, 'utf8'); }
    const appelleLApi = /\bthis\.api\.\w+\(|\bapi\.\w+\(/.test(src);
    const classe = src.match(/export class (\w+)/)?.[1] ?? null;
    for (const c of champs) {
      const place = src.search(new RegExp(`(?:formControlName|name)="${c}"`));
      const forme = place >= 0;
      const cle = appelleLApi && new RegExp(`[{,\\s]${c}\\s*:(?!:)`).test(src);
      if (forme || cle) out.get(c).push({ fichier: path.relative(dir, f).split(path.sep).join('/'), composant: classe, titreCle: forme ? titreAvant(src, place) : null });
    }
  }
  if (!fresh) CACHE_ECRANS.set(cleCache, out);
  return out;
}

/**
 * Le registre des champs saisis : une entrée par champ, avec son nom, sa description, ses valeurs possibles, les modules
 * qui le contrôlent et les écrans qui le demandent. `nomDe` / `descriptionDe` : valeurs en vigueur (paramètres réglés).
 */
export function registreDesSaisies({ nomDe = (e) => e.nomDOrigine, descriptionDe = (e) => e.descriptionDOrigine } = {}) {
  const parChamp = new Map();
  for (const r of relevesDesSaisies()) {
    if (!parChamp.has(r.champ)) parChamp.set(r.champ, []);
    parChamp.get(r.champ).push(r);
  }
  const ecrans = ecransDeSaisie([...parChamp.keys()]);
  return [...parChamp].map(([champ, rs]) => {
    const type = rs[0].type;
    const types = [...new Set(rs.map((r) => r.type))];
    const dictionnaire = champDuDictionnaire(champ, type);
    const decl = SAISIES[champ] ?? null;
    const choix = [...new Set(rs.flatMap((r) => r.choix ?? []))];
    const options = rs.reduce((o, r) => ({ ...o, ...r.options, required: Boolean(o.required || r.options.required) }), {});
    const e = {
      champ,
      type,
      typeLabel: types.map((t) => TYPES_DE_SAISIE[t]).join(' ou '),
      valeursPossibles: valeursPossibles(type, options, choix),
      nomDOrigine: dictionnaire ? CHAMPS[dictionnaire].nom : decl?.nom ?? null,
      descriptionDOrigine: decl?.description ?? null,
      /** Le champ du dictionnaire des champs : le nom est alors celui du calcul (un seul nom). */
      champDuDictionnaire: dictionnaire,
      labelKey: dictionnaire ? `metric-label.champ.${dictionnaire}` : SAISIE_LABEL_PREFIX + champ,
      descriptionKey: SAISIE_DESCRIPTION_PREFIX + champ,
      modules: [...new Set(rs.map((r) => r.module).filter(Boolean))].sort(),
      controles: rs.map(({ type: t, fichier, ligne }) => ({ type: t, fichier, ligne })),
      ecrans: ecrans.get(champ) ?? [],
    };
    return { ...e, nom: nomDe(e), description: descriptionDe(e) };
  }).sort((a, b) => (a.nom ?? a.champ).localeCompare(b.nom ?? b.champ, 'fr'));
}
