// DEC-02 · Découplage API ↔ Web : l'API démarre et sert toutes ses routes d'introspection et d'applications
// autonomes uniquement depuis le manifeste de build, même lorsque web/src/app est absent du disque.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { socleEssai } from './helpers.mjs';
import { createApplicationsModule } from '../src/modules/applications/index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { resetManifestCache } from '../../m_moteur/api/m_services/m_manifest.mjs';
import { generateSocleManifest } from '../../scripts/socle-manifest.mjs';

test('standalone API · démarre avec le manifeste quand web/src/app est absent et sert toutes les routes', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'standalone-api-'));
  const manifestFile = path.join(dir, 'socle-manifest.json');
  const absentWebDir = path.join(dir, 'web-absent');
  const prevManifest = process.env.SOCLE_MANIFEST_PATH;
  const prevWeb = process.env.SOCLE_WEB_DIR;
  const prevUse = process.env.SOCLE_USE_MANIFEST;

  try {
    await generateSocleManifest(manifestFile);
    process.env.SOCLE_MANIFEST_PATH = manifestFile;
    process.env.SOCLE_WEB_DIR = absentWebDir;
    delete process.env.SOCLE_USE_MANIFEST;
    resetManifestCache();

    const modules = SOCLE_MODULES.map((m) => (m.id === 'applications' ? createApplicationsModule() : m));
    const socle = await socleEssai({ modules });
    const handler = createHttpHandler(socle, { authMode: 'local' });
    const server = createServer(handler);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
      const get = async (p) => {
        const res = await chub.appelerRoute('GET', p);
        assert.equal(res.status, 200, `${p} (via CHUB) doit répondre 200 sans web/src/app`);
        return res.body;
      };
      const aa = await get('/api/aa');
      const apps = Array.isArray(aa) ? aa : aa.applications;
      assert.ok(Array.isArray(apps) && apps.length >= 1, 'applications autonomes chargées depuis le manifeste');
      const carte = await get('/api/admin/reglages/carte');
      assert.ok(carte.totaux.pages > 0, 'carte des réglages servie depuis le manifeste');
      const sources = await get('/api/admin/reglages/sources');
      assert.ok(sources.textes.length > 0, 'sources du contenu servies depuis le manifeste');
      const saisies = await get('/api/admin/reglages/saisies');
      assert.ok(saisies.totaux.champs > 0, 'champs saisis servis depuis le manifeste');
      const controle = await get('/api/admin/controle-ecrans');
      assert.ok(controle.totaux.ecrans > 0, 'contrôle des écrans servi depuis le manifeste');
    } finally {
      await handler.close();
      server.close();
      await socle.close();
    }

    // Sans manifeste ET sans web/src/app : aucun crash ENOENT au boot
    process.env.SOCLE_MANIFEST_PATH = path.join(dir, 'manifest-absent.json');
    resetManifestCache();
    const fallbackSocle = await socleEssai();
    await fallbackSocle.close();
  } finally {
    if (prevManifest === undefined) delete process.env.SOCLE_MANIFEST_PATH; else process.env.SOCLE_MANIFEST_PATH = prevManifest;
    if (prevWeb === undefined) delete process.env.SOCLE_WEB_DIR; else process.env.SOCLE_WEB_DIR = prevWeb;
    if (prevUse === undefined) delete process.env.SOCLE_USE_MANIFEST; else process.env.SOCLE_USE_MANIFEST = prevUse;
    resetManifestCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
