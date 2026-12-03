// Contrôle des calculs à l'écran (api/src/socle/calc/controle-ecrans.mjs) en ligne de commande.
//   npm run controle:calculs                 résumé et liste des chiffres calculés à l'écran
//   npm run controle:calculs -- --verifier   échoue si leur nombre dépasse le plafond (il ne peut que baisser)
//   npm run controle:calculs -- --abaisser   abaisse le plafond au compte actuel (PR en mode socle)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scan } from '../api/src/socle/calc/controle-ecrans.mjs';

export const CEILING_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'controle-calculs-plafond.json');
export const ceiling = () => JSON.parse(fs.readFileSync(CEILING_PATH, 'utf8')).calculsALEcran;

/** Dépassement du plafond des calculs faits à l'écran. */
export function verify(report = scan()) {
  const max = ceiling();
  const problems = report.totaux.calculs > max
    ? [`${report.totaux.calculs} chiffres calculés à l’écran, plus que le plafond (${max}). Fais calculer le nouveau chiffre par le serveur ou le registre des calculs, puis affiche-le tel quel.`]
    : [];
  return { problems, ceiling: max, calculs: report.totaux.calculs };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const report = scan();
  const { problems, ceiling: max, calculs } = verify(report);
  const t = report.totaux;
  console.log(`Contrôle des calculs : ${t.ecrans} écrans, ${t.affichages} chiffres affichés, ${t.registre} du registre, ${t.bruts} lus tels quels, ${calculs} calculés à l’écran (plafond ${max}), ${t.sansFormat} sans format du site. Conformité ${t.conformite} %.`);
  if (!process.argv.includes('--verifier')) {
    for (const e of report.ecrans.filter((x) => x.calculs)) {
      console.log(`\n${e.titre ?? e.composant} (${e.fichier}) : ${e.calculs}/${e.affichages}`);
      for (const d of e.detailCalculs) console.log(`  - ${d.expression} — ${d.raison}`);
    }
  }
  if (process.argv.includes('--abaisser') && calculs < max) {
    fs.writeFileSync(CEILING_PATH, JSON.stringify({ calculsALEcran: calculs }, null, 2) + '\n');
    console.log(`Plafond abaissé à ${calculs}.`);
  }
  for (const p of problems) console.error(p);
  if (problems.length) process.exit(1);
}
