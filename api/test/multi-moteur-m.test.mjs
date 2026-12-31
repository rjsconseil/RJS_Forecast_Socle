// Essais PostgreSQL 17 bout-en-bout du Lot 0A (MOTEUR-02) :
//   1. Support natif multi-schéma dans le moteur M_ (`M_tables.schema_name`) : un moteur M_ installé sur
//      un schéma "Program" pilote à la fois "Program"."PRG_*" et "Operations"."EP_*" (FK inter-schémas,
//      M_object_meta, triggers M_versions O(1), triggers SQL M_transitions, graphe SQL M_FUNC_sql_graph,
//      procédure de calcul PROC_EP_INC_synthese, vues M_VIEW_orphans/M_VIEW_guarantees et désinstallation 2 temps).
//   2. Architecture multi-moteur derrière l'unique goulet CHUB : Moteur 1 (auth/SSO unique + métier) et
//      Moteur 2 (programme + exploitation, zéro SY_users) partagent 1 seul createHttpHandler, 1 seule session
//      SSO HttpOnly, 1 seul flux SSE /api/chub/flux, 1 seul /api/health, /api/admin/runtime et /metrics.
//   3. Garde-fous d'assemblage multi-moteur et rubriques déclaratives `categorie` / `moteur` des fiches N3.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { adresseDesEssais, ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { m_uninstallStandalone, m_installStandalone, m_urlWithSchema } from '../../m_moteur/base-de-donnees/m_standalone.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { normaliserFiche } from '../../m_moteur/shared/m_registrations.mjs';

const PG_URL = adresseDesEssais();

