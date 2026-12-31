// Moteur — bilan du travail de la nuit (scripts/exploitation/nuit.mjs) : un fichier à côté des données du site, lu ici
// et affiché dans Réglages › État du site. Le site ne lance rien : il lit, et dit si la dernière nuit est à revoir.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Le fichier du bilan ; `SOCLE_ETAT_NUIT` en désigne un autre (essais). */
export const fichierDesNuits = () => process.env.SOCLE_ETAT_NUIT || fileURLToPath(new URL('../../../api/data/nuit.json', import.meta.url));

/** Au-delà, une nuit a été manquée : le poste était éteint, ou le travail n'est plus planifié. */
const RETARD_MS = 36 * 3600 * 1000;

/** Les nuits notées, de la plus récente à la plus ancienne ; aucune si le fichier manque ou ne se lit pas. */
export function lireNuits(fichier = fichierDesNuits()) {
  try {
    const { nuits } = JSON.parse(readFileSync(fichier, 'utf8'));
    return Array.isArray(nuits) ? nuits : [];
  } catch {
    return [];
  }
}

/**
 * L'état du travail de la nuit : `coupees` (SOCLE_SAUVEGARDES=non : l'exploitant n'en veut plus), `jamais` (aucune nuit notée), `retard` (la dernière date de plus de 36 heures), sinon
 * l'issue de la dernière nuit (`ok`, `anomalies`, `echec`).
 */
export function etatDesNuits({ fichier = fichierDesNuits(), maintenant = Date.now(), coupees = /^(?:non|0|off|false)$/i.test(process.env.SOCLE_SAUVEGARDES ?? '') } = {}) {
  const nuits = lireNuits(fichier);
  const derniere = nuits[0] ?? null;
  const etat = coupees ? 'coupees' : !derniere ? 'jamais' : maintenant - Date.parse(derniere.le) > RETARD_MS ? 'retard' : derniere.etat;
  const derniereSauvegarde = nuits.find((n) => n.restauration?.reussie) ?? null;
  return { etat, derniereSauvegardeLe: derniereSauvegarde?.le ?? null, nuits };
}
