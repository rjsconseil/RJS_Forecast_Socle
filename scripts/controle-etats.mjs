// Contrôle des états en dur dans les modules (api/src/modules) — Lot B.4 :
// toute comparaison sur une colonne gouvernée par `PARAM_etats` (`status`, `entryStatus`, `cancelledFrom`, `state`,
// `role`, `direction`, `cadence`, `fundingSource`, `plannedFundingSource`, `taskCostMode`, `reason`, `frequency`)
// doit passer par les constantes `ETATS.*` ou les prédicats `PREDICATS_ETATS.*` / `estDansGroupe(...)` de
// `shared/produit/etats.mjs` (pilotés à l'exécution par la table PostgreSQL `PARAM_etats`), jamais par une chaîne écrite
// en dur (`op.status === 'realized'`, `env.status === 'active'`, `o.direction === 'charge'`…).
//   npm run controle:etats                 résumé par module et liste des comparaisons en dur
//   npm run controle:etats -- --verifier   échoue si le compte dépasse le plafond (scripts/controle-etats-plafond.json)
//   npm run controle:etats -- --abaisser   abaisse le plafond au compte actuel (PR en mode socle)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOGUE_ETATS } from '../shared/produit/etats.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const MODULES = path.join(here, '..', 'api', 'src', 'modules');
export const CEILING_PATH = path.join(here, 'controle-etats-plafond.json');

// Champs et codes dérivés directement de la source unique `shared/produit/etats.mjs` (zéro liste parallèle).
const CHAMPS = [...new Set(CATALOGUE_ETATS.flatMap((e) => e.tables.map((t) => t.champ)))];
const CODES = [...new Set(CATALOGUE_ETATS.flatMap((e) => e.valeurs.map((v) => v.code)))];
const ech = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CHAMPS_RE = CHAMPS.map(ech).join('|');
const CODES_RE = CODES.map(ech).join('|');

// Comparaison directe `<champ> === '<code_etat>'`, `'<code_etat>' === <...champ>`, ou `['<code_etat>', ...].includes(<...champ>)`.
// Exclut les statuts calculés de présentation non gouvernés par `PARAM_etats` (`period.status === 'closed'`,
// `status === 'pending'` sur un contrôle ou une échéance calculée, etc.) via le contexte de propriété exact.
const MOTIFS = [
  new RegExp(String.raw`(?<![\w$])(?:${CHAMPS_RE})\s*(?:===|!==|==|!=)\s*['"](?:${CODES_RE})['"]`, 'g'),
  new RegExp(String.raw`['"](?:${CODES_RE})['"]\s*(?:===|!==|==|!=)\s*[\w$.?]*\b(?:${CHAMPS_RE})\b`, 'g'),
  new RegExp(String.raw`\[\s*['"](?:${CODES_RE})['"](?:\s*,\s*['"](?:${CODES_RE})['"])*\s*\]\s*\.\s*includes\(\s*[\w$.?]*\b(?:${CHAMPS_RE})\b`, 'g'),
  new RegExp(String.raw`\bnew\s+Set\(\s*\[\s*['"](?:${CODES_RE})['"]`, 'g'),
];

const fichiers = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return fichiers(p);
  return e.name.endsWith('.mjs') ? [p] : [];
});

export function scan(dir = MODULES) {
  const trouves = [];
  for (const f of fichiers(dir)) {
    const lignes = fs.readFileSync(f, 'utf8').split('\n');
    lignes.forEach((ligne, i) => {
      if (/^\s*(\/\/|\*)/.test(ligne)) return;
      const code = ligne.replace(/\/\/.*$/, '');
      for (const motif of MOTIFS) {
        motif.lastIndex = 0;
        for (const m of code.matchAll(motif)) {
          trouves.push({
            fichier: path.relative(dir, f).split(path.sep).join('/'),
            ligne: i + 1,
            extrait: m[0],
          });
        }
      }
    });
  }
  return { trouves, total: trouves.length };
}

export const plafond = () => (!fs.existsSync(CEILING_PATH) ? Infinity : JSON.parse(fs.readFileSync(CEILING_PATH, 'utf8')).etatsEnDur);

export function verify(report = scan()) {
  const max = plafond();
  const problems = report.total > max
    ? [`${report.total} comparaison(s) d’état écrite(s) en dur dans api/src/modules, plus que le plafond (${max}). Utiliser ETATS.* ou PREDICATS_ETATS.* (shared/produit/etats.mjs).`]
    : [];
  return { problems, max };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const report = scan();
  const { problems, max } = verify(report);
  const parModule = {};
  for (const t of report.trouves) parModule[t.fichier.split('/')[0]] = (parModule[t.fichier.split('/')[0]] ?? 0) + 1;
  const resume = Object.entries(parModule).sort((a, b) => b[1] - a[1]).map(([m, n]) => `${m} ${n}`).join(', ') || 'aucun';
  console.log(`Contrôle des états : ${report.total} comparaison(s) en dur (plafond ${max}). Par module : ${resume}.`);
  if (!process.argv.includes('--verifier')) {
    for (const t of report.trouves) console.log(`  ${t.fichier}:${t.ligne}  ${t.extrait}`);
  }
  if (process.argv.includes('--abaisser') && report.total < max) {
    fs.writeFileSync(CEILING_PATH, JSON.stringify({ etatsEnDur: report.total }, null, 2) + '\n');
    console.log(`Plafond abaissé à ${report.total}.`);
  }
  for (const p of problems) console.error(`✖ ${p}`);
  if (problems.length) process.exit(1);
}
