// Le travail de la nuit (scripts/exploitation/nuit.mjs) sur une base jetable : sauvegarde restaurée et comparée,
// contrôles d'intégrité, rotation, bilan lu par le site ; puis les automatismes du Mac.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import pg from 'pg';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { preparer } from '../../m_moteur/base-de-donnees/m_prepare.mjs';
import { avecBase, avecClient } from '../../base-de-donnees/scripts/sauvegarde.mjs';
import { agents } from '../../scripts/exploitation/automatismes-mac.mjs';
import { attendreLaBase } from '../../scripts/exploitation/demarrer-site.mjs';
import { controlerIntegrite, faireTourner, travaillerLaNuit } from '../../scripts/exploitation/nuit.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { etatDesNuits } from '../../m_moteur/api/m_services/m_night.mjs';
import { runBpmFunctionalScenarios } from '../scripts/bpm-functional-scenarios.mjs';

async function avecDossier(fn) {
  const dossier = mkdtempSync(join(tmpdir(), 'rjs-nuit-'));
  try { return await fn(dossier); } finally { rmSync(dossier, { recursive: true, force: true }); }
}

test('la nuit · données saines, puis résultat gardé faux et lien métier cassé, puis base inaccessible', { timeout: 300000 }, () => avecDossier(async (dossier) => {
  const adresse = new URL(adresseDesEssais());
  adresse.searchParams.delete('options');
  const nom = `nuit_src_${process.pid}_${Date.now()}`;
  const url = avecBase(adresse.href, nom);
  const admin = new pg.Client({ connectionString: avecBase(adresse.href, 'postgres') });
  await admin.connect();
  const fichier = join(dossier, 'nuit.json');
  const notes = [];
  const nuit = () => travaillerLaNuit(url, { dossier: join(dossier, 'nuit'), fichier, garder: 5, notifier: (t) => notes.push(t) });
  try {
    await admin.query(`CREATE DATABASE "${nom}" TEMPLATE template0`);
    await installer(url);
    const socle = await createSocle({ pgUrl: url, modules: SOCLE_MODULES });
    try {
      await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
      const recette = await runBpmFunctionalScenarios(socle);
      assert.equal(recette.failed ?? 0, 0);
    } finally { await socle.close(); }

    // Base tout juste réinstallée : aucun résultat gardé. Le contrôle en prépare sur la copie, jamais « ok » à vide.
    const vider = () => avecClient(url, async (c) => {
      const { rows } = await c.query('SELECT "tableResultat" AS t FROM "M_procedures" WHERE "tableResultat" IS NOT NULL');
      for (const { t } of rows) await c.query(`TRUNCATE "${t}"`);
      await c.query('TRUNCATE "M_fingerprints" CASCADE');
    });
    await vider();
    const sansResultat = await nuit();
    assert.equal(sansResultat.etat, 'ok');
    assert.ok(sansResultat.integrite.resultatsRecalcules > 20);
    await new Promise((r) => setTimeout(r, 1100)); // deux sauvegardes ne portent pas la même seconde

    const saine = await nuit();
    assert.deepEqual({ etat: saine.etat, erreurs: saine.erreurs, anomalies: saine.integrite.anomalies }, { etat: 'ok', erreurs: [], anomalies: [] });
    assert.ok(saine.restauration.tables > 100);
    assert.ok(saine.integrite.resultatsRecalcules > 20 && saine.integrite.controles > saine.integrite.resultatsRecalcules);
    assert.equal(saine.preparation.profils > 0, true);
    assert.equal(etatDesNuits({ fichier }).etat, 'ok');
    assert.deepEqual(notes, []);

    // Un résultat gardé qui ne vient plus du calcul, et une capitalisation qui ne suit plus sa clôture.
    await avecClient(url, async (c) => {
      const r = await c.query(`UPDATE "CL_res_periodes" SET rank = rank + 1 WHERE ctid = (SELECT ctid FROM "CL_res_periodes" LIMIT 1)`);
      assert.equal(r.rowCount, 1);
      const k = await c.query(`UPDATE "PT_capitalizations" SET "amountCents" = "amountCents" + 1 WHERE "sourceKind" = 'closure'`);
      assert.ok(k.rowCount > 0);
    });
    const { anomalies } = await controlerIntegrite(url);
    assert.ok(anomalies.some((a) => a.regle === 'CALCUL-GARDE' && a.message.includes('PROC_CL_periodes')));
    assert.ok(anomalies.some((a) => a.regle === 'CLO-01'));
    await new Promise((r) => setTimeout(r, 1100)); // deux sauvegardes ne portent pas la même seconde
    assert.equal((await nuit()).etat, 'anomalies');
    assert.equal(etatDesNuits({ fichier }).etat, 'anomalies');
    assert.match(notes.at(-1), /anomalie/);
    assert.deepEqual((await admin.query('SELECT datname FROM pg_database WHERE datname LIKE $1::text', [`essai_restauration_%_${process.pid}`])).rows, []);
  } finally {
    await admin.query(`DROP DATABASE IF EXISTS "${nom}" WITH (FORCE)`);
    await admin.end();
  }

  // Base disparue : l'échec est noté et signalé, rien n'est retiré, l'adresse n'est jamais écrite.
  const gardees = readdirSync(join(dossier, 'nuit')).length;
  const ratee = await nuit();
  assert.equal(ratee.etat, 'echec');
  assert.deepEqual(ratee.erreurs.map((e) => e.etape), ['sauvegarde', 'preparation']);
  assert.equal(readdirSync(join(dossier, 'nuit')).length, gardees);
  assert.match(notes.at(-1), /échoué/);
  assert.doesNotMatch(readFileSync(fichier, 'utf8'), /postgres:\/\//);
  const etat = etatDesNuits({ fichier });
  assert.deepEqual([etat.etat, etat.nuits.length, etat.derniereSauvegardeLe === etat.nuits[1].le], ['echec', 4, true]);
}));

test('la nuit · la rotation ne retire que les plus anciennes sauvegardes de la nuit de cette base', () => avecDossier((dossier) => {
  const nuits = ['20261201_023000', '20261202_023000', '20261203_023000'].map((d) => `site-nuit-${d}.dump`);
  const autres = ['site-sauvegarde-20261101_120000.dump', 'autre-nuit-20261101_023000.dump', 'site-nuit-notes.dump'];
  for (const n of [...nuits, ...autres]) { writeFileSync(join(dossier, n), n); writeFileSync(join(dossier, `${n}.sha256`), n); }
  assert.deepEqual(faireTourner(dossier, 'site', 2), { gardees: 2, retirees: 1 });
  assert.equal(existsSync(join(dossier, nuits[0])) || existsSync(join(dossier, `${nuits[0]}.sha256`)), false);
  for (const n of [...nuits.slice(1), ...autres]) assert.ok(existsSync(join(dossier, n)), n);
  assert.throws(() => faireTourner(dossier, 'site', 0), /invalide/);
}));

test('état des nuits · jamais lancé, fichier illisible, nuit manquée', () => avecDossier((dossier) => {
  const fichier = join(dossier, 'nuit.json');
  assert.deepEqual(etatDesNuits({ fichier }), { etat: 'jamais', derniereSauvegardeLe: null, nuits: [] });
  writeFileSync(fichier, 'abîmé');
  assert.equal(etatDesNuits({ fichier }).etat, 'jamais');
  const le = '2026-12-20T02:30:00.000Z';
  writeFileSync(fichier, JSON.stringify({ version: 1, nuits: [{ le, etat: 'ok', restauration: { reussie: true } }] }));
  assert.equal(etatDesNuits({ fichier, maintenant: Date.parse('2026-12-21T10:00:00Z') }).etat, 'ok');
  assert.equal(etatDesNuits({ fichier, maintenant: Date.parse('2026-12-22T10:00:00Z') }).etat, 'retard');
}));

test('automatismes du Mac · deux agents aux chemins du poste, sans secret, et une base absente ne lance pas le site', async () => {
  const [site, nuit] = agents({ racine: '/Users/a & b/Site', node: '/opt/node', chemins: ['/opt', '/usr/bin'], journaux: '/tmp/j' });
  for (const a of [site, nuit]) {
    assert.match(a.plist, /<string>\/Users\/a &amp; b\/Site<\/string>/);
    assert.match(a.plist, /<key>PATH<\/key>\s*<string>\/opt:\/usr\/bin<\/string>/);
    assert.doesNotMatch(a.plist, /SOCLE_PG_URL|KeepAlive/);
    // Un plist mal formé serait refusé par macOS : contrôle de la forme XML.
    execFileSync('python3', ['-c', 'import plistlib,sys; p=plistlib.loads(sys.stdin.buffer.read()); assert p["RunAtLoad"] and p["Label"]'], { input: a.plist });
  }
  assert.doesNotMatch(site.plist, /StartCalendarInterval/);
  assert.match(nuit.plist, /<key>Hour<\/key>\s*<integer>3<\/integer>\s*<key>Minute<\/key>\s*<integer>30<\/integer>/);
  assert.equal(await attendreLaBase('postgres://x@127.0.0.1:1/x', { attenteMs: 50, pas: 20 }), false);
});

test('sauvegardes coupées · la nuit ne sauvegarde rien, et les commandes refusent sans --forcer', async () => avecDossier(async (dossier) => {
  const avant = process.env.SOCLE_SAUVEGARDES;
  process.env.SOCLE_SAUVEGARDES = 'non';
  try {
    const fichier = join(dossier, 'nuit.json');
    const absente = 'postgres://personne@127.0.0.1:1/absente';
    const bilan = await travaillerLaNuit(absente, { dossier: join(dossier, 'nuit'), fichier, notifier: () => {} });
    assert.equal(bilan.sauvegardesCoupees, true);
    assert.equal(bilan.sauvegarde, null);
    assert.deepEqual(bilan.erreurs.map((e) => e.etape), ['preparation'], 'la sauvegarde n’est pas tentée');
    assert.equal(etatDesNuits({ fichier }).etat, 'coupees');
    for (const commande of ['sauvegarder', 'eprouver']) {
      const r = spawnSync(process.execPath, [fileURLToPath(new URL('../../base-de-donnees/scripts/base.mjs', import.meta.url)), commande, '--url', absente], { encoding: 'utf8' });
      assert.equal(r.status, 1);
      assert.match(r.stderr, /coupées/);
    }
  } finally {
    if (avant === undefined) delete process.env.SOCLE_SAUVEGARDES;
    else process.env.SOCLE_SAUVEGARDES = avant;
  }
}));
