// Preuve PG 17 bout-en-bout de la Jambe 2 (Moteur #2 : "Program" + "Operations") après détachement du Moteur de Financement :
//   1. Topologie stricte : le Moteur de Financement `F_` ("Financement") est dédié exclusivement à la Jambe 1 (`public`),
//      0 table `M_envelopes` ni trigger `TRIG_AFT_FN_miroir_%` dans `"Program"`, 0 ligne `j2::` dans `"Financement"`,
//      0 anomalie dans `F_VIEW_integrity` et `verifierMoteurExploitation` (`financementBranche: false`, `financementDetache: true`).
//   2. Aucune application N3 de la Jambe 1 (`mon-projet-de-vie`, `famille`, `financer`) ni aucun module financier
//      (`financement`, `budget`, `patrimoine`) sur le Moteur #2 ; présence complète des 8 modules N0–N2 non-financiers
//      (`users`, `administration`, `object-management`, `core`, `cycle`, `calendar`, `navigation`, `applications`) + N3 Jambe 2.
//   3. Le Moteur de Financement `F_` reste 100 % opérationnel et exclusif sur la Jambe 1 (`socle1`).
//   4. Fonctionnement réel sur le Moteur #2 des modules N1/N2 non-financiers (`core`, `cycle`, `calendar`, `navigation`,
//      `applications`), de leurs lectures SQL nommées (`projects`, `tasks`, `calendrier`) et d'une app N3 de maintenance signée.
//   5. Réinstallation propre du Moteur #2 + idempotence de `detacherHoteSecondaireFinancement`.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES, MOTEURS_SECONDAIRES_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import {
  installerMoteurExploitation,
  schemasExploitationDe,
  verifierMoteurExploitation,
} from '../../base-de-donnees/installation/programme-exploitation.mjs';
import {
  detacherHoteSecondaireFinancement,
  schemaFinancementDe,
} from '../../base-de-donnees/installation/financement.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

