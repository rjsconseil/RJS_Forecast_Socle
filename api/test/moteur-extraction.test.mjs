// Test boîte noire d'extraction hors dépôt (V3.6) :
// Copie EXCLUSIVEMENT les 3 dossiers du moteur (`base-de-donnees/moteur/`, `shared/moteur/`, `api/src/moteur/`)
// dans un répertoire temporaire vierge `/tmp/moteur-v3-extraction-*` — ZÉRO fichier produit RJS Forecast
// (ni `api/src/modules/`, ni `api/src/produit/`, ni `shared/produit/`, ni `shared/sections.json`, ni `base-de-donnees/schema/`,
// ni `base-de-donnees/objets/`, ni `scripts/`, ni `web/`) — puis exécute un processus Node isolé hébergeant une
// mini-application tierce de prévision financière (« Trésorerie Indie ») qui active :
//   1. `m_installerAutonome` (tables M_*, M_EXT_C_schema, m_noyau + organes M6/M8/M9, @formule, M_PROC_declarer_procedure) ;
//   2. `m_manifeste_moteur.mjs` (`M_ENGINE_VERSION`, `M_ENGINE_ORGANS`, `m_creerMoteur`, `createHttpHandler`, `M_EXT_L_*`, `M_EXT_T_*`) ;
//   3. `M_EXT_L_muter` + garde `M_EXT_G_*` + hook `M_EXT_H_*` (dans la même transaction ACID) ;
//   4. Pistons SQL `M_EXT_0_mouvements` + `M_EXT_0_liens_enveloppes` → `M_EXT_1_flux`, `M_EXT_2_enveloppes`, `M_EXT_2_plafonds` ;
//   5. Pré-compilation `@formule` (`LANGUAGE plpgsql`, `force_generic_plan`), lecture 2-RTT (`M_PROC_ouvrir_lots`) et `M_versions` O(1) ;
//   6. Instantané figé `M_EXT_L_figer` (`M_snapshots` / `M_snapshot_items`) relu en mémoire et via `M_EXT_2_plafonds`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { adresseDesEssais } from '../../base-de-donnees/moteur/m_base_essai.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');