function tagUnique(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${randomBytes(3).toString('hex')}`;
}

async function execSql(url, sql, params = []) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    return await c.query(sql, params);
  } finally {
    await c.end();
  }
}

async function dropSchemas(schemas) {
  for (const s of schemas) {
    await execSql(PG_URL, `DROP SCHEMA IF EXISTS "${s}" CASCADE`).catch(() => {});
  }
}

/** Crée un module Programme (schéma principal du Moteur 2) + un module Exploitation (schéma secondaire). */
function creerModulesSuiteExploitation(schemaOperations) {
  const programmeModule = {
    id: 'programme',
    level: 3,
    label: 'Pilotage Programme',
    dependsOn: [],
    kinds: {
      deliverable: { prefix: 'prg', collection: 'deliverables', label: 'Livrable' },
    },
    M_EXT_C_schema: {
      deliverables: {
        table: 'PRG_deliverables',
        champs: {
          code: 'text!',
          title: 'text!',
          status: 'enum:draft|review|official',
          maturity: 'int:0..10',
        },
      },
    },
    extensions: {
      chubCatalogue: () => [
        {
          demande: 'PROGRAMME.LIVRABLES.LISTER',
          domaine: 'programme',
          acteur: 'programme',
          methode: 'GET',
          route: '/api/programme/deliverables',
          exposition: 'ecran',
          effet: 'lecture',
          paramsChemin: [],
          idempotence: 'naturelle',
          revision: 'aucune',
        },
        {
          demande: 'PROGRAMME.LIVRABLE.CREER',
          domaine: 'programme',
          acteur: 'programme',
          methode: 'POST',
          route: '/api/programme/deliverables',
          exposition: 'ecran',
          effet: 'mutation',
          paramsChemin: [],
          idempotence: 'cle',
          exigerCleChub: true,
          revision: 'aucune',
        },
      ],
    },
    setup({ om, stateOf }) {
      return {
        list: (ctx) => om.list(stateOf(ctx), 'deliverable'),
        create: (ctx, input) => om.M_EXT_L_mutate('programme.deliverable.create', ctx, input, {
          kind: 'deliverable',
          mode: 'create',
          fields: {
            code: input.code,
            title: input.title,
            status: input.status ?? 'draft',
            maturity: input.maturity ?? 1,
          },
          apres: (_tx, obj) => ({ deliverableId: obj.id, deliverable: obj }),
        }),
      };
    },
    routes({ modules }) {
      return [
        ['GET', '/api/programme/deliverables', ({ ctx }) => ({ items: modules.programme.list(ctx), role: ctx.identity?.role ?? null })],
        ['POST', '/api/programme/deliverables', ({ ctx, body }) => modules.programme.create(ctx, body)],
      ];
    },
  };

  const exploitationModule = {
    id: 'exploitation',
    level: 3,
    label: 'Exploitation & MCO',
    schema: schemaOperations,
    dependsOn: ['programme'],
    kinds: {
      incident: {
        prefix: 'inc',
        collection: 'incidents',
        label: 'Incident',
        references: { deliverableId: { kind: 'deliverable', required: false } },
      },
    },
    M_EXT_C_schema: {
      incidents: {
        table: 'EP_INC_incidents',
        schema: schemaOperations,
        champs: {
          title: 'text!',
          severity: 'enum:p1|p2|p3',
          status: 'enum:ouvert|en_cours|clos',
          deliverableId: 'fk:deliverables',
          note: 'text?',
        },
      },
    },
    extensions: {
      chubCatalogue: () => [
        {
          demande: 'EXPLOITATION.INCIDENTS.LISTER',
          domaine: 'exploitation',
          acteur: 'exploitation',
          methode: 'GET',
          route: '/api/exploitation/incidents',
          exposition: 'ecran',
          effet: 'lecture',
          paramsChemin: [],
          idempotence: 'naturelle',
          revision: 'aucune',
        },
        {
          demande: 'EXPLOITATION.INCIDENT.CREER',
          domaine: 'exploitation',
          acteur: 'exploitation',
          methode: 'POST',
          route: '/api/exploitation/incidents',
          exposition: 'ecran',
          effet: 'mutation',
          paramsChemin: [],
          idempotence: 'cle',
          exigerCleChub: true,
          revision: 'aucune',
        },
        {
          demande: 'EXPLOITATION.INCIDENT.STATUT',
          domaine: 'exploitation',
          acteur: 'exploitation',
          methode: 'PATCH',
          route: '/api/exploitation/incidents/:id/status',
          exposition: 'ecran',
          effet: 'mutation',
          paramsChemin: ['id'],
          idempotence: 'etat',
          revision: 'attendue',
          exigerRevisionChub: true,
        },
      ],
    },
    setup({ om, stateOf }) {
      return {
        list: (ctx) => om.list(stateOf(ctx), 'incident'),
        create: (ctx, input) => om.M_EXT_L_mutate('exploitation.incident.create', ctx, input, {
          kind: 'incident',
          mode: 'create',
          fields: {
            title: input.title,
            severity: input.severity ?? 'p2',
            status: input.status ?? 'ouvert',
            deliverableId: input.deliverableId ?? null,
            note: input.note ?? null,
          },
          apres: (_tx, obj) => ({ incidentId: obj.id, incident: obj }),
        }),
        transition: (ctx, id, input) => om.M_EXT_L_mutate('exploitation.incident.status', ctx, input, {
          kind: 'incident',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: { status: input.status },
          apres: (_tx, obj) => ({ id: obj.id, status: obj.status, revision: obj.revision }),
        }),
      };
    },
    routes({ modules }) {
      return [
        ['GET', '/api/exploitation/incidents', ({ ctx }) => ({ items: modules.exploitation.list(ctx) })],
        ['POST', '/api/exploitation/incidents', ({ ctx, body }) => modules.exploitation.create(ctx, body)],
        ['PATCH', '/api/exploitation/incidents/:id/status', ({ ctx, params, body }) => modules.exploitation.transition(ctx, params.id, body)],
      ];
    },
  };

  return [programmeModule, exploitationModule];
}

/** Module métier minimal sur un moteur générique pour tester les garde-fous d'assemblage. */
function creerModuleNotesTest() {
  return {
    id: 'notes',
    level: 3,
    label: 'Notes métier',
    dependsOn: [],
    kinds: {
      note: { prefix: 'not', collection: 'notes', label: 'Note' },
    },
    M_EXT_C_schema: {
      notes: {
        table: 'NT_notes',
        champs: { title: 'text!' },
      },
    },
    routes() {
      return [['GET', '/api/notes', () => ({ items: [] })]];
    },
  };
}

test('multi-schéma M_ · un moteur installé sur "Program" pilote "Program"."PRG_*" et "Operations"."EP_*" (FK, versions O(1), transitions, procédures, retrait 2 temps)', async () => {
  const schProgram = tagUnique('Program_t1');
  const schOperations = tagUnique('Operations_t1');
  const modules = creerModulesSuiteExploitation(schOperations);
  const etats = [
    { entite: 'incident', table: 'EP_INC_incidents', champ: 'status', code: 'ouvert', groupes: ['actifs'], ordre: 1, initial: true },
    { entite: 'incident', table: 'EP_INC_incidents', champ: 'status', code: 'en_cours', groupes: ['actifs'], ordre: 2 },
    { entite: 'incident', table: 'EP_INC_incidents', champ: 'status', code: 'clos', groupes: ['termines'], ordre: 3, terminal: true },
  ];
  const transitions = [
    { table: 'EP_INC_incidents', champ: 'status', depuis: 'ouvert', vers: 'en_cours' },
    { table: 'EP_INC_incidents', champ: 'status', depuis: 'en_cours', vers: 'clos' },
  ];
  // Procédure de calcul installée dans schProgram qui lit la table secondaire schOperations."EP_INC_incidents".
  const sqlSynthese = `
    CREATE OR REPLACE FUNCTION "FUNC_EP_INC_synthese"(profil text, jour date)
    RETURNS TABLE (id text, total integer, ouverts integer)
    LANGUAGE sql STABLE AS $$
      SELECT 'synthese'::text AS id,
             count(*)::integer AS total,
             count(*) FILTER (WHERE status = 'ouvert')::integer AS ouverts
      FROM "${schOperations}"."EP_INC_incidents"
      WHERE user_id = profil
    $$;
    CALL "M_PROC_declare_procedure"('EP', 'INC_synthese', 1, 'exp.sql', 'exp.synthese');
  `;

  try {
    // 1. Installation multi-schéma autonome.
    const inst = await m_installStandalone(PG_URL, {
      schema: schProgram,
      modules,
      etats,
      transitions,
      sqlScripts: [sqlSynthese],
      verifierTransitionsSql: true,
    });
    assert.equal(inst.schema, schProgram);
    assert.deepEqual(inst.schemasSecondaires, [schOperations]);

    // Vérification physique des tables et de M_tables.schema_name.
    const urlProg = m_urlWithSchema(PG_URL, schProgram);
    const { rows: mtRows } = await execSql(urlProg, `SELECT table_name, schema_name FROM "M_tables" WHERE table_name IN ('PRG_deliverables', 'EP_INC_incidents') ORDER BY table_name`);
    assert.deepEqual(mtRows, [
      { table_name: 'EP_INC_incidents', schema_name: schOperations },
      { table_name: 'PRG_deliverables', schema_name: null },
    ]);

    // Le graphe SQL M_FUNC_sql_graph a découvert la table secondaire EP_INC_incidents dans tablesVersionnees !
    const { rows: [procRow] } = await execSql(urlProg, `SELECT "tablesLues", "tablesVersionnees" FROM "M_procedures" WHERE nom = 'PROC_EP_INC_synthese'`);
    assert.ok(procRow.tablesLues.includes('EP_INC_incidents'), `tablesLues doit inclure EP_INC_incidents : ${JSON.stringify(procRow.tablesLues)}`);
    assert.ok(procRow.tablesVersionnees.includes('EP_INC_incidents'), `tablesVersionnees doit inclure EP_INC_incidents`);

    // 2. Ouverture via m_shell (`createSocle({ pgUrl, schema })`) et opérations CRUD inter-schémas.
    const socle = await createSocle({ pgUrl: PG_URL, schema: schProgram, modules });
    try {
      assert.equal(socle.schema, schProgram);
      assert.equal(socle.store.engine.defaultSchema, schProgram);
      assert.equal(socle.store.engine.notifyChannel, `rjs_changes_${schProgram}`);

      const ctx = { userId: 'u_roosevelt' };
      const liv = await socle.modules.programme.create(ctx, {
        requestKey: 'rk_livrable_0001',
        code: 'RJSF-ME-01',
        title: 'Manuel d’installation',
        status: 'draft',
        maturity: 4,
      });
      assert.ok(liv.deliverableId.startsWith('prg_'));

      // Incident stocké dans schOperations."EP_INC_incidents" avec FK composite vers schProgram."PRG_deliverables" !
      const inc = await socle.modules.exploitation.create(ctx, {
        requestKey: 'rk_incident_0001',
        title: 'Pic latence pool PG',
        severity: 'p1',
        status: 'ouvert',
        deliverableId: liv.deliverableId,
        note: null,
      });
      assert.ok(inc.incidentId.startsWith('inc_'));

      // Vérifie le stockage physique dans les deux schémas + M_object_meta (champ explicitement null préservé).
      const { rows: [physLiv] } = await execSql(PG_URL, `SELECT id, code FROM "${schProgram}"."PRG_deliverables" WHERE id = $1`, [liv.deliverableId]);
      const { rows: [physInc] } = await execSql(PG_URL, `SELECT id, title, "deliverableId" FROM "${schOperations}"."EP_INC_incidents" WHERE id = $1`, [inc.incidentId]);
      assert.equal(physLiv.code, 'RJSF-ME-01');
      assert.equal(physInc.deliverableId, liv.deliverableId);

      // Lecture complète, findObject, findBy, findAll, counts.
      const luObj = await socle.store.engine.findObject('incidents', inc.incidentId);
      assert.equal(luObj.title, 'Pic latence pool PG');
      assert.equal(luObj.note, null);
      assert.equal(luObj.deliverableId, liv.deliverableId);
      const parSev = await socle.store.findBy('incidents', 'severity', 'p1');
      assert.equal(parSev.length, 1);
      const counts = await socle.store.engine.counts();
      assert.equal(counts.deliverables, 1);
      assert.equal(counts.incidents, 1);

      // 3. Procédure SQL + invalidation O(1) via M_versions déclenchée sur le schéma secondaire "Operations" !
      const runProc = async (mode, jour = '2026-12-27') => {
        const c = new pg.Client({ connectionString: urlProg });
        await c.connect();
        try {
          await c.query('BEGIN');
          const { rows: [r] } = await c.query(`CALL "PROC_EP_INC_synthese"($1, $2::date, $3, NULL, NULL, NULL)`, [ctx.userId, jour, mode]);
          const { rows: data } = await c.query(`FETCH ALL FROM "${r.resultat}"`);
          await c.query('COMMIT');
          return { issue: r.issue, data };
        } finally {
          await c.end();
        }
      };
      const p1 = await runProc('enregistrer');
      assert.ok(['enregistre', 'deja_enregistre'].includes(p1.issue), `issue inattendue : ${p1.issue}`);
      assert.deepEqual(p1.data, [{ id: 'synthese', total: 1, ouverts: 1 }]);
      const p2 = await runProc('total');
      assert.equal(p2.issue, 'reutilise');

      // 4. Contrôle transitions d'état : refus OM ET refus SQL brut (même hors search_path = schProgram).
      await assert.rejects(
        () => socle.modules.exploitation.transition(ctx, inc.incidentId, { status: 'clos', expectedRevision: 1 }),
        (err) => err.code === 'FORBIDDEN_BY_RULE',
      );
      await assert.rejects(
        () => execSql(PG_URL, `UPDATE "${schOperations}"."EP_INC_incidents" SET status = 'clos' WHERE id = $1`, [inc.incidentId]),
        (err) => err.code === '23514',
      );

      // Passage autorisé ouvert -> en_cours via OM : incrémente M_versions sur EP_INC_incidents.
      const { rows: [verAvant] } = await execSql(urlProg, `SELECT ver FROM "M_versions" WHERE user_id = $1 AND table_name = 'EP_INC_incidents'`, [ctx.userId]);
      const upd = await socle.modules.exploitation.transition(ctx, inc.incidentId, { status: 'en_cours', expectedRevision: 1 });
      assert.equal(upd.status, 'en_cours');
      assert.equal(upd.revision, 2);
      const { rows: [verApres] } = await execSql(urlProg, `SELECT ver FROM "M_versions" WHERE user_id = $1 AND table_name = 'EP_INC_incidents'`, [ctx.userId]);
      assert.ok(Number(verApres.ver) > Number(verAvant.ver), 'M_TRIG_ver_upd sur Operations doit incrémenter M_versions dans Program');

      // Vérifie aussi l'invalidation O(1) pure sans arrière-plan : enregistrer puis UPDATE SQL direct sur Operations -> recalcule !
      const pEnr = await runProc('enregistrer', '2026-12-28');
      assert.equal(pEnr.issue, 'enregistre');
      assert.deepEqual(pEnr.data, [{ id: 'synthese', total: 1, ouverts: 0 }]);
      assert.equal((await runProc('total', '2026-12-28')).issue, 'reutilise');
      await execSql(PG_URL, `UPDATE "${schOperations}"."EP_INC_incidents" SET status = 'clos' WHERE id = $1`, [inc.incidentId]);
      const p3 = await runProc('total', '2026-12-28');
      assert.equal(p3.issue, 'recalcule', 'M_versions O(1) doit invalider le cache après UPDATE SQL direct sur le schéma secondaire');
      assert.deepEqual(p3.data, [{ id: 'synthese', total: 1, ouverts: 0 }]);

      // M_VIEW_orphans & M_VIEW_guarantees couvrent les 2 schémas.
      const { rows: orphelins } = await execSql(urlProg, `SELECT * FROM "M_VIEW_orphans"`);
      assert.equal(orphelins.length, 0);
      const { rows: garanties } = await execSql(urlProg, `SELECT "table", garantie, validee FROM "M_VIEW_guarantees" WHERE "table" = 'EP_INC_incidents'`);
      assert.ok(garanties.some((g) => g.garantie === 'fk_EP_INC_incidents_deliverableId' && g.validee));
    } finally {
      await socle.close();
    }

    // 5. Désinstallation 2 temps multi-schéma (`data: false` conserve les 2 schémas, `restaurerCode: true` restaure, `data: true` supprime tout).
    const retraitCode = await m_uninstallStandalone(urlProg, { data: false });
    assert.equal(retraitCode.desinstalle, true);
    assert.equal(retraitCode.schemaSupprime, false);
    const { rows: [encoreLa] } = await execSql(PG_URL, `SELECT count(*)::int AS n FROM "${schOperations}"."EP_INC_incidents"`);
    assert.equal(encoreLa.n, 1, 'data: false doit préserver les données du schéma secondaire');
    const { rows: trigsRestants } = await execSql(
      PG_URL,
      `SELECT tgname FROM pg_trigger tg JOIN pg_class c ON c.oid = tg.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND c.relname = 'EP_INC_incidents' AND NOT tg.tgisinternal`,
      [schOperations],
    );
    assert.equal(trigsRestants.length, 0, 'data: false doit retirer les triggers M_TRIG_* du schéma secondaire');

    // Restauration du code sur données conservées.
    const restaure = await m_installStandalone(PG_URL, {
      schema: schProgram,
      modules,
      etats,
      transitions,
      sqlScripts: [sqlSynthese],
      restaurerCode: true,
      verifierTransitionsSql: true,
    });
    assert.equal(restaure.restaure, true);

    // Retrait complet `data: true` : retire tables + schémas Program ET Operations sans CASCADE.
    const retraitTotal = await m_uninstallStandalone(urlProg, { data: true });
    assert.equal(retraitTotal.desinstalle, true);
    assert.equal(retraitTotal.schemaSupprime, true);
    assert.deepEqual(retraitTotal.schemasSecondairesSupprimes, [schOperations]);
    const { rows: schRestants } = await execSql(PG_URL, `SELECT nspname FROM pg_namespace WHERE nspname = ANY($1::text[])`, [[schProgram, schOperations]]);
    assert.equal(schRestants.length, 0);
  } finally {
    await dropSchemas([schProgram, schOperations]);
  }
});

test('multi-moteur CHUB · Moteur 1 (Forecast réel + SSO) + Moteur 2 (Program + Operations) derrière un seul CHUB, un seul cookie SSO et un seul SSE /api/chub/flux', async () => {
  const schProgram = tagUnique('Program_t2');
  const schOperations = tagUnique('Operations_t2');
  const modsExp = creerModulesSuiteExploitation(schOperations);

  const prevAuthSecret = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = 'secret-test-multi-moteur-au-moins-32-caracteres-2026';

  const essaiMain = await ouvrirBaseEssai();
  let socleMain = null;
  let socleExp = null;
  let handler = null;
  let server = null;

  try {
    await m_installStandalone(PG_URL, { schema: schProgram, modules: modsExp });

    socleMain = await createSocle({ pgUrl: essaiMain.url, modules: SOCLE_MODULES });
    // Simule également l'usage d'une URL dédiée (sharding physique prêt à basculer vers un autre serveur PG).
    socleExp = await createSocle({ pgUrl: m_urlWithSchema(PG_URL, schProgram), modules: modsExp });

    const schMain = socleMain.store.engine.defaultSchema;
    assert.notEqual(socleMain.store.engine.notifyChannel, socleExp.store.engine.notifyChannel);

    handler = createHttpHandler(socleMain, {
      authMode: 'required',
      moteurs: { exploitation: socleExp },
    });
    assert.deepEqual(handler.moteurs, ['principal', 'exploitation']);
    await handler.ready;

    server = createServer(handler);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;

    const chub = async (demande, entree = {}, contexte = undefined, cookie = null) => {
      const res = await fetch(`${base}/api/chub/demande`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify({ demande, entree, ...(contexte ? { contexte } : {}) }),
      });
      return { status: res.status, headers: res.headers, body: await res.json() };
    };

    // 1. Santé multi-moteur : 200 avec détails des 2 moteurs.
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.moteurs.principal.status, 'ok');
    assert.equal(health.moteurs.principal.schema, schMain);
    assert.equal(health.moteurs.exploitation.status, 'ok');
    assert.equal(health.moteurs.exploitation.schema, schProgram);

    // 2. Fermeture stricte des routes directes sur les DEUX moteurs (404 horsChub).
    const directExp = await fetch(`${base}/api/programme/deliverables`);
    assert.equal(directExp.status, 404);
    assert.equal((await directExp.json()).error.horsChub, true);

    // 3. Sans cookie SSO : refus 401 sur le Moteur 2 (authentification centralisée sur Moteur 1).
    const anonExp = await chub('PROGRAMME.LIVRABLES.LISTER');
    assert.equal(anonExp.status, 401);
    assert.equal(anonExp.body.error.code, 'AUTH_REQUIRED');

    // 4. Inscription UNIQUE sur le Moteur 1 (Forecast réel) -> cookie SSO HttpOnly.
    const reg = await chub('CHUB.SESSION.INSCRIRE', {
      label: 'Roosevelt Admin',
      email: 'roosevelt@example.test',
      password: 'MotDePasseTresLong!2026',
      userType: 'individuel',
      openingStock: 4000,
      anchorDay: 1,
      cycleStartDate: '2026-12-01',
    }, { requestKey: 'rk_register_sso_01' });
    assert.equal(reg.status, 201, JSON.stringify(reg.body));
    const setCookie = reg.headers.get('set-cookie');
    assert.ok(setCookie, 'Set-Cookie attendu à l’inscription');
    const cookie = setCookie.split(';')[0];

    // 5. Premier accès lecture sur Moteur 2 avec ce même cookie SSO (aucune partition encore créée dans Moteur 2).
    const listVide = await chub('PROGRAMME.LIVRABLES.LISTER', {}, undefined, cookie);
    assert.equal(listVide.status, 200, JSON.stringify(listVide.body));
    assert.equal(listVide.headers.get('x-chub-moteur'), 'exploitation');
    assert.deepEqual(listVide.body.donnees.items, []);
    assert.equal(listVide.body.donnees.role, 'member', 'l’identité SSO du Moteur 1 doit être transmise au Moteur 2');

    // Promotion admin sur le Moteur 1 : immédiatement répercutée au Moteur 2 (SSO unique, zéro copie) + accès runtime/metrics.
    const adminUserId = reg.body.donnees.userId;
    await socleMain.om.command('test.promote', { userId: adminUserId }, {}, (tx) => {
      const cred = socleMain.om.by(tx.draft, 'credential', 'userId', adminUserId)[0];
      socleMain.om.update(tx, cred, { role: 'admin' });
      return { promoted: true };
    });
    const listAdmin = await chub('PROGRAMME.LIVRABLES.LISTER', {}, undefined, cookie);
    assert.equal(listAdmin.body.donnees.role, 'admin', 'le changement de rôle SSO sur Moteur 1 doit se propager immédiatement au Moteur 2');

    // 6. Catalogue CHUB unifié : expose les demandes des 2 moteurs avec parMoteur.
    const cat = await chub('CHUB.CATALOGUE.LIRE', {}, undefined, cookie);
    assert.equal(cat.status, 200);
    assert.ok(cat.body.donnees.parMoteur.principal > 100);
    assert.ok(cat.body.donnees.parMoteur.exploitation >= 5);
    const demandesTestExp = cat.body.donnees.demandes.filter((d) => d.demande.startsWith('PROGRAMME.') || d.demande.startsWith('EXPLOITATION.'));
    assert.equal(demandesTestExp.length, 5);
    const entryExp = cat.body.donnees.demandes.find((d) => d.demande === 'EXPLOITATION.INCIDENT.CREER');
    assert.equal(entryExp.moteur, 'exploitation');

    // 7. Ouverture de l'UNIQUE flux SSE `/api/chub/flux` avec le cookie SSO unique.
    const ac = new AbortController();
    const sseRes = await fetch(`${base}/api/chub/flux`, { headers: { cookie }, signal: ac.signal });
    assert.equal(sseRes.status, 200);
    const reader = sseRes.body.getReader();
    const decoder = new TextDecoder();
    let sseBuffer = '';
    const lireJusqua = async (predicat, timeoutMs = 4000) => {
      const deadline = Date.now() + timeoutMs;
      while (!predicat(sseBuffer)) {
        if (Date.now() > deadline) throw new Error(`Timeout SSE, buffer actuel :\n${sseBuffer}`);
        const { value, done } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
      }
    };

    await lireJusqua((s) => s.includes('event: ready'));
    const readyMatch = /event: ready\ndata: (\{.*\})/.exec(sseBuffer);
    const readyData = JSON.parse(readyMatch[1]);
    assert.ok('revisionsMoteurs' in readyData, 'event: ready doit inclure revisionsMoteurs en mode multi-moteur');
    assert.equal(readyData.revisionsMoteurs.exploitation, null);

    // 8. Écriture sur Moteur 1 (Forecast réel : création d'une opération quotidienne) -> SSE tagué `moteur: "principal"`.
    const opRes = await chub(
      'CHUB.ENTREE.CREER',
      { direction: 'charge', amount: 42, date: '2026-12-27', label: 'Achat test multi-moteur', costCenterRef: 'std:divers', status: 'realized' },
      { requestKey: 'rk_op_m1_0001' },
      cookie,
    );
    assert.equal(opRes.status, 201, JSON.stringify(opRes.body));
    assert.equal(opRes.headers.get('x-chub-moteur'), 'principal');

    // 9. Écritures sur Moteur 2 (schéma Program + schéma Operations) -> SSE tagué `moteur: "exploitation"`.
    const livRes = await chub(
      'PROGRAMME.LIVRABLE.CREER',
      { code: 'RJSF-ME-00', title: 'Index Exploitation', status: 'official', maturity: 8 },
      { requestKey: 'rk_liv_m2_0001' },
      cookie,
    );
    assert.equal(livRes.status, 201, JSON.stringify(livRes.body));
    assert.equal(livRes.headers.get('x-chub-moteur'), 'exploitation');
    const deliverableId = livRes.body.donnees.deliverableId;

    const incRes = await chub(
      'EXPLOITATION.INCIDENT.CREER',
      { title: 'Alerte disque', severity: 'p1', status: 'ouvert', deliverableId },
      { requestKey: 'rk_inc_m2_0001' },
      cookie,
    );
    assert.equal(incRes.status, 201, JSON.stringify(incRes.body));
    assert.equal(incRes.headers.get('x-chub-moteur'), 'exploitation');

    // Vérifier la réception sur le MÊME flux SSE des événements des DEUX moteurs.
    await lireJusqua((s) => s.includes('"moteur":"principal"') && s.includes('"moteur":"exploitation"') && s.includes('"module":"exploitation"'));
    ac.abort();

    // 10. Zéro contamination croisée : Moteur 1 n'a aucune table PRG_/EXP_, Moteur 2 n'a aucune table SY_users/MQ_operations.
    const { rows: tMain } = await execSql(PG_URL, `SELECT tablename FROM pg_tables WHERE schemaname = $1`, [schMain]);
    const { rows: tProg } = await execSql(PG_URL, `SELECT tablename FROM pg_tables WHERE schemaname = $1`, [schProgram]);
    assert.ok(tMain.some((r) => r.tablename === 'MQ_operations'));
    assert.ok(!tMain.some((r) => r.tablename === 'PRG_deliverables' || r.tablename === 'EP_INC_incidents'));
    assert.ok(tProg.some((r) => r.tablename === 'PRG_deliverables'));
    assert.ok(!tProg.some((r) => r.tablename === 'SY_users' || r.tablename === 'MQ_operations'));

    // 11. Observabilité unifiée : ADMIN.RUNTIME + GET /metrics reflètent les 2 moteurs indépendamment.
    const rt = await chub('CHUB.ADMIN.RUNTIME.LIRE', {}, undefined, cookie);
    assert.equal(rt.status, 200);
    assert.equal(rt.body.donnees.moteurs.exploitation.schema, schProgram);
    assert.ok(rt.body.donnees.moteurs.exploitation.store.stats.commits >= 2);
    assert.ok(rt.body.donnees.moteurs.exploitation.pg.total >= 1);

    const metricsRes = await fetch(`${base}/metrics`, { headers: { cookie } });
    assert.equal(metricsRes.status, 200);
    const metricsText = await metricsRes.text();
    assert.match(metricsText, new RegExp(`rjs_moteur_store_commits_total\\{[^}]*moteur="exploitation",schema="${schProgram}"\\} [2-9]`));
    assert.match(metricsText, new RegExp(`rjs_moteur_pg_pool_total\\{[^}]*moteur="exploitation",schema="${schProgram}"\\} [1-9]`));
  } finally {
    await handler?.close?.();
    if (server) await new Promise((r) => server.close(r));
    await socleExp?.close?.();
    await socleMain?.close?.();
    await essaiMain.supprimer();
    await dropSchemas([schProgram, schOperations]);
    if (prevAuthSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevAuthSecret;
  }
});

test('multi-moteur garde-fous · rejet des conflits de routes, identifiants invalides et validation des rubriques categorie/moteur', async () => {
  const dummySocle = await createSocle({ pgUrl: PG_URL, modules: [creerModuleNotesTest()], sansBase: true });
  const doublon = await createSocle({ pgUrl: PG_URL, modules: [creerModuleNotesTest()], sansBase: true });
  try {
    assert.throws(
      () => createHttpHandler(dummySocle, { moteurs: { principal: doublon } }),
      /identifiant de moteur secondaire invalide/,
    );
    assert.throws(
      () => createHttpHandler(dummySocle, { moteurs: { BadName: doublon } }),
      /identifiant de moteur secondaire invalide/,
    );
    assert.throws(
      () => createHttpHandler(dummySocle, { moteurs: { exploitation: doublon } }),
      /route en conflit/,
    );
  } finally {
    await dummySocle.close();
    await doublon.close();
  }

  // Fiches d'applications : valeurs par défaut + nouvelles rubriques optionnelles categorie & moteur.
  const baseFiche = {
    id: 'pilotage',
    ordre: 50,
    libelle: 'Pilotage Programme',
    module: 'api/src/modules/pilotage/index.mjs#pilotageModule',
    interfaces: [{ id: 50, code: 'pilotage', libelle: 'Pilotage', role: 'specifique', basePath: '/pilotage', description: 'Pilotage', site: 'pilotage' }],
  };
  const defaut = normaliserFiche(baseFiche);
  assert.equal(defaut.categorie, 'metier');
  assert.equal(defaut.moteur, 'principal');

  const prg = normaliserFiche({ ...baseFiche, categorie: 'programme', moteur: 'exploitation' });
  assert.equal(prg.categorie, 'programme');
  assert.equal(prg.moteur, 'exploitation');

  assert.throws(() => normaliserFiche({ ...baseFiche, categorie: 'inconnue' }), /catégorie invalide/);
  assert.throws(() => normaliserFiche({ ...baseFiche, moteur: 'Moteur_Invalide' }), /identifiant de moteur invalide/);
});
