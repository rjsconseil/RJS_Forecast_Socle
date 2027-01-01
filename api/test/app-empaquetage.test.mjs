// Banc de test du protocole commun inter-outils et du cycle complet d'empaquetage / installation / désinstallation N3.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import {
  construireCarteOutilDepuisFiche,
  DEMANDES_PROTOCOLE_EXPLOITATION,
  normaliserArticleKb,
  normaliserEvenementMco,
  normaliserEvenementTicket,
  PROTOCOLE_CHUB_COMPAT,
  PROTOCOLE_KB_SCHEMA,
  PROTOCOLE_OUTILS_VERSION,
  validerCarteOutil,
  validerExportKb,
} from '../../shared/produit/protocole-outils.mjs';
import { chargerFicheApplication, empaqueterApplication } from '../../scripts/empaqueter-application.mjs';
import {
  desinstallerApplication,
  installerApplication,
  purgerDonneesApplication,
  verifierPaquetApplication,
} from '../../scripts/installer-application.mjs';

function dossierTemporaire(prefixe) {
  return mkdtempSync(join(tmpdir(), prefixe));
}

test('protocole-outils : valide les cartes outils, événements tickets/MCO, articles et export KB', () => {
  assert.equal(PROTOCOLE_OUTILS_VERSION, 'rjs-forecast-tool/1.0');
  assert.equal(PROTOCOLE_KB_SCHEMA, 'rjs-forecast-kb/1.0');
  assert.equal(DEMANDES_PROTOCOLE_EXPLOITATION.declarerOutil, 'CHUB.PRG.OUTILS.ENREGISTRER');

  const carteOk = validerCarteOutil({
    code: 'exp-p1-deploy',
    title: 'Déploiement & Recette',
    categorie: 'exploitation',
    moteur: 'exploitation',
    schemaName: 'Operations',
    routePath: '/exploitation/deploiement',
    version: '1.0.0',
    protocolVersion: PROTOCOLE_CHUB_COMPAT,
    status: 'planifie',
    capabilities: ['deploiement', 'certification', 'deploiement'],
  });
  assert.equal(carteOk.ok, true);
  assert.equal(carteOk.valeur.code, 'EXP-P1-DEPLOY');
  assert.deepEqual(carteOk.valeur.capabilities, ['deploiement', 'certification']);

  const carteKo = validerCarteOutil({
    code: '!',
    title: '',
    categorie: 'inconnue',
    routePath: 'sans-slash',
    version: 'pas-semver',
  });
  assert.equal(carteKo.ok, false);
  assert.ok(carteKo.erreurs.length >= 4);

  const { fiche } = chargerFicheApplication('programme');
  const carteAuto = construireCarteOutilDepuisFiche(fiche, { version: '1.3.0' });
  assert.equal(carteAuto.code, 'EXP-PROGRAMME');
  assert.equal(carteAuto.routePath, '/programme');
  assert.equal(carteAuto.moteur, 'exploitation');
  assert.equal(carteAuto.schemaName, 'Program');

  const ticket = normaliserEvenementTicket({
    title: 'Sauvegarde externe absente',
    component: 'sauvegarde',
    severity: 'P1',
    description: 'Variable externe manquante sur le serveur Mac.',
  });
  assert.equal(ticket.ok, true);
  assert.equal(ticket.valeur.ticketType, 'incident');
  assert.equal(normaliserEvenementTicket({ title: '', severity: 'P9' }).ok, false);

  const mco = normaliserEvenementMco({
    taskId: 'mco_1',
    outcome: 'fail',
    triggerMode: 'nuit',
    durationMs: 420,
    summary: 'Anomalie détectée',
  });
  assert.equal(mco.ok, true);
  assert.equal(mco.valeur.durationMs, 420);
  assert.equal(normaliserEvenementMco({ taskId: 'mco_1', outcome: 'boom', durationMs: -5 }).ok, false);

  const kb = normaliserArticleKb({
    title: 'Relancer le service Mac',
    category: 'runbook',
    summary: 'Procédure launchctl',
    content: 'bootout puis bootstrap',
    tags: ['mac', 'launchctl', 'mac'],
  });
  assert.equal(kb.ok, true);
  assert.deepEqual(kb.valeur.tags, ['mac', 'launchctl']);
  assert.equal(normaliserArticleKb({ title: 'Incomplet', category: 'invalide' }).ok, false);

  assert.equal(validerExportKb({
    schema: PROTOCOLE_KB_SCHEMA,
    exportedAt: '2026-12-27T09:00:00.000Z',
    total: 1,
    articles: [{ code: 'KB-001', title: 'Runbook', category: 'runbook' }],
  }).ok, true);

  assert.equal(validerExportKb({
    schema: 'autre/0.1',
    exportedAt: '',
    total: 2,
    articles: [{ code: '', title: '', category: 'invalide' }],
  }).ok, false);
});

