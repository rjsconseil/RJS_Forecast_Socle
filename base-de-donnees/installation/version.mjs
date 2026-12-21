// CODE D'INSTALLATION DE LA BASE — version de l'installation.
// La version est l'empreinte (SHA-256) de tout ce qui installe la base : les objets SQL (objets/), la déclaration du
// schéma (schema/) et l'installateur (installation/). L'installateur l'écrit dans PARAM_store (« @installation ») ;
// le site la compare à celle de ses fichiers à l'ouverture et refuse une base installée par d'autres scripts.
// Une base se met à jour en la réinstallant puis en rechargeant ses données (npm run base:mettre-a-jour).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CLE_VERSION = '@installation';
const RACINE = fileURLToPath(new URL('..', import.meta.url));
const DOSSIERS = ['objets', 'schema', 'installation'];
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
    ...FICHIERS_PARTAGES,
  ].sort();
  for (const f of liste) hash.update(f).update('\0').update(readFileSync(join(RACINE, f))).update('\0');
  memo = hash.digest('hex');
  return memo;
}
