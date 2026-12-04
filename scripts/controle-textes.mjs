// Contrôle des textes d'aide : un texte d'aide d'un écran du grand noyau (paragraphe `bpm-help`) se déclare dans les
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
  }
  return out;
}

export const plafond = () => (!fs.existsSync(PLAFOND_PATH) ? Infinity : JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).textesEnDur);

export function verifier(releve = releveTextes()) {
  const max = plafond();
  return releve.length > max
    ? [`${releve.length} textes d’aide écrits dans les écrans, plus que le plafond (${max}). Déclare le texte dans api/src/socle/textes-du-site.json et affiche-le avec {{ 'clé' | texte }}.`]
    : [];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const releve = releveTextes();
  const max = plafond();
  console.log(`Contrôle des textes d’aide : ${releve.length} texte(s) écrit(s) dans les écrans (plafond ${max}).`);
  if (!process.argv.includes('--verifier')) for (const r of releve) console.log(`  ${r.fichier}:${r.ligne}  ${r.texte.slice(0, 90)}`);
  if (process.argv.includes('--abaisser') && releve.length < max) {
    fs.writeFileSync(PLAFOND_PATH, JSON.stringify({ textesEnDur: releve.length }, null, 2) + '\n');
    console.log(`Plafond abaissé à ${releve.length}.`);
  }
  const problemes = verifier(releve);
  for (const p of problemes) console.error(p);
  if (problemes.length) process.exit(1);
}
