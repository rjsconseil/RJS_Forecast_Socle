// Lot 1A — Garde-fou CI boîte noire autonome du moteur de Financement (`f_moteur/`).
// Prouve en CI (sur un schéma isolé sans aucune table `M_*` ni module Forecast, `search_path` vide) :
//   1. Cycle de vie complet en boîte noire (enveloppe simple, multi-sources, étalement, ventilation, demande,
//      dépassement, retour financé, libération, reprise, abandon, clôture, intégrité, désinstallation totale) ;
//   2. Assouplissement `f_parsePiston` (`TABLE(`, `TABLE (`, multi-lignes, `SETOF`) ;
//   3. Injection de `fail` / `error` dans les gardes externes `F_EXT_G_*` sans importer l'interne de `f_moteur` ;
//   4. Historique optionnel des réglages (`F_setting_history` + `listSettingHistory`) conservé à la mise à niveau ;
//   5. Purge du journal `F_PROC_purge_journal` / `storage.purgeJournal` (garde-fou >= 1 jour) ;
//   6. Repli déterministe de `locale` (`F_DEFAULT_LOCALE`, `F_SUPPORTED_LOCALES`, `f_resolveLocale`).
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { f_createEngine } from '../../f_moteur/api/f_engine.mjs';
import { f_install, f_uninstall } from '../../f_moteur/base-de-donnees/f_installer.mjs';
import { f_parsePiston } from '../../f_moteur/base-de-donnees/f_macros.mjs';
import { F_DEFAULT_LOCALE, F_SUPPORTED_LOCALES, f_assemble, f_resolveLocale } from '../../f_moteur/shared/f_assembly.mjs';

const ctx = { userId: 'ci_standalone_user' };
let seq = 0;
const cle = (prefix = 'ci-f') => `${prefix}-${++seq}-${randomBytes(4).toString('hex')}`;

async function ouvrirSchemaVierge(t, options = {}) {
  const schema = `Financement_ci_${randomBytes(5).toString('hex')}`;
  // `search_path` volontairement vide : aucune table `public."M_*"` n'est accessible implicitement.
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), options: '-c search_path=' });
  const assembly = f_assemble({ locale: 'fr', ...options });
  const client = await pool.connect();
  try {
    await f_install(client, { assembly, schema });
  } finally {
    client.release();
  }
  const engine = f_createEngine({ assembly, pool, schema, today: () => '2026-11-15', context: options.context });
  t.after(async () => {
    const c = await pool.connect().catch(() => null);
    if (c) {
      try { await c.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); } finally { c.release(); }
    }
    await pool.end();
  });
  return { pool, schema, assembly, engine };
}

