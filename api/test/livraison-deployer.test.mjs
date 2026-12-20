import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import {
  analyserArgumentsDeploiement,
  comparerSemver,
  executerDeploiement,
  executerPreflight,
  extraireMajeurPg,
  genererScriptServeurLinux,
  lireSiteEnv,
  preparerSource,
  RACINE,
} from '../../scripts/livraison/deployer.mjs';
import { ETAPES_REQUISES, scellerAttestation, sha256Fichier } from '../../scripts/livraison/attestation.mjs';
import { createHttpHandler } from '../src/http.mjs';
import { adresseDesEssais, ouvrirBaseEssai } from '../../base-de-donnees/installation/base-essai.mjs';
import { createSocle } from '../src/socle/index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { installer } from '../../base-de-donnees/installation/installer.mjs';
import { createServer } from 'node:http';

test('deployer · semver, extraction PG, lecture site.env et validation des arguments', () => {
  assert.equal(comparerSemver('22.22.0', '22.22.0'), 0);
  assert.equal(comparerSemver('26.13.1', '22.22.0'), 1);
  assert.equal(comparerSemver('22.21.9', '22.22.0'), -1);
  assert.equal(extraireMajeurPg('psql (PostgreSQL) 17.12 (Homebrew)'), 17);
  assert.equal(extraireMajeurPg('16.4'), 16);

  const dir = mkdtempSync(join(tmpdir(), 'rjs-env-'));
  try {
    const f = join(dir, 'site.env');
    writeFileSync(f, '# commentaire\nSOCLE_AUTH=required\nSOCLE_PG_URL="postgres://localhost:5432/demo"\n');
    assert.deepEqual(lireSiteEnv(f), { SOCLE_AUTH: 'required', SOCLE_PG_URL: 'postgres://localhost:5432/demo' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  assert.throws(() => analyserArgumentsDeploiement(['--source', 'ftp']), /--source invalide/);
  assert.throws(() => analyserArgumentsDeploiement(['--cible', 'windows']), /--cible invalide/);
  assert.throws(() => analyserArgumentsDeploiement(['--cible', 'serveur']), /--hote/);

  const opts = analyserArgumentsDeploiement(['--source', 'local', '--cible', 'serveur', '--a-blanc', '--url-publique', 'https://demo.exemple']);
  assert.equal(opts.source, 'local');
  assert.equal(opts.cible, 'serveur');
  assert.equal(opts.aBlanc, true);
  assert.equal(opts.urlPublique, 'https://demo.exemple');
});

test('deployer · vérification SHA-256 paquet local, preflight et script serveur Linux syntaxiquement valide', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-pkg-'));
  try {
    const archivePath = join(dir, 'rjs-forecast-12345678.tar.gz');
    writeFileSync(archivePath, 'fausse-archive-tar-gz');
    const sha = await sha256Fichier(archivePath);
    const att = scellerAttestation({
      horodatage: '2026-12-20T12:00:00.000Z',
      certifie: true,
      commit: '1234567890abcdef1234567890abcdef12345678',
      versionInstallation: 'b'.repeat(64),
      archive: { fichier: 'rjs-forecast-12345678.tar.gz', octets: 21, sha256: sha },
      build: { sha256IndexHtml: '1'.repeat(64), sha256Manifest: '2'.repeat(64) },
      verdicts: ETAPES_REQUISES.map(id => ({ id, ok: true })),
    });
    writeFileSync(join(dir, 'attestation-livraison.json'), JSON.stringify(att, null, 2));

    // 1. Paquet local valide + déploiement à blanc vers serveur Linux
    const bilan = await executerDeploiement([
      '--source', 'local',
      '--cible', 'serveur',
      '--paquet', dir,
      '--hote', 'rjs@prod.exemple',
      '--dossier', '/opt/rjs-forecast',
      '--url-publique', 'https://forecast.exemple',
      '--a-blanc',
    ]);
    assert.equal(bilan.preflight.ok, true);
    assert.equal(bilan.source.attestationVerifiee, true);
    assert.equal(bilan.resultat.aBlanc, true);
    assert.equal(bilan.resultat.cible, 'serveur');

    const script = bilan.resultat.script;
    for (const attendu of ['sha256sum', 'PG_NUM', 'base:sauvegarder', 'base:mettre-a-jour', 'base:verifier', 'base:preparer', 'trap rollback ERR', 'ln -sfn', '/healthz', '/api/health', 'deploy-check.mjs']) {
      assert.ok(script.includes(attendu), `Script serveur Linux incomplet : manque « ${attendu} »`);
    }
    // Vérification syntaxique réelle par bash -n
    const syntax = spawnSync('bash', ['-n'], { input: script, encoding: 'utf8' });
    assert.equal(syntax.status, 0, `Erreur de syntaxe bash dans le script serveur : ${syntax.stderr}`);

    // 2. Même test en mode --source github --cible serveur --a-blanc
    const scriptGithub = genererScriptServeurLinux(
      analyserArgumentsDeploiement(['--source', 'github', '--cible', 'serveur', '--a-blanc']),
      { mode: 'github', repoUrl: 'https://github.com/rjsconseil/RJS_Forecast_Socle.git', commit: 'abcdef1234567890' },
    );
    assert.ok(scriptGithub.includes('git clone --mirror'));
    assert.equal(spawnSync('bash', ['-n'], { input: scriptGithub, encoding: 'utf8' }).status, 0);

    // 3. Altération de l'archive sur disque → refus immédiat avant déploiement
    writeFileSync(archivePath, 'archive-corrompue');
    await assert.rejects(
      preparerSource(analyserArgumentsDeploiement(['--source', 'local', '--cible', 'serveur', '--paquet', dir, '--a-blanc'])),
      /SHA-256 de l’archive divergent/,
    );

    // 4. Preflight cible Mac sur un dossier inexistant → échec explicite
    const preKo = executerPreflight(analyserArgumentsDeploiement(['--cible', 'mac', '--dossier', join(dir, 'inexistant'), '--a-blanc']));
    assert.equal(preKo.ok, false);
    assert.ok(preKo.controles.some((c) => c.id === 'dossier-cible' && !c.ok));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('admin/runtime · expose les compteurs d’exploitation du cache SQL (cacheSql)', async () => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const res = await fetch(`${base}/api/admin/runtime`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.cacheSql && typeof body.cacheSql === 'object', 'cacheSql doit être exposé sur /api/admin/runtime');
    assert.equal(typeof body.cacheSql.empreintes, 'number');
    assert.equal(typeof body.cacheSql.lancements, 'number');
    assert.equal(typeof body.cacheSql.tuplesMorts, 'number');
    assert.equal(typeof body.cacheSql.tailleOctets, 'number');
    assert.ok(body.cacheSql.tailleOctets >= 0);
  } finally {
    await handler.close();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  }
});

test('deploy/backup-pg.sh + restore-pg.sh · cycle complet sauvegarde/empreinte/restauration vérifiée et rejet altération', async (t) => {
  const hasPgDump = spawnSync('pg_dump', ['--version']).status === 0;
  const hasPgRestore = spawnSync('pg_restore', ['--version']).status === 0;
  if (!hasPgDump || !hasPgRestore) {
    t.skip('pg_dump/pg_restore indisponibles');
    return;
  }

  const baseUrl = new URL(adresseDesEssais());
  baseUrl.searchParams.delete('options');
  const adminUrl = new URL(baseUrl.href);
  adminUrl.pathname = '/postgres';

  const suffixe = `${process.pid}_${Date.now()}`;
  const dbSrc = `socle_bkp_src_${suffixe}`;
  const dbDst = `socle_bkp_dst_${suffixe}`;
  const urlSrc = new URL(baseUrl.href);
  urlSrc.pathname = `/${dbSrc}`;
  const urlDst = new URL(baseUrl.href);
  urlDst.pathname = `/${dbDst}`;

  const dir = mkdtempSync(join(tmpdir(), 'rjs-backup-test-'));
  const admin = new pg.Client({ connectionString: adminUrl.href });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${dbSrc}" TEMPLATE template0`);
    await admin.query(`CREATE DATABASE "${dbDst}" TEMPLATE template0`);
    await installer(urlSrc.href);
    const socle = await createSocle({ pgUrl: urlSrc.href, modules: SOCLE_MODULES });
    try {
      await socle.modules.users.createUser({
        requestKey: 'bkp-user-1',
        label: 'Témoin Sauvegarde',
        userType: 'individuel',
        openingStock: 4200,
      });
    } finally {
      await socle.close();
    }

    // 1. Sauvegarde via deploy/backup-pg.sh
    const bkp = spawnSync('bash', [join(RACINE, 'deploy/backup-pg.sh')], {
      cwd: RACINE,
      env: { ...process.env, SOCLE_PG_URL: urlSrc.href, BACKUP_DIR: dir },
      encoding: 'utf8',
    });
    assert.equal(bkp.status, 0, `backup-pg.sh échoué : ${bkp.stderr}\n${bkp.stdout}`);
    const match = /Sauvegarde créée : (.+\.dump)/.exec(bkp.stdout);
    assert.ok(match, `Sortie backup-pg.sh inattendue : ${bkp.stdout}`);
    const dumpPath = match[1].trim();

    // 2. Restauration vérifiée via deploy/restore-pg.sh dans dbDst (mode direct + mode compatibilité PG 16)
    const rst = spawnSync('bash', [join(RACINE, 'deploy/restore-pg.sh'), dumpPath], {
      cwd: RACINE,
      env: { ...process.env, TARGET_PG_URL: urlDst.href },
      encoding: 'utf8',
    });
    assert.equal(rst.status, 0, `restore-pg.sh échoué : ${rst.stderr}\n${rst.stdout}`);

    const rstCompat = spawnSync('bash', [join(RACINE, 'deploy/restore-pg.sh'), dumpPath], {
      cwd: RACINE,
      env: { ...process.env, TARGET_PG_URL: urlDst.href, FORCE_PG16_COMPAT: '1' },
      encoding: 'utf8',
    });
    assert.equal(rstCompat.status, 0, `restore-pg.sh (compat PG 16) échoué : ${rstCompat.stderr}\n${rstCompat.stdout}`);

    const check = new pg.Client({ connectionString: urlDst.href });
    await check.connect();
    try {
      const { rows } = await check.query('SELECT label FROM "SY_users"');
      assert.deepEqual(rows.map((r) => r.label), ['Témoin Sauvegarde']);
    } finally {
      await check.end();
    }

    // 3. Altération du fichier .sha256 → restore-pg.sh doit refuser avant tout pg_restore
    writeFileSync(`${dumpPath}.sha256`, `${'0'.repeat(64)}  ${dumpPath}\n`);
    const rstKo = spawnSync('bash', [join(RACINE, 'deploy/restore-pg.sh'), dumpPath], {
      cwd: RACINE,
      env: { ...process.env, TARGET_PG_URL: urlDst.href },
      encoding: 'utf8',
    });
    assert.notEqual(rstKo.status, 0);
    assert.match(rstKo.stderr, /Empreinte SHA-256 invalide/);
  } finally {
    for (const db of [dbDst, dbSrc]) {
      await admin.query(`DROP DATABASE IF EXISTS "${db}" WITH (FORCE)`).catch(() =>
        admin.query(`DROP DATABASE IF EXISTS "${db}"`).catch(() => {}));
    }
    await admin.end().catch(() => {});
    rmSync(dir, { recursive: true, force: true });
  }
});
