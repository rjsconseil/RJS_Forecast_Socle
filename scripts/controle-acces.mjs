// Contrôle du standard d'accès aux données dans les modules (api/src/modules) :
// une collection se lit par Object Management (om.get, om.list, om.by, om.owned), par les index mémorisés du socle
// (objectsWith, indexBy de socle/indexes.mjs) ou par une lecture nommée (socle.lecture) — jamais en parcourant ou en
// indexant directement l'état (`Object.values(state.budgets)`, `tx.draft.tasks[id]`).
//   npm run controle:acces                 résumé par module et liste des accès directs
//   npm run controle:acces -- --verifier   échoue si un compte dépasse son plafond (il ne peut que baisser)
//   npm run controle:acces -- --abaisser   abaisse les plafonds au compte actuel (PR en mode socle)
// Les déclarations de lectures (modules/<module>/lectures.mjs) sont le calcul sur brouillon du standard : non comptées.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const MODULES = path.join(here, '..', 'api', 'src', 'modules');
export const CEILING_PATH = path.join(here, 'controle-acces-plafond.json');
const ETAT = String.raw`(?:state|draft|tx\.draft|tx\.state)`;
const MOTIFS = {
  parcours: new RegExp(String.raw`Object\.(?:values|entries|keys)\(\s*${ETAT}\.(\w+)`, 'g'),
  indexDirect: new RegExp(String.raw`\b${ETAT}\.(\w+)\[`, 'g'),
};

const fichiers = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return fichiers(p);
  return e.name.endsWith('.mjs') && e.name !== 'lectures.mjs' ? [p] : [];
});

export function scan() {
  const acces = [];
  for (const f of fichiers(MODULES)) {
    const lignes = fs.readFileSync(f, 'utf8').split('\n');
    lignes.forEach((ligne, i) => {
      if (/^\s*(\/\/|\*)/.test(ligne)) return;
      for (const [sorte, motif] of Object.entries(MOTIFS)) {
        for (const m of ligne.matchAll(motif)) acces.push({ sorte, collection: m[1], fichier: path.relative(MODULES, f), ligne: i + 1 });
      }
    });
  }
  const totaux = Object.fromEntries(Object.keys(MOTIFS).map((s) => [s, acces.filter((a) => a.sorte === s).length]));
  return { acces, totaux };
}

const plafonds = () => JSON.parse(fs.readFileSync(CEILING_PATH, 'utf8'));

export function verify(report = scan()) {
  const max = plafonds();
  const problems = [];
  for (const [sorte, n] of Object.entries(report.totaux)) {
    if (n > (max[sorte] ?? 0)) problems.push(`${n} accès directs « ${sorte} » à l’état dans les modules, plus que le plafond (${max[sorte] ?? 0}). Lis la collection par om.get / om.list / om.by, objectsWith ou socle.lecture.`);
  }
  return { problems, max };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const report = scan();
  const { problems, max } = verify(report);
  const parModule = {};
  for (const a of report.acces) parModule[a.fichier.split(path.sep)[0]] = (parModule[a.fichier.split(path.sep)[0]] ?? 0) + 1;
  console.log(`Contrôle des accès : ${Object.entries(report.totaux).map(([s, n]) => `${n} ${s} (plafond ${max[s] ?? 0})`).join(', ')}. Par module : ${Object.entries(parModule).sort((a, b) => b[1] - a[1]).map(([m, n]) => `${m} ${n}`).join(', ')}.`);
  if (!process.argv.includes('--verifier')) for (const a of report.acces) console.log(`  ${a.sorte.padEnd(11)} ${a.fichier}:${a.ligne}  ${a.collection}`);
  if (process.argv.includes('--abaisser')) {
    const next = Object.fromEntries(Object.entries(report.totaux).map(([s, n]) => [s, Math.min(n, max[s] ?? n)]));
    fs.writeFileSync(CEILING_PATH, JSON.stringify(next, null, 2) + '\n');
    console.log(`Plafonds : ${JSON.stringify(next)}`);
  }
  for (const p of problems) console.error(p);
  if (problems.length) process.exit(1);
}
