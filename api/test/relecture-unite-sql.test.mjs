// Lot S5c — Relecture sélective avant COMMIT (planRelecture), chaque lecture servie par une procédure,
// et Unité de Travail SQL unique par tentative de commande (UniteSql : REPEATABLE READ, SAVEPOINT rjs_apercu,
// verrou FOR SHARE sur SYSTEM_PARTITION).
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { auPrefixeDuneApplication } from './helpers/applications.mjs';
import { planRelecture } from '../../m_moteur/api/m_readings/m_reread.mjs';
import { UniteSql } from '../../m_moteur/api/m_storage/m_sgbd.mjs';
import { screenData } from '../../m_moteur/api/m_readings/m_screen_data.mjs';
import { lireLots } from '../../m_moteur/api/m_storage/m_screens.mjs';
import { camille, key, operation } from './helpers.mjs';

test('S5c · chaque lecture nommée est servie par une procédure ; les lectures simples ne gardent aucun résultat', async (t) => {
  const essai = await ouvrirBaseEssai();
  t.after(() => essai.supprimer());
  const c = new pg.Client({ connectionString: essai.url });
  await c.connect();
  try {
    const { rows: lectures } = await c.query('SELECT nom, procedure FROM "M_readings" ORDER BY nom');
    assert.equal(lectures.filter((l) => !auPrefixeDuneApplication(l.procedure ?? '')).length, 52);
    assert.deepEqual(lectures.filter((l) => !l.procedure).map((l) => l.nom), []);

    const { rows: vues } = await c.query(`SELECT viewname FROM pg_views WHERE schemaname = current_schema() AND viewname NOT LIKE 'M\\_%'`);
    assert.deepEqual(vues, [], 'aucune vue métier');

    // Une procédure simple : pas de table de résultat, mêmes lignes à chaque appel, rien d'enregistré.
    const { rows: [simple] } = await c.query(`
      SELECT "tableResultat", "sqlResSelect", "sqlResDelete", "sqlResInsert" FROM "M_procedures" WHERE nom = 'PROC_MQ_mouvements'`);
    assert.deepEqual(simple, { tableResultat: null, sqlResSelect: null, sqlResDelete: null, sqlResInsert: null });
    for (const mode of ['total', 'enregistrer']) {
      await c.query('BEGIN');
      const { rows: [r] } = await c.query('CALL "PROC_MQ_mouvements"($1::text, $2::date, $3::text, NULL, NULL, NULL)', ['personne', '2026-11-15', mode]);
      assert.equal(r.issue, 'direct', mode);
      assert.ok(r.empreinte, 'empreinte des entrées toujours donnée');
      const { rows: [cadre] } = await c.query(`CALL "M_PROC_run_treatment"('PROC_MQ_mouvements', $1::text, $2::date, $3::text, NULL, NULL, NULL)`, ['personne', '2026-11-15', mode]);
      assert.equal(cadre.issue, 'direct', `cadre commun, ${mode}`);
      await c.query('COMMIT');
    }
    await c.query('BEGIN');
    const { rows: [entrees] } = await c.query('CALL "PROC_MQ_mouvements"($1::text, $2::date, $3::text, NULL, NULL, NULL)', ['personne', '2026-11-15', 'entrees']);
    assert.equal(entrees.issue, 'entrees');
    await c.query('COMMIT');
    await assert.rejects(c.query('CALL "PROC_MQ_mouvements"($1::text, $2::date, $3::text, NULL, NULL, NULL)', ['personne', '2026-11-15', 'autre']), /Mode de lancement inconnu/);
    const { rows: [{ n }] } = await c.query('SELECT count(*)::int AS n FROM "M_fingerprints" WHERE "empreinteResultat" IS NOT NULL');
    assert.equal(n, 0, 'aucun résultat gardé');
  } finally {
    await c.end();
  }
});