test('empaquetage N3 : produit un paquet programme intègre, rejette toute altération SHA-256 et installe/désinstalle sans résidu', () => {
  const dirPaquets = dossierTemporaire('rjs-app-empaqueter-');
  const dirCible = dossierTemporaire('rjs-app-cible-');
  try {
    // 1. Empaquetage de `programme` (avec archive .tgz) et détection du Cadre 1 `suite-cadre`
    const res = empaqueterApplication({ id: 'programme', sortie: dirPaquets, tarball: true });
    assert.ok(res.manifeste.fichiers.length >= 20, 'programme doit empaqueter ses fichiers back, SQL, textes, E2E et front');
    assert.ok(res.manifeste.cadresPartages.includes('web/src/app/suite-cadre'), 'doit détecter la dépendance au Cadre 1 suite-cadre');
    assert.ok(existsSync(res.archive), 'archive .tgz attendue');

    const verifOk = verifierPaquetApplication(res.dossierPaquet);
    assert.equal(verifOk.ok, true, verifOk.erreurs.join('\n'));

    // 2. Simulation + installation dans une cible vierge
    const simu = installerApplication({ paquet: res.dossierPaquet, cible: dirCible, dryRun: true });
    assert.equal(simu.dryRun, true);
    assert.equal(simu.copies.length, 0);
    assert.equal(existsSync(join(dirCible, 'shared/applications/programme.json')), false);

    const inst = installerApplication({ paquet: res.dossierPaquet, cible: dirCible });
    assert.equal(inst.id, 'programme');
    assert.equal(inst.copies.length, res.manifeste.fichiers.length);
    assert.ok(existsSync(join(dirCible, 'shared/applications/programme.json')));
    assert.ok(existsSync(join(dirCible, 'web/src/app/programme/cadre/programme-cadre.page.ts')));
    assert.ok(existsSync(join(dirCible, 'api/src/modules/programme/index.mjs')));
    assert.ok(existsSync(join(dirCible, 'api/src/produit/textes/contenus/programme/textes-du-site.json')));

    // 3. Rejet en cas de collision (sans --remplacer) puis mise à jour autorisée avec --remplacer
    assert.throws(
      () => installerApplication({ paquet: res.dossierPaquet, cible: dirCible }),
      /double|déjà présent/i,
    );
    const maj = installerApplication({ paquet: res.dossierPaquet, cible: dirCible, remplacer: true });
    assert.equal(maj.remplacer, true);
    assert.equal(maj.copies.length, res.manifeste.fichiers.length);

    // 4. Désinstallation en 2 temps : dry-run conserve tout, --confirmer retire 100 % sans résidu
    const desim = desinstallerApplication({ id: 'programme', cible: dirCible, confirmer: false });
    assert.equal(desim.applique, false);
    assert.equal(desim.fichiers.length, res.manifeste.fichiers.length);
    assert.ok(existsSync(join(dirCible, 'shared/applications/programme.json')));

    const desinst = desinstallerApplication({ id: 'programme', cible: dirCible, confirmer: true });
    assert.equal(desinst.applique, true);
    assert.equal(desinst.fichiersSupprimes.length, res.manifeste.fichiers.length);
    assert.equal(existsSync(join(dirCible, 'shared/applications/programme.json')), false);
    assert.equal(existsSync(join(dirCible, 'web/src/app/programme')), false);
    assert.equal(existsSync(join(dirCible, 'api/src/modules/programme')), false);

    // 5. Altération SHA-256 d'un fichier du paquet → refus immédiat
    const fichierCible = join(res.dossierPaquet, 'fichiers/shared/applications/programme.json');
    const original = readFileSync(fichierCible, 'utf8');
    writeFileSync(fichierCible, original + '\n', 'utf8');
    const verifAlteree = verifierPaquetApplication(res.dossierPaquet);
    assert.equal(verifAlteree.ok, false);
    assert.ok(verifAlteree.erreurs.some((e) => /SHA-256|Taille modifiée/i.test(e)));
    assert.throws(() => installerApplication({ paquet: res.dossierPaquet, cible: dirCible }), /Paquet N3 invalide/);
    writeFileSync(fichierCible, original, 'utf8');

    // 6. Fichier clandestin non déclaré dans le paquet → refus immédiat
    writeFileSync(join(res.dossierPaquet, 'fichiers/clandestin.txt'), 'intrusion', 'utf8');
    const verifClandestin = verifierPaquetApplication(res.dossierPaquet);
    assert.equal(verifClandestin.ok, false);
    assert.ok(verifClandestin.erreurs.some((e) => /non déclaré/i.test(e)));
  } finally {
    rmSync(dirPaquets, { recursive: true, force: true });
    rmSync(dirCible, { recursive: true, force: true });
  }
});

