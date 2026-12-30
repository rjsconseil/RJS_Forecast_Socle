// Épreuve boîte noire complète EXP-P3 (Lot D) sur PostgreSQL 17 :
//   1. Empaquetage réel en `.tgz` de `programme` et `financer` avec contrôle SHA-256 et métadonnées
//      `requires` / `database` / `chubPrefix` / `basePath` ;
//   2. Isolation physique des 4 tables `EP_DST_*` dans `"Operations"` (0 fuite dans le schéma principal) ;
//   3. Publication dans `EP_DST_packages` / `EP_DST_releases` et contrôle 100 % SQL `FUNC_EP_DST_compatibilite`
//      (direct en SQL + via CHUB `CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER` persisté dans `EP_DST_compat_checks`) :
//        - compatible = true sur instance B vierge ;
//        - compatible = false avec collisions exactes (`sqlPrefix`, `chubPrefix`, `basePath`) sur instance C occupée ;
//        - compatible = false avec `missingDeps` exactes sur version socle / service N2 incompatible ;
//   4. Installation réelle des archives `.tgz` dans une cible B vierge et une cible C contenant déjà
//      `mon-projet-de-vie` + `famille` ;
//   5. Désinstallation symétrique en 2 temps :
//        - refus absolu sur `mon-projet-de-vie` (interface standard protégée) ;
//        - Temps 1 : retrait complet du code seul, données PG et autres apps préservées ;
//        - Temps 2 (`--purger-donnees --confirmer` sans CASCADE) : blocage `SQLSTATE 2BP01` prouvé
//          sur objet étranger dépendant, puis suppression propre `DROP TABLE RESTRICT` une fois levé ;
//   6. Matrice Flotte SQL (`PROC_EP_DST_matrice_flotte` / `CHUB.EXP.DISTRIB.MATRICE.LIRE`) avec détection
//      automatique `aMettreAJour = true` / `status = 'maj_dispo'`, et plans dry-run install/uninstall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { SOCLE_MODULES, MOTEURS_SECONDAIRES_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe, verifierMoteurExploitation } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { empaqueterApplication } from '../../scripts/empaqueter-application.mjs';
import {
  desinstallerApplication,
  installerApplication,
  purgerDonneesApplication,
  verifierPaquetApplication,
} from '../../scripts/installer-application.mjs';