test('S5c · relecture sélective épargne les lots indépendants et reste bit-à-bit identique à une relecture complète', async (t) => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  t.after(async () => { await socle.close(); await essai.supprimer(); });
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });

  const { ctx } = await camille(socle);
  const avant = { ...socle.store.stats };

  // 1. Créer une opération (MQ_operations + SY_creation_requests) : ne relit que les lots dépendant de MQ_operations.
  await socle.store.within(ctx.userId, () => operation(socle, ctx, { direction: 'charge', label: 'Courses', amount: 42, date: '2026-11-02' }));
  assert.ok(socle.store.stats.relecturesSelectives > avant.relecturesSelectives, 'relecture sélective déclenchée sur createOperation');
  assert.ok(socle.store.stats.lotsEpargnes > avant.lotsEpargnes, 'des lots indépendants ont été épargnés');
  const epargnesApresOp = socle.store.stats.lotsEpargnes;

  // 2. Créer un objectif de patrimoine (PT_life_goals) : épargne quasi tous les lots.
  await socle.store.within(ctx.userId, () => socle.modules.patrimoine.createGoal(ctx, {
    requestKey: key('goal'), label: 'Voyage', type: 'achat', date: '2028-06-01', targetToday: 3000,
  }));
  assert.ok(socle.store.stats.lotsEpargnes - epargnesApresOp >= 30, 'PT_life_goals épargne au moins 30 des 39 lots');

  // 3. Comparer tous les 39 lots attachés en mémoire après relectures sélectives avec une relecture fraîche intégrale en base.
  const enMemoire = await socle.store.within(ctx.userId, () => screenData(socle.stateOf(ctx)));
  const c = await socle.store.engine.pool.connect();
  try {
    const { rows } = await c.query('SELECT nom, texte FROM \"M_readings\" ORDER BY nom');
    const lectures = rows.map((r) => [r.nom, r.texte]);
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const frais = await lireLots(c, lectures, ctx.userId, enMemoire.day, lectures.map(([n]) => n));
    await c.query('COMMIT');
    const canon = (m) => JSON.stringify([...(m ?? new Map()).entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    for (const [nom] of lectures) {
      assert.equal(canon(enMemoire[nom]), canon(frais.lots[nom]), `lot ${nom} identique après relectures sélectives`);
    }
  } finally {
    c.release();
  }

  // 4. Garde-fou : une écriture sur SYSTEM_PARTITION ou REG_profile_parameters renvoie plan = null (relecture intégrale).
  assert.equal(planRelecture({
    changes: [{ key: '', expected: 0, revision: 1, upserts: [], deletes: [] }],
    key: '', revision: 0, jour: enMemoire.day, lots: enMemoire, engine: socle.store.engine,
  }), null);
  assert.equal(planRelecture({
    changes: [{ key: ctx.userId, expected: 1, revision: 2, upserts: [['profileParameters', 'p1', {}, true]], deletes: [] }],
    key: ctx.userId, revision: 1, jour: enMemoire.day, lots: enMemoire, engine: socle.store.engine,
  }), null);
});

test('S5c · UniteSql : une seule transaction REPEATABLE READ, SAVEPOINT rjs_apercu, et détection de changement SYSTEM_PARTITION (FOR SHARE)', async (t) => {
  const essai = await ouvrirBaseEssai();
  let one = null;
  let two = null;
  t.after(async () => {
    await Promise.allSettled([one?.close(), two?.close()]);
    await essai.supprimer();
  });

  // 1. Test direct du cycle de vie UniteSql (ouvrir aperçu -> annulerApercu -> ouvrir définitif -> valider -> fermer).
  const pool = new pg.Pool({ connectionString: essai.url, max: 4 });
  try {
    const u = new UniteSql(pool);
    const c1 = await u.ouvrir(true);
    const tx1 = (await c1.query('SELECT txid_current()::text AS tx, pg_backend_pid() AS pid')).rows[0];
    await c1.query(`INSERT INTO \"M_store\" (key, value) VALUES ('s5c_test_apercu', '"temporaire"')`);
    await u.annulerApercu();
    const c2 = await u.ouvrir(false);
    const tx2 = (await c2.query('SELECT txid_current()::text AS tx, pg_backend_pid() AS pid')).rows[0];
    assert.equal(c2, c1, 'même connexion PG réutilisée');
    assert.deepEqual(tx2, tx1, 'même transaction REPEATABLE READ après ROLLBACK TO SAVEPOINT');
    const { rows: checkApercu } = await c2.query(`SELECT 1 FROM \"M_store\" WHERE key = 's5c_test_apercu'`);
    assert.equal(checkApercu.length, 0, 'l’écriture d’aperçu a été annulée par SAVEPOINT');
    await c2.query(`INSERT INTO \"M_store\" (key, value) VALUES ('s5c_test_final', '"persiste"')`);
    await u.valider();
    await u.fermer();
    const { rows: persisted } = await pool.query(`SELECT value FROM \"M_store\" WHERE key = 's5c_test_final'`);
    assert.equal(persisted.length, 1);
  } finally {
    await pool.end();
  }

  // 2. Deux instances sur la même base : une modification concurrente de SYSTEM_PARTITION (FOR SHARE) est détectée et rejouée.
  one = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  two = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  await one.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });

  const { ctx } = await camille(one);
  await one.store.within(ctx.userId, () => one.stateOf(ctx));

  // Injecter une écriture de réglage depuis `two` juste avant le commit de `one` (après refresh de `one`).
  let declenche = false;
  const origCommit = one.store.engine.commit.bind(one.store.engine);
  one.store.engine.commit = async (changes, catalog, opts) => {
    if (!declenche && !opts?.apercu && opts?.revisionSysteme != null) {
      declenche = true;
      await two.modules.administration.setParameter('format.separateur.decimal', { value: '.', expectedRevision: 0, note: 'Concurrence S5c' });
    }
    return origCommit(changes, catalog, opts);
  };

  const retriesAvant = one.store.stats.retries;
  await one.store.within(ctx.userId, () => operation(one, ctx, { direction: 'charge', label: 'Sous concurrence réglages', amount: 15, date: '2026-11-02' }));
  assert.equal(declenche, true, 'le changement concurrent de SYSTEM_PARTITION a bien eu lieu');
  assert.ok(one.store.stats.retries > retriesAvant, 'le verrou FOR SHARE a détecté le changement de réglages et déclenché un rejeu propre');
});

