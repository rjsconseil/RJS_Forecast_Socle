// OPTION 3A (Scénario 2 + 3 fusionnés) — Preuve bout-en-bout PostgreSQL 17 du Moteur Autonome de Financement :
//   1. Schéma `"Financement"` 100 % hermétique (0 dépendance `pg_depend` vers `"public"` ou tout autre schéma) ;
//   2. Contrat pur Entrées statiques standardisées (`F_links`, `F_movements`, `F_series`, `F_items`, `F_setting_values`,
//      `F_formula_values`) → Traitements 100 % dans `"Financement"` → Sorties matérialisées sur les 6 tables `F_res_*`
//      (y compris `F_res_balances` et mode `shared = true|false`, plus mode paramètres directs éphémères sans persistance) ;
//   3. Jambe 1 (Budget + BPM + Enveloppe partagée) consomme uniquement les boîtes d'entrée `F_*` et les tables `F_res_*` ;
//   4. Exploitation indépendante 4/4 (`J1 + J2 + 2IAM + Financement` derrière le Dispatcheur Bi-CHUB) :
//      arrêt / réinstallation / redémarrage à chaud du serveur Financement sans jamais couper Jambe 1 ni Jambe 2.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import {
  installerFinancementAutonome,
  schemaFinancementDe,
  verifierIntegriteFinancement,
} from '../../base-de-donnees/installation/financement.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { createSessions } from '../../m_moteur/api/m_services/m_auth.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import { demarrerDispatcheurBiChub } from '../../scripts/dispatcheur-bi-chub.mjs';
import { demarrerServeurJambe1 } from '../../scripts/serveur-jambe1.mjs';
import { demarrerServeurJambe2 } from '../../scripts/serveur-jambe2.mjs';
import { demarrerServeur2iam } from '../../scripts/serveur-2iam.mjs';
import { demarrerServeurFinancement } from '../../scripts/serveur-financement.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;
const qi = (s) => `"${String(s).replaceAll('"', '""')}"`;