const APP_TRESORERIE_SOURCE = `
import assert from 'node:assert/strict';
import { m_installerAutonome } from './base-de-donnees/moteur/m_autonome.mjs';
import {
  M_ENGINE_VERSION,
  M_ENGINE_ORGANS,
  m_creerMoteur,
  createHttpHandler,
  fail,
  parseFormula,
  versSql,
  M_EXT_L_figer,
  M_EXT_L_plafond,
  M_EXT_T_enveloppe,
  m_lireInstantane,
  m_lignesInstantane,
  m_niveauPlafond,
} from './api/src/moteur/m_manifeste_moteur.mjs';

assert.equal(M_ENGINE_VERSION, '3.0.0');
assert.equal(M_ENGINE_ORGANS.length, 10);

const moduleTresorerie = {
  id: 'tresorerie',
  label: 'Trésorerie Indie (application financière tierce)',
  level: 1,
  dependsOn: [],
  kinds: {
    account: { collection: 'accounts', prefix: 'acc', label: 'Compte', selfOwned: true },
    envelope: { collection: 'envelopes', prefix: 'env', label: 'Enveloppe' },
    envelopeRequest: { collection: 'envelopeRequests', prefix: 'erq', label: 'Demande', references: { envelopeId: { kind: 'envelope', required: true } } },
    envelopeOverrun: { collection: 'envelopeOverruns', prefix: 'eov', label: 'Dépassement', references: { envelopeId: { kind: 'envelope', required: true } } },
    envelopeReturn: { collection: 'envelopeReturns', prefix: 'ert', label: 'Retour', references: { envelopeId: { kind: 'envelope', required: true } } },
    budgetCap: { collection: 'budgetCaps', prefix: 'bcap', label: 'Plafond' },
    movement: { collection: 'movements', prefix: 'mvt', label: 'Mouvement', references: { envelopeId: { kind: 'envelope' } } },
  },
  M_EXT_C_schema: {
    accounts: { champs: { nom: 'text!' } },
    envelopes: {
      champs: {
        targetType: 'text!',
        funderType: 'text?',
        funderId: 'text?',
        fundingSource: 'text?',
        amountCents: 'bigint>=0?',
        allocationDate: 'date?',
      },
    },
    envelopeRequests: {
      champs: {
        envelopeId: 'text!',
        requesterType: 'text?',
        requesterId: 'text?',
        amountCents: 'bigint>=0!',
        status: 'text!',
      },
    },
    envelopeOverruns: {
      champs: {
        envelopeId: 'text!',
        amountCents: 'bigint>=0!',
        status: 'text!',
        billingDate: 'date?',
      },
    },
    envelopeReturns: {
      champs: {
        envelopeId: 'text!',
        amountCents: 'bigint>=0!',
        cancelledAt: 'date?',
      },
    },
    budgetCaps: {
      champs: {
        budgetId: 'text!',
        costCenterRef: 'text!',
        state: 'enum:active|pending|removed!',
        capCents: 'bigint>=0?',
      },
    },
    movements: {
      champs: {
        envelopeId: 'text?',
        posteRef: 'text?',
        libelle: 'text!',
        sens: 'enum:income|charge!',
        montantCents: 'bigint>0!',
        datePrevue: 'date!',
        regle: 'boolean!',
      },
    },
  },
  M_EXT_sql: [
    {
      bus: 'M_EXT_0_liens_enveloppes',
      tablesRequises: ['M_envelopes'],
      sql: \`SELECT e.user_id, e.id AS enveloppe_id, e.id AS conteneur_id FROM "M_envelopes" e\`,
    },
    {
      bus: 'M_EXT_0_mouvements',
      tablesRequises: ['SY_movements'],
      sql: \`SELECT m.user_id, m.id, coalesce(m."envelopeId", m.user_id) AS conteneur_id,
                   NULL::text AS element_type, NULL::text AS element_id,
                   m.sens, m."montantCents" AS montant, m."montantCents" AS montant_prevu,
                   m."datePrevue" AS date_prevue,
                   CASE WHEN m.regle THEN m."datePrevue" END AS date_effective,
                   CASE WHEN m.regle THEN m."datePrevue" END AS date_imputation,
                   m.regle, true AS compte, false AS annule,
                   NULL::text AS source_financement, m."posteRef" AS poste_ref,
                   m.libelle, NULL::text AS serie_id, NULL::date AS occurrence_date,
                   false AS gain_independant, 'SY_movements'::text AS origin_table
            FROM "SY_movements" m\`,
    },
  ],
  M_EXT_G_MontantPlafonne: {
    kind: 'movement',
    mode: 'create',
    verifier(_tx, donnees) {
      if (donnees.montantCents > 1_000_000) {
        fail('FORBIDDEN_BY_RULE', 'Mouvement refusé : montant supérieur au plafond unitaire (10 000 €).');
      }
    },
  },
  M_EXT_H_SignalerGrosFlux: {
    kind: 'movement',
    mode: 'create',
    apres(tx, mvt) {
      if (mvt.montantCents >= 100_000) {
        tx.effects.push({ kind: 'grosFlux', id: mvt.id, montantCents: mvt.montantCents });
      }
    },
  },
  lectures: [
    { nom: 'solde', cle: 'id', pages: ['/api/treso/solde'] },
  ],
  setup(socle) {
    const { om } = socle;
    return {
      creerCompte: (input) => om.M_EXT_L_muter('treso.creerCompte', { userId: null }, input, {
        kind: 'account',
        mode: 'create',
        fields: { nom: input.nom },
        options: { anonymous: true },
      }),
      creerEnveloppe: (ctx, input) => om.M_EXT_L_muter('treso.creerEnveloppe', ctx, input, {
        kind: 'envelope',
        mode: 'create',
        fields: {
          targetType: 'projet-indie',
          funderType: 'tresorerie',
          funderId: ctx.userId,
          fundingSource: 'propre',
          amountCents: input.amountCents,
          allocationDate: input.allocationDate,
        },
      }),
      creerMouvement: (ctx, input) => om.M_EXT_L_muter('treso.creerMouvement', ctx, input, {
        kind: 'movement',
        mode: 'create',
        fields: {
          envelopeId: input.envelopeId ?? null,
          posteRef: input.posteRef ?? null,
          libelle: input.libelle,
          sens: input.sens,
          montantCents: input.montantCents,
          datePrevue: input.datePrevue,
          regle: Boolean(input.regle),
        },
        apres: (tx, mvt) => ({ id: mvt.id, revision: mvt.revision, effects: tx.effects }),
      }),
      fixerPlafond: (ctx, input) => om.command('treso.fixerPlafond', ctx, input, (tx) => {
        const byRef = new Map();
        M_EXT_L_plafond(tx, om, byRef, {
          budgetId: input.budgetId,
          costCenterRef: input.posteRef,
          state: 'active',
          capCents: input.capCents,
        });
        return { ok: true };
      }),
      figerCloture: (ctx, input) => om.command('treso.figerCloture', ctx, input, (tx) => {
        M_EXT_L_figer(tx, {
          id: input.id,
          scope: 'cloture_treso',
          entityId: input.periode,
          payload: { soldeNetCents: input.soldeNetCents },
          items: [{ kind: 'cap', item_key: input.posteRef, rang: 1, payload: { capCents: input.capCents } }],
        });
        return { snapshotId: input.id };
      }),
      solde: (ctx) => [...socle.lecture(socle.stateOf(ctx), 'solde').toutes().values()],
    };
  },
  routes(socle) {
    const s = socle.modules.tresorerie;
    return [
      ['POST', '/api/treso/comptes', ({ body }) => s.creerCompte(body)],
      ['POST', '/api/treso/enveloppes', ({ ctx, body }) => s.creerEnveloppe(ctx, body)],
      ['POST', '/api/treso/mouvements', ({ ctx, body }) => s.creerMouvement(ctx, body)],
      ['GET', '/api/treso/solde', ({ ctx }) => s.solde(ctx)],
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

const url = process.env.EXTRACTION_PG_URL;
assert.ok(url, 'EXTRACTION_PG_URL requis');

const formuleSolde = 'revenus - charges';
const inst = await m_installerAutonome(url, {
  modules: [moduleTresorerie],
  formules: [{
    cle: 'treso.solde',
    formule: formuleSolde,
    sql: versSql(parseFormula(formuleSolde)),
    origine: true,
    sorte: 'formule',
    decimales: 0,
    entrees: ['revenus', 'charges'],
  }],
  sqlScripts: [\`
    CALL "M_PROC_declarer_traitement"(
      'FUNC_SY_solde',
      'p_user text, p_jour date',
      'TABLE(id text, "revenusCents" bigint, "chargesCents" bigint, "soldeNetCents" bigint)',
      $$ WITH tot AS (
           SELECT a.id,
                  coalesce(sum(m."montantCents") FILTER (WHERE m.sens = 'income' AND m.regle), 0)::bigint AS rev,
                  coalesce(sum(m."montantCents") FILTER (WHERE m.sens = 'charge' AND m.regle), 0)::bigint AS chg
           FROM "SY_accounts" a
           LEFT JOIN "SY_movements" m ON m.user_id = a.user_id
           WHERE a.user_id = p_user
           GROUP BY a.id
         )
         SELECT tot.id,
                tot.rev AS "revenusCents",
                tot.chg AS "chargesCents",
                (@formule(treso.solde | revenus => tot.rev, charges => tot.chg))::bigint AS "soldeNetCents"
         FROM tot $$,
      'tresorerie.sql'
    );
    CALL "M_PROC_declarer_procedure"('SY', 'solde', 1, 'tresorerie.sql', 'solde');
  \`],
});

assert.ok(inst.organesSql.includes('m_primitives'), 'organe m_primitives installé');
assert.ok(inst.organesSql.includes('m_temps'), 'organe m_temps installé');
assert.ok(inst.organesSql.includes('m_enveloppes'), 'organe m_enveloppes installé');
assert.ok(inst.organesSql.includes('m_plafonds'), 'organe m_plafonds installé');

const socle = await m_creerMoteur({ pgUrl: url, modules: [moduleTresorerie] });
const handler = createHttpHandler(socle, { authMode: 'local' });

try {
  // 1. Créer le compte via HTTP
  const rAcc = await fakeHttp(handler, {
    method: 'POST', url: '/api/treso/comptes',
    body: { requestKey: 'ext-acc-001', nom: 'Studio Indie' },
  });
  assert.equal(rAcc.status, 201);
  const accId = rAcc.body.id;

  // 2. Créer une enveloppe financière de 5 000 €
  const rEnv = await fakeHttp(handler, {
    method: 'POST', url: '/api/treso/enveloppes',
    headers: { 'x-user-id': accId },
    body: { requestKey: 'ext-env-001', amountCents: 500_000, allocationDate: '2026-12-01' },
  });
  assert.equal(rEnv.status, 201);
  const envId = rEnv.body.id;

  // 3. Garde M_EXT_G_MontantPlafonne refuse un mouvement > 10 000 €
  const rRefuse = await fakeHttp(handler, {
    method: 'POST', url: '/api/treso/mouvements',
    headers: { 'x-user-id': accId },
    body: { requestKey: 'ext-mvt-ko', libelle: 'Trop gros', sens: 'charge', montantCents: 2_000_000, datePrevue: '2026-12-05', regle: true },
  });
  assert.equal(rRefuse.status, 422);

  // 4. Revenu de 4 000 € (déclenche hook M_EXT_H_SignalerGrosFlux) + charge de 1 200 € sur l'enveloppe
  const rInc = await fakeHttp(handler, {
    method: 'POST', url: '/api/treso/mouvements',
    headers: { 'x-user-id': accId },
    body: { requestKey: 'ext-mvt-inc', libelle: 'Facture client', sens: 'income', montantCents: 400_000, datePrevue: '2026-12-02', regle: true },
  });
  assert.equal(rInc.status, 201);
  assert.equal(rInc.body.effects.length, 1);
  assert.equal(rInc.body.effects[0].kind, 'grosFlux');

  const rChg = await fakeHttp(handler, {
    method: 'POST', url: '/api/treso/mouvements',
    headers: { 'x-user-id': accId },
    body: { requestKey: 'ext-mvt-chg', envelopeId: envId, posteRef: 'infra', libelle: 'Serveurs', sens: 'charge', montantCents: 120_000, datePrevue: '2026-12-10', regle: true },
  });
  assert.equal(rChg.status, 201);

  // 5. Lecture nommée via procédure pré-compilée (@formule + force_generic_plan + 2-RTT)
  const rSolde = await fakeHttp(handler, {
    method: 'GET', url: '/api/treso/solde',
    headers: { 'x-user-id': accId },
  });
  assert.equal(rSolde.status, 200);
  assert.equal(rSolde.body.length, 1);
  assert.equal(rSolde.body[0].soldeNetCents, 280_000);

  // 6. Piston SQL M_EXT_2_enveloppes (organe M8) calcule directement 5 000 € - 1 200 € = 3 800 € restants
  const { rows: [envSql] } = await socle.store.engine.pool.query(
    'SELECT "allocationCents", "paidCents", "remainingCents", state FROM "M_EXT_2_enveloppes"($1, $2) WHERE id = $3',
    [accId, '2026-12-15', envId],
  );
  assert.equal(Number(envSql.allocationCents), 500_000);
  assert.equal(Number(envSql.paidCents), 120_000);
  assert.equal(Number(envSql.remainingCents), 380_000);
  assert.equal(envSql.state, 'ok');

  // 7. Piston SQL M_EXT_2_plafonds (Live puis Frozen via M_EXT_L_figer)
  await socle.modules.tresorerie.fixerPlafond({ userId: accId }, { budgetId: accId, posteRef: 'infra', capCents: 150_000 });
  const { rows: liveCaps } = await socle.store.engine.pool.query(
    'SELECT ref, "capCents" FROM "M_EXT_2_plafonds"($1, $2, NULL)',
    [accId, accId],
  );
  assert.equal(liveCaps.length, 1);
  assert.equal(Number(liveCaps[0].capCents), 150_000);
  assert.equal(m_niveauPlafond(150_000, 120_000), 'high');

  await socle.modules.tresorerie.figerCloture({ userId: accId }, {
    id: 'snap_treso_2026_12', periode: '2026-12', soldeNetCents: 280_000, posteRef: 'infra', capCents: 130_000,
  });
  const { rows: frozenCaps } = await socle.store.engine.pool.query(
    'SELECT ref, "capCents" FROM "M_EXT_2_plafonds"($1, $2, $3)',
    [accId, accId, 'snap_treso_2026_12'],
  );
  assert.equal(frozenCaps.length, 1);
  assert.equal(Number(frozenCaps[0].capCents), 130_000);

  await socle.store.within(accId, () => {
    const st = socle.stateOf({ userId: accId });
    assert.equal(m_lireInstantane(st, 'cloture_treso', '2026-12')?.payload?.soldeNetCents, 280_000);
    assert.equal(m_lignesInstantane(st, 'cloture_treso', '2026-12', 'cap')[0]?.payload?.capCents, 130_000);
  });

  // 8. Traducteur M_EXT_T_enveloppe et versions O(1)
  const trad = M_EXT_T_enveloppe({ statutAttenteFinanceur: 'awaiting-cfo' });
  assert.equal(trad.versProduitStatutDemande('awaiting-funder'), 'awaiting-cfo');
  const { rows: [ver] } = await socle.store.engine.pool.query(
    'SELECT ver FROM "M_versions" WHERE table_name = $1 AND user_id = $2',
    ['SY_movements', accId],
  );
  assert.ok(Number(ver.ver) >= 2);

  console.log(JSON.stringify({ ok: true, engineVersion: M_ENGINE_VERSION, organesSql: inst.organesSql, soldeNetCents: 280_000 }));
} finally {
  await handler.close();
  await socle.close();
}
`;

