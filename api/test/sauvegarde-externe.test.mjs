import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { avecBase, copierHorsDuPoste, eprouver, ficheDitChiffre, ficheDitExterne } from '../../base-de-donnees/scripts/sauvegarde.mjs';

const permis = { chiffre: () => true, autreDisque: () => true };

async function avecDossiers(fn) {
  const racine = mkdtempSync(join(tmpdir(), 'rjs-sauvegarde-'));
  const dossier = join(racine, 'poste');
  const externe = join(racine, 'disque');
  mkdirSync(dossier);
  mkdirSync(externe);
  try { return await fn({ racine, dossier, externe }); } finally { rmSync(racine, { recursive: true, force: true }); }
}

test('copie hors du poste · refus explicites, sans jamais créer le dossier d’un disque débranché', () => avecDossiers(async ({ racine, dossier, externe }) => {
  writeFileSync(join(dossier, 'a.dump'), 'contenu');
  assert.equal((await copierHorsDuPoste(null, { dossier })).etat, 'non-configuree');
  const absent = join(racine, 'absent');
  assert.equal((await copierHorsDuPoste(absent, { dossier, ...permis })).etat, 'disque-absent');
  assert.equal(existsSync(absent), false);
  assert.equal((await copierHorsDuPoste('relatif', { dossier, ...permis })).etat, 'refusee');
  const memeDisque = await copierHorsDuPoste(externe, { dossier, chiffre: () => true });
  assert.match(memeDisque.message, /même disque/);
  const enClair = await copierHorsDuPoste(externe, { dossier, ...permis, chiffre: () => false });
  assert.match(enClair.message, /pas chiffré/);
  assert.deepEqual(readdirSync(externe), []);
}));

test('copie hors du poste · fiche macOS du volume : externe et chiffré', () => {
  const fiche = (interne, chiffre, bus = 'USB') => `<dict>\n\t<key>BusProtocol</key>\n\t<string>${bus}</string>\n\t<key>Encryption</key>\n\t<true/>\n\t<key>FileVault</key>\n\t<${chiffre}/>\n\t<key>Internal</key>\n\t<${interne}/>\n</dict>`;
  assert.equal(ficheDitExterne(fiche(false, true)), true);
  assert.equal(ficheDitExterne(fiche(true, true)), false);
  assert.equal(ficheDitExterne(fiche(false, true, 'Disk Image')), false);
  assert.equal(ficheDitChiffre(fiche(false, true)), true);
  assert.equal(ficheDitChiffre(fiche(false, false)), false);
  assert.equal(ficheDitChiffre('') || ficheDitExterne(''), false);
});

test('copie hors du poste · rattrapage, relecture et refus d’une sauvegarde altérée', () => avecDossiers(async ({ dossier, externe }) => {
  writeFileSync(join(dossier, 'a.dump'), 'premier');
  writeFileSync(join(dossier, 'ancien.sql'), 'ancien format');
  const options = { dossier, ...permis };
  assert.deepEqual((await copierHorsDuPoste(externe, options)).copiees, ['a.dump', 'ancien.sql']);
  assert.equal(readFileSync(join(externe, 'a.dump'), 'utf8'), 'premier');
  assert.equal(statSync(join(externe, 'a.dump')).mode & 0o777, 0o600);
  assert.match(readFileSync(join(externe, 'a.dump.sha256'), 'utf8'), /^[0-9a-f]{64} {2}a\.dump\n$/);
  assert.deepEqual((await copierHorsDuPoste(externe, options)).copiees, []);
  // Une copie tronquée (disque retiré trop tôt) est refaite.
  writeFileSync(join(externe, 'a.dump'), 'pre');
  assert.deepEqual((await copierHorsDuPoste(externe, options)).copiees, ['a.dump']);
  assert.equal((await copierHorsDuPoste(externe, { ...options, sousDossier: 'anciennes' })).dossier, join(externe, 'anciennes'));
  assert.equal(readFileSync(join(externe, 'anciennes', 'a.dump'), 'utf8'), 'premier');
  writeFileSync(join(dossier, 'b.dump'), 'altéré');
  writeFileSync(join(dossier, 'b.dump.sha256'), `${'0'.repeat(64)}  b.dump\n`);
  const bilan = await copierHorsDuPoste(externe, options);
  assert.equal(bilan.etat, 'echec');
  assert.match(bilan.message, /b\.dump/);
  assert.equal(existsSync(join(externe, 'b.dump')), false);
}));

test('épreuve de restauration · la copie rend toutes les tables, une copie altérée est refusée, aucune base ne reste', () => avecDossiers(async ({ dossier, externe }) => {
  const adresse = new URL(adresseDesEssais());
  adresse.searchParams.delete('options');
  const nom = `epreuve_src_${process.pid}_${Date.now()}`;
  const url = avecBase(adresse.href, nom);
  const admin = new pg.Client({ connectionString: avecBase(adresse.href, 'postgres') });
  await admin.connect();
  const restes = async () => (await admin.query(
    'SELECT datname FROM pg_database WHERE datname LIKE $1::text', [`essai_restauration_%_${process.pid}`])).rows;
  try {
    await admin.query(`CREATE DATABASE "${nom}" TEMPLATE template0`);
    await installer(url);
    const copier = (cible, options) => copierHorsDuPoste(cible, { ...options, ...permis });
    const bilan = await eprouver(url, { externe, dossier, copier });
    assert.equal(bilan.reussie, true);
    assert.equal(bilan.restaureeDepuis, join(externe, basename(bilan.sauvegarde.fichier)));
    assert.ok(bilan.tablesEtSequencesIdentiques > 50);
    assert.deepEqual(await restes(), []);

    const abimer = async (cible, options) => {
      const r = await copier(cible, options);
      appendFileSync(join(cible, r.copiees.at(-1)), 'x');
      return r;
    };
    await new Promise((r) => setTimeout(r, 1100));
    await assert.rejects(eprouver(url, { externe, dossier, copier: abimer }), /Empreinte SHA-256 invalide/);
    assert.deepEqual(await restes(), []);
  } finally {
    await admin.query(`DROP DATABASE IF EXISTS "${nom}"`);
    await admin.end();
  }
}));

test('restore-pg.sh · une ancienne sauvegarde .sql est refusée avec la marche à suivre', () => avecDossiers(({ dossier }) => {
  const fichier = join(dossier, 'ancien.sql');
  writeFileSync(fichier, 'SELECT 1;');
  const r = spawnSync('bash', ['deploy/restore-pg.sh', fichier], {
    cwd: new URL('../..', import.meta.url), encoding: 'utf8', env: { ...process.env, TARGET_PG_URL: 'postgres://inutilise/x' },
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /psql --single-transaction/);
}));