test('OPTION 3A-1 · Contrat pur Moteur Autonome de Financement sur base vierge (boîtes F_* → F_PROC_open_batch → tables F_res_* + mode éphémère)', { skip: !PG_URL }, async (t) => {
  const secretTest = randomBytes(32).toString('hex');
  const sessions = createSessions({ secret: secretTest });
  const userId = 'usr_fin_3a_autonome';
  const cookie = `rjs_session=${sessions.issue(userId)}`;
  const schemaFin = `Financement_3a_${randomUUID().replaceAll('-', '').slice(0, 10)}`;

  const pool = new pg.Pool({ connectionString: PG_URL, max: 4, options: '-c search_path=' });
  const srvFin = await demarrerServeurFinancement({
    pool,
    schema: schemaFin,
    port: 0,
    host: '127.0.0.1',
    authMode: 'required',
    secret: secretTest,
    autoInstall: true,
    silencieux: true,
  });

  t.after(async () => {
    await srvFin.close().catch(() => {});
    await pool.query(`DROP SCHEMA IF EXISTS ${qi(schemaFin)} CASCADE`).catch(() => {});
    await pool.end().catch(() => {});
  });

  const appeler = async (demande, entree = {}, avecCookie = true) => {
    const res = await fetch(`${srvFin.url}/api/chub/demande`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: srvFin.url,
        ...(avecCookie ? { cookie } : {}),
      },
      body: JSON.stringify({ demande, entree }),
    });
    return { status: res.status, headers: res.headers, body: await res.json() };
  };

  // 1. Contrat public : boîtes d'entrée standardisées + 6 tables de résultats F_res_*
  const contrat = await appeler('CHUB.MOTEUR_FINANCEMENT.CONTRAT.LIRE', {}, false);
  assert.equal(contrat.status, 200);
  const boites = Object.keys(contrat.body.donnees.boitesEntree).sort();
  assert.deepEqual(boites, ['items', 'links', 'movements', 'series']);
  for (const b of Object.values(contrat.body.donnees.boitesEntree)) {
    assert.equal(b.plugged, false, 'Aucune boîte ne doit être court-circuitée par un hôte');
  }
  const resTables = contrat.body.donnees.tablesResultats.map((r) => r.table).sort();
  assert.deepEqual(resTables, [
    'F_res_abandonment',
    'F_res_balances',
    'F_res_envelopes',
    'F_res_items',
    'F_res_settlements',
    'F_res_sources',
  ]);

  // 2. Santé & herméticité prouvée (0 dépendance pg_depend externe, 0 anomalie F_VIEW_integrity)
  const sante = await appeler('CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE', {}, false);
  assert.equal(sante.status, 200);
  assert.equal(sante.body.donnees.ok, true);
  assert.equal(sante.body.donnees.anomalies, 0);
  assert.equal(sante.body.donnees.dependancesExternesSql, 0);
  assert.equal(sante.body.donnees.hermetique, true);
  assert.equal(sante.body.donnees.versionInstallee, sante.body.donnees.versionAttendue);
  // Une autre version installée : le moteur refuserait toutes ses opérations, la santé le dit donc aussi.
  const version = (texte) => pool.query(`CREATE OR REPLACE FUNCTION ${qi(schemaFin)}."F_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '${texte}'::text $$`);
  await version('1.0.0+ancienne');
  const perimee = await appeler('CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE', {}, false);
  assert.equal(perimee.body.donnees.ok, false);
  assert.equal(perimee.body.donnees.versionInstallee, '1.0.0+ancienne');
  await version(sante.body.donnees.versionInstallee);

  // 3. Ouverture d'une enveloppe autonome de 2 000 € via le levier standard du moteur
  const envRes = await appeler('CHUB.MOTEUR_FINANCEMENT.LEVIER.EXECUTER', {
    method: 'POST',
    path: '/envelopes',
    body: {
      requestKey: `rk-env-${schemaFin}`,
      targetType: 'projetExterne',
      funderType: 'tresorerie',
      funderId: 'tr_1',
      fundingSource: 'cycle',
      amount: 2000,
      allocationDate: '2026-12-01',
    },
  });
  assert.equal(envRes.status, 200, `Création enveloppe échouée : ${JSON.stringify(envRes.body)}`);
  const envId = envRes.body.donnees.resultat.envelope.id;
  assert.ok(envId);

  // 4. Rejet de sécurité si colonne hors contrat (400 VALIDATION)
  const invalide = await appeler('CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER', {
    into: 'movements',
    rows: [{ id: 'm_ko', colonne_interdite: 42 }],
  });
  assert.equal(invalide.status, 400);

  // 5. Alimentation atomique multi-boîtes (links + items + movements) au format standard du moteur
  const feed = await appeler('CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER', {
    entries: {
      links: { replace: true, rows: [{ envelope_id: envId, container_id: 'cnt_app_ext' }] },
      items: {
        replace: true,
        rows: [{
          envelope_id: envId,
          item_type: 'lot',
          item_id: 'lot_1',
          share_cents: 80000,
          planned_units: 10,
          spent_units: 4,
          done: false,
        }],
      },
      movements: {
        replace: true,
        rows: [{
          id: 'mv_1',
          container_id: 'cnt_app_ext',
          item_type: 'lot',
          item_id: 'lot_1',
          direction: 'charge',
          flow_kind: 'spending',
          amount_cents: 35000,
          planned_amount_cents: 35000,
          imputation_date: '2026-12-10',
          effective_date: '2026-12-10',
          settled: true,
          counted: true,
          shared: false,
        }],
      },
    },
  });
  assert.equal(feed.status, 200, `Feed batch échoué : ${JSON.stringify(feed.body)}`);
  assert.equal(feed.body.donnees.entries.links.written, 1);
  assert.equal(feed.body.donnees.entries.items.written, 1);
  assert.equal(feed.body.donnees.entries.movements.written, 1);

  // 6. Exécution explicite des traitements dans `"Financement"` → peuplement des tables F_res_*
  const calc = await appeler('CHUB.MOTEUR_FINANCEMENT.CALCULER', { day: '2026-12-15' });
  assert.equal(calc.status, 200);
  assert.equal(calc.body.donnees.ephemeral, false);
  assert.equal(calc.body.donnees.results.envelopes.rows.length, 1);
  assert.equal(calc.body.donnees.results.envelopes.rows[0].paidCents, 35000);
  assert.equal(calc.body.donnees.results.envelopes.rows[0].remainingCents, 165000);
  assert.equal(calc.body.donnees.results.balances.rows.length, 1);
  assert.equal(calc.body.donnees.results.balances.rows[0].paidCents, 35000);

  // 7. Lecture PURE des tables de résultats matérialisées F_res_* (zéro recalcul)
  const resEnv = await appeler('CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE', { reading: 'envelopes' });
  assert.equal(resEnv.status, 200);
  assert.equal(resEnv.body.donnees.table, 'F_res_envelopes');
  assert.equal(resEnv.body.donnees.materialized, true);
  assert.equal(resEnv.body.donnees.rows[0].paidCents, 35000);
  assert.equal(resEnv.body.donnees.rows[0].availableCents, 120000);

  // 8. Calcul éphémère par paramètres directs (sans modifier les boîtes persistées ni F_res_*)
  const sim = await appeler('CHUB.MOTEUR_FINANCEMENT.CALCULER', {
    day: '2026-12-15',
    readings: ['envelopes'],
    inputs: {
      entries: {
        movements: {
          rows: [{
            id: 'mv_sim_ephemere',
            container_id: 'cnt_app_ext',
            item_type: 'lot',
            item_id: 'lot_1',
            direction: 'charge',
            flow_kind: 'spending',
            amount_cents: 50000,
            planned_amount_cents: 50000,
            imputation_date: '2026-12-12',
            effective_date: '2026-12-12',
            settled: true,
            counted: true,
            shared: false,
          }],
        },
      },
    },
  });
  assert.equal(sim.status, 200);
  assert.equal(sim.body.donnees.ephemeral, true);
  assert.equal(sim.body.donnees.results.envelopes.rows[0].paidCents, 85000, '350 € persistés + 500 € éphémères = 850 €');

  // Les tables de résultats persistées n'ont PAS été polluées par la simulation éphémère !
  const apresSim = await appeler('CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE', { reading: 'envelopes' });
  assert.equal(apresSim.body.donnees.rows[0].paidCents, 35000);
  const { rows: [cntMv] } = await pool.query(`SELECT count(*)::int AS n FROM ${qi(schemaFin)}."F_movements" WHERE user_id = $1`, [userId]);
  assert.equal(cntMv.n, 1, 'Le mouvement éphémère a bien été annulé par ROLLBACK');
});

