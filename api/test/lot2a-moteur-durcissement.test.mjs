// Lot 2A-1 — Tests de durcissement du moteur du site, reliquat SQL FUNC_FN_trig_recompile_moteur(),
// f_moteur, 2m_services, import bancaire & administration.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import test from 'node:test';
import pg from 'pg';

import { parseFormula, FormulaSyntaxError } from '../../m_moteur/shared/m_formulas.mjs';
import { toCsv } from '../../m_moteur/api/m_objects/m_inspector.mjs';
import { evaluate as evalCalendarEntry } from '../../m_moteur/api/m_services/m_calendar/m_engine.mjs';
import { appliquerFormats, FORMATS_ORIGINE } from '../../m_moteur/api/m_settings/m_number_format.mjs';
import { SgbdEngine } from '../../m_moteur/api/m_storage/m_sgbd.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { avecBase, avecClient } from '../../base-de-donnees/scripts/sauvegarde.mjs';
import { installerFinancementAutonome } from '../../base-de-donnees/installation/financement.mjs';
import { createExports } from '../src/modules/famille/exports.mjs';
import { enrichirLignesImport, IMPORT_MAX_LIGNES } from '../src/produit/import-bancaire.mjs';
import { f_assemble, f_createEngine, f_install } from '../../f_moteur/f_shell/f_shell.mjs';
import { _2m_assemble, _2m_createEngine } from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { camille, makeSocle, rejects } from './helpers.mjs';

const q = (s) => `"${String(s).replaceAll('"', '""')}"`;

test('Lot 2A-1 · m_formulas : parseFormula rejette les noms du prototype Object sans TypeError 500', () => {
  for (const expr of ['toString()', 'constructor()', 'valueOf()', 'hasOwnProperty(1)', '__proto__()']) {
    assert.throws(() => parseFormula(expr), (err) => {
      assert.ok(err instanceof FormulaSyntaxError, `FormulaSyntaxError attendu pour ${expr}, reçu ${err?.name}`);
      assert.match(err.message, /Fonction inconnue/);
      return true;
    });
  }
  assert.equal(parseFormula('min(1, 2)').type, 'call');
});

test('Lot 2A-1 · m_inspector : exportCsv protège Object.prototype (file=toString) et toCsv neutralise tableaux/objets', async () => {
  const { socle } = await makeSocle();
  const state = socle.stateOf({});
  assert.equal(socle.inspector.exportCsv(state, 'toString'), null);
  assert.equal(socle.inspector.exportCsv(state, 'constructor'), null);
  assert.equal(socle.inspector.exportCsv(state, '__proto__'), null);

  const cell = (v) => toCsv([{ v }], ['v']).slice(2, -1);
  assert.equal(cell(['=CMD|calc!A0']), "'=CMD|calc!A0");
  assert.equal(cell(['+1+1', 'b']), "'+1+1|b");
  assert.equal(cell(['@SUM(A1)']), "'@SUM(A1)");
  assert.equal(cell(['\t=1+1']), "'\t=1+1");
  assert.equal(cell(['\r=1+1']), "\"'\r=1+1\"");
  assert.equal(cell({ toJSON: () => '=1+1' }), '"""=1+1"""');
  assert.equal(cell(-42.5), '-42.5');
  assert.equal(cell(false), 'false');
});