test('Jambe 2 (Moteur #2) : modules N0–N2 non-financiers actifs & Moteur de Financement F_ détaché et dédié à la Jambe 1', async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram } = schemasExploitationDe(base.schema);
  const schemaFinancement = schemaFinancementDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

  const modulesJambe2 = filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation);
  const socle1 = await createSocle({ modules: SOCLE_MODULES, pgUrl: base.url, schema: base.schema });
  const socle2 = await createSocle({
    modules: modulesJambe2,
    pgUrl: racine.href,
    schema: schemaProgram,
  });

  try {
    // 1. Vérifier la liste exacte des modules montés sur Moteur #2 (N0–N2 non-financiers + N3 Jambe 2, 0 module financier/J1).
    const idsM2 = [...socle2.registry.modules.keys()];
    for (const attendu of ['users', 'administration', 'object-management', 'core', 'cycle', 'calendar', 'navigation', 'applications', 'programme', 'exp', 'forge']) {
      assert.ok(idsM2.includes(attendu), `Module ${attendu} manquant sur le Moteur #2 (${idsM2.join(', ')})`);
    }
    for (const interdit of ['mon-projet-de-vie', 'famille', 'financer', 'financement', 'budget', 'patrimoine']) {
      assert.ok(!idsM2.includes(interdit), `Module ${interdit} ne doit pas tourner sur le Moteur #2`);
    }

    const c = new pg.Client({ connectionString: racine.href });
    await c.connect();
    try {
      const { rows: schemasFin } = await c.query(
        `SELECT nspname FROM pg_namespace WHERE nspname LIKE $1`,
        [`%${base.schema}%`],
      );
      const nomsFin = schemasFin.map((r) => r.nspname).filter((n) => n.startsWith('Financement'));
      assert.deepEqual(nomsFin, [schemaFinancement], `Attendu un UNIQUE schéma Financement dédié Jambe 1, trouvé : ${nomsFin.join(', ')}`);

      const verifM2 = await verifierMoteurExploitation(c, base.schema);
      assert.equal(verifM2.installe, true);
      assert.equal(verifM2.financementBranche, false);
      assert.equal(verifM2.financementDetache, true);
      assert.equal(verifM2.anomalies, 0);
      assert.ok(verifM2.tables >= 75, `Attendu >= 75 tables dans M_tables du Moteur #2 (reçu ${verifM2.tables})`);
      assert.ok(verifM2.lectures >= 20, `Attendu >= 20 lectures nommées dans M_readings du Moteur #2 (reçu ${verifM2.lectures})`);

      const { rows: [fInt] } = await c.query(`SELECT count(*)::int AS n FROM "${schemaFinancement}"."F_VIEW_integrity"`);
      assert.equal(fInt.n, 0, 'F_VIEW_integrity doit remonter 0 anomalie sur le schéma Financement dédié Jambe 1');

      const { rows: [mEnv] } = await c.query(`SELECT to_regclass($1) IS NOT NULL AS ok`, [`"${schemaProgram}"."M_envelopes"`]);
      assert.equal(mEnv.ok, false, 'M_envelopes ne doit plus exister dans Program');

      const { rows: trigs } = await c.query(
        `SELECT tg.tgname FROM pg_trigger tg JOIN pg_class cl ON cl.oid = tg.tgrelid JOIN pg_namespace n ON n.oid = cl.relnamespace
         WHERE n.nspname = $1 AND tg.tgname LIKE 'TRIG_AFT_FN_miroir_%'`,
        [schemaProgram],
      );
      assert.equal(trigs.length, 0, 'Aucun trigger miroir F_ ne doit rester dans Program');
    } finally {
      await c.end();
    }

    // 2. Même identité SSO sur Jambe 1 et Jambe 2 ; Financement F_ reste 100 % fonctionnel sur Jambe 1 seule.
    const u1 = await socle1.modules.users.createUser({ label: 'Roosevelt DSI', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: 'j2-user-create-1' });
    const userId = u1.userId;
    const ctx = { userId };

    const ssoRes = await socle2.modules.users.assurerProfilSso({ id: userId, label: 'Roosevelt DSI', userType: 'individuel' });
    assert.equal(ssoRes.userId, userId);
    assert.equal(ssoRes.created, true);
    const ssoRes2 = await socle2.modules.users.assurerProfilSso({ id: userId, label: 'Roosevelt DSI', userType: 'individuel' });
    assert.equal(ssoRes2.created, false, 'assurerProfilSso doit être strictement idempotent');

    // Enveloppe sur Jambe 1 (1 000 €) stockée dans l'unique schéma Financement sans préfixe j2::.
    const envJ1 = await socle1.modules.financement.createEnvelope(ctx, {
      targetType: 'coreProject',
      funderType: 'budget',
      funderId: 'bud_j1_ref',
      fundingSource: 'cycle',
      amount: 1000,
      allocationDate: '2026-12-01',
      requestKey: 'j1-env-create-1',
    });
    const envJ1Id = envJ1.envelope?.id ?? envJ1.envelopeId ?? envJ1.id;
    assert.ok(envJ1Id);

    const listJ1 = await socle1.store.within(userId, () => socle1.modules.financement.listEnvelopes(ctx));
    assert.ok(listJ1.some((e) => (e.id ?? e.envelope?.id) === envJ1Id), 'Jambe 1 retrouve sa propre enveloppe');

    const c2 = new pg.Client({ connectionString: racine.href });
    await c2.connect();
    try {
      const { rows: fRows } = await c2.query(
        `SELECT id, user_id, "amountCents"::bigint AS amt FROM "${schemaFinancement}"."F_envelopes" WHERE id = $1`,
        [envJ1Id],
      );
      assert.equal(fRows.length, 1);
      assert.equal(fRows[0].user_id, userId);
      assert.equal(Number(fRows[0].amt), 100_000);
      const { rows: [j2Count] } = await c2.query(`SELECT count(*)::int AS n FROM "${schemaFinancement}"."F_envelopes" WHERE id LIKE 'j2::%'`);
      assert.equal(j2Count.n, 0, 'Aucune ligne j2:: ne doit exister dans Financement');
    } finally {
      await c2.end();
    }

    // 3. Chaîne des modules N1/N2 non-financiers sur le Moteur #2 (core, cycle, calendar, navigation, applications).
    const prjOps = await socle2.modules.core.createCoreProject(ctx, {
      title: 'Migration PostgreSQL 17 HA',
      priority: 'high',
      requestKey: 'j2-prj-ops-1',
    });
    const prjOpsId = prjOps.project?.id ?? prjOps.projectId;
    const tskOps = await socle2.modules.core.createTask(ctx, {
      title: 'Valider sauvegarde 3-2-1 chiffrée',
      projectId: prjOpsId,
      plannedHours: 8,
      dueDate: '2026-12-28',
      requestKey: 'j2-tsk-ops-1',
    });
    const tskOpsId = tskOps.task?.id ?? tskOps.taskId;
    await socle2.modules.core.setTaskTime(ctx, tskOpsId, { plannedHours: 8, spentHours: 3, expectedRevision: 1 });

    // Vérifier les lectures SQL `projects` et `tasks` de `core` sur Moteur #2 (02-lectures-noyau-j2.sql).
    const coreProjList = await socle2.store.within(userId, () => socle2.modules.core.listProjects(ctx));
    const prjOpsView = coreProjList.find((p) => (p.id ?? p.project?.id) === prjOpsId);
    assert.ok(prjOpsView, 'core.listProjects fonctionne sur Moteur #2 sans Financement');
    assert.equal(prjOpsView.view?.time?.taskCount ?? prjOpsView.taskCount, 1);

    // Cycle, Calendar, Navigation, Applications (AA_*) sur Moteur #2.
    const probe = socle2.modules.cycle.probe({ anchorDay: 1, date: '2026-12-27', amountCents: 10_000, frequency: 'monthly' });
    assert.equal(probe.current.key, '2026-12');
    const cals = await socle2.store.within(userId, () => socle2.modules.calendar.list(ctx));
    assert.ok(Array.isArray(cals) && cals.length >= 1, 'Calendrier core disponible sur Moteur #2');
    const nav = await socle2.store.within(userId, () => socle2.modules.navigation.read(ctx));
    assert.equal(nav.value.version, 1);
    const aaDesc = socle2.modules.applications.describe();
    assert.ok(Array.isArray(aaDesc), 'applications.describe fonctionne sur Moteur #2');

    // Contrôle d'intégrité Object Management OM-REF-01 sur Jambe 2 : 0 échec.
    const checksJ2 = await socle2.store.within(userId, () => socle2.inspector.checks(socle2.stateOf(ctx)));
    const refCheckJ2 = checksJ2.find((ck) => ck.rule === 'OM-REF-01');
    assert.equal(refCheckJ2?.result, 'passed', `OM-REF-01 Jambe 2 doit passer : ${JSON.stringify(refCheckJ2)}`);

    // 4. Consommation libre des modules N1/N2 non-financiers par un module N3 de maintenance signé sur Moteur #2.
    const maintenanceTestN3 = {
      id: 'maintenance-test-n3',
      label: 'Maintenance Test N3',
      level: 3,
      signature: 'sig:app:maintenance-test-n3',
      dependsOn: ['users', 'core', 'calendar', 'navigation', 'applications'],
      servicesAppeles: ['calendar', 'navigation', 'applications'],
      setup(scope) {
        return {
          listerProjetsNoyau: (cCtx) => scope.modules.core.listProjects(cCtx),
          listerCalendriers: (cCtx) => scope.modules.calendar.list(cCtx),
          lireNavigation: (cCtx) => scope.modules.navigation.read(cCtx),
        };
      },
      routes: () => [],
    };
    const socle2AvecN3 = await createSocle({
      modules: [...modulesJambe2, maintenanceTestN3],
      pgUrl: racine.href,
      schema: schemaProgram,
    });
    try {
      const prjsFromN3 = await socle2AvecN3.store.within(userId, () => socle2AvecN3.modules['maintenance-test-n3'].listerProjetsNoyau(ctx));
      assert.ok(prjsFromN3.some((p) => (p.id ?? p.project?.id) === prjOpsId), 'Une app N3 de maintenance lit les projets noyau du Moteur #2');
      const calsFromN3 = await socle2AvecN3.store.within(userId, () => socle2AvecN3.modules['maintenance-test-n3'].listerCalendriers(ctx));
      assert.ok(calsFromN3.length >= 1);
    } finally {
      await socle2AvecN3.close();
    }

    // 5. Intégrité finale SQL + idempotence de `detacherHoteSecondaireFinancement`.
    const c3 = new pg.Client({ connectionString: racine.href });
    await c3.connect();
    try {
      const det = await detacherHoteSecondaireFinancement(c3, { primarySchema: base.schema, secondarySchema: schemaProgram });
      assert.equal(det.anomaliesFinancement, 0);
      assert.equal(det.primarySchema, base.schema);
      assert.equal(det.secondarySchemaDetache, schemaProgram);

      const verifFin = await verifierMoteurExploitation(c3, base.schema);
      assert.equal(verifFin.anomalies, 0);
      assert.equal(verifFin.financementBranche, false);
      assert.equal(verifFin.financementDetache, true);
      const { rows: [fIntFin] } = await c3.query(`SELECT count(*)::int AS n FROM "${schemaFinancement}"."F_VIEW_integrity"`);
      assert.equal(fIntFin.n, 0);
    } finally {
      await c3.end();
    }
  } finally {
    await socle2.close();
    await socle1.close();
    await base.supprimer();
  }
});

