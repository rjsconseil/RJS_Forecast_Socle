// Chantier F4 — Performance Projets & Tâches :
//   1. `DataManager` (`lotsAvant` + `lotsApres`) : évite toute pré-lecture `readScreens` avant mutation, relit les lots
//      une seule fois dans le commit, et garantit les lots attendus en cas de `unchanged: true` (rejeu / statut inchangé).
//   2. Gating de `avantLectures` Financement (`PROC_FN_preparer_resultats`) : sauté sur les commits HTTP dont aucun lot
//      relu ne dépend de `"Financement"."F_res_*"` (`LOTS_NOYAU`, `LOTS_TACHE`, `LOTS_SANS_RELECTURE`), conservé sur les
//      lots Financement, sur les écritures SQL sans `lotsApres` et sur les lectures/rafraîchissements suivants.
//   3. End-to-end CHUB (`CHUB.PROJETS.CREER`, `CHUB.TACHES.CREER`, `CHUB.NOYAU.TACHES.STATUT.MODIFIER`, `CHUB.OBJECTIFS.CREER`)
//      avec vérification de la cohérence 100 % sur la lecture Financement suivante.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { DataManager, STORE_SCHEMA } from '../../m_moteur/api/m_storage/m_manager.mjs';
import { Registry } from '../../m_moteur/api/m_registry.mjs';
import { screenData } from '../../m_moteur/api/m_readings/m_screen_data.mjs';
import { enArrierePlan } from '../../m_moteur/api/m_storage/m_screens.mjs';
import { SYSTEM_PARTITION } from '../../m_moteur/api/m_storage/m_table_names.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import financementModule from '../src/modules/financement/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';

/** Construit un `DataManager` isolé en mémoire pour tester le cycle `within` / `mutate` / `unchanged` sans PostgreSQL. */
function makeMockDataManager() {
  const registry = new Registry();
  registry.register({
    id: 'core',
    level: 1,
    label: 'Noyau test',
    kinds: { task: { collection: 'tasks', prefix: 'tsk', label: 'Tâche' } },
  });
  const manager = new DataManager({ registry });
  const stateByPart = new Map([
    [SYSTEM_PARTITION, { key: SYSTEM_PARTITION, revision: 1, updatedAt: '2026-12-10T00:00:00.000Z', scalars: { schemaVersion: STORE_SCHEMA, migrations: [] }, collections: {}, snapshots: {}, journal: [] }],
    ['usr_f4', { key: 'usr_f4', revision: 3, updatedAt: '2026-12-10T00:00:00.000Z', scalars: {}, collections: { tasks: { tsk_1: { id: 'tsk_1', userId: 'usr_f4', status: 'todo' } } }, snapshots: {}, journal: [] }],
  ]);
  const calls = { readScreens: [], commits: [] };
  let failFirstReadScreens = false;

  const buildLots = (names, rev) => Object.fromEntries((names ?? ['projects', 'tasks']).map((n) => [n, new Map([[`row_${n}`, { id: `row_${n}`, rev }]])]));

  manager.lotsDe = () => ['projects', 'tasks'];
  manager.engine = /** @type {any} */ ({
    screenNames: ['projects', 'tasks', 'fnEnveloppes'],
    tables: new Map([['tasks', 'MP_tasks']]),
    catalogues: null,
    async revisions(keys) {
      return new Map(keys.map((k) => {
        const p = stateByPart.get(k);
        return [k, p ? { revision: p.revision, updatedAt: p.updatedAt } : null];
      }));
    },
    async readPartition(key) {
      return structuredClone(stateByPart.get(key));
    },
    async readScreens(userId, revision, day, names) {
      calls.readScreens.push({ userId, revision, day, names: [...names] });
      const cur = stateByPart.get(userId);
      if (failFirstReadScreens) {
        failFirstReadScreens = false;
        cur.revision += 1;
        return null;
      }
      if (!cur || cur.revision !== revision) return null;
      return buildLots(names, revision);
    },
    async avecUniteSql(fn) {
      return fn({ mock: true });
    },
    async lireLotsDansUnite(_travail, userId, _day, names) {
      return buildLots(names, stateByPart.get(userId)?.revision ?? 0);
    },
    async commit(changes, _catalog, opts) {
      calls.commits.push({ noms: opts?.noms ?? null, lots: opts?.lots ?? null });
      const lots = new Map();
      for (const ch of changes) {
        const prev = stateByPart.get(ch.key);
        const nextCollections = structuredClone(prev?.collections ?? {});
        for (const [col, id, obj] of ch.upserts ?? []) {
          nextCollections[col] ??= {};
          nextCollections[col][id] = structuredClone(obj);
        }
        for (const [col, id] of ch.deletes ?? []) {
          if (nextCollections[col]) delete nextCollections[col][id];
        }
        stateByPart.set(ch.key, {
          key: ch.key,
          revision: ch.revision,
          updatedAt: ch.updatedAt,
          scalars: prev?.scalars ?? {},
          collections: nextCollections,
          snapshots: prev?.snapshots ?? {},
          journal: [...(prev?.journal ?? []), ...(ch.journal ?? [])],
        });
        if (ch.key !== SYSTEM_PARTITION && opts?.lots) {
          lots.set(ch.key, buildLots(opts.noms ?? ['projects', 'tasks', 'fnEnveloppes'], ch.revision));
        }
      }
      return { lots };
    },
  });
  return {
    manager,
    calls,
    setFailFirstReadScreens(v) { failFirstReadScreens = v; },
    bumpRemoteRevision() { stateByPart.get('usr_f4').revision += 1; },
  };
}