test('empaquetage & sécurité : fonctionne aussi sur financer et interdit de désinstaller l’interface standard', () => {
  const dirPaquets = dossierTemporaire('rjs-app-financer-');
  const dirCible = dossierTemporaire('rjs-app-std-');
  try {
    const fin = empaqueterApplication({ id: 'financer', sortie: dirPaquets });
    assert.equal(verifierPaquetApplication(fin.dossierPaquet).ok, true);
    assert.equal(fin.manifeste.cadresPartages.length, 0);

    // L'interface standard (`mon-projet-de-vie`) peut être empaquetée mais jamais désinstallée
    const mpv = empaqueterApplication({ id: 'mon-projet-de-vie', sortie: dirPaquets });
    assert.equal(verifierPaquetApplication(mpv.dossierPaquet).ok, true);
    mkdirSync(join(dirCible, 'shared/applications'), { recursive: true });
    installerApplication({ paquet: mpv.dossierPaquet, cible: dirCible });
    assert.throws(
      () => desinstallerApplication({ id: 'mon-projet-de-vie', cible: dirCible, confirmer: true }),
      /interface standard/i,
    );
  } finally {
    rmSync(dirPaquets, { recursive: true, force: true });
    rmSync(dirCible, { recursive: true, force: true });
  }
});

test('Lot D · manifeste enrichi (requires/database/chubPrefix/basePath) et installation directe depuis .tgz', () => {
  const dirPaquets = dossierTemporaire('rjs-app-lotd-pkg-');
  const dirCible = dossierTemporaire('rjs-app-lotd-cible-');
  try {
    // 1. Métadonnées Lot D sur `programme` (Moteur 2, Program)
    const prg = empaqueterApplication({ id: 'programme', sortie: dirPaquets, tarball: true });
    assert.deepEqual(prg.manifeste.requires, {
      socle: '>=1.3.0 <2.0.0',
      moteurSite: '>=3.0.0 <4.0.0',
      moteurFinancement: '>=1.0.0 <2.0.0',
      chubProtocol: '1.0.0',
      servicesN2: ['ops-savoir', 'ops-etats-outils', 'ops-gouvernance', 'ops-tickets', 'ops-mco', 'financement'],
      groupesN3Optionnels: [],
    });
    assert.deepEqual(prg.manifeste.database, {
      schema: 'Program',
      prefix: null,
      proceduresPrefix: null,
    });
    assert.equal(prg.manifeste.chubPrefix, 'CHUB.PRG.');
    assert.equal(prg.manifeste.basePath, '/programme');

    // 2. Métadonnées Lot D sur `famille` (Moteur 1, public, section FB, services N2 déclarés)
    const fam = empaqueterApplication({ id: 'famille', sortie: dirPaquets });
    assert.deepEqual(fam.manifeste.requires.servicesN2, ['budget', 'patrimoine', 'financement', 'cycle']);
    assert.deepEqual(fam.manifeste.database, {
      schema: 'public',
      prefix: 'FB',
      proceduresPrefix: 'PROC_FB_',
    });
    assert.equal(fam.manifeste.chubPrefix, 'CHUB.FAMILLE.');
    assert.equal(fam.manifeste.basePath, '/famille');

    // 3. Métadonnées Lot D sur `financer` (service N2 financement)
    const fin = empaqueterApplication({ id: 'financer', sortie: dirPaquets });
    assert.deepEqual(fin.manifeste.requires.servicesN2, ['financement']);
    assert.equal(fin.manifeste.chubPrefix, 'CHUB.FINANCER.');
    assert.equal(fin.manifeste.basePath, '/financement');

    // 4. Vérification SHA-256 + installation directe depuis l'archive `.tgz`
    assert.ok(prg.archive && prg.archive.endsWith('.tgz'));
    const verifTgz = verifierPaquetApplication(prg.archive);
    assert.equal(verifTgz.ok, true, verifTgz.erreurs.join('\n'));

    const instTgz = installerApplication({ paquet: prg.archive, cible: dirCible });
    assert.equal(instTgz.id, 'programme');
    assert.equal(instTgz.copies.length, prg.manifeste.fichiers.length);
    assert.ok(existsSync(join(dirCible, 'shared/applications/programme.json')));
    assert.ok(existsSync(join(dirCible, 'api/src/modules/programme/index.mjs')));
  } finally {
    rmSync(dirPaquets, { recursive: true, force: true });
    rmSync(dirCible, { recursive: true, force: true });
  }
});