test('Jambe 2 (Moteur #2) : réinstallation propre sans Financement sur seconde base d’essai', async () => {
  const baseA = await ouvrirBaseEssai();
  const baseB = await ouvrirBaseEssai();
  const { program: progA } = schemasExploitationDe(baseA.schema);
  const { program: progB, operations: opsB } = schemasExploitationDe(baseB.schema);
  const racine = new URL(baseA.url);
  racine.searchParams.delete('options');
  const modulesJambe2 = filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation);

  const socle2A = await createSocle({
    modules: modulesJambe2,
    pgUrl: racine.href,
    schema: progA,
  });
  let socle2B = null;
  try {
    const userId = 'usr_reload_j2';
    const ctx = { userId };
    await socle2A.modules.users.assurerProfilSso({ id: userId, label: 'Test Reload J2', userType: 'individuel' });
    const prj = await socle2A.modules.core.createCoreProject(ctx, { title: 'Projet Survie Reload', requestKey: 'j2-reload-prj-1' });
    assert.ok(prj.project?.id ?? prj.projectId);
    await socle2A.close();

    const cDrop = new pg.Client({ connectionString: racine.href });
    await cDrop.connect();
    try {
      await cDrop.query(`DROP SCHEMA IF EXISTS "${opsB}" CASCADE`);
      await cDrop.query(`DROP SCHEMA IF EXISTS "${progB}" CASCADE`);
    } finally {
      await cDrop.end();
    }

    const resInst = await installerMoteurExploitation(baseB.url, { hostSchema: baseB.schema });
    assert.equal(resInst.financement, null);
    assert.equal(resInst.financementDetache, true);
    assert.equal(resInst.garantiesNonValidees, 0);

    socle2B = await createSocle({
      modules: modulesJambe2,
      pgUrl: racine.href,
      schema: progB,
    });
    const cCheck = new pg.Client({ connectionString: racine.href });
    await cCheck.connect();
    try {
      const verifB = await verifierMoteurExploitation(cCheck, baseB.schema);
      assert.equal(verifB.anomalies, 0);
      assert.equal(verifB.financementBranche, false);
      assert.equal(verifB.financementDetache, true);
    } finally {
      await cCheck.end();
    }
  } finally {
    await socle2B?.close().catch(() => {});
    await socle2A.close().catch(() => {});
    await baseB.supprimer();
    await baseA.supprimer();
  }
});
