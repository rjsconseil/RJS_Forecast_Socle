// Contrôle des listes : une liste de valeurs dont le code dépend (statuts, natures, catégories…) se déclare une fois
// dans les listes système (m_moteur/api/m_settings/m_system_lists.mjs et web/src/app/core/listes.ts) ; ses libellés et son
// ordre se règlent alors dans Réglages › Formats et listes. Un tableau de libellés écrit en dur dans un module ou un
// écran échappe au réglage.
//   npm run controle:listes                 liste les tables de libellés écrites en dur
//   npm run controle:listes -- --verifier   échoue si leur nombre dépasse le plafond (il ne peut que baisser)
//   npm run controle:listes -- --abaisser   abaisse le plafond au compte actuel (PR en mode socle)
// Est comptée toute constante dont le nom finit par LABEL, LABELS ou LIBELLES et qui reçoit un objet littéral d'au
// moins deux libellés (`{ cle: 'Libellé', … }`). Une table lue dans les listes système (`listeSysteme(…)`,
// `listeDuSite(…)`) n'est pas comptée, pas plus que les déclarations des listes elles-mêmes et les tests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLAFOND_PATH = path.join(root, 'scripts/controle-listes-plafond.json');
const DECLARATIONS = [/^api\/src\/socle\/listes-systeme\.mjs$/, /^web\/src\/app\/core\/listes\.ts$/];
const TABLE = /\bconst\s+([A-Z][A-Z0-9_]*(?:LABELS?|LIBELLES?))\b[^=]*=\s*\{/g;
const LIBELLE = /(?:^|[{,]\s*)['"]?[\w-]+['"]?\s*:\s*'[^']*[A-Za-zÀ-ÿ][^']*'/g;

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

/** Corps de l'objet littéral qui commence à `debut` (accolade ouvrante), jusqu'à l'accolade fermante. */
function corps(src, debut) {
  let n = 0;
  for (let i = debut; i < src.length; i++) {
    if (src[i] === '{') n++;
    else if (src[i] === '}' && --n === 0) return src.slice(debut + 1, i);
  }
  return src.slice(debut + 1);
}

/** Les tables de libellés écrites en dur dans les sources du serveur et du site. */
export function releveListes() {
  const files = [...walk(path.join(root, 'api/src')), ...walk(path.join(root, 'm_moteur')), ...walk(path.join(root, 'web/src/app'))]
    .filter((f) => /\.(mjs|ts)$/.test(f) && !/\.(spec|test)\.(ts|mjs)$/.test(f));
  const out = [];
  for (const file of files) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (DECLARATIONS.some((re) => re.test(rel))) continue;
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(TABLE)) {
      const libelles = corps(src, m.index + m[0].length - 1).match(LIBELLE) ?? [];
      if (libelles.length < 2) continue;
      out.push({ fichier: rel, ligne: src.slice(0, m.index).split('\n').length, nom: m[1], libelles: libelles.length });
    }
  }
  return out;
}

export const plafond = () => !fs.existsSync(PLAFOND_PATH) ? Infinity : JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).listesEnDur;

export function verifier(releve = releveListes()) {
  const max = plafond();
  return releve.length > max
    ? [`${releve.length} tables de libellés écrites en dur, plus que le plafond (${max}). Déclare la liste dans les listes système (m_moteur/api/m_settings/m_system_lists.mjs et web/src/app/core/listes.ts) et lis-la avec listeSysteme(…) / listeDuSite(…).`]
    : [];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const releve = releveListes();
  const max = fs.existsSync(PLAFOND_PATH) ? plafond() : Infinity;
  console.log(`Contrôle des listes : ${releve.length} table(s) de libellés écrite(s) en dur (plafond ${max}).`);
  if (!process.argv.includes('--verifier')) for (const r of releve) console.log(`  ${r.fichier}:${r.ligne}  ${r.nom} (${r.libelles})`);
  if (process.argv.includes('--abaisser') && releve.length < max) {
    fs.writeFileSync(PLAFOND_PATH, JSON.stringify({ listesEnDur: releve.length }, null, 2) + '\n');
    console.log(`Plafond abaissé à ${releve.length}.`);
  }
  const problemes = verifier(releve);
  for (const p of problemes) console.error(p);
  if (problemes.length) process.exit(1);
}