test('F4 · DataManager avec lotsAvant: [] saute readScreens avant mutation, lit lotsApres au commit, et gère unchanged: true sans LOTS_ABSENTS', async () => {
  const { manager, calls, setFailFirstReadScreens } = makeMockDataManager();

  // 1. Mutation effective avec lotsAvant: [] + lotsApres: ['projects', 'tasks'] : 0 readScreens avant, 1 commit ciblé.
  await manager.within('usr_f4', async () => {
    assert.equal(calls.readScreens.length, 0, 'aucun readScreens avant la mutation');
    await manager.mutate((draft) => {
      draft.tasks.tsk_1 = { ...draft.tasks.tsk_1, status: 'doing' };
      return { value: { ok: true } };
    }, { partition: 'usr_f4' });
    assert.equal(calls.readScreens.length, 0, 'aucun readScreens même après mutation effective');
    assert.equal(calls.commits.length, 1);
    assert.deepEqual(calls.commits[0].noms, ['projects', 'tasks']);
    const sd = screenData(manager.stateOf({ userId: 'usr_f4' }));
    assert.ok(sd?.projects instanceof Map, 'lot projects présent après commit');
    assert.ok(sd?.tasks instanceof Map, 'lot tasks présent après commit');
    assert.equal(sd?.fnEnveloppes, undefined, 'lot hors lotsApres non lu');
  }, { lotsApres: ['projects', 'tasks'], lotsAvant: [] });

  // 2. Cas unchanged: true sur une partition fraîche sans lots en mémoire : lotsApres doit être préparé avant retour.
  manager.parts.delete('usr_f4');
  calls.readScreens.length = 0;
  calls.commits.length = 0;
  await manager.within('usr_f4', async () => {
    assert.equal(calls.readScreens.length, 0, 'aucun readScreens à l’entrée de within');
    const out = await manager.mutate(() => ({ unchanged: true, value: { written: false } }), { partition: 'usr_f4' });
    assert.deepEqual(out, { written: false });
    assert.equal(calls.commits.length, 0, 'aucun commit en cas de unchanged');
    assert.equal(calls.readScreens.length, 1, 'les lotsApres sont préparés une seule fois sur unchanged');
    assert.deepEqual(calls.readScreens[0].names, ['projects', 'tasks']);
    const sd = screenData(manager.stateOf({ userId: 'usr_f4' }));
    assert.ok(sd?.projects instanceof Map, 'lot projects disponible après unchanged (pas de LOTS_ABSENTS)');
    assert.ok(sd?.tasks instanceof Map, 'lot tasks disponible après unchanged (pas de LOTS_ABSENTS)');
  }, { lotsApres: ['projects', 'tasks'], lotsAvant: [] });

  // 3. Cas unchanged: true avec avancement concurrent de révision pendant la préparation des lots : retry propre.
  manager.parts.delete('usr_f4');
  calls.readScreens.length = 0;
  setFailFirstReadScreens(true);
  await manager.within('usr_f4', async () => {
    await manager.mutate(() => ({ unchanged: true, value: { written: false } }), { partition: 'usr_f4' });
    assert.equal(calls.readScreens.length, 2, 'retry propre après révision concurrente sur unchanged');
    const sd = screenData(manager.stateOf({ userId: 'usr_f4' }));
    assert.ok(sd?.projects instanceof Map && sd?.tasks instanceof Map);
  }, { lotsApres: ['projects', 'tasks'], lotsAvant: [] });
});