test('Lot 1B · f_parsePiston tolère TABLE(, TABLE (, multi-lignes et SETOF', () => {
  const formulas = {
    'demo.double': { inputs: ['a'] },
  };

  const compact = f_parsePiston(
    'CREATE FUNCTION "F_EXT_1_compact"(p_profile text) RETURNS TABLE(id text, v bigint) AS $$ SELECT p_profile, (@formula(demo.double | a => 2))::bigint $$;',
    formulas,
  );
  assert.equal(compact.name, 'F_EXT_1_compact');
  assert.equal(compact.returns, 'TABLE(id text, v bigint)');
  assert.equal(compact.calls.length, 1);

  const espace = f_parsePiston(
    `-- Commentaire d'en-tête
CREATE   FUNCTION   "F_EXT_2_multi"(
  p_profile text,
  p_day date
)
RETURNS   TABLE  (
  id text,
  v bigint
)
AS $$
  SELECT p_profile, (@formula(demo.double | a => 3))::bigint
$$;`,
    formulas,
  );
  assert.equal(espace.name, 'F_EXT_2_multi');
  assert.match(espace.returns, /^TABLE\s+\(/);
  assert.equal(espace.calls.length, 1);

  const setofBare = f_parsePiston(
    'CREATE FUNCTION "F_EXT_3_setof"(p_profile text) RETURNS SETOF text AS $$ SELECT p_profile $$;',
    formulas,
  );
  assert.equal(setofBare.returns, 'SETOF text');

  const setofQuoted = f_parsePiston(
    'CREATE FUNCTION "F_EXT_3_setof_q"(p_profile text) RETURNS SETOF "F_envelopes" AS $$ SELECT * FROM "F_envelopes" WHERE user_id = p_profile $$;',
    formulas,
  );
  assert.equal(setofQuoted.returns, 'SETOF "F_envelopes"');
});

test('Lot 1B · repli déterministe de locale dans f_assemble (F_DEFAULT_LOCALE / F_SUPPORTED_LOCALES)', () => {
  assert.equal(F_DEFAULT_LOCALE, 'en');
  assert.deepEqual([...F_SUPPORTED_LOCALES], ['en', 'fr']);
  assert.deepEqual(f_resolveLocale(undefined), { locale: 'en', requestedLocale: null, localeFallback: false });
  assert.deepEqual(f_resolveLocale(''), { locale: 'en', requestedLocale: null, localeFallback: false });
  assert.deepEqual(f_resolveLocale('fr-FR'), { locale: 'fr', requestedLocale: 'fr-FR', localeFallback: false });
  assert.deepEqual(f_resolveLocale('EN_us'), { locale: 'en', requestedLocale: 'EN_us', localeFallback: false });
  assert.deepEqual(f_resolveLocale('de-DE'), { locale: 'en', requestedLocale: 'de-DE', localeFallback: true });

  const def = f_assemble();
  assert.deepEqual([def.locale, def.localeFallback], ['en', false]);
  const repli = f_assemble({ locale: 'ja' });
  assert.deepEqual([repli.locale, repli.requestedLocale, repli.localeFallback], ['en', 'ja', true]);
  assert.equal(repli.vocabulary.label('envelopeStatus', 'active'), 'Active');
});

test('Lot 1B · garde externe F_EXT_G_* reçoit { fail, error } et lève des erreurs typées sans importer f_moteur', async (t) => {
  class HostError extends Error {
    constructor(code, message, details) {
      super(message);
      this.code = code;
      this.details = details;
      this.fromHost = true;
    }
  }
  const provider = {
    id: 'tiers',
    F_EXT_T_error: (code, message, details) => new HostError(code, message, details),
    F_EXT_G_customCap: {
      kind: 'envelope',
      mode: 'create',
      check(_tx, fields, _obj, { fail }) {
        if (fields.targetType === 'interdit') fail('FORBIDDEN_BY_RULE', 'overrun.noAllocation', { field: 'targetType' });
        if ((fields.amountCents ?? 0) > 50000) fail('HOST_LIMIT', 'Plafond tiers dépassé (500 € max).', { maxCents: 50000 });
      },
    },
  };
  const { engine } = await ouvrirSchemaVierge(t, { providers: [provider], locale: 'fr' });

  // 1. Clé du dictionnaire du moteur traduite automatiquement en français via HostError.
  await assert.rejects(
    engine.envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'interdit', amount: 100 }),
    (err) => err instanceof HostError && err.fromHost && err.code === 'FORBIDDEN_BY_RULE' && /montant attribué/i.test(err.message),
  );
  // 2. Message libre de l'hôte passé directement à F_EXT_T_error sans import interne.
  await assert.rejects(
    engine.envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'projet', amount: 600 }),
    (err) => err instanceof HostError && err.code === 'HOST_LIMIT' && err.details.maxCents === 50000 && /500 €/.test(err.message),
  );
  // 3. Montant sous la limite accepté normalement.
  const ok = await engine.envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'projet', amount: 400 });
  assert.equal(ok.envelope.amountCents, 40000);
});

