// Contrôle des calculs à l'écran (m_moteur/api/m_services/m_introspection/m_screen_control.mjs) en ligne de commande.
//   npm run controle:calculs                 résumé et liste des chiffres calculés à l'écran
//   npm run controle:calculs -- --verifier   échoue si leur nombre dépasse le plafond (il ne peut que baisser)
//   npm run controle:calculs -- --abaisser   abaisse les plafonds au compte actuel (PR en mode socle)
// Plafonds : chiffres calculés à l'écran (calculsALEcran), chiffres affichés sans format du site (sansFormat), champs sans nom (champsSansNom) et chiffres affichés que le
// serveur calcule hors du registre des calculs (champsServeur : ils doivent passer par calcul()/agregat() ou une
// métrique, m_moteur/api/m_settings/m_calculations.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../api/src/produit/champs.mjs';
import { scan } from '../m_moteur/api/m_services/m_introspection/m_screen_control.mjs';

export const CEILING_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'controle-calculs-plafond.json');
const plafonds = () => JSON.parse(fs.readFileSync(CEILING_PATH, 'utf8'));
export const ceiling = () => plafonds().calculsALEcran;

/**
 * Dépassement des plafonds : calculs faits à l'écran, et champs affichés sans nom dans le dictionnaire des champs
 * (api/src/produit/champs.mjs) ou dont la source est introuvable.
 */
export function verify(report = scan()) {
  const max = ceiling();
  const sansNomMax = plafonds().champsSansNom ?? 0;
  const t = report.totaux;
  const problems = [];
  if (t.calculs > max) problems.push(`${t.calculs} chiffres calculés à l’écran, plus que le plafond (${max}). Fais calculer le nouveau chiffre par le serveur ou le registre des calculs, puis affiche-le tel quel.`);
  const sansNom = report.champs.filter((c) => !c.nom).map((c) => c.champ);
  const serveurMax = plafonds().champsServeur;
  const serveur = t.parNature?.serveur ?? 0;
  if (serveurMax !== undefined && serveur > serveurMax) problems.push(`${serveur} chiffres affichés calculés par le serveur hors du registre, plus que le plafond (${serveurMax}). Déclare le calcul dans api/src/socle/calc/catalogue/ et appelle-le par son nom (calcul('…') ou agregat('…')).`);
  if (sansNom.length > sansNomMax) problems.push(`Champ(s) affiché(s) sans nom : ${sansNom.join(', ')}. Donne-leur un nom dans api/src/produit/champs.mjs (Réglages › Calculs de base › Dictionnaire des champs).`);
  const sansFormatMax = plafonds().sansFormat;
  if (sansFormatMax !== undefined && t.sansFormat > sansFormatMax) {
    const ou = report.ecrans.filter((e) => e.sansFormat).map((e) => `${e.fichier} (${e.detailSansFormat.join(', ')})`).join(' ; ');
    problems.push(`${t.sansFormat} chiffre(s) affiché(s) sans format du site, plus que le plafond (${sansFormatMax}) : ${ou}. Passe-les par un pipe du site (pct, cents, chiffre…) au lieu d’écrire « % » ou « € » à la main.`);
  }
  const sansSource = report.champs.filter((c) => c.nature === 'inconnue').map((c) => c.champ);
  if (sansSource.length) problems.push(`Champ(s) affiché(s) dont la source est introuvable : ${sansSource.join(', ')}. Déclare leur nature dans api/src/produit/champs.mjs.`);
  return { problems, ceiling: max, calculs: t.calculs, serveur, serveurMax };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const report = scan();
  const { problems, ceiling: max, calculs, serveur, serveurMax } = verify(report);
  const t = report.totaux;
  console.log(`Contrôle des calculs : ${t.ecrans} écrans, ${t.affichages} chiffres affichés, ${t.registre} du registre, ${t.bruts} lus tels quels, ${calculs} calculés à l’écran (plafond ${max}), ${t.sansFormat} sans format du site (plafond ${plafonds().sansFormat ?? '—'}). Conformité ${t.conformite} %. Sources nommées : ${t.nommes}/${t.affichages} (${t.couverture} %), ${t.champs} champs au dictionnaire, ${t.champsSansNom} sans nom, ${serveur} chiffres calculés par le serveur hors registre (plafond ${serveurMax ?? '—'}).`);
  if (!process.argv.includes('--verifier')) {
    for (const e of report.ecrans.filter((x) => x.calculs)) {
      console.log(`\n${e.titre ?? e.composant} (${e.fichier}) : ${e.calculs}/${e.affichages}`);
      for (const d of e.detailCalculs) console.log(`  - ${d.expression} — ${d.raison}`);
    }
  }
  if (process.argv.includes('--abaisser') && (calculs < max || (serveurMax !== undefined && serveur < serveurMax))) {
    fs.writeFileSync(CEILING_PATH, JSON.stringify({ ...plafonds(), calculsALEcran: Math.min(calculs, max), champsServeur: Math.min(serveur, serveurMax ?? serveur) }, null, 2) + '\n');
    console.log(`Plafonds abaissés : ${Math.min(calculs, max)} calculs à l’écran, ${Math.min(serveur, serveurMax ?? serveur)} chiffres du serveur hors registre.`);
  }
  for (const p of problems) console.error(p);
  if (problems.length) process.exit(1);
}
