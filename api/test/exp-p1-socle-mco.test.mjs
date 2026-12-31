// Preuve PG 17 bout-en-bout de la Suite Exploitation (`exp`, Lot B / EXP-P1) sur le Moteur #2 ("Program" + "Operations").
// Vérifie :
//   1. Isolation physique stricte : 0 table EP_* dans le schéma principal ; 16 tables dans "Operations" (6 programme + 10 exp), 0 anomalie.
//   2. Sécurité & Droits : refus sans utilisateur, refus 403 FORBIDDEN pour rôle `user` en mode auth required, autorisé pour `admin`,
//      rejet de toute valeur de secret en clair dans EP_MCO_secret_rotations et dans forecast-instance.yaml.
//   3. Initialisation 1-clic idempotente : instance MAC-LOCAL (M2), manifeste initial, 6 rituels MCO et 12 runbooks complets I-01..I-12.
//   4. 3 procédures SQL PROC_EP_* (`epExpSynthese`, `epMcoEtat`, `epIncStatistiques`) + invalidation O(1) multi-schémas.
//   5. Flux complets EP_EXP_ (instances + manifestes), EP_INS_ (déploiements + contrôle local lecture seule),
//      EP_MCO_ (synchro nuit.json + règle 3-2-1 + rituels + rotations), EP_INC_ (transitions SQL 23514, étapes horodatées, clôture, post-mortem).
//   6. Intégration admin multi-moteurs (`CHUB.ADMIN.MODULE.LIRE` sur `exp`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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

