// Contrôle des textes : tout texte visible d'un écran du grand noyau (texte d'une balise, attribut visible, texte passé à
// un composant ; plan v8) se déclare dans les
// textes de l'interface (api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json) et s'affiche par le pipe `texte` ; il se règle alors dans
// Réglages › Vocabulaire › Textes de l'interface. Un texte d'aide écrit dans l'écran y échappe.
//   npm run controle:textes                 liste les textes d'aide écrits dans les écrans
//   npm run controle:textes -- --verifier   échoue si leur nombre dépasse le plafond (il ne peut que baisser)
//   npm run controle:textes -- --abaisser   abaisse les plafonds au compte actuel (PR en mode socle)
//   npm run controle:textes -- --coupures   liste aussi les phrases coupées autour d'une valeur (RJSF Texte Management)
// Autour d'une valeur calculée ({{ … }}), chaque morceau de phrase compte. Les sections (web/src/app/sections) suivent leurs
// propres règles (mode section). Le contrôle tourne aussi dans les tests de l'API (api/test/controle-textes.test.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLAFOND_PATH = path.join(root, 'scripts/controle-textes-plafond.json');
const AIDE = /class="[^"]*\bbpm-help\b[^"]*"[^>]*>([^<]*)</g;
// Plan v8 : tout texte visible écrit dans un gabarit du grand noyau compte, quelle que soit sa balise (étiquette,
// paragraphe, option, cellule, bouton, titre…), y compris un morceau de phrase autour d'une valeur ({{ … }}), un attribut
// visible (placeholder, title, alt, aria-*) et un texte passé à un composant (title, label, lead, kicker…). Le texte des
// balises code, kbd, pre, samp, style, script et svg n'en est pas (noms techniques, dessins).
const SANS_TEXTE = new Set(['code', 'kbd', 'pre', 'style', 'script', 'svg', 'samp']);
const VIDES = new Set(['input', 'br', 'img', 'hr', 'meta', 'link', 'source', 'col', 'wbr', 'area']);
const ATTRIBUTS_VISIBLES = new Set(['placeholder', 'title', 'aria-label', 'alt', 'aria-description', 'aria-placeholder']);
const TEXTES_DE_COMPOSANT = new Set(['title', 'label', 'lead', 'kicker', 'toolslabel', 'caption', 'createlabel', 'categorylabel', 'heading', 'subtitle', 'description', 'hint', 'summary', 'emptylabel', 'placeholder']);
const BALISE = /<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/gs;
const ATTRIBUT = /(\s)([a-zA-Z][\w.:-]*)="([^"]*)"/g;
const MOT_CLE = /@(else if|if|for|switch|case|defer|placeholder|loading|error|else|default|empty|let)\b/g;
const LETTRE = /[A-Za-zÀ-ÿ]/;
// Les entités (&nbsp;, &ngsp;, &amp;…) ne sont pas du texte : seules les lettres écrites comptent.
const deballe = (t) => t.replace(/&#?\w+;/g, ' ');

/** Zones d'un morceau de gabarit qui ne sont pas du texte : valeurs {{ … }}, commentaires, blocs @if/@for… et accolades. */
function zonesDeCode(seg) {
  const z = [];
  for (const rx of [/\{\{[\s\S]*?\}\}/g, /<!--[\s\S]*?-->/g]) for (const m of seg.matchAll(rx)) z.push([m.index, m.index + m[0].length]);
  let fin = 0;
  for (const m of seg.matchAll(MOT_CLE)) {
    if (m.index < fin) continue;
    let j = m.index + m[0].length;
    if (m[1] === 'let') {
      const e = seg.indexOf(';', j);
      z.push([m.index, e + 1]);
      fin = e + 1;
      continue;
    }
    while (j < seg.length && /\s/.test(seg[j])) j++;
    if (seg[j] === '(') {
      let d = 0;
      for (; j < seg.length; j++) {
        const c = seg[j];
        if (c === '"' || c === "'") {
          const q = c;
          j++;
          while (j < seg.length && seg[j] !== q) j++;
        } else if (c === '(') d++;
        else if (c === ')' && --d === 0) {
          j++;
          break;
        }
      }
      while (j < seg.length && /\s/.test(seg[j])) j++;
    }
    if (seg[j] === '{') {
      z.push([m.index, j + 1]);
      fin = j + 1;
    }
  }
  for (let k = 0; k < seg.length; k++) if (seg[k] === '}' && !z.some(([s, e]) => s <= k && k < e)) z.push([k, k + 1]);
  return z.sort((x, y) => x[0] - y[0]);
}

/** Morceaux de texte visibles entre deux balises : `[position, texte]`. */
function morceaux(src, a, b) {
  const seg = src.slice(a, b);
  const pieces = [];
  let p = 0;
  for (const [s, e] of zonesDeCode(seg)) {
    if (s < p) {
      p = Math.max(p, e);
      continue;
    }
    pieces.push([p, s]);
    p = e;
  }
  pieces.push([p, seg.length]);
  return pieces
    .map(([s, e]) => [a + s, seg.slice(s, e)])
    .filter(([, t]) => LETTRE.test(deballe(t)))
    .map(([at, t]) => [at, t.replace(/[ \t\r\n]+/g, ' ').trim()]);
}

/** Textes visibles écrits en clair dans un gabarit (de `a` à `b` dans `src`) : `[position, texte]`. */
export function textesDuGabarit(src, a = 0, b = src.length) {
  const out = [];
  const pile = [];
  const masque = () => pile.some((t) => SANS_TEXTE.has(t));
  let pos = a;
  const balise = new RegExp(BALISE.source, 'gs');
  balise.lastIndex = a;
  let m;
  while ((m = balise.exec(src)) && m.index < b) {
    if (!masque()) out.push(...morceaux(src, pos, m.index));
    const [, ferme, nom0, corps, auto] = m;
    const nom = nom0.toLowerCase();
    if (ferme) {
      if (pile.includes(nom)) while (pile.length && pile.pop() !== nom);
    } else {
      if (!masque()) {
        for (const am of corps.matchAll(ATTRIBUT)) {
          const k = am[2].toLowerCase();
          const visible = ATTRIBUTS_VISIBLES.has(k) || (nom.includes('-') && TEXTES_DE_COMPOSANT.has(k));
          if (visible && !am[3].includes('{{') && LETTRE.test(deballe(am[3]))) out.push([m.index, `${am[2]}="${am[3]}"`]);
        }
      }
      if (!auto && !VIDES.has(nom)) pile.push(nom);
    }
    pos = m.index + m[0].length;
  }
  if (!masque()) out.push(...morceaux(src, pos, b));
  return out;
}

// L'archive BPM-Astra (web/src/app/bpm/) n'évolue plus : Mon projet de vie en a sa propre copie, contrôlée à sa place.
const ARCHIVE = `${path.sep}web${path.sep}src${path.sep}app${path.sep}bpm${path.sep}`;
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

/** Les textes d'aide écrits dans les écrans du grand noyau. */
export function releveTextes() {
  const out = [];
  const app = path.join(root, 'web/src/app');
  for (const file of walk(app).filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts') && !f.includes(`${path.sep}sections${path.sep}`) && !f.includes(ARCHIVE))) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(AIDE)) {
      const texte = m[1].replace(/\s+/g, ' ').trim();
      if (!/\p{L}/u.test(texte) || texte.includes('{{')) continue;
      out.push({ fichier: rel, ligne: src.slice(0, m.index).split('\n').length, texte });
    }
    // Les .ts ne comptent que dans leurs gabarits en ligne (template: `…`).
    const zones = file.endsWith('.ts')
      ? [...src.matchAll(/template:\s*`([^`]*)`/g)].map((t) => {
          const d = t.index + t[0].indexOf('`') + 1;
          return [d, d + t[1].length];
        })
      : [[0, src.length]];
    for (const [debut, fin] of zones) {
      for (const [at, texte] of textesDuGabarit(src, debut, fin)) out.push({ fichier: rel, ligne: src.slice(0, at).split('\n').length, texte, libelle: true });
    }
  }
  return out;
}

