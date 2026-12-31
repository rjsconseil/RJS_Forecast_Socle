// Génère le manifeste de build du socle (api/generated/socle-manifest.json, DEC-02) :
// fige les données extraites des sources TypeScript (applications autonomes, carte des réglages,
// écrans de saisie, appels des textes, contrôle des écrans) afin que l'API puisse démarrer et
// servir toutes ses routes sans dépendre de la présence de web/src/app sur le serveur.
//
//   npm run socle:manifest
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSocle } from '../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { readApplicationData } from '../m_moteur/api/m_services/m_applications.mjs';
import '../api/src/produit/carte.mjs';
import { carteDesReglages, clesConnues } from '../m_moteur/api/m_services/m_introspection/m_settings_map.mjs';
import { ecransDeSaisie, relevesDesSaisies } from '../m_moteur/api/m_settings/m_input_fields.mjs';
import { scan as scanEcrans } from '../m_moteur/api/m_services/m_introspection/m_screen_control.mjs';
import { appelsDesTextes } from '../m_moteur/api/m_services/m_text/m_sources.mjs';
import { TEXTES_DE_TOUT_LE_SITE, texteDuSite } from '../m_moteur/api/m_services/m_text/m_index.mjs';
import { trousDe } from '../m_moteur/shared/m_text.mjs';
import { SEUIL_PARAMETERS } from '../m_moteur/api/m_settings/m_thresholds.mjs';
import { DEFAULT_MANIFEST_PATH } from '../m_moteur/api/m_services/m_manifest.mjs';

export async function generateSocleManifest(outPath = DEFAULT_MANIFEST_PATH) {
  const applications = readApplicationData(undefined, { fresh: true });
  const socle = await createSocle({ modules: SOCLE_MODULES, sansBase: true });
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