test('F4 · Hook avantLectures de Financement : gating exact selon meta (phase, noms, aLire)', async () => {
  const hooks = [];
  financementModule.setup({ avantLectures: hooks });
  assert.equal(hooks.length, 1, 'financement enregistre exactement 1 hook avantLectures');
  const [hook] = hooks;

  const queries = [];
  const fakeClient = {
    async query(sql, params) {
      queries.push({ sql, params });
      return { rows: [] };
    },
  };
  const run = async (meta) => {
    const before = queries.length;
    await hook(fakeClient, 'usr_1', '2026-12-10', meta);
    return queries.length - before;
  };

  // Cas qui DOIVENT sauter PROC_FN_preparer_resultats :
  assert.equal(await run({ phase: 'commit', noms: [], aLire: [] }), 0, 'LOTS_SANS_RELECTURE saute PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: ['projects', 'tasks'], aLire: ['projects', 'tasks'] }), 0, 'LOTS_NOYAU saute PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: ['tasks'], aLire: ['tasks'] }), 0, 'LOTS_TACHE saute PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: ['assets'], aLire: ['assets'] }), 0, 'LOTS_ACTIFS saute PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: ['periodes'], aLire: ['periodes'] }), 0, 'LOTS_OUVERTURE_CYCLE saute PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: ['projects', 'tasks'], aLire: [] }), 0, 'planRelecture aLire=[] saute PROC_FN');

  // Cas qui DOIVENT appeler PROC_FN_preparer_resultats :
  assert.equal(await run({ phase: 'commit', noms: ['fnEnveloppes'], aLire: ['fnEnveloppes'] }), 1, 'fnEnveloppes déclenche PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: ['periodes', 'sommesPeriodes'], aLire: ['periodes', 'sommesPeriodes'] }), 1, 'sommesPeriodes déclenche PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: ['vieSynthese'], aLire: ['vieSynthese'] }), 1, 'vieSynthese déclenche PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: ['familleProjets'], aLire: ['familleProjets'] }), 1, 'familleProjets déclenche PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: ['lotFuturInconnu'], aLire: ['lotFuturInconnu'] }), 1, 'lot inconnu fail-safe déclenche PROC_FN');
  assert.equal(await run({ phase: 'commit', noms: null, aLire: ['tasks'] }), 1, 'écriture directe noms=null déclenche PROC_FN');
  assert.equal(await run({ phase: 'read', noms: ['tasks'], aLire: ['tasks'] }), 1, 'phase read déclenche PROC_FN');
  assert.equal(await run({ phase: 'enregistrer', noms: ['fnEnveloppes'], aLire: ['fnEnveloppes'] }), 1, 'phase enregistrer déclenche PROC_FN');
  assert.equal(await run({ phase: 'apercu', noms: ['fnReglements'], aLire: ['fnReglements'] }), 1, 'phase apercu déclenche PROC_FN');
  assert.equal(await run(null), 1, 'meta null déclenche PROC_FN');
  assert.equal(await run(undefined), 1, 'meta undefined déclenche PROC_FN');
});