// RJSF Texte Management : une PHRASE COUPÉE est un texte du catalogue affiché juste à côté d'une valeur ({{ n }} {{ 'clé' | texte }}),
// au lieu d'une seule phrase à trous ({{ 'clé' | texte: { nombre: n } }}, texte « {nombre} {accord:nombre|tâche|tâches} »).
// Leur nombre ne peut que baisser (plafond `phrasesCoupees`) : une nouvelle phrase s'écrit à trous.
const VALEUR_SEULE = /\{\{(?:(?!\}\})[^|])*?\}\}/.source;
const TEXTE_SEUL = /\{\{\s*'[a-z0-9.-]+'\s*\|\s*texte\s*\}\}/.source;
const COUPURE = new RegExp(`(?:${VALEUR_SEULE})(?:\\s|&nbsp;)*(?=${TEXTE_SEUL})|(?<=${TEXTE_SEUL})(?:\\s|&nbsp;)*(?:${VALEUR_SEULE})`, 'g');

/** Les phrases coupées autour d'une valeur dans les écrans du grand noyau. */
export function releveCoupures() {
  const out = [];
  const app = path.join(root, 'web/src/app');
  for (const file of walk(app).filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts') && !f.includes(`${path.sep}sections${path.sep}`) && !f.includes(ARCHIVE))) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(COUPURE)) out.push({ fichier: rel, ligne: src.slice(0, m.index).split('\n').length, texte: m[0].trim() });
  }
  return out;
}

