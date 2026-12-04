// Contrôle des textes : un texte d'aide d'un écran du grand noyau (paragraphe `bpm-help`), comme le libellé d'un bouton,
// d'un titre ou d'une colonne écrit en clair (plan v7), se déclare dans les
// textes de l'interface (api/src/socle/textes-du-site.json) et s'affiche par le pipe `texte` ; il se règle alors dans
// Réglages › Vocabulaire › Textes de l'interface. Un texte d'aide écrit dans l'écran y échappe.
//   npm run controle:textes                 liste les textes d'aide écrits dans les écrans
//   npm run controle:textes -- --verifier   échoue si leur nombre dépasse le plafond (il ne peut que baisser)
//   npm run controle:textes -- --abaisser   abaisse le plafond au compte actuel (PR en mode socle)
// Un texte qui mêle des valeurs calculées ({{ … }}) n'est pas compté. Les sections (web/src/app/sections) suivent leurs
// propres règles (mode section). Le contrôle tourne aussi dans les tests de l'API (api/test/controle-textes.test.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLAFOND_PATH = path.join(root, 'scripts/controle-textes-plafond.json');
const AIDE = /class="[^"]*\bbpm-help\b[^"]*"[^>]*>([^<]*)</g;
// Libellé d'un bouton, d'un titre (h1 à h4) ou d'une colonne (th) écrit en clair, sans icône ni valeur calculée.
const LIBELLE = /<(button|th|h[1-4])\b(?:[^>"']|"[^"]*"|'[^']*')*>\s*([^<{}@]+?)\s*<\/\1\s*>/g;

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

/** Les textes d'aide écrits dans les écrans du grand noyau. */
export function releveTextes() {
  const out = [];
  const app = path.join(root, 'web/src/app');
  for (const file of walk(app).filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts') && !f.includes(`${path.sep}sections${path.sep}`))) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(AIDE)) {
      const texte = m[1].replace(/\s+/g, ' ').trim();
      if (!/\p{L}/u.test(texte) || texte.includes('{{')) continue;
      out.push({ fichier: rel, ligne: src.slice(0, m.index).split('\n').length, texte });
    }
    // Les .ts ne comptent que dans leurs gabarits en ligne (template: `…`).
    const zones = file.endsWith('.ts') ? [...src.matchAll(/template:\s*`([^`]*)`/g)].map((t) => [t.index + t[0].indexOf('`') + 1, t[1]]) : [[0, src]];
    for (const [debut, gabarit] of zones) {
      for (const m of gabarit.matchAll(LIBELLE)) {
        const texte = m[2].replace(/\s+/g, ' ').trim();
        if (!/\p{L}/u.test(texte) || /[`"=()|;]/.test(texte)) continue;
        out.push({ fichier: rel, ligne: src.slice(0, debut + m.index).split('\n').length, texte, libelle: true });
      }
    }
  }
  return out;
}

export const plafond = () => (!fs.existsSync(PLAFOND_PATH) ? Infinity : JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).textesEnDur);

export function verifier(releve = releveTextes()) {
  const max = plafond();
  return releve.length > max
    ? [`${releve.length} textes d’aide ou libellés écrits dans les écrans, plus que le plafond (${max}). Déclare le texte dans api/src/socle/textes-du-site.json et affiche-le avec {{ 'clé' | texte }}.`]
    : [];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const releve = releveTextes();
  const max = plafond();
  console.log(`Contrôle des textes d’aide et des libellés : ${releve.length} texte(s) écrit(s) dans les écrans (plafond ${max}).`);
  if (!process.argv.includes('--verifier')) for (const r of releve) console.log(`  ${r.fichier}:${r.ligne}  ${r.texte.slice(0, 90)}`);
  if (process.argv.includes('--abaisser') && releve.length < max) {
    fs.writeFileSync(PLAFOND_PATH, JSON.stringify({ textesEnDur: releve.length }, null, 2) + '\n');
    console.log(`Plafond abaissé à ${releve.length}.`);
  }
  const problemes = verifier(releve);
  for (const p of problemes) console.error(p);
  if (problemes.length) process.exit(1);
}