test('Lot 2A-1 · famille/exports : cellule CSV neutralise aussi le préfixe \\r tout en gardant les nombres négatifs', async () => {
  const exporter = createExports(
    {
      recapitulatif: async () => ({
        jour: '2026-12-15',
        fige: false,
        synthese: { debut: '2026-12-01', fin: '2026-12-31' },
        postes: [],
        membres: [],
        equilibre: [],
        projets: [],
        objectifs: [],
        alertes: [],
        mouvements: [
          {
            datePrevue: '2026-12-10',
            datePaiement: '2026-12-10',
            libelle: '\r=CMD|calc',
            nature: 'depense',
            etat: 'regle',
            montantCents: -1250,
            posteNom: 'Divers',
            payeur: 'Camille',
            projetTitre: '',
            lotNom: '',
          },
          {
            datePrevue: '2026-12-11',
            datePaiement: null,
            libelle: '=1+1',
            nature: 'depense',
            etat: 'prevu',
            montantCents: 500,
            posteNom: 'Divers',
            payeur: null,
            projetTitre: '',
            lotNom: '',
          },
        ],
      }),
    },
    { foyer: () => ({ foyer: { nom: 'Foyer Essai' } }) },
  );
  const res = await exporter({}, {}, 'csv');
  const csv = res.__body.toString('utf8');
  assert.ok(csv.includes('"\'\r=CMD|calc"'), `Préfixe \\r non neutralisé dans : ${csv}`);
  assert.ok(csv.includes('"\'=1+1"'));
  assert.ok(csv.includes('"-12,50"'), 'Un nombre négatif CSV doit rester numérique sans apostrophe');
});

test('Lot 2A-1 · m_calendar/m_engine : zéro sans signe moins (« 0 € » / « 0,00 € ») et pourcentage délégué à m_number_format', () => {
  const reader = { relatedOf: () => [], find: () => null, parameter: () => null };
  try {
    appliquerFormats({ ...FORMATS_ORIGINE, tableauDecimales: 0, pourcentageDecimales: 1, espaceAvantPourcentage: true });
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'montant' }, { v: -40 }, reader).text, '0 €');
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'montant' }, { v: -0 }, reader).text, '0 €');
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'montantSigne' }, { v: 40 }, reader, -1).text, '0 €');
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'montantSigne' }, { v: 0 }, reader, -1).text, '0 €');
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'montantSigne' }, { v: 8000 }, reader, -1).text, '−80 €');
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'pourcentage' }, { v: 20.54 }, reader).text, '20,5 %');

    appliquerFormats({ ...FORMATS_ORIGINE, tableauDecimales: 2, pourcentageDecimales: 2, espaceAvantPourcentage: false });
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'montant' }, { v: -0 }, reader).text, '0,00 €');
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'montantSigne' }, { v: 0 }, reader, -1).text, '0,00 €');
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'montant' }, { v: -1 }, reader).text, '−0,01 €');
    assert.equal(evalCalendarEntry({ champ: 'v', format: 'pourcentage' }, { v: 20.546 }, reader).text, '20,55%');
  } finally {
    appliquerFormats(FORMATS_ORIGINE);
  }
});