async function startNode(pgUrl) {
  const socle = await createSocle({ pgUrl, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  return {
    socle,
    chub,
    async close() {
      await handler.close();
      server.closeAllConnections?.();
      await new Promise((r) => server.close(r));
      await socle.close();
    },
  };
}

/** Compte les appels SQL à `PROC_FN_preparer_resultats` sur un pool PostgreSQL sans perturber `pool.query(cb)`. */
function espionnerProcFn(pool) {
  const compteur = { calls: 0 };
  const wrappes = new WeakSet();
  const origConnect = pool.connect.bind(pool);
  pool.connect = function connectSpy(...args) {
    if (typeof args[0] === 'function') return origConnect(...args);
    return origConnect(...args).then((client) => {
      if (!wrappes.has(client)) {
        wrappes.add(client);
        const origQuery = client.query.bind(client);
        client.query = function querySpy(...qArgs) {
          const sql = typeof qArgs[0] === 'string' ? qArgs[0] : qArgs[0]?.text;
          if (typeof sql === 'string' && sql.includes('PROC_FN_preparer_resultats')) {
            compteur.calls += 1;
          }
          return origQuery(...qArgs);
        };
      }
      return client;
    });
  };
  return compteur;
}

async function drainerArrierePlan() {
  while (enArrierePlan.size > 0) {
    await Promise.allSettled([...enArrierePlan]);
  }
}

test('F4 · E2E CHUB : PROJETS.CREER / TACHES.CREER / STATUT.MODIFIER (zéro pré-lecture, zéro PROC_FN superflu, cohérence 100 % sur lecture Financement suivante)', async (t) => {
  const prevToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = '2026-12-10';
  const essai = await ouvrirBaseEssai();
  const live = await startNode(essai.url);
  t.after(async () => {
    await live.close();
    await essai.supprimer();
    if (prevToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prevToday;
  });

  const userRes = await live.chub.demande('CHUB.PROFILS.CREER', {
    entree: {
      label: 'F4 Perf',
      userType: 'individuel',
      openingStock: 5000,
      openingDate: '2026-12-01',
      objective: 20000,
      anchorDay: 1,
      cycleStartDate: '2026-12-01',
    },
    contexte: { requestKey: 'f4-user-1' },
  });
  assert.equal(userRes.status, 201);
  const userId = userRes.donnees.userId;

  const procFn = espionnerProcFn(live.socle.store.engine.pool);
  const readScreensAppels = [];
  const origReadScreens = live.socle.store.engine.readScreens;
  live.socle.store.engine.readScreens = (...args) => {
    readScreensAppels.push({ userId: args[0], revision: args[1], names: args[3] });
    return origReadScreens(...args);
  };

  // 1. CHUB.PROJETS.CREER : 0 readScreens avant mutation, fiche standard complète sans les 5 lots retirés.
  live.socle.store.parts.delete(userId);
  readScreensAppels.length = 0;
  procFn.calls = 0;
  const prjRes = await live.chub.demande('CHUB.PROJETS.CREER', {
    entree: { title: 'Rénovation', amount: 1000, fundingSource: 'cycle' },
    contexte: { requestKey: 'f4-prj-1' },
    userId,
  });
  assert.equal(prjRes.status, 201, JSON.stringify(prjRes.body));
  assert.equal(readScreensAppels.length, 0, 'CHUB.PROJETS.CREER ne lance aucun readScreens avant mutation');
  assert.equal(prjRes.donnees.detail.budget.allocationCents, 100000);
  assert.ok(prjRes.donnees.detail.abandon !== null, 'aperçu abandon présent');
  const prj = prjRes.donnees;
  await drainerArrierePlan();

  // Rejeu idempotent de CHUB.PROJETS.CREER après éviction mémoire : unchanged=true prépare bien LOTS_PROJET_DETAIL.
  live.socle.store.parts.delete(userId);
  readScreensAppels.length = 0;
  const prjReplay = await live.chub.demande('CHUB.PROJETS.CREER', {
    entree: { title: 'Rénovation', amount: 1000, fundingSource: 'cycle' },
    contexte: { requestKey: 'f4-prj-1' },
    userId,
  });
  assert.equal(prjReplay.status, 200, JSON.stringify(prjReplay.body));
  assert.equal(prjReplay.donnees.replayed, true);
  assert.equal(prjReplay.donnees.detail.budget.allocationCents, 100000);
  await drainerArrierePlan();

  // 2. CHUB.TACHES.CREER (LOTS_TACHE = ['tasks'], lotsAvant: []) : 0 readScreens avant, 0 PROC_FN_preparer_resultats.
  live.socle.store.parts.delete(userId);
  readScreensAppels.length = 0;
  procFn.calls = 0;
  const tskRes = await live.chub.demande('CHUB.TACHES.CREER', {
    entree: { projectId: prj.coreProjectId, title: 'Peinture' },
    contexte: { requestKey: 'f4-tsk-1' },
    userId,
  });
  assert.equal(tskRes.status, 201, JSON.stringify(tskRes.body));
  assert.equal(readScreensAppels.length, 0, 'CHUB.TACHES.CREER ne lance aucun readScreens avant mutation');
  assert.equal(procFn.calls, 0, 'CHUB.TACHES.CREER ne déclenche pas PROC_FN_preparer_resultats');
  assert.equal(tskRes.donnees.projectTitle, 'Rénovation');
  const tsk = tskRes.donnees.task;
  await drainerArrierePlan();

  // 3. CHUB.NOYAU.TACHES.STATUT.MODIFIER (LOTS_NOYAU = ['projects', 'tasks'], lotsAvant: []) : 0 readScreens avant, 0 PROC_FN.
  live.socle.store.parts.delete(userId);
  readScreensAppels.length = 0;
  procFn.calls = 0;
  const statusRes = await live.chub.demande('CHUB.NOYAU.TACHES.STATUT.MODIFIER', {
    entree: { id: tsk.id, status: 'done' },
    contexte: { expectedRevision: tsk.revision },
    userId,
  });
  assert.equal(statusRes.status, 200, JSON.stringify(statusRes.body));
  assert.equal(readScreensAppels.length, 0, 'STATUT.MODIFIER ne lance aucun readScreens avant mutation');
  assert.equal(procFn.calls, 0, 'STATUT.MODIFIER ne déclenche pas PROC_FN_preparer_resultats');
  assert.equal(statusRes.donnees.written, true);
  assert.equal(statusRes.donnees.task.status, 'done');
  assert.equal(statusRes.donnees.affectedProjects[0].view.completionPercent, 100);
  await drainerArrierePlan();

  // 4. Rejeu no-op (unchanged: true) de STATUT.MODIFIER sur partition sans cache : 0 LOTS_ABSENTS.
  live.socle.store.parts.delete(userId);
  readScreensAppels.length = 0;
  procFn.calls = 0;
  const noopStatus = await live.chub.demande('CHUB.NOYAU.TACHES.STATUT.MODIFIER', {
    entree: { id: tsk.id, status: 'done' },
    contexte: { expectedRevision: statusRes.donnees.task.revision },
    userId,
  });
  assert.equal(noopStatus.status, 200, JSON.stringify(noopStatus.body));
  assert.equal(noopStatus.donnees.written, false);
  assert.equal(noopStatus.donnees.task.status, 'done');
  assert.equal(noopStatus.donnees.affectedProjects[0].view.completionPercent, 100);
  assert.equal(readScreensAppels.length, 1, 'les lotsApres sont préparés proprement en cas de unchanged');
  await drainerArrierePlan();

  // 5. LOTS_SANS_RELECTURE (CHUB.OBJECTIFS.CREER) : 0 readScreens, 0 PROC_FN_preparer_resultats.
  readScreensAppels.length = 0;
  procFn.calls = 0;
  const goalRes = await live.chub.demande('CHUB.OBJECTIFS.CREER', {
    entree: { label: 'Épargne F4', type: 'achat', date: '2028-06-01', targetToday: 2500 },
    contexte: { requestKey: 'f4-goal-1' },
    userId,
  });
  assert.equal(goalRes.status, 201, JSON.stringify(goalRes.body));
  assert.equal(readScreensAppels.length, 0);
  assert.equal(procFn.calls, 0, 'LOTS_SANS_RELECTURE ne déclenche pas PROC_FN_preparer_resultats');
  await drainerArrierePlan();

  // 6. Lecture suivante d'un écran Financement : cohérence 100 % (allSubItemsDone reflète immédiatement la tâche terminée)
  //    et PROC_FN_preparer_resultats est bien déclenché lors de la mise à jour du cache Financement.
  procFn.calls = 0;
  const detailRes = await live.chub.demande('CHUB.PROJETS.DETAIL.LIRE', {
    entree: { id: prj.coreProjectId },
    userId,
  });
  await drainerArrierePlan();
  assert.equal(detailRes.status, 200, JSON.stringify(detailRes.body));
  assert.equal(detailRes.donnees.project.view.completionPercent, 100);
  assert.ok(
    detailRes.donnees.checks.some((c) => c.code === 'shares' && c.action?.kind === 'allocate'),
    'les chiffres Financement reflètent immédiatement la complétion de la tâche (allTasksDone = true)',
  );
  assert.ok(procFn.calls >= 1, 'PROC_FN_preparer_resultats est bien déclenché lors de la lecture Financement suivante');

  // Vérification d'équivalence bit-à-bit des enveloppes Financement face à une instance froide.
  const liveEnv = await live.chub.demande('CHUB.FINANCEMENT.ENVELOPPES.LISTER', { entree: {}, userId });
  const cold = await startNode(essai.url);
  try {
    const coldEnv = await cold.chub.demande('CHUB.FINANCEMENT.ENVELOPPES.LISTER', { entree: {}, userId });
    assert.equal(liveEnv.status, 200);
    assert.equal(coldEnv.status, 200);
    assert.deepStrictEqual(liveEnv.donnees, coldEnv.donnees, 'enveloppes Financement bit-à-bit identiques à une lecture froide');
  } finally {
    await cold.close();
  }
});