const plafonds = () => (!fs.existsSync(PLAFOND_PATH) ? {} : JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')));
export const plafond = () => plafonds().textesEnDur ?? Infinity;
export const plafondCoupures = () => plafonds().phrasesCoupees ?? Infinity;

export function verifier(releve = releveTextes(), coupures = null) {
  const max = plafond();
  const out = releve.length > max
    ? [`${releve.length} textes écrits dans les écrans, plus que le plafond (${max}). Déclare le texte dans api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json et affiche-le avec {{ 'clé' | texte }}.`]
    : [];
  if (coupures && coupures.length > plafondCoupures()) {
    out.push(`${coupures.length} phrases coupées autour d'une valeur, plus que le plafond (${plafondCoupures()}). Écris une seule phrase à trous : {{ 'clé' | texte: { nombre: n } }} (docs/socle/rjsf-texte-management.md).`);
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const releve = releveTextes();
  const coupures = releveCoupures();
  const max = plafond();
  console.log(`Contrôle des textes des écrans : ${releve.length} texte(s) écrit(s) dans les écrans (plafond ${max}), ${coupures.length} phrase(s) coupée(s) autour d'une valeur (plafond ${plafondCoupures()}).`);
  if (!process.argv.includes('--verifier')) {
    for (const r of releve) console.log(`  ${r.fichier}:${r.ligne}  ${r.texte.slice(0, 90)}`);
    if (process.argv.includes('--coupures')) for (const r of coupures) console.log(`  coupée ${r.fichier}:${r.ligne}  ${r.texte.slice(0, 90)}`);
  }
  if (process.argv.includes('--abaisser') && (releve.length < max || coupures.length < plafondCoupures())) {
    fs.writeFileSync(PLAFOND_PATH, JSON.stringify({ textesEnDur: Math.min(releve.length, max), phrasesCoupees: Math.min(coupures.length, plafondCoupures()) }, null, 2) + '\n');
    console.log(`Plafonds abaissés : ${Math.min(releve.length, max)} textes, ${Math.min(coupures.length, plafondCoupures())} phrases coupées.`);
  }
  const problemes = verifier(releve, coupures);
  for (const p of problemes) console.error(p);
  if (problemes.length) process.exit(1);
}