test('OPTION 3A-2 · Jambe 1 hermétique (boîtes F_* + F_res_*) & Exploitation 4/4 avec redémarrage à chaud de Financement (:3440)', { skip: !PG_URL }, async (t) => {
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  const authSecretTest = randomBytes(32).toString('hex');
  process.env.SOCLE_AUTH_SECRET = authSecretTest;

  const base = await ouvrirBaseEssai({ frais: true });
  const { program: schemaProgram } = schemasExploitationDe(base.schema);
  const schemaFin = schemaFinancementDe(base.schema);
  const schema2iam = schemaMoteur2iamDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

  const poolCheck = new pg.Pool({ connectionString: racine.href, max: 4, options: '-c search_path=' });

  let j1 = null;
  let j2 = null;
  let srv2iam = null;
  let srvFin = null;
  let gw = null;

  t.after(async () => {
    await gw?.close().catch(() => {});
    await srvFin?.close().catch(() => {});
    await srv2iam?.close().catch(() => {});
    await j2?.close().catch(() => {});
    await j1?.close().catch(() => {});
    await poolCheck.query(`DROP SCHEMA IF EXISTS ${qi(schema2iam)} CASCADE`).catch(() => {});
    await poolCheck.end().catch(() => {});
    await base.supprimer().catch(() => {});
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
  });

  // 1. Preuve physique PostgreSQL : `"Financement_<sch>"` a 0 dépendance pg_depend vers le schéma Jambe 1 !
  const cVerif = await poolCheck.connect();
  try {
    const integ = await verifierIntegriteFinancement(cVerif, base.schema);
    assert.equal(integ.installe, true);
    assert.equal(integ.anomalies, 0);
    assert.equal(integ.dependancesExternesSql, 0, 'Le schéma Financement ne doit avoir AUCUNE dépendance SQL vers Jambe 1');
    assert.equal(integ.hermetique, true);
  } finally {
    cVerif.release();
  }

  // 2. Démarrer les 4 serveurs indépendants : J1 + J2 + Moteur 2IAM + Moteur Financement derrière le Dispatcheur Bi-CHUB
  j1 = await demarrerServeurJambe1({ pgUrl: base.url, schema: base.schema, port: 0, host: '127.0.0.1', authMode: 'required', modeLivraison: 'demo', silencieux: true });
  j2 = await demarrerServeurJambe2({ pgUrl: racine.href, schema: schemaProgram, schemaJambe1: base.schema, port: 0, host: '127.0.0.1', authMode: 'required', ssoActif: true, silencieux: true });
  srv2iam = await demarrerServeur2iam({ pgUrl: racine.href, schema: schema2iam, port: 0, host: '127.0.0.1', authMode: 'required', secret: authSecretTest, silencieux: true });
  srvFin = await demarrerServeurFinancement({ pgUrl: racine.href, schema: schemaFin, port: 0, host: '127.0.0.1', authMode: 'required', secret: authSecretTest, silencieux: true });

  const { ok, topologie } = validerTopologie({
    mode: 'bi-jambe',
    jambe1: { actif: true, port: j1.port, url: j1.url, schema: base.schema, modeLivraison: 'demo' },
    jambe2: { actif: true, port: j2.port, url: j2.url, schemaProgram, schemaOperations: 'Operations' },
    moteursAutonomes: {
      '2iam': { actif: true, port: srv2iam.port, url: srv2iam.url, schema: schema2iam },
      financement: { actif: true, port: srvFin.port, url: srvFin.url, schema: schemaFin },
    },
  });
  assert.equal(ok, true);

  gw = await demarrerDispatcheurBiChub({ topologie, port: 0, host: '127.0.0.1', silencieux: true });

  // 3. /healthz = 4/4 healthy !
  const hz1 = await fetch(`${gw.url}/healthz`).then((r) => r.json());
  assert.equal(hz1.status, 'ok');
  assert.equal(hz1.upstreams, 4);
  assert.equal(hz1.healthy, 4);
  assert.equal(hz1.moteursAutonomes.financement.ok, true);
  assert.equal(hz1.moteursAutonomes.financement.hermetique, true);

  // 4. Créer un utilisateur sur Jambe 1 + enveloppe → vérifier que F_res_envelopes est matérialisée et lisible via :3440 !
  const regRes = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url },
    body: JSON.stringify({
      demande: 'CHUB.SESSION.INSCRIRE',
      entree: { email: `j1-3a-${Date.now()}@rjs.local`, password: 'Password-3A-2026!', label: 'Client 3A', openingStock: 5000, requestKey: `rk-3a-${Date.now()}` },
    }),
  });
  assert.ok(regRes.status === 200 || regRes.status === 201);
  const cookie = regRes.headers.get('set-cookie').split(';')[0];
  const regBody = await regRes.json();
  const userId = regBody?.donnees?.userId ?? regBody?.userId;

  const envJ1 = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url, cookie },
    body: JSON.stringify({
      demande: 'CHUB.FINANCEMENT.ENVELOPPES.CREER',
      entree: { requestKey: `rk-env-j1-${Date.now()}`, targetType: 'coreProject', funderType: 'budget', funderId: 'bud_1', fundingSource: 'cycle', amount: 1500, allocationDate: '2026-12-01' },
    }),
  });
  assert.ok(envJ1.status === 200 || envJ1.status === 201);

  // Lire directement la table de résultats matérialisée F_res_envelopes via le serveur Financement (:3440) !
  const resMat = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url, cookie },
    body: JSON.stringify({ demande: 'CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE', entree: { reading: 'envelopes' } }),
  });
  assert.equal(resMat.status, 200);
  assert.equal(resMat.headers.get('x-rjs-moteur'), 'financement');
  const resMatBody = await resMat.json();
  assert.equal(resMatBody.donnees.materialized, true, 'F_res_envelopes doit être matérialisée automatiquement après écriture J1');
  assert.equal(resMatBody.donnees.rows.length, 1);
  assert.equal(resMatBody.donnees.rows[0].allocationCents, 150000);

  // 5. Maintenance à chaud : COUPER le serveur Financement + réinstaller `"Financement"` sans couper Jambe 1 ni Jambe 2 !
  const portFin = srvFin.port;
  await srvFin.close();
  srvFin = null;

  const hzPendant = await fetch(`${gw.url}/healthz`);
  assert.equal(hzPendant.status, 503);
  const hzPendantBody = await hzPendant.json();
  assert.equal(hzPendantBody.healthy, 3);
  assert.equal(hzPendantBody.jambe1.ok, true);
  assert.equal(hzPendantBody.jambe2.ok, true);
  assert.equal(hzPendantBody.moteursAutonomes.financement.ok, false);

  // Jambe 1 et Jambe 2 répondent toujours 200 OK pendant la coupure du serveur Financement !
  const j1Alive = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url, cookie },
    body: JSON.stringify({ demande: 'CHUB.SESSION.ETAT.LIRE', entree: {} }),
  });
  assert.equal(j1Alive.status, 200);
  const j2Alive = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url, cookie },
    body: JSON.stringify({ demande: 'CHUB.OPS.ETATS_OUTILS.VUE_360', entree: {} }),
  });
  assert.equal(j2Alive.status, 200);

  // Réinstallation idempotente à chaud du schéma `"Financement"` + redémarrage sur le même port
  const cReinst = await poolCheck.connect();
  try {
    const reinst = await installerFinancementAutonome(cReinst, { schema: schemaFin, force: true, hostSchema: base.schema });
    assert.equal(reinst.hermetique, true);
    assert.equal(reinst.anomalies, 0);
  } finally {
    cReinst.release();
  }
  srvFin = await demarrerServeurFinancement({ pgUrl: racine.href, schema: schemaFin, port: portFin, host: '127.0.0.1', authMode: 'required', secret: authSecretTest, silencieux: true });

  // Retour immédiat à 4/4 healthy et données préservées !
  const hzApres = await fetch(`${gw.url}/healthz`).then((r) => r.json());
  assert.equal(hzApres.status, 'ok');
  assert.equal(hzApres.healthy, 4);
  const envApres = await fetch(`${gw.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: gw.url, cookie },
    body: JSON.stringify({ demande: 'CHUB.FINANCEMENT.ENVELOPPES.LISTER', entree: {} }),
  });
  assert.equal(envApres.status, 200);
  const envApresBody = await envApres.json();
  assert.equal((envApresBody.donnees ?? []).length, 1, 'Les enveloppes survivent intégralement à la réinstallation à chaud de Financement');
  assert.ok(userId);
});
