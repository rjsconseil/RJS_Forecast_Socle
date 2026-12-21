// CODE D'INSTALLATION DU MOTEUR — version de l'installation (empreinte SHA-256 des scripts du dépôt).
// Écrite dans M_store (« @installation ») ; le site la vérifie à l'ouverture.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CLE_VERSION = '@installation';
const RACINE = fileURLToPath(new URL('..', import.meta.url));
const DOSSIERS = ['moteur', 'objets', 'schema', 'installation'];
const FICHIERS_PARTAGES = [
  '../shared/etats.mjs',
  '../shared/diagnostics.mjs',
  '../shared/listes.mjs',
  '../api/src/socle/calc/catalogue/budget.mjs',
  '../api/src/socle/calc/catalogue/cycle.mjs',
  '../api/src/socle/calc/catalogue/financement.mjs',
  '../api/src/socle/calc/catalogue/patrimoine.mjs',
  '../api/src/socle/calc/catalogue/projets.mjs',
  '../api/src/modules/bpm/metrics.mjs',
  '../api/src/socle/seuils.mjs',
  '../api/src/socle/formats.mjs',
  '../api/src/socle/apparence.mjs',
  '../api/src/socle/vocabulaire.mjs',
];

function fichiers(dossier) {
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dossier, e.name);
    if (e.isDirectory()) return fichiers(chemin);
    return /\.(sql|mjs)$/.test(e.name) ? [chemin] : [];
  });
}

let memo = null;

/** Version des scripts d'installation présents dans le dépôt. */
export function versionInstallation() {
  if (memo) return memo;
  const hash = createHash('sha256');
  const liste = [
    ...DOSSIERS.flatMap((d) => fichiers(join(RACINE, d))).map((f) => relative(RACINE, f).split('\\').join('/')),
    ...FICHIERS_PARTAGES.filter((f) => existsSync(join(RACINE, f))),
  ].sort();
  for (const f of liste) hash.update(f).update('\0').update(readFileSync(join(RACINE, f))).update('\0');
  memo = hash.digest('hex');
  return memo;
}