test('Lot 1A/1B · cycle complet boîte noire sans M_*, historique F_setting_history, purge F_journal et f_uninstall total', async (t) => {
  const { pool, schema, assembly, engine } = await ouvrirSchemaVierge(t, {
    providers: [{
      id: 'boite_noire',
      F_EXT_T_vocabulary: { source: { cagnotte: { label: { en: 'Pool', fr: 'Cagnotte' }, groups: ['single'] } } },
      F_EXT_T_period: () => ({ periodKey: '2026-11', periodStart: '2026-11-01', periodEnd: '2026-11-30' }),
    }],
  });
  const { envelopes, decisions, lifecycle, storage, calculations, services } = engine;

  // 1. Vérifier qu'aucun objet M_* n'existe dans le schéma du moteur et que l'intégrité est à 0.
  const { rows: mTables } = await pool.query(
    `SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = $1 AND relname ~ '^[Mm]_'`,
    [schema],
  );
  assert.deepEqual(mTables, []);

  // 2. Historique des réglages (F_setting_history) : profil, global, réinitialisation, et persistance après réinstallation.
  await calculations.changeSetting(ctx, 'time.horizonDays', { value: 180 });
  await calculations.changeSetting(ctx, 'time.horizonDays', { value: 90 });
  await calculations.changeSetting(ctx, 'time.horizonDays');
  await calculations.changeSetting(ctx, 'envelopes.allowZeroAllocation', { value: true, everyone: true });

  const histUser = await calculations.listSettingHistory(ctx, { key: 'time.horizonDays' });
  assert.equal(histUser.length, 3);
  assert.deepEqual(
    histUser.map((h) => [h.previousValue, h.newValue]),
    [[90, null], [180, 90], [null, 180]],
  );
  const histGlobal = await calculations.listSettingHistory(ctx, { everyone: true });
  assert.equal(histGlobal.length, 1);
  assert.deepEqual([histGlobal[0].key, histGlobal[0].newValue], ['envelopes.allowZeroAllocation', true]);

  // Une réinstallation forcée conserve F_setting_history (keeps_data = true).
  const cUpgrade = await pool.connect();
  try {
    await f_install(cUpgrade, { assembly, schema, force: true });
  } finally {
    cUpgrade.release();
  }
  assert.equal((await calculations.listSettingHistory(ctx, { key: 'time.horizonDays' })).length, 3);

  // 3. Cycle complet : enveloppe simple + étalement + ventilation + mouvements + demande + dépassement + retour + abandon + reprise + clôture.
  const { envelope } = await envelopes.createEnvelope(ctx, {
    requestKey: cle('env'),
    targetType: 'chantier',
    amount: 1000,
    allocationDate: '2026-11-01',
    hourlyRate: 50,
    spread: { periods: 4, startKey: '2026-11' },
  });
  const envId = envelope.id;
  assert.equal(envelope.provisionPeriods, 4);
  assert.equal(envelope.provisionPerPeriodCents, 25000);

  await storage.feed(ctx, { into: 'links', rows: [{ envelope_id: envId, container_id: 'dossier_1' }] });
  await storage.feed(ctx, {
    into: 'items',
    rows: [{ envelope_id: envId, item_type: 'lot', item_id: 'lot_a', share_cents: 60000, planned_units: 10, spent_units: 4 }],
  });
  await storage.feed(ctx, {
    into: 'movements',
    rows: [
      { id: 'mv_1', container_id: 'dossier_1', item_type: 'lot', item_id: 'lot_a', direction: 'charge', amount_cents: 30000, planned_amount_cents: 30000, imputation_date: '2026-11-05', effective_date: '2026-11-05', settled: true },
      { id: 'mv_2', container_id: 'dossier_1', item_type: 'lot', item_id: 'lot_a', direction: 'charge', amount_cents: 15000, planned_amount_cents: 15000, imputation_date: '2026-11-20', effective_date: '2026-11-20', settled: false },
    ],
  });

  // Demande qui dépasse le plafond → création automatique d'un dépassement en attente → approbation → facturation.
  const req = await decisions.createRequest(ctx, envId, { requestKey: cle('req'), requesterType: 'lot', requesterId: 'lot_b', amount: 500 });
  const decReq = await decisions.decideRequest(ctx, req.request.id, { expectedRevision: 1, decision: 'approve' });
  assert.equal(decReq.request.status, 'awaiting-life');
  assert.equal(decReq.overrun.amountCents, 10000);

  const decOvr = await decisions.decideOverrun(ctx, decReq.overrun.id, { expectedRevision: 1, decision: 'approve' });
  assert.equal(decOvr.overrun.status, 'approved');
  assert.equal(decOvr.request.status, 'approved');

  // Retour financé programmé puis déclenché.
  const ret = await lifecycle.setReturn(ctx, envId, { expectedRevision: 1, sourceType: 'lot', sourceId: 'lot_a', amount: 80, label: 'Reprise matériel' });
  const trig = await lifecycle.triggerReturn(ctx, ret.returnItem.id, {
    expectedRevision: 1,
    createdEntryType: 'operation',
    createdEntryId: 'op_ret_ci_1',
  });
  assert.equal(trig.returnItem.triggeredAt, '2026-11-15');
  assert.equal(trig.returnItem.createdEntryId, 'op_ret_ci_1');

  // Enveloppe multi-sources.
  const multi = await envelopes.createEnvelope(ctx, {
    requestKey: cle('multi'),
    targetType: 'voyage',
    sources: { cycle: 400, cagnotte: 200 },
    allocationDate: '2026-11-01',
  });
  assert.equal(multi.envelope.fundingSource, 'multi');
  assert.equal(multi.envelope.amountCents, 60000);

  // Abandon → Reprise → Facturation (au-delà du 30/11) → Clôture.
  const ab = await lifecycle.abandonEnvelope(ctx, envId, { expectedRevision: 1, reason: 'Pause test' });
  assert.equal(ab.envelope.status, 'abandoned');
  assert.equal(ab.envelope.amountCents, 30000);
  const res = await lifecycle.resumeEnvelope(ctx, envId, { expectedRevision: 2 });
  assert.equal(res.envelope.status, 'active');
  const closed = await lifecycle.closeEnvelope(ctx, envId, { expectedRevision: 3 });
  assert.equal(closed.envelope.status, 'closed');

  // 4. Contrôle d'intégrité complet (0 anomalie SQL, 0 anomalie métier).
  const inspection = await services.inspect(ctx);
  assert.deepEqual(inspection.objects, []);
  assert.deepEqual(inspection.checks.flatMap((c) => c.anomalies), []);

  // 5. Purge du journal `F_PROC_purge_journal` : garde les récentes, purge les anciennes, refuse < 1.
  await assert.rejects(storage.purgeJournal(0), { code: 'VALIDATION' });
  const beforePurge = Number((await pool.query(`SELECT count(*)::int AS n FROM "${schema}"."F_journal"`)).rows[0].n);
  assert.ok(beforePurge >= 5);
  const keepRecent = await storage.purgeJournal(30);
  assert.equal(keepRecent.deleted, 0);
  // Vieillir 2 entrées à 45 jours et purger à 30 jours.
  await pool.query(`UPDATE "${schema}"."F_journal" SET at = now() - interval '45 days' WHERE id IN (SELECT id FROM "${schema}"."F_journal" ORDER BY id LIMIT 2)`);
  const purged = await storage.purgeJournal(30);
  assert.equal(purged.deleted, 2);
  const afterPurge = Number((await pool.query(`SELECT count(*)::int AS n FROM "${schema}"."F_journal"`)).rows[0].n);
  assert.equal(afterPurge, beforePurge - 2);

  // 6. Désinstallation totale : plus aucun objet ni schéma résiduel.
  const cDrop = await pool.connect();
  try {
    assert.equal(await f_uninstall(cDrop, { schema, data: true }), true);
    const { rows: [exists] } = await cDrop.query('SELECT to_regnamespace($1) IS NOT NULL AS present', [`"${schema}"`]);
    assert.equal(exists.present, false, 'f_uninstall({ data: true }) retire le schéma sans laisser de trace');
  } finally {
    cDrop.release();
  }
});
