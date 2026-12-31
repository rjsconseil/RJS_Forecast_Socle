// CODE D'INSTALLATION DU MOTEUR — version de l'installation (empreinte SHA-256 des scripts du dépôt).
// Écrite dans M_store (« @installation ») ; le site la vérifie à l'ouverture.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FICHES, fichiersDInstallation } from '../shared/m_registrations.mjs';

export const CLE_VERSION = '@installation';
const RACINE = fileURLToPath(new URL('../../base-de-donnees', import.meta.url));
const DOSSIERS = ['../m_moteur/base-de-donnees', 'objets', 'schema', 'installation', '../f_moteur/base-de-donnees', '../f_moteur/shared'];
const FICHIERS_PARTAGES = [
  '../shared/sections.json',
  '../m_moteur/shared/m_states.mjs',
  '../m_moteur/shared/m_diagnostics.mjs',
  '../m_moteur/shared/m_lists.mjs',
  '../shared/produit/etats.mjs',
  '../shared/produit/etats-partage.mjs',
  '../shared/produit/diagnostics.mjs',
  '../shared/produit/listes.mjs',
  '../api/src/produit/champs.mjs',
  '../api/src/produit/calculs/budget.mjs',
  '../api/src/produit/calculs/cycle.mjs',
  '../api/src/produit/calculs/financement.mjs',
  '../api/src/produit/calculs/partage.mjs',
  '../api/src/produit/calculs/patrimoine.mjs',
  '../api/src/produit/calculs/projets.mjs',
  '../api/src/modules/financement/parametres.mjs',
  '../m_moteur/api/m_settings/m_thresholds.mjs',
  '../m_moteur/api/m_settings/m_formats.mjs',
  '../m_moteur/api/m_settings/m_appearance.mjs',
  '../m_moteur/api/m_settings/m_vocabulary.mjs',
  // Ce dont la base dépend dans chaque application inscrite : dit par sa fiche.
  ...FICHES.flatMap((f) => fichiersDInstallation(f).map((chemin) => `../${chemin}`)),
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
  const liste = [...new Set([
    ...DOSSIERS.flatMap((d) => fichiers(join(RACINE, d))).map((f) => relative(RACINE, f).split('\\').join('/')),
    ...FICHIERS_PARTAGES.filter((f) => existsSync(join(RACINE, f))).map((f) => relative(RACINE, join(RACINE, f)).split('\\').join('/')),
  ])].sort();
  for (const f of liste) hash.update(f).update('\0').update(readFileSync(join(RACINE, f))).update('\0');
  memo = hash.digest('hex');
  return memo;
}
