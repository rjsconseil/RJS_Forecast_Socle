// Jeux de données des tests du site, application par application (`essais.jeuDuSite` de chaque fiche d'inscription).
// Chacun dans son propre processus : un jeu ouvre sa base d'essai et sa propre API.
//   npm run fixtures:web
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FICHES } from '../../m_moteur/shared/m_registrations.mjs';

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
for (const { essais } of FICHES) {
  if (!essais.jeuDuSite) continue;
  const { status } = spawnSync(process.execPath, [essais.jeuDuSite], { cwd: RACINE, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}