test('Point 1 · relecture ciblée post-écriture (lotsApres) évince les lots lourds invalidés et les recalcule à la demande', async (t) => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  t.after(async () => { await socle.close(); await essai.supprimer(); });
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });

  const { ctx } = await camille(socle);
  // 1. Pré-charger tous les lots dans la vue de la partition.
  await socle.store.within(ctx.userId, () => screenData(socle.stateOf(ctx)));

  // 2. Écriture en mode ciblé (`lotsApres: ['periodes', 'echeances']`) : les lots lourds dépendant de MQ_operations
  //    (`operations`, `postes`, `sommesPeriodes`, `bilans`) ne doivent pas être relus au COMMIT, tandis que `periodes`
  //    est conservé et `echeances` reste présent.
  const lotsCommit = [];
  const origCommit = socle.store.engine.commit.bind(socle.store.engine);
  socle.store.engine.commit = async (changes, catalog, opts) => {
    if (!opts?.apercu) lotsCommit.push(opts?.noms ?? null);
    return origCommit(changes, catalog, opts);
  };

  const cree = await socle.store.within(
    ctx.userId,
    () => operation(socle, ctx, { direction: 'charge', label: 'Achat ciblé', amount: 27.5, date: '2026-11-02', status: 'realized' }),
    { lotsApres: ['periodes', 'echeances', 'fnEnveloppes'] },
  );
  assert.ok(cree.operation?.id);
  assert.equal(lotsCommit.length, 1);
  assert.ok(Array.isArray(lotsCommit[0]) && lotsCommit[0].length <= 3, `COMMIT ciblé ne doit relire que <= 3 lots (reçu : ${JSON.stringify(lotsCommit[0])})`);

  const apresEcriture = screenData(socle.store.viewOf(ctx.userId));
  assert.ok(apresEcriture?.periodes instanceof Map, 'lot non invalidé `periodes` conservé en cache');
  assert.ok(apresEcriture?.echeances instanceof Map, 'lot ciblé `echeances` présent après écriture');
  assert.equal(apresEcriture?.operations, undefined, 'lot lourd invalidé `operations` évincé (recalcul paresseux au prochain GET)');
  assert.equal(apresEcriture?.postes, undefined, 'lot lourd invalidé `postes` évincé');

  // 3. Le prochain écran GET (`/api/mon-projet-de-vie/register`) recharge uniquement ses lots à la demande et voit la nouvelle opération.
  const registre = await socle.store.within(
    ctx.userId,
    () => socle.modules['mon-projet-de-vie'].reads.register(ctx, { period: '2026-11' }),
    { screens: '/api/mon-projet-de-vie/register' },
  );
  assert.ok(registre.lines.some((l) => l.label === 'Achat ciblé'), 'la nouvelle opération est visible dès la première lecture GET paresseuse');
});
