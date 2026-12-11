// Contrôle de la carte des réglages (api/src/socle/carte-des-reglages.mjs) : chaque page du site a son écran, et la carte
// relève, pour chaque page, les réglages qui la pilotent.
//   npm run controle:carte                 relevé par page
//   npm run controle:carte -- --verifier   échoue si une page n'a pas d'écran
//   npm run controle:carte -- --json       la carte entière
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function carteDuDepot() {
  const { createSocle } = await import('../api/src/socle/index.mjs');
  const { SOCLE_MODULES } = await import('../api/src/modules/index.mjs');
  const { carteDesReglages, clesConnues } = await import('../api/src/socle/carte-des-reglages.mjs');
  const { TEXTES_DE_TOUT_LE_SITE, texteDuSite } = await import('../api/src/socle/rjsf-texte/index.mjs');
  const { trousDe } = await import('../api/src/socle/rjsf-texte/moteur.mjs');
  const { SEUIL_PARAMETERS } = await import('../api/src/socle/seuils.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carte-'));
  const socle = await createSocle({ dataFile: path.join(dir, 'store.sqlite'), modules: SOCLE_MODULES });
  try {
    return carteDesReglages(clesConnues({ parametres: [...socle.parameters.defs.keys()], textes: TEXTES_DE_TOUT_LE_SITE, trousDe, seuils: SEUIL_PARAMETERS, libelle: (cle) => texteDuSite(cle) }));
  } finally {
    await socle.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const carte = await carteDuDepot();
  if (process.argv.includes('--json')) { console.log(JSON.stringify(carte, null, 2)); process.exit(0); }
  for (const p of carte.pages) {
    const t = Object.entries(p.totaux).map(([k, n]) => `${k} ${n}`).join(', ');
    console.log(`${p.url.padEnd(42)} ${String(p.label).padEnd(28)} ${p.composants.length} composants · ${t}`);
  }
  console.log(`\nCarte des réglages : ${carte.totaux.pages} pages ; réglages employés : ${carte.familles.map((f) => `${f.cle} ${carte.totaux[f.cle]}`).join(', ')}.`);
  if (carte.pagesSansEcran.length) console.log(`  Pages sans écran : ${carte.pagesSansEcran.join(', ')}`);
  console.log(`  Composants qu'aucune page n'atteint : ${carte.composantsHorsPages.length}`);
  if (process.argv.includes('--verifier') && carte.pagesSansEcran.length) {
    console.error(`✗ ${carte.pagesSansEcran.length} page(s) sans écran : la carte ne peut pas dire ce qui les pilote.`);
    process.exitCode = 1;
  }
}
