// Contrôle statique du code de l'API (JavaScript sans compilation) : aucun nom inconnu, aucune importation ni variable
// locale inutilisée. S'appuie sur le vérificateur TypeScript du site (web/node_modules), en mode JavaScript, sans
// exiger de types : seules ces familles d'erreurs sont retenues.
//
//   npm run api:check
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const files = (dir) => (existsSync(dir) ? readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : name.endsWith('.mjs') ? [path] : [];
}) : []);
const RULES = {
  TS2304: 'nom inconnu', TS2552: 'nom inconnu', TS2448: 'variable utilisée avant sa déclaration',
  TS6133: 'déclaré mais jamais lu', TS6192: 'importation inutilisée', TS6198: 'éléments déstructurés inutilisés',
};
const NODE_GLOBALS = /Cannot find name '(process|Buffer)'/;
const SOCLE_TYPE_RULES = ['TS2339', 'TS2345'];
const SOCLE_TYPE_CEILING = 0;
const allFiles = [...files(join(root, 'api/src')), ...files(join(root, 'shared'))];
let output = '';
try {
  execFileSync(join(root, 'web/node_modules/.bin/tsc'), ['--allowJs', '--checkJs', '--noEmit', '--noUnusedLocals', '--target', 'es2022',
    '--module', 'nodenext', '--moduleResolution', 'nodenext', '--skipLibCheck', ...allFiles], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
} catch (err) {
  // Un outil absent, interrompu ou à sortie tronquée ne fournit aucun diagnostic fiable.
  if (err.code || err.signal || !err.stdout || !/error TS\d+:/.test(err.stdout)) throw err;
  output = String(err.stdout);
}
const lines = output.split('\n');
const found = lines.filter((line) => Object.keys(RULES).some((code) => line.includes(`error ${code}:`)) && !NODE_GLOBALS.test(line));
const socleTypeErrors = lines.filter((line) => line.startsWith('api/src/moteur/') && SOCLE_TYPE_RULES.some((code) => line.includes(`error ${code}:`)));
const count = allFiles.length;
if (found.length) {
  console.error(`✗ ${found.length} écart(s) dans ${count} fichiers de l'API et shared :\n- ${found.join('\n- ')}`);
  process.exit(1);
}
if (socleTypeErrors.length > SOCLE_TYPE_CEILING) {
  console.error(`✗ Régression de typage dans api/src/moteur/ (${socleTypeErrors.length} > plafond ${SOCLE_TYPE_CEILING}) :\n- ${socleTypeErrors.slice(0, 10).join('\n- ')}`);
  process.exit(1);
}
console.log(`✓ API + shared : ${count} fichiers, aucun nom inconnu, aucune importation ni variable inutilisée (moteur TS2339/TS2345 : ${socleTypeErrors.length}/${SOCLE_TYPE_CEILING}).`);
