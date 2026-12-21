// Preuve d'agnosticisme total (S05 / 2A) :
// Démarre et exécute le moteur M_ à nu sur un schéma PostgreSQL vierge avec une mini-application tierce
// (« Atelier de réparation » : tickets et devis) — ZERO module RJS Forecast, ZERO table MQ_/MP_/MB_/PT_/CL_/FN_ !
// Vérifie de bout en bout :
//   1. `m_installerAutonome` installe M_TABLES_BASE + M_EXT_C_schema + m_noyau.sql + @formule + M_PROC_declarer_procedure ;
//   2. `m_creerMoteur` monte le registre, Object Management, M_EXT_L_muter (validation, garde M_EXT_G_*, hook M_EXT_H_*) ;
//   3. Procédure SQL auto-générée + invalidation O(1) via M_versions + lecture nommée ;
//   4. Instantané figé `M_snapshots` / `M_snapshot_items` ;
//   5. Couche HTTP `createHttpHandler` sert les routes de l'application tierce sans module `users` ni `administration`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { m_installerAutonome } from '../../base-de-donnees/moteur/m_installer.mjs';
import { m_creerMoteur } from '../src/moteur/m_index.mjs';
import { createHttpHandler } from '../src/moteur/m_services/m_http.mjs';
import { fail } from '../src/moteur/m_erreurs.mjs';
import { parseFormula } from '../../shared/moteur/m_formules.mjs';
import { versSql } from '../../shared/moteur/m_formules_sql.mjs';
import { adresseDesEssais } from '../../base-de-donnees/moteur/m_base_essai.mjs';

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
        note: 'text?',
      },
    },
  },
  M_EXT_G_ObjetInterdit: {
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
      creerClient: (input) => om.M_EXT_L_muter('atelier.creerClient', { userId: null }, input, {
        kind: 'client',
        mode: 'create',
        fields: { nom: input.nom },
        options: { anonymous: true },
      }),
      creerTicket: (ctx, input) => om.M_EXT_L_muter('atelier.creerTicket', ctx, input, {
        kind: 'ticket',
        mode: 'create',
        fields: {
          objet: input.objet,
          statut: input.statut ?? 'ouvert',
          heures: input.heures,
          tauxCents: input.tauxCents,
          note: input.note ?? null,
        },
      }),
      facturation: (ctx) => [...socle.lecture(socle.stateOf(ctx), 'facturation').toutes().values()],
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
      const inst = await m_installerAutonome(url.href, {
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
          CALL "M_PROC_declarer_traitement"(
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
          CALL "M_PROC_declarer_procedure"('SY', 'facturation', 1, 'atelier.sql', 'facturation');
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
      socle = await m_creerMoteur({ pgUrl: url.href, modules: [moduleAtelier] });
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
        body: { requestKey: 'nu-ticket-001', objet: 'Révision freins', heures: 3, tauxCents: 6500 },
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
        `CALL "M_PROC_figer_instantane"('snap_fact_001', $1, 'facture_mensuelle', '2026-12', '{"totalCents":19500}'::jsonb, '[{"kind":"ticket","item_key":"t1","payload":{"totalCents":19500}}]'::jsonb)`,
        [clientId],
      );
      const { rows: [snap] } = await socle.store.engine.pool.query(
        `SELECT payload FROM "M_snapshots" WHERE id = 'snap_fact_001'`,
      );
      assert.equal(snap.payload.totalCents, 19500);

      await handler.close();
    } finally {
      if (socle) await socle.close();
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await admin.end();
    }
  });
});
