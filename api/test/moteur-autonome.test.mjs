// Preuve d'agnosticisme total (S05 / 2A) :
// Démarre et exécute le moteur M_ à nu sur un schéma PostgreSQL vierge avec une mini-application tierce
// (« Atelier de réparation » : tickets et devis) — ZERO module RJS Forecast, ZERO table MQ_/MP_/MB_/PT_/CL_/FN_ !
// Vérifie de bout en bout :
//   1. `m_installStandalone` installe M_BASE_TABLES + M_EXT_C_schema + m_core.sql + @formule + M_PROC_declare_procedure ;
//   2. `m_createEngine` monte le registre, Object Management, M_EXT_L_mutate (validation, garde M_EXT_G_*, hook M_EXT_H_*) ;
//   3. Procédure SQL auto-générée + invalidation O(1) via M_versions + lecture nommée ;
//   4. Instantané figé `M_snapshots` / `M_snapshot_items` ;
//   5. Couche HTTP `createHttpHandler` sert les routes de l'application tierce sans module `users` ni `administration`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { m_installStandalone } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { m_createEngine } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { fail } from '../../m_moteur/api/m_errors.mjs';
import { parseFormula } from '../../m_moteur/shared/m_formulas.mjs';
import { versSql } from '../../m_moteur/shared/m_formulas_sql.mjs';
import { M_EXT_T_envelope, m_envelopeInForce } from '../../m_moteur/api/m_envelopes/m_rules.mjs';
import { M_EXT_L_freeze, m_snapshotRows, m_readSnapshot } from '../../m_moteur/api/m_cycles/m_snapshots.mjs';
import { m_cycleIdOf, m_periodContaining } from '../../m_moteur/api/m_cycles/m_periods.mjs';
import { m_capLevel } from '../../m_moteur/api/m_services/m_caps.mjs';
import { m_aggregateUnits, m_deriveParentState } from '../../m_moteur/api/m_services/m_hierarchy.mjs';
import { m_simulateTrajectory } from '../../m_moteur/api/m_services/m_simulator.mjs';
import { m_aggregateSignals, m_prioritizedPath } from '../../m_moteur/api/m_services/m_signals.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

const moduleAtelier = {
  id: 'atelier',
  label: 'Atelier de réparation (application tierce)',
  level: 1,
  dependsOn: [],
  kinds: {
    client: { collection: 'clients', prefix: 'cli', label: 'Client', selfOwned: true },
    ticket: {
      collection: 'tickets',
      prefix: 'tkt',
      label: 'Ticket atelier',
      references: {},
    },
  },
  M_EXT_C_schema: {
    clients: {
      champs: { nom: 'text!' },
    },
    tickets: {
      champs: {
        objet: 'text!',
        statut: 'enum:ouvert|clos!',
        heures: 'numeric>=0!',
        tauxCents: 'bigint>=0!',
        datePrevue: 'date?',
        note: 'text?',
      },
    },
  },
  M_EXT_sql: [
    {
      bus: 'M_EXT_0_movements',
      tablesRequises: ['SY_tickets'],
      sql: `SELECT t.user_id, t.id, t.user_id AS conteneur_id, NULL::text AS element_type, NULL::text AS element_id,
                   'charge'::text AS sens, (t.heures * t."tauxCents")::bigint AS montant,
                   (t.heures * t."tauxCents")::bigint AS montant_prevu,
                   coalesce(t."datePrevue", CURRENT_DATE) AS date_prevue,
                   CASE WHEN t.statut = 'clos' THEN t."datePrevue" END AS date_effective,
                   CASE WHEN t.statut = 'clos' THEN t."datePrevue" END AS date_imputation,
                   (t.statut = 'clos') AS regle, true AS compte, false AS annule,
                   NULL::text AS source_financement, NULL::text AS poste_ref,
                   t.objet AS libelle, NULL::text AS serie_id, NULL::date AS occurrence_date,
                   false AS gain_independant, 'SY_tickets'::text AS origin_table
            FROM "SY_tickets" t`,
    },
    {
      bus: 'M_EXT_0_events',
      tablesRequises: ['SY_tickets'],
      sql: `SELECT t.user_id, t.id, 'ticket'::text AS sorte, t."datePrevue" AS date_evt, t.objet AS libelle,
                   t.statut, t.user_id AS conteneur_id, NULL::text AS element_id,
                   (t.heures * t."tauxCents")::bigint AS montant
            FROM "SY_tickets" t WHERE t."datePrevue" IS NOT NULL`,
    },
  ],
  M_EXT_G_ForbiddenObject: {
    kind: 'ticket',
    mode: 'create',
    verifier: (_tx, donnees) => {
      if (donnees.objet === 'SPAM') fail('FORBIDDEN_BY_RULE', 'Ticket refusé par garde métier.');
    },
  },
  M_EXT_H_TraceCreation: {
    kind: 'ticket',
    mode: 'create',
    apres: (tx, obj) => {
      tx.draft._traceTest = (tx.draft._traceTest ?? 0) + 1; // vérification sans toucher aux collections gérées
      void obj;
    },
  },
  lectures: [
    { nom: 'facturation', cle: 'id', pages: ['/api/atelier/facturation'] },
  ],
  setup(socle) {
    const { om } = socle;
    return {
      creerClient: (input) => om.M_EXT_L_mutate('atelier.creerClient', { userId: null }, input, {
        kind: 'client',
        mode: 'create',
        fields: { nom: input.nom },
        options: { anonymous: true },
      }),
      creerTicket: (ctx, input) => om.M_EXT_L_mutate('atelier.creerTicket', ctx, input, {
        kind: 'ticket',
        mode: 'create',
        fields: {
          objet: input.objet,
          statut: input.statut ?? 'ouvert',
          heures: input.heures,
          tauxCents: input.tauxCents,
          datePrevue: input.datePrevue ?? null,
          note: input.note ?? null,
        },
      }),
      facturation: (ctx) => [...socle.lecture(socle.stateOf(ctx), 'facturation').toutes().values()],
      figerFacture: (ctx, input) => om.command('atelier.figerFacture', ctx, input, (tx) => {
        M_EXT_L_freeze(tx, {
          id: input.id,
          scope: 'facture_mensuelle',
          entityId: input.periode,
          payload: { totalCents: input.totalCents },
          items: [{ kind: 'ligne', item_key: 'l1', rang: 1, payload: { totalCents: input.totalCents } }],
        });
        return { snapshotId: input.id };
      }),
    };
  },
  routes(socle) {
    const s = socle.modules.atelier;
    return [
      ['POST', '/api/atelier/clients', ({ body }) => s.creerClient(body)],
      ['POST', '/api/atelier/tickets', ({ ctx, body }) => s.creerTicket(ctx, body)],
      ['GET', '/api/atelier/facturation', ({ ctx }) => s.facturation(ctx)],
    ];
  },
};