test('Lot D · purge Temps 2 sans CASCADE sur PG 17 : SQLSTATE 2BP01 bloque sur dépendance étrangère puis DROP TABLE RESTRICT réussit', async () => {
  const pgUrl = process.env.SOCLE_PG_URL_ESSAIS || 'postgres://rjsdesign@localhost:5432/socle_test';
  const schemaTest = `purge_lotd_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`;
  const client = new pg.Client({ connectionString: pgUrl });
  await client.connect();

  try {
    await client.query(`CREATE SCHEMA "${schemaTest}"`);
    await client.query(`CREATE TABLE "${schemaTest}"."APP_items" (id text PRIMARY KEY, label text NOT NULL)`);
    await client.query(`INSERT INTO "${schemaTest}"."APP_items" (id, label) VALUES ('it_1', 'Donnée test')`);
    // Objet étranger (vue + table FK tierce) dépendant de la table applicative
    await client.query(`CREATE VIEW "${schemaTest}"."EXT_vue_dependante" AS SELECT id, label FROM "${schemaTest}"."APP_items"`);
    await client.query(`CREATE TABLE "${schemaTest}"."EXT_liens" (id text PRIMARY KEY, item_id text REFERENCES "${schemaTest}"."APP_items"(id))`);

    // 1. Sans confirmer: true → refus immédiat
    await assert.rejects(
      () => purgerDonneesApplication({ tables: ['APP_items'], schema: schemaTest, pgUrl, confirmer: false }),
      /confirmer/i,
    );

    // 2. Table protégée du socle → refus immédiat
    await assert.rejects(
      () => purgerDonneesApplication({ tables: ['SY_users'], schema: schemaTest, pgUrl, confirmer: true }),
      /socle protégé/i,
    );

    // 3. Avec confirmer: true mais vue/FK étrangères présentes → PostgreSQL lève SQLSTATE 2BP01 (aucun CASCADE)
    await assert.rejects(
      () => purgerDonneesApplication({ tables: ['APP_items'], schema: schemaTest, pgUrl, confirmer: true }),
      (err) => err?.code === '2BP01',
    );
    // La table et ses données restent intactes après le ROLLBACK
    const { rows: [encore] } = await client.query(`SELECT count(*)::int AS n FROM "${schemaTest}"."APP_items"`);
    assert.equal(encore.n, 1);

    // 4. Une fois les dépendances étrangères explicitement levées, la purge Temps 2 réussit proprement
    await client.query(`DROP TABLE "${schemaTest}"."EXT_liens" RESTRICT`);
    await client.query(`DROP VIEW "${schemaTest}"."EXT_vue_dependante" RESTRICT`);

    const resPurge = await purgerDonneesApplication({
      tables: ['APP_items', 'APP_absente'],
      schema: schemaTest,
      pgUrl,
      confirmer: true,
    });
    assert.equal(resPurge.applique, true);
    assert.deepEqual(resPurge.tablesSupprimees, ['APP_items']);
    assert.deepEqual(resPurge.tablesAbsentes, ['APP_absente']);

    const { rows: restants } = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename = 'APP_items'`,
      [schemaTest],
    );
    assert.equal(restants.length, 0);
  } finally {
    await client.query(`DROP TABLE IF EXISTS "${schemaTest}"."EXT_liens" RESTRICT`).catch(() => {});
    await client.query(`DROP VIEW IF EXISTS "${schemaTest}"."EXT_vue_dependante" RESTRICT`).catch(() => {});
    await client.query(`DROP TABLE IF EXISTS "${schemaTest}"."APP_items" RESTRICT`).catch(() => {});
    await client.query(`DROP SCHEMA IF EXISTS "${schemaTest}" RESTRICT`).catch(() => {});
    await client.end();
  }
});
