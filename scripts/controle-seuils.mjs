// Contrôle des seuils : une borne de saisie métier (rendement, inflation, horizon…) se déclare dans les seuils du grand
// noyau (m_moteur/api/m_settings/m_thresholds.mjs) et se règle dans Réglages › Paramètres du site › Bornes de saisie. Un appel
// `percent(…)` ou `integer(…)` du serveur avec des bornes chiffrées écrites en dur y échappe.
//   npm run controle:seuils                 liste les bornes écrites en dur
//   npm run controle:seuils -- --verifier   échoue si leur nombre dépasse le plafond (il ne peut que baisser)
//   npm run controle:seuils -- --abaisser   abaisse le plafond au compte actuel (PR en mode socle)
// Une limite de structure (jour du mois 1 à 28, nombre de périodes d'un calcul) n'est pas un réglage : elle porte le
// commentaire « limite de structure » sur la ligne de l'appel ou juste au-dessus, et n'est pas comptée.
// Le contrôle tourne aussi dans les tests de l'API (api/test/controle-seuils.test.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PLAFOND_PATH = path.join(root, 'scripts/controle-seuils-plafond.json');
const BORNE = /\b(percent|integer)\(\s*'([^']+)'[^;]*?\{\s*min:\s*-?\d+(?:\.\d+)?\s*,\s*max:\s*-?\d+/g;

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

/** Les bornes chiffrées écrites en dur dans les sources du serveur. */
export function releveSeuils() {
  const out = [];
  for (const file of ['api/src', 'm_moteur'].flatMap((d) => walk(path.join(root, d))).filter((f) => f.endsWith('.mjs'))) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const src = fs.readFileSync(file, 'utf8');
    const lignes = src.split('\n');
    for (const m of src.matchAll(BORNE)) {
      const n = src.slice(0, m.index).split('\n').length;
      if (/limite de structure/.test(`${lignes[n - 2] ?? ''}\n${lignes[n - 1] ?? ''}`)) continue;
      out.push({ fichier: rel, ligne: n, champ: m[2] });
    }
  }
  return out;
}

export const plafond = () => (!fs.existsSync(PLAFOND_PATH) ? Infinity : JSON.parse(fs.readFileSync(PLAFOND_PATH, 'utf8')).seuilsEnDur);

export function verifier(releve = releveSeuils()) {
  const max = plafond();
  return releve.length > max
    ? [`${releve.length} bornes de saisie écrites en dur, plus que le plafond (${max}). Déclare la borne dans m_moteur/api/m_settings/m_thresholds.mjs et lis-la avec seuilEnVigueur(…).`]
    : [];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const releve = releveSeuils();
  const max = plafond();
  console.log(`Contrôle des seuils : ${releve.length} borne(s) de saisie écrite(s) en dur (plafond ${max}).`);
  if (!process.argv.includes('--verifier')) for (const r of releve) console.log(`  ${r.fichier}:${r.ligne}  ${r.champ}`);
  if (process.argv.includes('--abaisser') && releve.length < max) {
    fs.writeFileSync(PLAFOND_PATH, JSON.stringify({ seuilsEnDur: releve.length }, null, 2) + '\n');
    console.log(`Plafond abaissé à ${releve.length}.`);
  }
  const problemes = verifier(releve);
  for (const p of problemes) console.error(p);
  if (problemes.length) process.exit(1);
}
