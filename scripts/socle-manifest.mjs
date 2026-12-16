// Génère le manifeste de build du socle (api/generated/socle-manifest.json, DEC-02) :
// fige les données extraites des sources TypeScript (applications autonomes, carte des réglages,
// écrans de saisie, appels des textes, contrôle des écrans) afin que l'API puisse démarrer et
// servir toutes ses routes sans dépendre de la présence de web/src/app sur le serveur.
//
//   npm run socle:manifest
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSocle } from '../api/src/socle/index.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { readApplicationData } from '../api/src/socle/applications.mjs';
import { carteDesReglages, clesConnues } from '../api/src/socle/carte-des-reglages.mjs';
import { ecransDeSaisie, relevesDesSaisies } from '../api/src/socle/calc/champs-saisis.mjs';
import { scan as scanEcrans } from '../api/src/socle/calc/controle-ecrans.mjs';
import { appelsDesTextes } from '../api/src/socle/rjsf-texte/sources.mjs';
import { TEXTES_DE_TOUT_LE_SITE, texteDuSite } from '../api/src/socle/rjsf-texte/index.mjs';
import { trousDe } from '../api/src/socle/rjsf-texte/moteur.mjs';
import { SEUIL_PARAMETERS } from '../api/src/socle/seuils.mjs';
import { DEFAULT_MANIFEST_PATH } from '../api/src/socle/manifest.mjs';

export async function generateSocleManifest(outPath = DEFAULT_MANIFEST_PATH) {
  const applications = readApplicationData(undefined, { fresh: true });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'socle-manifest-'));
  const socle = await createSocle({ dataFile: path.join(dir, 'store.sqlite'), modules: SOCLE_MODULES });
  try {
    const carte = carteDesReglages(
      clesConnues({
        parametres: [...socle.parameters.defs.keys()],
        textes: TEXTES_DE_TOUT_LE_SITE,
        trousDe,
        seuils: SEUIL_PARAMETERS,
        libelle: (cle) => texteDuSite(cle),
      }),
      { fresh: true },
    );
    const relevesSaisies = relevesDesSaisies(undefined, { fresh: true });
    const champs = [...new Set(relevesSaisies.map((r) => r.champ))];
    const saisiesEcrans = Object.fromEntries(ecransDeSaisie(champs, undefined, { fresh: true }));
    const appelsTextes = Object.fromEntries(appelsDesTextes({ fresh: true }) ?? new Map());
    const controleEcrans = scanEcrans(undefined, { fresh: true });

    const manifest = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      applications,
      carte,
      relevesSaisies,
      saisiesEcrans,
      appelsTextes,
      controleEcrans,
    };
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`);
    return manifest;
  } finally {
    await socle.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const out = process.env.SOCLE_MANIFEST_PATH || DEFAULT_MANIFEST_PATH;
  const m = await generateSocleManifest(out);
  console.log(
    `✓ Manifeste socle généré (${path.relative(process.cwd(), out)}) : `
    + `${m.applications.length} application(s), ${m.carte?.totaux.pages ?? 0} pages, `
    + `${m.controleEcrans?.totaux.ecrans ?? 0} écrans contrôlés.`,
  );
}
