// Preuve boîte noire d'empaquetage autonome des deux moteurs (@rjs/moteur-site & @rjs/moteur-financement).
// Construit les deux paquets hors dépôt (dans /tmp), vérifie zéro import croisé, importe leurs exports officiels
// et exécute un cycle complet installation → écriture → calcul → désinstallation sur PostgreSQL 17.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { empaqueterTousLesMoteurs } from '../../scripts/empaqueter-moteurs.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

test('packaging autonome : @rjs/moteur-site et @rjs/moteur-financement sortent séparément et tournent sur PG 17 vierge', async (t) => {
  const horsDepot = mkdtempSync(join(tmpdir(), 'rjs-pkg-moteurs-'));
  const essai = await ouvrirBaseEssai();
  const schemaFin = `pkg_fin_${Date.now().toString(36)}`;
  const pool = new pg.Pool({ connectionString: essai.url });

  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schemaFin}" CASCADE`).catch(() => {});
    await pool.end();
    await essai.supprimer();
    rmSync(horsDepot, { recursive: true, force: true });
  });

  // 1. Construction hors dépôt + vérification hermétique (0 import hors paquet, 0 lien M_ ↔ F_).
  symlinkSync(resolve(import.meta.dirname, '../../node_modules'), join(horsDepot, 'node_modules'), 'dir');
  const { site, fin } = empaqueterTousLesMoteurs({ sortie: horsDepot });
  assert.ok(site.fichiers >= 90, 'moteur-site complet');
  assert.ok(fin.fichiers >= 55, 'moteur-financement complet');
  assert.equal(site.manifest.name, '@rjs/moteur-site');
  assert.equal(fin.manifest.name, '@rjs/moteur-financement');

  // 2. Exécution réelle du paquet @rjs/moteur-financement extrait hors dépôt.
  const finAssembly = await import(pathToFileURL(join(fin.dir, 'shared/f_assembly.mjs')).href);
  const finInstaller = await import(pathToFileURL(join(fin.dir, 'base-de-donnees/f_installer.mjs')).href);
  const finEngineMod = await import(pathToFileURL(join(fin.dir, 'api/f_engine.mjs')).href);

  const assembly = finAssembly.f_assemble({ locale: 'en' });
  const client = await pool.connect();
  try {
    const inst = await finInstaller.f_install(client, { assembly, schema: schemaFin });
    assert.equal(inst.changed, true);
  } finally {
    client.release();
  }

  const engine = finEngineMod.f_createEngine({ pool, schema: schemaFin, locale: 'en' });
  const ctx = { userId: 'usr_tiers_1' };
  const cree = await engine.envelopes.createEnvelope(ctx, {
    targetType: 'mission',
    targetId: 'mis_1',
    amount: 1500,
    requestKey: 'pkg-env-1',
  });
  const detail = await engine.envelopes.readEnvelope(ctx, cree.envelope.id);
  assert.equal(detail.figures.ceilingCents, 150000);
  assert.equal(detail.figures.availableCents, 150000);

  const clientDes = await pool.connect();
  try {
    const suppr = await finInstaller.f_uninstall(clientDes, { schema: schemaFin, data: true });
    assert.equal(suppr, true);
  } finally {
    clientDes.release();
  }

  // 3. Exécution réelle du paquet @rjs/moteur-site extrait hors dépôt (installation autonome sur schéma vierge + désinstallation).
  const siteAutonome = await import(pathToFileURL(join(site.dir, 'm_moteur/base-de-donnees/m_standalone.mjs')).href);
  const siteManifeste = await import(pathToFileURL(join(site.dir, 'm_moteur/api/m_engine_manifest.mjs')).href);
  assert.equal(siteManifeste.M_ENGINE_VERSION, site.manifest.version);

  const schemaSite = `pkg_site_${Date.now().toString(36)}`;
  await pool.query(`CREATE SCHEMA "${schemaSite}"`);
  const baseSiteUrl = new URL(process.env.SOCLE_PG_URL_ESSAIS);
  baseSiteUrl.searchParams.set('options', `-c search_path=${schemaSite}`);
  try {
    const instSite = await siteAutonome.m_installStandalone(baseSiteUrl.toString(), {
      modules: [],
      organes: [],
      reglages: [{ cle: 'app.seuil', valeur: 42, type: 'integer', portee: 'global' }],
    });
    assert.ok(instSite.version, 'version installée par le paquet autonome @rjs/moteur-site');
    const retrait = await siteAutonome.m_uninstallStandalone(baseSiteUrl.toString(), { conserverDonnees: false });
    assert.equal(retrait.desinstalle, true);
  } finally {
    await pool.query(`DROP SCHEMA IF EXISTS "${schemaSite}" CASCADE`).catch(() => {});
  }
});