function fakeHttp(handler, { method, url, headers = {}, body = null }) {
  return new Promise((resolve) => {
    const chunks = body ? [Buffer.from(JSON.stringify(body))] : [];
    const req = {
      method,
      url,
      headers: { host: 'localhost', ...(body ? { 'content-type': 'application/json', 'content-length': String(chunks[0].length) } : {}), ...headers },
      [Symbol.asyncIterator]: async function* () { for (const c of chunks) yield c; },
      on() {},
    };
    let status = 200;
    const outHeaders = {};
    const res = {
      setHeader(k, v) { outHeaders[k.toLowerCase()] = v; },
      writeHead(code, h = {}) { status = code; Object.assign(outHeaders, h); },
      end(data = '') { resolve({ status, headers: outHeaders, body: data ? JSON.parse(data) : null }); },
    };
    handler(req, res);
  });
}

describe('S05 · Moteur M_ 100 % autonome (zéro module ni table RJS Forecast)', () => {
  it('installe, exécute, pré-compile @formule, fige M_snapshots et sert HTTP sur une application tierce', async () => {
    const racineUrl = new URL(adresseDesEssais());
    racineUrl.searchParams.delete('options');
    const schema = `essai_nu_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
    const url = new URL(racineUrl.href);
    url.searchParams.set('options', `-c search_path=${schema}`);

    const admin = new pg.Client({ connectionString: racineUrl.href });
    await admin.connect();
    await admin.query(`CREATE SCHEMA "${schema}"`);

    let socle = null;
    try {
      const formuleCout = 'heures * tauxCents';
      const inst = await m_installStandalone(url.href, {
        modules: [moduleAtelier],
        formules: [{
          cle: 'atelier.cout',
          formule: formuleCout,
          sql: versSql(parseFormula(formuleCout)),
          origine: true,
          sorte: 'formule',
          decimales: 0,
          entrees: ['heures', 'tauxCents'],
        }],
        sqlScripts: [`
          CALL "M_PROC_declare_treatment"(
            'FUNC_SY_facturation',
            'p_user text, p_jour date',
            'TABLE(id text, objet text, statut text, "totalCents" bigint)',
            $$ SELECT t.id, t.objet, t.statut,
                      (@formule(atelier.cout | heures => t.heures, tauxCents => t."tauxCents"))::bigint AS "totalCents"
               FROM "SY_tickets" t
               WHERE t.user_id = p_user
               ORDER BY t.ord $$,
            'atelier.sql'
          );
          CALL "M_PROC_declare_procedure"('SY', 'facturation', 1, 'atelier.sql', 'facturation');
        `],
      });
      assert.ok(inst.tables >= 2);

      // Vérifier qu'AUCUNE table métier RJS Forecast n'existe dans ce schéma
      const checkTables = await admin.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename ~ '^(MQ|MP|MB|PT|CL|FN)_'`,
        [schema],
      );
      assert.equal(checkTables.rowCount, 0, 'zéro table métier RJS Forecast dans le moteur nu');

      // Démarrer le moteur nu + serveur HTTP
      socle = await m_createEngine({ pgUrl: url.href, modules: [moduleAtelier] });
      const handler = createHttpHandler(socle, { authMode: 'local' });

      // 1. Créer un client via HTTP (auto-tenant `selfOwned: true`)
      const resCli = await fakeHttp(handler, {
        method: 'POST',
        url: '/api/atelier/clients',
        body: { requestKey: 'nu-client-001', nom: 'Garage Lumière' },
      });
      assert.equal(resCli.status, 201);
      const clientId = resCli.body.id;
      assert.ok(clientId.startsWith('cli_'));

      // 2. Garde M_EXT_G_ bloque un ticket interdit via HTTP
      const resKo = await fakeHttp(handler, {
        method: 'POST',
        url: '/api/atelier/tickets',
        headers: { 'x-user-id': clientId },
        body: { requestKey: 'nu-ticket-spam', objet: 'SPAM', heures: 2, tauxCents: 5000 },
      });
      assert.equal(resKo.status, 422);

      // 3. Créer un ticket valide et lire la procédure auto-générée (@formule pré-compilée)
      const resOk = await fakeHttp(handler, {
        method: 'POST',
        url: '/api/atelier/tickets',
        headers: { 'x-user-id': clientId },
        body: { requestKey: 'nu-ticket-001', objet: 'Révision freins', heures: 3, tauxCents: 6500, datePrevue: '2026-12-15' },
      });
      assert.equal(resOk.status, 201);

      const resFact = await fakeHttp(handler, {
        method: 'GET',
        url: '/api/atelier/facturation',
        headers: { 'x-user-id': clientId },
      });
      assert.equal(resFact.status, 200);
      assert.equal(resFact.body.length, 1);
      assert.equal(resFact.body[0].objet, 'Révision freins');
      assert.equal(resFact.body[0].totalCents, 19500);

      // 4. Vérifier que M_versions O(1) et M_snapshots fonctionnent à nu
      const { rows: [v] } = await socle.store.engine.pool.query(
        `SELECT ver FROM "M_versions" WHERE table_name = 'SY_tickets' AND user_id = $1`,
        [clientId],
      );
      assert.ok(Number(v.ver) >= 1, 'trigger M_versions O(1) incrémenté automatiquement');

      await socle.store.engine.pool.query(
        `CALL "M_PROC_freeze_snapshot"('snap_fact_001', $1, 'facture_mensuelle', '2026-12', '{"totalCents":19500}'::jsonb, '[{"kind":"ticket","item_key":"t1","payload":{"totalCents":19500}}]'::jsonb)`,
        [clientId],
      );
      const { rows: [snap] } = await socle.store.engine.pool.query(
        `SELECT payload FROM "M_snapshots" WHERE id = 'snap_fact_001'`,
      );
      assert.equal(snap.payload.totalCents, 19500);

      // 5. Vérifier M6 à nu : M_EXT_1_flows + M_VIEW_calendar + M_FUNC_occurrences
      const { rows: fluxM6 } = await socle.store.engine.pool.query(
        `SELECT id, sorte, libelle, montant_prevu FROM "M_EXT_1_flows"($1, '2026-12-01', '2026-12-31', '2026-12-10')`,
        [clientId],
      );
      assert.equal(fluxM6.length, 1);
      assert.equal(Number(fluxM6[0].montant_prevu), 19500);
      const { rows: calM6 } = await socle.store.engine.pool.query(
        `SELECT sorte, libelle FROM "M_VIEW_calendar" WHERE user_id = $1`,
        [clientId],
      );
      assert.equal(calM6.length, 1);
      assert.equal(calM6[0].sorte, 'ticket');
      const { rows: occs } = await socle.store.engine.pool.query(
        `SELECT * FROM "M_FUNC_occurrences"('2026-01-31', 'monthly', '2026-04-30', '2026-01-01', '2026-04-30')`,
      );
      assert.equal(occs.length, 4);

      // 6. Vérifier M8 à nu : règles génériques + traducteur M_EXT_T_envelope
      assert.equal(m_envelopeInForce({ amountCents: 10000, allocationDate: '2026-12-01' }), true);
      assert.equal(m_envelopeInForce({ amountCents: null, allocationDate: '2026-12-01' }), false);
      const trad = M_EXT_T_envelope({ statutAttenteFinanceur: 'awaiting-atelier', modeRestant: 'left', modeConsomme: 'used' });
      assert.equal(trad.versProduitStatutDemande('awaiting-funder'), 'awaiting-atelier');
      assert.equal(trad.versMoteurStatutDemande('awaiting-atelier'), 'awaiting-funder');
      assert.equal(trad.versMoteurMode('used'), 'spent');
      assert.equal(trad.versProduitMode('remaining'), 'left');

      // 7. Vérifier M7 à nu : levier ACID M_EXT_L_freeze + relecture mémoire/SQL + horloge périodes
      await socle.modules.atelier.figerFacture({ userId: clientId }, { id: 'snap_acid_001', periode: '2026-11', totalCents: 12300 });
      await socle.store.within(clientId, () => {
        const st = socle.stateOf({ userId: clientId });
        assert.equal(m_readSnapshot(st, 'facture_mensuelle', '2026-11')?.payload?.totalCents, 12300);
        assert.equal(m_snapshotRows(st, 'facture_mensuelle', '2026-11', 'ligne')[0]?.payload?.totalCents, 12300);
      });
      const { rows: snapItemsSql } = await socle.store.engine.pool.query(
        `SELECT item_key, payload FROM "M_FUNC_snapshot_rows"($1, 'facture_mensuelle', '2026-11', 'ligne')`,
        [clientId],
      );
      assert.equal(snapItemsSql.length, 1);
      assert.equal(snapItemsSql[0].payload.totalCents, 12300);
      const pNov = m_periodContaining('2026-11-15', 1);
      assert.equal(m_cycleIdOf(pNov, pNov.index), 'NOV26_00001');
      const { rows: [pSql] } = await socle.store.engine.pool.query(
        `SELECT "M_FUNC_cycle_id"("M_FUNC_period_rank"('2026-11-15', 1), "M_FUNC_period_rank"('2026-11-15', 1)) AS id`,
      );
      assert.equal(pSql.id, 'NOV26_00001');

      // 8. Vérifier M9 à nu : primitives SQL (flux signé, écart, jauge, tendance) + jauges JS
      assert.equal(m_capLevel(10000, 9500), 'near');
      assert.equal(m_capLevel(10000, 12000), 'over');
      const { rows: [m9Sql] } = await socle.store.engine.pool.query(`
        SELECT "M_FUNC_signed_flow"('charge', 4500) AS signe,
               "M_FUNC_planned_actual_gap"(true, 4500, 4000) AS ecart,
               "M_FUNC_gauge_level"(10000, 9500) AS jauge,
               "M_FUNC_rolling_trend"(1200, 900) AS tendance
      `);
      assert.deepEqual(m9Sql, { signe: '-4500', ecart: '500', jauge: 'near', tendance: 'hausse' });

      // 9. Vérifier M10 à nu : hiérarchie parent<-enfants, simulateur composé, agrégateur de signaux/parcours
      assert.equal(m_deriveParentState(['done', 'doing'], {
        enCours: 'doing', bloque: 'blocked', aFaire: 'todo', estTermine: (s) => s === 'done',
        raffinementsPartiels: { active: 'toFinish' },
      }), 'toFinish');
      assert.equal(m_aggregateUnits([{ plannedHours: 2.5, spentHours: 1.5 }]).prevuConnu, 2.5);
      const sim = m_simulateTrajectory({
        startCents: 100000, startYear: 2026, horizonYears: 2, ratePct: 5, inflationPct: 2,
        contributionCents: 1000, perYear: 12,
        goals: [{ id: 'g1', label: 'Machine', type: 'achat', date: '2027-06-01', targetTodayCents: 50000 }],
      });
      assert.equal(sim.status, 'estimate');
      assert.equal(sim.goals[0].status, 'funded');
      assert.equal(m_aggregateSignals([{ health: 'alert' }, { health: 'alert' }]).key, 'orage');
      assert.equal(m_prioritizedPath([{ cle: 'a', etat: 'a-jour' }, { cle: 'b', etat: 'a-faire' }], ['b', 'a'], 'a').prochaine, 'b');

      await handler.close();
    } finally {
      if (socle) await socle.close();
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await admin.end();
    }
  });
});
