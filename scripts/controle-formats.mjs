// Contrôle des formats : tout chiffre et toute date que le site ou le serveur écrit passe par les formats réglés pour
// tout le site (Réglages › Formats et listes) : web/src/app/core/format.ts côté site, m_moteur/api/m_settings/m_number_format.mjs
// côté serveur. Ailleurs, un `toLocaleString`, `toLocaleDateString`, `Intl.NumberFormat` ou `Intl.DateTimeFormat`
// écrit un chiffre hors réglage, et un `getHours()` écrit une heure hors du format d'heure réglé (`heure(…)`).
//   npm run controle:formats                 liste les écritures hors formats réglés
//   npm run controle:formats -- --verifier   échoue si leur nombre dépasse le plafond (il ne peut que baisser)
//   npm run controle:formats -- --abaisser   abaisse le plafond au compte actuel (PR en mode socle)
// Une date ISO technique (`toLocaleDateString('sv-SE')`, AAAA-MM-JJ) n'est pas un affichage : elle n'est pas comptée.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLAFOND_PATH = path.join(root, 'scripts/controle-formats-plafond.json');
const FORMATEURS = ['web/src/app/core/format.ts', 'm_moteur/api/m_settings/m_number_format.mjs'];
const MOTIF = /\.toLocale(?:Date|Time)?String\(|\bIntl\.(?:NumberFormat|DateTimeFormat)\(|\.getHours\(\)/g;

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

/** Les écritures de chiffres ou de dates hors des deux formateurs réglés. */
export function releveFormats() {
  const files = [...walk(path.join(root, 'web/src/app')), ...walk(path.join(root, 'api/src')), ...walk(path.join(root, 'm_moteur'))]
    .filter((f) => /\.(ts|mjs)$/.test(f) && !f.endsWith('.spec.ts'));
  const out = [];
  for (const file of files) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (FORMATEURS.includes(rel)) continue;
    fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line)) return;
      for (const m of line.matchAll(MOTIF)) {
        const suite = line.slice(m.index, m.index + 80);
        if (/'(sv-SE|en-US)'/.test(suite) || /toLocaleUpperCase|toLocaleLowerCase/.test(suite)) continue;
        out.push({ fichier: rel, ligne: i + 1, code: line.trim().slice(0, 160) });
      }
    });
  }
  return out;
}

export const plafond = () => JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).horsFormats;

export function verifier(releve = releveFormats()) {
  const max = plafond();
  return releve.length > max
    ? [`${releve.length} écritures de chiffres ou de dates hors des formats réglés, plus que le plafond (${max}). Passe par core/format.ts (site) ou socle/format-chiffres.mjs (serveur).`]
    : [];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const releve = releveFormats();
  const max = plafond();
  console.log(`Contrôle des formats : ${releve.length} écriture(s) hors des formats réglés (plafond ${max}).`);
  if (!process.argv.includes('--verifier')) for (const r of releve) console.log(`  ${r.fichier}:${r.ligne}  ${r.code}`);
  if (process.argv.includes('--abaisser') && releve.length < max) {
    fs.writeFileSync(PLAFOND_PATH, JSON.stringify({ horsFormats: releve.length }, null, 2) + '\n');
    console.log(`Plafond abaissé à ${releve.length}.`);
  }
  const problemes = verifier(releve);
  for (const p of problemes) console.error(p);
  if (problemes.length) process.exit(1);
}