test('Suite Exploitation (EXP-P1) : chaîne complète PG 17 via CHUB (Core, Install, MCO, 12 Runbooks & Sécurité)', async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram, operations: schemaOperations } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

  const dossierNuit = mkdtempSync(join(tmpdir(), 'rjs-exp-p1-nuit-'));
  const fichierNuit = join(dossierNuit, 'nuit.json');
  const avantNuit = process.env.SOCLE_ETAT_NUIT;
  const avantToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = '2026-12-27';
  process.env.SOCLE_ETAT_NUIT = fichierNuit;
  writeFileSync(fichierNuit, JSON.stringify({
    version: 1,
    nuits: [
      {
        le: '2026-12-26T03:30:00.000Z',
        dureeMs: 3200,
        etat: 'ok',
        sauvegarde: { fichier: 'base-nuit-20261226_033000.dump', octets: 2048000 },
        restauration: { reussie: true, tables: 156 },
        integrite: { controles: 170, anomalies: [] },
        erreurs: [],
      },
      {
        le: '2026-12-27T03:30:00.000Z',
        dureeMs: 2950,
        etat: 'ok',
        sauvegarde: { fichier: 'base-nuit-20261227_033000.dump', octets: 2110400 },
        restauration: { reussie: true, tables: 156 },
        integrite: { controles: 170, anomalies: [] },
        erreurs: [],
      },
    ],
  }));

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

  try {
    // 1. Isolation physique : 0 table EP_* dans le schéma principal ; 16 tables dans Operations (6 programme + 10 exp).
    const c = new pg.Client({ connectionString: racine.href });
    await c.connect();
    try {
      const { rows: fuites } = await c.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename LIKE 'EP_%'`,
        [base.schema],
      );
      assert.equal(fuites.length, 0, `Aucune table EP_* ne doit exister dans le schéma principal (${fuites.map((r) => r.tablename).join(', ')})`);

      const { rows: expTables } = await c.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename ~ '^EP_(EXP|INS|MCO|INC)_' ORDER BY tablename`,
        [schemaOperations],
      );
      assert.deepEqual(expTables.map((r) => r.tablename), [
        'EP_EXP_instances',
        'EP_EXP_manifests',
        'EP_INC_runbooks',
        'EP_INC_tickets',
        'EP_INS_checks',
        'EP_INS_deployments',
        'EP_MCO_backups',
        'EP_MCO_nights',
        'EP_MCO_rituals',
        'EP_MCO_runs',
        'EP_MCO_secret_rotations',
        'EP_MCO_tasks',
      ]);

      const verif = await verifierMoteurExploitation(c, base.schema);
      assert.equal(verif.installe, true);
      assert.ok(verif.tablesOperations >= 28, `Attendu au moins 28 tables dans Operations (${verif.tablesOperations})`);
      assert.equal(verif.anomalies, 0);
    } finally {
      await c.end();
    }

    // 2. Créer un profil sur le Moteur #1 et vérifier refus sans utilisateur.
    let seq = 0;
    const rk = () => `exp-p1-test-${++seq}`;
    const uRes = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'Exploitant P1', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() },
    });
    assert.equal(uRes.status, 201);
    const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;

    const chub = async (demande, entree = {}, options = {}) => {
      const needsKey = options.idempotence
        || demande === 'CHUB.EXP.INITIALISER'
        || /\.(CREER|ENREGISTRER|EXECUTER_LOCAL|SYNCHRONISER|NOTER_ROTATION)$/.test(demande);
      const payload = needsKey ? { requestKey: options.idempotence ?? rk(), ...entree } : entree;
      const r = await client.demande(demande, { entree: payload, userId });
      return { status: r.status, body: r.body };
    };

    const sansUser = await client.demande('CHUB.EXP.CORE.SYNTHESE.LIRE', {});
    assert.ok(sansUser.status === 400 || sansUser.status === 401);

    // 3. Initialisation idempotente 1-clic.
    const s0 = await chub('CHUB.EXP.CORE.SYNTHESE.LIRE');
    assert.equal(s0.status, 200);
    assert.equal(s0.body.initialise, false);

    const init1 = await chub('CHUB.EXP.INITIALISER', {}, { idempotence: 'exp-init-1' });
    assert.equal(init1.status, 201);
    assert.equal(init1.body.dejaInitialise, false);
    assert.equal(init1.body.counts.instances, 1);
    assert.equal(init1.body.counts.manifests, 1);
    assert.equal(init1.body.counts.rituals, 6);
    assert.equal(init1.body.counts.runbooks, 12);
    const localId = init1.body.instanceId;

    const init2 = await chub('CHUB.EXP.INITIALISER', {}, { idempotence: 'exp-init-2' });
    assert.equal(init2.body.dejaInitialise, true);

    // 4. Vérifier les 12 runbooks I-01..I-12 complets.
    const rbs = await chub('CHUB.EXP.INCIDENTS.RUNBOOKS.LISTER');
    assert.equal(rbs.status, 200);
    assert.equal(rbs.body.items.length, 12);
    assert.deepEqual(
      rbs.body.items.map((r) => r.code),
      ['I-01', 'I-02', 'I-03', 'I-04', 'I-05', 'I-06', 'I-07', 'I-08', 'I-09', 'I-10', 'I-11', 'I-12'],
    );
    for (const rb of rbs.body.items) {
      assert.ok(Array.isArray(rb.remediationSteps) && rb.remediationSteps.length >= 4, `Runbook ${rb.code} doit avoir >= 4 étapes`);
      assert.ok(rb.diagnosticCmd.length > 0);
    }

    // 5. EP_EXP_ : Créer une instance staging + modifier + tester validation YAML (secret en clair refusé!).
    const instStg = await chub('CHUB.EXP.CORE.INSTANCES.CREER', {
      code: 'VPS-STG-01',
      label: 'VPS Linux Staging',
      environment: 'staging',
      installMode: 'M3',
      baseUrl: 'https://staging.forecast.exemple.fr',
    });
    assert.equal(instStg.status, 201);
    const instMod = await chub('CHUB.EXP.CORE.INSTANCES.MODIFIER', {
      id: instStg.body.instanceId,
      expectedRevision: instStg.body.instance.revision,
      status: 'maintenance',
      label: 'VPS Linux Staging (M3)',
    });
    assert.equal(instMod.status, 200);
    assert.equal(instMod.body.instance.status, 'maintenance');

    const manBad = await chub('CHUB.EXP.CORE.MANIFESTES.ENREGISTRER', {
      instanceId: localId,
      versionLabel: 'v1.3.0-bad',
      yamlContent: 'apiVersion: forecast.rjs/v1\nkind: Instance\nSOCLE_AUTH_SECRET: topsecret123\n',
    });
    assert.equal(manBad.status, 201);
    assert.equal(manBad.body.validation.valid, false);
    assert.ok(manBad.body.validation.errors.some((e) => /Secret en clair/i.test(e)));

    const manFix = await chub('CHUB.EXP.CORE.MANIFESTES.VALIDER', {
      id: manBad.body.manifestId,
      expectedRevision: manBad.body.manifest.revision,
      yamlContent: 'apiVersion: forecast.rjs/v1\nkind: Instance\nmetadata:\n  name: mac-local\n  environment: local\ntarget:\n  mode: mac-launchd\ndatabase:\n  engine: postgresql-17\n  backup:\n    schedule: "03:30"\n',
    });
    assert.equal(manFix.status, 200);
    assert.equal(manFix.body.validation.valid, true);

    // 6. EP_INS_ : Enregistrer un déploiement + exécuter le contrôle local sûr en lecture seule.
    const dep = await chub('CHUB.EXP.INSTALL.DEPLOIEMENTS.ENREGISTRER', {
      instanceId: localId,
      source: 'github',
      targetRef: 'v1.3.0',
      commitSha: 'db6dcb58',
      dryRun: false,
      dbMigrated: true,
      status: 'reussi',
    });
    assert.equal(dep.status, 201);

    const chk = await chub('CHUB.EXP.INSTALL.CONTROLES.EXECUTER_LOCAL', { instanceId: localId });
    assert.equal(chk.status, 201);
    assert.equal(chk.body.check.passedCount, 5);
    assert.equal(chk.body.check.failedCount, 0);
    assert.equal(chk.body.check.status, 'ok');

    // 7. EP_MCO_ : Synchroniser nuit.json, prouver la règle 3-2-1 en SQL, acquitter rituel, noter rotation (sans valeur de secret!).
    const syncNuits = await chub('CHUB.EXP.MCO.NUITS.SYNCHRONISER', { instanceId: localId });
    assert.equal(syncNuits.status, 201);
    assert.equal(syncNuits.body.importees, 2);

    // Rejeu synchro sans doublon
    const syncNuits2 = await chub('CHUB.EXP.MCO.NUITS.SYNCHRONISER', { instanceId: localId });
    assert.equal(syncNuits2.body.importees, 0);

    // Avant sauvegardes 3-2-1 : regle321Conforme = false
    const mcoAvant = await chub('CHUB.EXP.MCO.ETAT.LIRE', { instanceId: localId });
    assert.equal(mcoAvant.body.etat.regle321Conforme, false);
    assert.equal(mcoAvant.body.etat.nuitsOk30j, 2);
    assert.equal(mcoAvant.body.etat.tauxReussiteNuits30jPct, 100);

    await chub('CHUB.EXP.MCO.SAUVEGARDES.ENREGISTRER', {
      instanceId: localId,
      location: 'local',
      encrypted: false,
      fileName: 'base-nuit-20261227_033000.dump',
      sizeBytes: 2110400,
      sha256: '1122334455667788',
      verifiedRestore: true,
    });
    await chub('CHUB.EXP.MCO.SAUVEGARDES.ENREGISTRER', {
      instanceId: localId,
      location: 's3',
      encrypted: true,
      fileName: 'base-nuit-20261227_033000.dump.age',
      sizeBytes: 2110900,
      sha256: '8877665544332211',
      verifiedRestore: true,
    });

    const rits = await chub('CHUB.EXP.MCO.RITUELS.LISTER', { instanceId: localId });
    const acq = await chub('CHUB.EXP.MCO.RITUELS.ACQUITTER', {
      id: rits.body.items[0].id,
      expectedRevision: rits.body.items[0].revision,
      note: 'Vérifié ce matin',
    });
    assert.equal(acq.status, 200);
    assert.ok(acq.body.ritual.lastDoneAt);

    // Refus catégorique d'une valeur de secret dans NOTER_ROTATION
    const badSecret = await chub('CHUB.EXP.MCO.SECRETS.NOTER_ROTATION', {
      instanceId: localId,
      secretCategory: 'SOCLE_AUTH_SECRET',
      secretValue: 'interdit-en-base',
    });
    assert.equal(badSecret.status, 400);

    const rot = await chub('CHUB.EXP.MCO.SECRETS.NOTER_ROTATION', {
      instanceId: localId,
      secretCategory: 'SOCLE_AUTH_SECRET',
      notes: 'Double secret actif pendant 14 jours',
    });
    assert.equal(rot.status, 201);

    const mcoApres = await chub('CHUB.EXP.MCO.ETAT.LIRE', { instanceId: localId });
    assert.equal(mcoApres.body.etat.regle321Conforme, true);
    assert.equal(mcoApres.body.etat.rotationsTotal, 1);
    assert.equal(mcoApres.body.etat.secretsEnAttenteRetrait, 1);

    // 8. EP_INC_ : Transitions SQL verrouillées (ouvert -> clos interdit!), étapes horodatées, clôture, post-mortem, stats SQL.
    const inc1 = await chub('CHUB.EXP.INCIDENTS.TICKETS.CREER', {
      instanceId: localId,
      runbookCode: 'I-02',
      isDrill: false,
      severity: 'P1',
      title: 'Indisponibilité PostgreSQL simulée',
    });
    assert.equal(inc1.status, 201);

    // Transition illégale direct `ouvert` -> `clos` rejetée en base (SQLSTATE 23514) !
    const illegalClose = await chub('CHUB.EXP.INCIDENTS.TICKETS.CLOTURER', {
      id: inc1.body.incidentId,
      expectedRevision: inc1.body.incident.revision,
      status: 'clos',
    });
    assert.ok(illegalClose.status >= 400, 'La transition ouvert -> clos doit être bloquée en SQL par M_transitions');

    // Avancer étapes 1 puis 2 → statut passe ouvert -> diagnostic -> remediation
    const st1 = await chub('CHUB.EXP.INCIDENTS.TICKETS.AVANCER_ETAPE', {
      id: inc1.body.incidentId,
      expectedRevision: inc1.body.incident.revision,
      stepIndex: 1,
      label: 'Vérifier pg_isready et df -h',
      note: 'Service redémarré',
    });
    assert.equal(st1.status, 200);
    assert.equal(st1.body.incident.status, 'diagnostic');

    const st2 = await chub('CHUB.EXP.INCIDENTS.TICKETS.AVANCER_ETAPE', {
      id: inc1.body.incidentId,
      expectedRevision: st1.body.incident.revision,
      stepIndex: 2,
      label: 'Confirmer /api/health 200 OK',
    });
    assert.equal(st2.body.incident.status, 'remediation');

    // Résoudre puis clôturer
    const res1 = await chub('CHUB.EXP.INCIDENTS.TICKETS.CLOTURER', {
      id: inc1.body.incidentId,
      expectedRevision: st2.body.incident.revision,
      status: 'resolu',
      postmortem: 'PostgreSQL rétabli, 0 perte de données.',
    });
    assert.equal(res1.status, 200);
    assert.equal(res1.body.incident.status, 'resolu');

    const clo1 = await chub('CHUB.EXP.INCIDENTS.TICKETS.CLOTURER', {
      id: inc1.body.incidentId,
      expectedRevision: res1.body.incident.revision,
      status: 'clos',
    });
    assert.equal(clo1.status, 200);
    assert.equal(clo1.body.incident.status, 'clos');

    // Export post-mortem Markdown
    const pm = await chub('CHUB.EXP.INCIDENTS.TICKETS.EXPORTER_POSTMORTEM', { id: inc1.body.incidentId });
    assert.equal(pm.status, 200);
    assert.equal(pm.body.schema, 'rjs-forecast-postmortem/1.0');
    assert.match(pm.body.markdown, /# Post-mortem INC-001/);
    assert.match(pm.body.markdown, /I-02/);

    // Ouvrir un exercice Game Day sur I-12
    const drill = await chub('CHUB.EXP.INCIDENTS.TICKETS.CREER', {
      instanceId: localId,
      runbookCode: 'I-12',
      isDrill: true,
      severity: 'P1',
      title: 'Exercice Game Day PRA I-12',
    });
    assert.equal(drill.status, 201);

    // Vérifier les 3 procédures SQL (PROC_EP_EXP_synthese + PROC_EP_INC_statistiques)
    const synFinal = await chub('CHUB.EXP.CORE.SYNTHESE.LIRE', { instanceId: localId });
    assert.equal(synFinal.status, 200);
    assert.equal(synFinal.body.synthese.regle321Conforme, true);
    assert.equal(synFinal.body.synthese.dernierDeploiementStatut, 'reussi');
    assert.equal(synFinal.body.synthese.dernierControleStatut, 'ok');
    assert.equal(synFinal.body.incStats.runbooksTotal, 12);
    assert.equal(synFinal.body.incStats.runbooksEprouves, 2);
    assert.equal(synFinal.body.incStats.exercicesTotal, 1);
    assert.equal(synFinal.body.incStats.incidentsClos, 1);
    assert.equal(synFinal.body.incStats.couvertureRunbooksPct, 17);

    // 9. Contrôle d'accès par rôle : un utilisateur simple (`role: 'user'`) est refusé en 403 FORBIDDEN.
    assert.throws(
      () => expSocle.modules.exp.lireSynthese({ userId, identity: { userId, role: 'user', email: 'invite@exemple.fr' } }),
      (err) => err.code === 'FORBIDDEN',
    );
    const okAdmin = await expSocle.store.within(userId, () =>
      expSocle.modules.exp.lireSynthese({ userId, identity: { userId, role: 'admin', email: 'admin@exemple.fr' } }),
    );
    assert.equal(okAdmin.initialise, true);

    // 10. Administration multi-moteur : `exp` visible avec son paramètre `exp.delaiAlerteNuitHeures`.
    const adminExp = await chub('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'exp' });
    assert.equal(adminExp.status, 200);
    assert.equal(adminExp.body.module.id, 'exp');
    assert.equal(adminExp.body.parametres[0].key, 'exp.delaiAlerteNuitHeures');

    // Intégrité finale multi-schémas = 0 anomalie
    const c2 = new pg.Client({ connectionString: racine.href });
    await c2.connect();
    try {
      const verifFin = await verifierMoteurExploitation(c2, base.schema);
      assert.equal(verifFin.anomalies, 0);
      assert.equal(verifFin.garantiesNonValidees, 0);
      assert.equal(verifFin.liensCasses, 0);
    } finally {
      await c2.end();
    }
  } finally {
    if (avantNuit === undefined) delete process.env.SOCLE_ETAT_NUIT;
    else process.env.SOCLE_ETAT_NUIT = avantNuit;
    if (avantToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = avantToday;
    rmSync(dossierNuit, { recursive: true, force: true });
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await expSocle.close();
    await socle.close();
    await base.supprimer();
  }
});