test('EXP-P3 (Lot D) · Épreuve boîte noire multi-instances B/C, compatibilité SQL, .tgz et désinstallation 2 temps', async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram, operations: schemaOperations } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

  const dirPaquets = mkdtempSync(join(tmpdir(), 'rjs-exp-p3-pkgs-'));
  const dirCibleB = mkdtempSync(join(tmpdir(), 'rjs-exp-p3-cible-b-'));
  const dirCibleC = mkdtempSync(join(tmpdir(), 'rjs-exp-p3-cible-c-'));
  const schemaPurge = `exp_p3_purge_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`;

  const socle = await createSocle({ modules: SOCLE_MODULES, pgUrl: base.url, schema: base.schema });
  const expSocle = await createSocle({
    modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation),
    pgUrl: racine.href,
    schema: schemaProgram,
  });
  const handler = createHttpHandler(socle, { authMode: 'local', chubRateLimit: 0, moteurs: { exploitation: expSocle } });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const client = createChubClient({ base: baseUrl, catalogue: CHUB_CATALOGUE });

  const pgAdmin = new pg.Client({ connectionString: racine.href });
  await pgAdmin.connect();

  try {
    // =========================================================================
    // 1. Isolation physique PG 17 des 4 tables EP_DST_* dans "Operations"
    // =========================================================================
    const { rows: fuites } = await pgAdmin.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename LIKE 'EP_%'`,
      [base.schema],
    );
    assert.equal(fuites.length, 0, 'Aucune table EP_* ne doit exister dans le schéma principal');

    const { rows: dTables } = await pgAdmin.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename LIKE 'EP_DST_%' ORDER BY tablename`,
      [schemaOperations],
    );
    assert.deepEqual(dTables.map((r) => r.tablename), [
      'EP_DST_compat_checks',
      'EP_DST_installations',
      'EP_DST_packages',
      'EP_DST_releases',
    ]);

    const verif0 = await verifierMoteurExploitation(pgAdmin, base.schema);
    assert.equal(verif0.installe, true);
    assert.ok(verif0.tablesOperations >= 20, `Attendu >= 20 tables Operations (6 programme + 10 P1 + 4 P3), vu ${verif0.tablesOperations}`);
    assert.equal(verif0.anomalies, 0);

    // =========================================================================
    // 2. Empaquetage réel en `.tgz` de `programme` et `financer` + SHA-256
    // =========================================================================
    const pkgPrg = empaqueterApplication({ id: 'programme', sortie: dirPaquets, tarball: true });
    const pkgFin = empaqueterApplication({ id: 'financer', sortie: dirPaquets, tarball: true });
    const pkgMpv = empaqueterApplication({ id: 'mon-projet-de-vie', sortie: dirPaquets, tarball: true });
    const pkgFam = empaqueterApplication({ id: 'famille', sortie: dirPaquets, tarball: true });

    for (const p of [pkgPrg, pkgFin, pkgMpv, pkgFam]) {
      assert.ok(p.archive && p.archive.endsWith('.tgz') && existsSync(p.archive), `Archive .tgz manquante pour ${p.manifeste.id}`);
      const verif = verifierPaquetApplication(p.archive);
      assert.equal(verif.ok, true, `Vérification SHA-256 échouée pour ${p.manifeste.id}: ${verif.erreurs.join(' ; ')}`);
    }

    assert.equal(pkgPrg.manifeste.chubPrefix, 'CHUB.PRG.');
    assert.equal(pkgPrg.manifeste.basePath, '/programme');
    assert.equal(pkgPrg.manifeste.database.schema, 'Program');
    assert.equal(pkgPrg.manifeste.requires.chubProtocol, '1.0.0');

    assert.equal(pkgFin.manifeste.chubPrefix, 'CHUB.FINANCER.');
    assert.equal(pkgFin.manifeste.basePath, '/financement');
    assert.equal(pkgFin.manifeste.database.schema, 'public');
    assert.deepEqual(pkgFin.manifeste.requires.servicesN2, ['financement']);

    // =========================================================================
    // 3. Profil + Initialisation EXP (5 apps N3 seedées sur MAC-LOCAL) + Instances B & C
    // =========================================================================
    let seq = 0;
    const rk = () => `exp-p3-bb-${++seq}`;
    const uRes = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'Exploitant P3', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() },
    });
    assert.equal(uRes.status, 201);
    const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;

    const chub = async (demande, entree = {}, options = {}) => {
      const needsKey = options.idempotence
        || demande === 'CHUB.EXP.INITIALISER'
        || /\.(CREER|PUBLIER|ENREGISTRER)$/.test(demande);
      const payload = needsKey ? { requestKey: options.idempotence ?? rk(), ...entree } : entree;
      const r = await client.demande(demande, { entree: payload, userId });
      return { status: r.status, body: r.body };
    };

    const init = await chub('CHUB.EXP.INITIALISER');
    assert.equal(init.status, 201);
    assert.equal(init.body.counts.packages, 5);
    assert.equal(init.body.counts.releases, 5);
    assert.equal(init.body.counts.installations, 5);
    const macLocalId = init.body.instanceId;

    const catInit = await chub('CHUB.EXP.DISTRIB.CATALOGUE.LIRE');
    assert.equal(catInit.status, 200);
    assert.deepEqual(
      catInit.body.items.map((p) => p.appId).sort(),
      ['exp', 'famille', 'financer', 'mon-projet-de-vie', 'programme'],
    );
    const pkgByApp = new Map(catInit.body.items.map((p) => [p.appId, p]));

    // Créer Instance B (vierge) et Instance C (hébergeant mon-projet-de-vie + famille)
    const instBRes = await chub('CHUB.EXP.CORE.INSTANCES.CREER', {
      code: 'INSTANCE-B',
      label: 'Instance B vierge',
      environment: 'staging',
      installMode: 'M3',
      appVersion: '1.3.0',
    });
    assert.equal(instBRes.status, 201);
    const instBId = instBRes.body.instanceId;

    const instCRes = await chub('CHUB.EXP.CORE.INSTANCES.CREER', {
      code: 'INSTANCE-C',
      label: 'Instance C occupée (MPV + Famille)',
      environment: 'prod',
      installMode: 'M4',
      appVersion: '1.3.0',
    });
    assert.equal(instCRes.status, 201);
    const instCId = instCRes.body.instanceId;

    // Enregistrer mon-projet-de-vie + famille comme déjà installées sur Instance C
    const instCMpv = await chub('CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER', {
      instanceId: instCId,
      packageId: pkgByApp.get('mon-projet-de-vie').id,
      releaseId: pkgByApp.get('mon-projet-de-vie').latestRelease.id,
      status: 'installe',
      backupRef: 'dump-c-initial.dump',
    });
    assert.equal(instCMpv.status, 201);

    const instCFam = await chub('CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER', {
      instanceId: instCId,
      packageId: pkgByApp.get('famille').id,
      releaseId: pkgByApp.get('famille').latestRelease.id,
      status: 'installe',
      backupRef: 'dump-c-initial.dump',
    });
    assert.equal(instCFam.status, 201);

    // =========================================================================
    // 4. Publication de releases réelles `.tgz` + paquets de test conflit / version
    // =========================================================================
    const relPrgReal = await chub('CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER', {
      packageId: pkgByApp.get('programme').id,
      version: '1.3.1',
      archiveName: 'programme-1.3.1.tgz',
      sizeBytes: statSync(pkgPrg.archive).size,
      sha256: pkgPrg.manifeste.empreinteGlobale,
      manifest: pkgPrg.manifeste,
      releaseNotes: 'Empaquetage réel .tgz programme',
    });
    assert.equal(relPrgReal.status, 201);

    const relFinReal = await chub('CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER', {
      packageId: pkgByApp.get('financer').id,
      version: '1.3.1',
      archiveName: 'financer-1.3.1.tgz',
      sizeBytes: statSync(pkgFin.archive).size,
      sha256: pkgFin.manifeste.empreinteGlobale,
      manifest: pkgFin.manifeste,
      releaseNotes: 'Empaquetage réel .tgz financer',
    });
    assert.equal(relFinReal.status, 201);

    // Paquet en conflit volontaire sur sqlPrefix ('FB'), chubPrefix ('CHUB.FAMILLE.') et basePath ('/famille')
    const pkgConflit = await chub('CHUB.EXP.DISTRIB.PAQUET.PUBLIER', {
      appId: 'famille-clone',
      label: 'Clone Famille en collision',
      categorie: 'metier',
      description: 'Paquet témoin provoquant 3 collisions sur Instance C',
      sqlSchema: 'public',
      sqlPrefix: 'FB',
      chubPrefix: 'CHUB.FAMILLE.',
      basePath: '/famille',
      latestVersion: '1.0.0',
      servicesN2: ['budget'],
    });
    assert.equal(pkgConflit.status, 201);

    const relConflit = await chub('CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER', {
      packageId: pkgConflit.body.packageId,
      version: '1.0.0',
      archiveName: 'famille-clone-1.0.0.tgz',
      sizeBytes: 12000,
      sha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      manifest: {
        requires: { socle: '>=1.3.0 <2.0.0', moteurSite: '>=3.0.0 <4.0.0', moteurFinancement: '>=1.0.0 <2.0.0', chubProtocol: '1.0.0', servicesN2: ['budget'] },
        database: { schema: 'public', prefix: 'FB' },
        chubPrefix: 'CHUB.FAMILLE.',
        basePath: '/famille',
      },
    });
    assert.equal(relConflit.status, 201);

    // Paquet avec prérequis socle & service N2 incompatibles
    const pkgFutur = await chub('CHUB.EXP.DISTRIB.PAQUET.PUBLIER', {
      appId: 'futur-v9',
      label: 'Application Future v9',
      categorie: 'metier',
      sqlSchema: 'public',
      sqlPrefix: 'FV9',
      chubPrefix: 'CHUB.FUTUR_V9.',
      basePath: '/futur-v9',
      latestVersion: '9.0.0',
      servicesN2: ['service_inconnu'],
    });
    assert.equal(pkgFutur.status, 201);

    const relFutur = await chub('CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER', {
      packageId: pkgFutur.body.packageId,
      version: '9.0.0',
      archiveName: 'futur-v9-9.0.0.tgz',
      sizeBytes: 4096,
      sha256: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      manifest: {
        requires: { socle: '>=9.0.0 <10.0.0', moteurSite: '>=3.0.0 <4.0.0', moteurFinancement: '>=1.0.0 <2.0.0', chubProtocol: '2.0.0', servicesN2: ['service_inconnu'] },
        database: { schema: 'public', prefix: 'FV9' },
        chubPrefix: 'CHUB.FUTUR_V9.',
        basePath: '/futur-v9',
      },
    });
    assert.equal(relFutur.status, 201);

    // =========================================================================
    // 5. Contrôle 100 % SQL `FUNC_EP_DST_compatibilite` (direct PG 17 + via CHUB)
    // =========================================================================
    // 5a. Appel direct SQL PG 17 : Instance B vierge → compatible = true
    const { rows: [sqlOkB] } = await pgAdmin.query(
      `SELECT * FROM "${schemaProgram}"."FUNC_EP_DST_compatibilite"($1, $2, $3)`,
      [userId, instBId, relPrgReal.body.releaseId],
    );
    assert.equal(sqlOkB.compatible, true);
    assert.deepEqual(sqlOkB.conflicts, []);
    assert.deepEqual(sqlOkB.missingDeps, []);

    // 5b. Appel CHUB : `programme` sur Instance B vierge → compatible = true + persisté dans EP_DST_compat_checks
    const chkBPrg = await chub('CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER', {
      instanceId: instBId,
      releaseId: relPrgReal.body.releaseId,
    });
    assert.equal(chkBPrg.status, 200);
    assert.equal(chkBPrg.body.compatible, true);
    assert.deepEqual(chkBPrg.body.conflicts, []);
    assert.deepEqual(chkBPrg.body.missingDeps, []);
    assert.ok(chkBPrg.body.checkId.startsWith('edc_'));

    // 5c. `famille-clone` sur Instance B vierge → compatible = true (aucune app installée sur B)
    const chkBClone = await chub('CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER', {
      instanceId: instBId,
      releaseId: relConflit.body.releaseId,
    });
    assert.equal(chkBClone.body.compatible, true);

    // 5d. `famille-clone` sur Instance C (qui a déjà `famille`) → compatible = false avec 3 conflits SQL exacts !
    const chkCClone = await chub('CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER', {
      instanceId: instCId,
      releaseId: relConflit.body.releaseId,
    });
    assert.equal(chkCClone.status, 200);
    assert.equal(chkCClone.body.compatible, false);
    assert.deepEqual(
      chkCClone.body.conflicts.map((c) => c.type).sort(),
      ['basePath', 'chubPrefix', 'sqlPrefix'],
      `Conflits attendus (sqlPrefix, chubPrefix, basePath), reçus : ${JSON.stringify(chkCClone.body.conflicts)}`,
    );
    assert.ok(chkCClone.body.conflicts.every((c) => c.conflictingAppId === 'famille'));

    // 5e. `futur-v9` sur Instance B → compatible = false avec missingDeps SQL (`socleVersion`, `chubProtocol`, `serviceN2`)
    const chkBFutur = await chub('CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER', {
      instanceId: instBId,
      releaseId: relFutur.body.releaseId,
    });
    assert.equal(chkBFutur.body.compatible, false);
    assert.deepEqual(
      chkBFutur.body.missingDeps.map((d) => d.type).sort(),
      ['chubProtocol', 'serviceN2', 'socleVersion'],
    );

    // 5f. `financer` sur Instance C (déjà occupée par mon-projet-de-vie + famille) → compatible = true
    const chkCFin = await chub('CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER', {
      instanceId: instCId,
      releaseId: relFinReal.body.releaseId,
    });
    assert.equal(chkCFin.body.compatible, true);

    // =========================================================================
    // 6. Plans dry-run + Installation réelle `.tgz` sur cible B vierge et cible C occupée
    // =========================================================================
    const planInstB = await chub('CHUB.EXP.DISTRIB.INSTALLATION.PLANIFIER', {
      instanceId: instBId,
      releaseId: relPrgReal.body.releaseId,
      cible: dirCibleB,
    });
    assert.equal(planInstB.status, 200);
    assert.equal(planInstB.body.compatible, true);
    assert.match(planInstB.body.commandes.dryRun, /npm run app:installer -- --paquet .*programme-1\.3\.1\.tgz.*--dry-run/);
    assert.match(planInstB.body.commandes.installer, /npm run app:installer -- --paquet .*programme-1\.3\.1\.tgz/);

    // Cible B vierge : dry-run puis installation réelle depuis `.tgz` de `programme` et `financer`
    const dryB = installerApplication({ paquet: pkgPrg.archive, cible: dirCibleB, dryRun: true });
    assert.equal(dryB.dryRun, true);
    assert.equal(existsSync(join(dirCibleB, 'shared/applications/programme.json')), false);

    const instBPrgFs = installerApplication({ paquet: pkgPrg.archive, cible: dirCibleB });
    assert.equal(instBPrgFs.id, 'programme');
    assert.ok(existsSync(join(dirCibleB, 'shared/applications/programme.json')));
    assert.ok(existsSync(join(dirCibleB, 'api/src/modules/programme/index.mjs')));

    const instBFinFs = installerApplication({ paquet: pkgFin.archive, cible: dirCibleB });
    assert.equal(instBFinFs.id, 'financer');
    assert.ok(existsSync(join(dirCibleB, 'shared/applications/financer.json')));

    // Cible C occupée : pré-installation de `mon-projet-de-vie` + `famille`, puis ajout réel de `financer` (.tgz)
    installerApplication({ paquet: pkgMpv.archive, cible: dirCibleC });
    installerApplication({ paquet: pkgFam.archive, cible: dirCibleC });
    assert.ok(existsSync(join(dirCibleC, 'shared/applications/mon-projet-de-vie.json')));
    assert.ok(existsSync(join(dirCibleC, 'shared/applications/famille.json')));

    const instCFinFs = installerApplication({ paquet: pkgFin.archive, cible: dirCibleC });
    assert.equal(instCFinFs.id, 'financer');
    assert.ok(existsSync(join(dirCibleC, 'shared/applications/financer.json')));
    assert.ok(existsSync(join(dirCibleC, 'shared/applications/famille.json')));

    // Enregistrer dans le registre flotte EP_DST_installations
    await chub('CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER', {
      instanceId: instBId,
      releaseId: relPrgReal.body.releaseId,
      status: 'installe',
      backupRef: 'dump-b-avant-prg.dump',
    });
    await chub('CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER', {
      instanceId: instBId,
      releaseId: relFinReal.body.releaseId,
      status: 'installe',
      backupRef: 'dump-b-avant-fin.dump',
    });
    await chub('CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER', {
      instanceId: instCId,
      releaseId: relFinReal.body.releaseId,
      status: 'installe',
      backupRef: 'dump-c-avant-fin.dump',
    });

    // =========================================================================
    // 7. Désinstallation symétrique en 2 temps (Temps 1 code / Temps 2 PG RESTRICT 2BP01)
    // =========================================================================
    // 7a. Protection absolue de `mon-projet-de-vie` (API CHUB + CLI)
    const refusMpv = await chub('CHUB.EXP.DISTRIB.DESINSTALLATION.PLANIFIER', {
      instanceId: instCId,
      appId: 'mon-projet-de-vie',
    });
    assert.equal(refusMpv.status, 422);
    assert.equal(refusMpv.body.error?.code, 'FORBIDDEN_BY_RULE');
    assert.throws(
      () => desinstallerApplication({ id: 'mon-projet-de-vie', cible: dirCibleC, confirmer: true }),
      /interface standard/i,
    );

    // 7b. Plan de désinstallation 2 temps via CHUB pour `financer` sur Instance C
    const planDesC = await chub('CHUB.EXP.DISTRIB.DESINSTALLATION.PLANIFIER', {
      instanceId: instCId,
      appId: 'financer',
      cible: dirCibleC,
      tables: ['FIN_demo_data'],
    });
    assert.equal(planDesC.status, 200);
    assert.equal(planDesC.body.temps1.donneesPreservees, true);
    assert.equal(planDesC.body.temps2.sansCascade, true);
    assert.equal(planDesC.body.temps2.gardeSqlState, '2BP01');
    assert.match(planDesC.body.temps1.commandeApplication, /npm run app:desinstaller -- --id financer.*--confirmer/);
    assert.match(planDesC.body.temps2.commandePurge, /--purger-donnees.*--tables FIN_demo_data.*--confirmer/);

    // 7c. Temps 1 : créer des données PG pour `financer`, retirer le code seul sur cible C → données PG intactes !
    await pgAdmin.query(`CREATE SCHEMA "${schemaPurge}"`);
    await pgAdmin.query(`CREATE TABLE "${schemaPurge}"."FIN_demo_data" (id text PRIMARY KEY, label text NOT NULL)`);
    await pgAdmin.query(`INSERT INTO "${schemaPurge}"."FIN_demo_data" (id, label) VALUES ('f1', 'Donnée préservée Temps 1')`);
    await pgAdmin.query(`CREATE VIEW "${schemaPurge}"."EXT_dep_fin" AS SELECT id, label FROM "${schemaPurge}"."FIN_demo_data"`);

    const desT1Simu = desinstallerApplication({ id: 'financer', cible: dirCibleC, confirmer: false });
    assert.equal(desT1Simu.applique, false);
    assert.ok(existsSync(join(dirCibleC, 'shared/applications/financer.json')));

    const desT1 = desinstallerApplication({ id: 'financer', cible: dirCibleC, confirmer: true });
    assert.equal(desT1.applique, true);
    assert.equal(existsSync(join(dirCibleC, 'shared/applications/financer.json')), false);
    assert.equal(existsSync(join(dirCibleC, 'api/src/modules/financer')), false);
    // Les autres applications de C restent intactes
    assert.ok(existsSync(join(dirCibleC, 'shared/applications/mon-projet-de-vie.json')));
    assert.ok(existsSync(join(dirCibleC, 'shared/applications/famille.json')));
    // Les données PG restent intactes après Temps 1
    const { rows: [apresT1] } = await pgAdmin.query(`SELECT count(*)::int AS n FROM "${schemaPurge}"."FIN_demo_data"`);
    assert.equal(apresT1.n, 1);

    // 7d. Temps 2 : `--purger-donnees --confirmer` sans CASCADE → blocage SQLSTATE 2BP01 tant que EXT_dep_fin existe
    await assert.rejects(
      () => purgerDonneesApplication({ tables: ['FIN_demo_data'], schema: schemaPurge, pgUrl: racine.href, confirmer: true }),
      (err) => err?.code === '2BP01',
    );
    const { rows: [encoreT2] } = await pgAdmin.query(`SELECT count(*)::int AS n FROM "${schemaPurge}"."FIN_demo_data"`);
    assert.equal(encoreT2.n, 1, 'Aucune donnée ne doit être perdue après le ROLLBACK 2BP01');

    // Lever la dépendance étrangère puis réussir Temps 2 proprement
    await pgAdmin.query(`DROP VIEW "${schemaPurge}"."EXT_dep_fin" RESTRICT`);
    const purgeOk = await purgerDonneesApplication({
      tables: ['FIN_demo_data'],
      schema: schemaPurge,
      pgUrl: racine.href,
      confirmer: true,
    });
    assert.equal(purgeOk.applique, true);
    assert.deepEqual(purgeOk.tablesSupprimees, ['FIN_demo_data']);

    // =========================================================================
    // 8. Matrice Flotte SQL (`PROC_EP_DST_matrice_flotte` / `CHUB.EXP.DISTRIB.MATRICE.LIRE`)
    // =========================================================================
    const mat1 = await chub('CHUB.EXP.DISTRIB.MATRICE.LIRE');
    assert.equal(mat1.status, 200);
    // 3 instances (MAC-LOCAL, INSTANCE-B, INSTANCE-C) × 7 paquets (5 socle + famille-clone + futur-v9) = 21 lignes
    assert.equal(mat1.body.items.length, 21);

    const cellBPrg = mat1.body.items.find((r) => r.instanceId === instBId && r.appId === 'programme');
    assert.equal(cellBPrg.status, 'installe');
    assert.equal(cellBPrg.installedVersion, '1.3.1');
    assert.equal(cellBPrg.latestVersion, '1.3.1');
    assert.equal(cellBPrg.aMettreAJour, false);

    // Sur MAC-LOCAL, `programme` est en 1.3.0 alors que `1.3.1` vient d'être publiée → SQL détecte automatiquement `maj_dispo` + `aMettreAJour: true` !
    const cellMacPrg = mat1.body.items.find((r) => r.instanceId === macLocalId && r.appId === 'programme');
    assert.equal(cellMacPrg.installedVersion, '1.3.0');
    assert.equal(cellMacPrg.latestVersion, '1.3.1');
    assert.equal(cellMacPrg.status, 'maj_dispo');
    assert.equal(cellMacPrg.aMettreAJour, true);

    const cellCFam = mat1.body.items.find((r) => r.instanceId === instCId && r.appId === 'famille');
    assert.equal(cellCFam.status, 'installe');
    assert.equal(cellCFam.aMettreAJour, false);

    const cellBExp = mat1.body.items.find((r) => r.instanceId === instBId && r.appId === 'exp');
    assert.equal(cellBExp.status, 'non_installe');
    assert.equal(cellBExp.installedVersion, null);

    // Intégrité finale multi-schémas = 0 anomalie
    const verifFin = await verifierMoteurExploitation(pgAdmin, base.schema);
    assert.equal(verifFin.anomalies, 0);
    assert.equal(verifFin.garantiesNonValidees, 0);
    assert.equal(verifFin.liensCasses, 0);
  } finally {
    await pgAdmin.query(`DROP VIEW IF EXISTS "${schemaPurge}"."EXT_dep_fin" RESTRICT`).catch(() => {});
    await pgAdmin.query(`DROP TABLE IF EXISTS "${schemaPurge}"."FIN_demo_data" RESTRICT`).catch(() => {});
    await pgAdmin.query(`DROP SCHEMA IF EXISTS "${schemaPurge}" RESTRICT`).catch(() => {});
    await pgAdmin.end();
    rmSync(dirPaquets, { recursive: true, force: true });
    rmSync(dirCibleB, { recursive: true, force: true });
    rmSync(dirCibleC, { recursive: true, force: true });
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await expSocle.close();
    await socle.close();
    await base.supprimer();
  }
});