test('Lot 2A-1 · administration : GET /api/admin/reglages/journal borne limit dans [1, 5000] (limit=-1, 0, 99999)', async (t) => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const rev = (k) => admin.formats({}).parameters.find((p) => p.key === k).revision;
  await admin.setParameter('format.date.style', { value: 'long', expectedRevision: rev('format.date.style') });
  await admin.setParameter('format.date.style', { value: 'numerique', expectedRevision: rev('format.date.style') });
  await admin.setParameter('format.date.style', { value: 'court', expectedRevision: rev('format.date.style') });

  // Appel direct du service
  const full = admin.settingsJournal({}, { limit: 99999 });
  assert.ok(full.total >= 3);
  assert.equal(full.entries.length, full.total);
  assert.equal(admin.settingsJournal({}, { limit: -1 }).entries.length, 1);
  assert.equal(admin.settingsJournal({}, { limit: 0 }).entries.length, 1);
  assert.equal(admin.settingsJournal({}, { limit: 2 }).entries.length, 2);

  // Appel HTTP réel via CHUB (`CHUB.ADMIN.REGLAGES.JOURNAL.LIRE` -> `GET /api/admin/reglages/journal`)
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  });

  const lireJournal = async (entree) => {
    const r = await fetch(`${base}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ demande: 'CHUB.ADMIN.REGLAGES.JOURNAL.LIRE', entree }),
    });
    assert.equal(r.status, 200);
    return (await r.json()).donnees;
  };

  const neg = await lireJournal({ limit: -1 });
  assert.equal(neg.total, full.total);
  assert.equal(neg.entries.length, 1, 'limit=-1 doit être borné à 1, pas slice(0, -1)');

  const zero = await lireJournal({ limit: 0 });
  assert.equal(zero.entries.length, 1, 'limit=0 doit être borné à 1');

  const two = await lireJournal({ limit: 2 });
  assert.equal(two.entries.length, 2);

  const huge = await lireJournal({ limit: 999999 });
  assert.equal(huge.entries.length, full.total);
});

test('Lot 2A-1 · import-bancaire : enrichirLignesImport applique IMPORT_MAX_LIGNES et exige Number.isSafeInteger(amountCents)', () => {
  const trop = Array.from({ length: IMPORT_MAX_LIGNES + 1 }, (_, i) => ({
    date: '2026-12-01',
    direction: 'charge',
    label: `Ligne ${i}`,
    amount: 10,
  }));
  assert.throws(
    () => enrichirLignesImport(trop, []),
    (err) => err?.code === 'VALIDATION' && err?.details?.max === IMPORT_MAX_LIGNES,
  );

  // 500 lignes exactement : accepté
  const exact500 = enrichirLignesImport(trop.slice(0, IMPORT_MAX_LIGNES), []);
  assert.equal(exact500.lignes.length, IMPORT_MAX_LIGNES);

  // amountCents non entier sûr → repli vers parserMontantSigneCents(l.amount)
  const res = enrichirLignesImport([
    { date: '2026-12-01', direction: 'charge', label: 'Safe', amountCents: 4590, amount: 1 },
    { date: '2026-12-02', direction: 'charge', label: 'Float', amountCents: 12.5, amount: '25,40' },
    { date: '2026-12-03', direction: 'charge', label: 'String', amountCents: '9999', amount: 18.2 },
    { date: '2026-12-04', direction: 'charge', label: 'UnsafeInt', amountCents: Number.MAX_SAFE_INTEGER + 100, amount: 7.5 },
    { date: '2026-12-05', direction: 'charge', label: 'NaN', amountCents: Number.NaN, amount: '9,10' },
    { date: '2026-12-06', direction: 'charge', label: 'NegCents', amountCents: -500, amount: 10 },
  ], []);
  assert.deepEqual(
    res.lignes.map((l) => [l.label, l.amountCents]),
    [
      ['Safe', 4590],
      ['Float', 2540],
      ['String', 1820],
      ['UnsafeInt', 750],
      ['NaN', 910],
    ],
  );
});

test('Lot 2A-1 · m_formats + m_parameters : validation croisée profil, remise à null et convergence restaurerProfil', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const { ctx } = await camille(socle);
  const prefRev = (k) => admin.preferences(ctx).preferences.find((p) => p.key === k).revision;
  const siteRev = (k) => admin.formats(ctx).parameters.find((p) => p.key === k).revision;

  // 1. Profil : milliers='point' bloque decimal='.'
  await admin.setPreference(ctx, 'format.separateur.milliers', { value: 'point', expectedRevision: prefRev('format.separateur.milliers') });
  await rejects(admin.setPreference(ctx, 'format.separateur.decimal', { value: '.', expectedRevision: prefRev('format.separateur.decimal') }), 'VALIDATION');
  const tMilliersPoint = admin.journalDesPreferences(ctx).entries[0].at;

  // 2. Inversion vers decimal='.' + milliers='espace' puis retour multi-passes vers tMilliersPoint
  await admin.setPreference(ctx, 'format.separateur.milliers', { value: 'espace', expectedRevision: prefRev('format.separateur.milliers') });
  await admin.setPreference(ctx, 'format.separateur.decimal', { value: '.', expectedRevision: prefRev('format.separateur.decimal') });
  const r1 = await admin.restaurerPreferences(ctx, { at: tMilliersPoint });
  assert.deepEqual([...r1.restored].sort(), ['format.separateur.decimal', 'format.separateur.milliers']);
  assert.equal(admin.formatsDuProfil(ctx).formats.separateurDecimal, ',');
  assert.equal(admin.formatsDuProfil(ctx).formats.separateurMilliers, 'point');

  // 3. Remise à null en collision avec l'autre séparateur du profil (site='.' / profil decimal=',' + milliers='point')
  await admin.setParameter('format.separateur.decimal', { value: '.', expectedRevision: siteRev('format.separateur.decimal') }, ctx);
  await admin.setPreference(ctx, 'format.separateur.decimal', { value: ',', expectedRevision: prefRev('format.separateur.decimal') });
  await rejects(admin.setPreference(ctx, 'format.separateur.decimal', { value: null, expectedRevision: prefRev('format.separateur.decimal') }), 'VALIDATION');
});

test('Lot 2A-1 · m_sgbd.pgHealthStats : SAVEPOINT sp_pgss évite SQLSTATE 25P02 sur échec pg_stat_statements', async (t) => {
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), max: 2 });
  t.after(() => pool.end());

  const sqlLog = [];
  const engine = new SgbdEngine({ url: adresseDesEssais() });
  // Pool proxy sur vraie connexion PG 17 : force hasStatStatements=true puis provoque une vraie erreur SQL PG dans pg_stat_statements.
  engine.pool = {
    totalCount: 1,
    idleCount: 0,
    waitingCount: 0,
    async connect() {
      const real = await pool.connect();
      return {
        async query(text, values) {
          const s = typeof text === 'string' ? text : text.text;
          sqlLog.push(s.trim().split('\n')[0]);
          if (s.includes('AS "hasStatStatements"')) {
            const res = await real.query(text, values);
            res.rows[0].hasStatStatements = true;
            return res;
          }
          if (s.includes('FROM pg_stat_statements')) {
            // Exécute une vraie requête PG invalide dans la transaction active pour vérifier que le SAVEPOINT annule bien l'état aborté (pas de 25P02).
            return real.query('SELECT * FROM pg_catalog.__table_inexistante_test_sp_pgss__');
          }
          return real.query(text, values);
        },
        release: (err) => real.release(err),
      };
    },
  };

  const stats = await engine.pgHealthStats();
  assert.ok(stats && typeof stats.cacheHitPct === 'number');
  assert.ok(Array.isArray(stats.topQueries));
  assert.ok(sqlLog.includes('SAVEPOINT sp_pgss'));
  assert.ok(sqlLog.includes('ROLLBACK TO SAVEPOINT sp_pgss'));
  assert.ok(sqlLog.includes('RELEASE SAVEPOINT sp_pgss'));
  assert.ok(sqlLog.includes('COMMIT'));
});

test('Lot 2A-1 · f_services & 2m_services : decodeURIComponent malformé (%E0%A4%A) retourne VALIDATION 400 propre', async () => {
  const fEngine = f_createEngine({ assembly: f_assemble() });
  await assert.rejects(
    fEngine.services.handle({ userId: 'u1' }, { method: 'GET', path: '/results/%E0%A4%A' }),
    (err) => err?.code === 'VALIDATION' && err?.status === 400 && !(err instanceof URIError),
  );
  await assert.rejects(
    fEngine.services.handle({ userId: 'u1' }, { method: 'PUT', path: '/settings/%E0%A4%A', body: {} }),
    (err) => err?.code === 'VALIDATION' && err?.status === 400 && !(err instanceof URIError),
  );

  const m2Engine = _2m_createEngine({ assembly: _2m_assemble() });
  await assert.rejects(
    m2Engine.services.handle({ scopeId: 's1', actorId: 'a1' }, { method: 'PUT', path: '/settings/%E0%A4%A', body: {} }),
    (err) => err?.code === 'VALIDATION' && err?.status === 400 && !(err instanceof URIError),
  );
  await assert.rejects(
    m2Engine.services.handle({ scopeId: 's1', actorId: 'a1' }, { method: 'GET', path: '/mapping/projets/%E0%A4%A/checksum' }),
    (err) => err?.code === 'VALIDATION' && err?.status === 400 && !(err instanceof URIError),
  );
});

test('Lot 2A-1 · f_intake.checkRow : rejette rows:[null], tableaux et remove:[null] en VALIDATION 400 (pas TypeError 500)', async () => {
  const fEngine = f_createEngine({ assembly: f_assemble() });
  for (const payload of [
    { into: 'items', rows: [null] },
    { into: 'items', rows: [['bad']] },
    { into: 'items', rows: ['bad'] },
    { into: 'items', rows: [], remove: [null] },
    { into: 'items', rows: [], remove: [[]] },
  ]) {
    await assert.rejects(
      fEngine.storage.feed({ userId: 'u1' }, payload),
      (err) => err?.code === 'VALIDATION' && err?.status === 400 && !(err instanceof TypeError),
    );
  }
});

test('Lot 2A-1 · f_calculations.readResults : exécute toutes les lectures dans une seule transaction REPEATABLE READ READ ONLY', async (t) => {
  const schema = `F_lot2a_${randomUUID().replaceAll('-', '').slice(0, 10)}`;
  const realPool = new pg.Pool({ connectionString: adresseDesEssais(), max: 4, options: '-c search_path=' });
  t.after(async () => {
    await realPool.query(`DROP SCHEMA IF EXISTS ${q(schema)} CASCADE`).catch(() => {});
    await realPool.end();
  });

  const assembly = f_assemble();
  const setupClient = await realPool.connect();
  try {
    await f_install(setupClient, { assembly, schema, sensors: true, transaction: true, force: true });
  } finally {
    setupClient.release();
  }

  let connectCount = 0;
  let releaseCount = 0;
  const txCommands = [];
  const tracedPool = {
    async connect() {
      connectCount += 1;
      const client = await realPool.connect();
      return {
        query(arg, values) {
          const text = typeof arg === 'string' ? arg : arg.text;
          if (/^(BEGIN|COMMIT|ROLLBACK)\b/.test(text.trim())) txCommands.push(text.trim());
          return client.query(arg, values);
        },
        release(err) {
          releaseCount += 1;
          return client.release(err);
        },
      };
    },
  };

  const engine = f_createEngine({ assembly, pool: tracedPool, schema, sensors: true });
  const ctx = { userId: 'usr_lot2a_rr' };
  await engine.calculations.compute(ctx, { day: '2026-12-15', readings: ['envelopes', 'items', 'balances'] });

  connectCount = 0;
  releaseCount = 0;
  txCommands.length = 0;

  const res = await engine.calculations.readResults(ctx, { readings: ['envelopes', 'items', 'balances'] });
  assert.equal(connectCount, 1, 'readResults doit emprunter une seule connexion pour toutes les lectures');
  assert.equal(releaseCount, 1, 'la connexion doit être relâchée proprement');
  assert.deepEqual(txCommands, ['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT']);
  assert.deepEqual(res.readings, ['envelopes', 'items', 'balances']);
  assert.equal(res.tables.envelopes.materialized, true);
  assert.equal(res.tables.items.materialized, true);
  assert.equal(res.tables.balances.materialized, true);
});

test('Lot 2A-1 · financement.mjs : installerFinancementAutonome supprime le reliquat FUNC_FN_trig_recompile_moteur()', async (t) => {
  const maintenance = adresseDesEssais();
  const dbName = `essai_lot2a_reliquat_${randomUUID().replaceAll('-', '').slice(0, 10)}`;
  await avecClient(maintenance, (c) => c.query(`CREATE DATABASE ${q(dbName)} TEMPLATE template0`));
  t.after(() => avecClient(maintenance, (c) => c.query(`DROP DATABASE IF EXISTS ${q(dbName)} WITH (FORCE)`)));
  const url = avecBase(maintenance, dbName);
  await installer(url);

  await avecClient(url, async (c) => {
    await c.query(`CREATE FUNCTION public."FUNC_FN_trig_recompile_moteur"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$`);
    const avant = await c.query(`SELECT count(*)::int AS n FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'FUNC_FN_trig_recompile_moteur'`);
    assert.equal(avant.rows[0].n, 1);

    await installerFinancementAutonome(c, { schema: 'Financement', hostSchema: 'public', synchroniserHote: true, force: false });

    const apres = await c.query(`SELECT count(*)::int AS n FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'FUNC_FN_trig_recompile_moteur'`);
    assert.equal(apres.rows[0].n, 0, 'installerPontClientHote doit supprimer FUNC_FN_trig_recompile_moteur()');
  });
});