describe('V3.6 · Extraction boîte noire hors dépôt (3 dossiers moteur uniquement)', () => {
  it('démarre et exécute une application financière tierce dans /tmp sans aucun fichier RJS Forecast', async () => {
    const racineUrl = new URL(adresseDesEssais());
    racineUrl.searchParams.delete('options');
    const schema = `essai_ext_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
    const url = new URL(racineUrl.href);
    url.searchParams.set('options', `-c search_path=${schema}`);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'moteur-v3-extraction-'));
    const admin = new pg.Client({ connectionString: racineUrl.href });
    await admin.connect();
    await admin.query(`CREATE SCHEMA "${schema}"`);

    try {
      // Copier EXCLUSIVEMENT les 3 dossiers du moteur (zéro fichier produit, zéro sections.json, zéro schema/objets).
      for (const relDir of ['base-de-donnees/moteur', 'shared/moteur', 'api/src/moteur']) {
        fs.cpSync(path.join(REPO_ROOT, relDir), path.join(tmpDir, relDir), { recursive: true });
      }
      fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'moteur-v3-boite-noire', type: 'module' }));
      fs.symlinkSync(path.join(REPO_ROOT, 'node_modules'), path.join(tmpDir, 'node_modules'));
      const appFile = path.join(tmpDir, 'app-tresorerie.mjs');
      fs.writeFileSync(appFile, APP_TRESORERIE_SOURCE, 'utf8');

      // Vérifier l'absence absolue de tout fichier produit RJS Forecast dans l'extraction.
      assert.equal(fs.existsSync(path.join(tmpDir, 'shared/sections.json')), false);
      assert.equal(fs.existsSync(path.join(tmpDir, 'api/src/modules')), false);
      assert.equal(fs.existsSync(path.join(tmpDir, 'api/src/produit')), false);
      assert.equal(fs.existsSync(path.join(tmpDir, 'base-de-donnees/schema')), false);
      assert.equal(fs.existsSync(path.join(tmpDir, 'base-de-donnees/objets')), false);

      // Exécuter l'application tierce dans un processus Node complètement indépendant hors du dépôt.
      const stdout = execFileSync(process.execPath, [appFile], {
        cwd: tmpDir,
        env: { ...process.env, EXTRACTION_PG_URL: url.href },
        encoding: 'utf8',
        timeout: 30_000,
      });
      const result = JSON.parse(stdout.trim().split('\n').at(-1));
      assert.equal(result.ok, true);
      assert.equal(result.engineVersion, '3.0.0');
      assert.equal(result.soldeNetCents, 280_000);
      assert.ok(result.organesSql.includes('m_enveloppes'));
      assert.ok(result.organesSql.includes('m_plafonds'));
    } finally {
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await admin.end();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
