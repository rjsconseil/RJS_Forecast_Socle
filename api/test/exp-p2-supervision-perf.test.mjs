// Preuve PG 17 bout-en-bout de la Suite Exploitation Lot C (`exp`, EXP-P2 — Supervision, Disponibilité SLO & Performances).
// Vérifie sur une vraie base PostgreSQL 17 isolée :
//   1. Isolation physique : 0 table EP_* dans le schéma principal ; 24 tables dans "Operations" (dont les 8 EP_SUP_* / EP_PRF_*), 0 anomalie.
//   2. Initialisation idempotente P2 : 29 métriques (23+ natives + PG 17 + MCO), cible SLO (99,90 %) et 5 baselines officielles.
//   3. Supervision live + évaluation SQL `PROC_EP_SUP_evaluer_alertes` : capture nominale (0 alerte), dépassement de seuils
//      (déclenchement d'alertes avec runbook I-06/I-09), modification seuils, acquittement/résolution verrouillés par M_transitions (23514),
//      auto-résolution au retour nominal et export config Prometheus / Alertmanager / Grafana sans secret.
//   4. 5 sondes synthétiques (réelles contre un serveur HTTP local + mode contrôlé) et calcul SQL exact `PROC_EP_SUP_slo`
//      sur fenêtres 1 j / 7 j / 30 j / 90 j + budget d'erreur en minutes (`43.2 min` à 99,90 %, `216 min` à 99,50 %).
//   5. Performances : comparaison SQL `PROC_EP_PRF_comparer_baselines` (`ok` vs `regression` + `ecartPct`), santé PG 17 live + historique,
//      recherche `x-request-id` (`rjs:<reqId>`) et simulateur capacitaire SQL pur `"FUNC_EP_PRF_dimensionner"` sur T1, T2, T3 et T4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { SOCLE_MODULES, MOTEURS_SECONDAIRES_MODULES } from '../src/modules/index.mjs';
import { filtrerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe, verifierMoteurExploitation } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

function demarrerServeurSondesTemoin() {
  let nonceSeq = 0;
  const srv = createServer((req, res) => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', healthy: 1, upstreams: 1 }));
      return;
    }
    if (req.url === '/api/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', engine: 'sgbd', auth: 'local' }));
      return;
    }
    if (req.url === '/api/chub/demande' && req.method === 'POST') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ protocole: '1.0.0', demande: 'CHUB.SESSION.ETAT.LIRE', donnees: {} }));
      return;
    }
    if (req.url === '/api/mon-projet-de-vie/summary') {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'NOT_FOUND', horsChub: true } }));
      return;
    }
    if (req.url === '/') {
      nonceSeq += 1;
      res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': `default-src 'self'; script-src 'self' 'nonce-testnonce${nonceSeq}'; style-src-elem 'self' 'nonce-testnonce${nonceSeq}'; frame-ancestors 'none'`,
        'x-frame-options': 'DENY',
        'x-content-type-options': 'nosniff',
      });
      res.end('<!doctype html><html><body>ok</body></html>');
      return;
    }
    res.writeHead(404).end();
  });
  return new Promise((resolve) => {
    srv.listen(0, '127.0.0.1', () => {
      resolve({
        url: `http://127.0.0.1:${srv.address().port}`,
        close: () => new Promise((r) => {
          srv.closeIdleConnections?.();
          srv.closeAllConnections?.();
          srv.close(r);
        }),
      });
    });
  });
}

test('Suite Exploitation (EXP-P2) : Supervision 23+ métriques, Alertes SQL, 5 Sondes + SLO/Error Budget, Baselines PG 17 & Capacité T1–T4', async () => {
  const base = await ouvrirBaseEssai();
  const { program: schemaProgram, operations: schemaOperations } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');

  const avantToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = '2026-12-27';

  const socle = await createSocle({ modules: SOCLE_MODULES, pgUrl: base.url, schema: base.schema });
  const expSocle = await createSocle({
    modules: filtrerModulesJambe2(MOTEURS_SECONDAIRES_MODULES.exploitation),
    pgUrl: racine.href,
    schema: schemaProgram,
  });
  const handler = createHttpHandler(socle, { authMode: 'local', chubRateLimit: 0, moteurs: { exploitation: expSocle } });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const client = createChubClient({ base: baseUrl, catalogue: CHUB_CATALOGUE });
  const temoin = await demarrerServeurSondesTemoin();

  try {
    // 1. Isolation physique : 0 table EP_* dans schéma principal ; 24 tables dans Operations dont les 8 EP_SUP_* / EP_PRF_*.
    const c = new pg.Client({ connectionString: racine.href });
    await c.connect();
    try {
      const { rows: fuites } = await c.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename LIKE 'EP_%'`,
        [base.schema],
      );
      assert.equal(fuites.length, 0);

      const { rows: p2Tables } = await c.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename ~ '^EP_(SUP|PRF)_' ORDER BY tablename`,
        [schemaOperations],
      );
      assert.deepEqual(p2Tables.map((r) => r.tablename), [
        'EP_PRF_baselines',
        'EP_PRF_benchmarks',
        'EP_PRF_sql_health',
        'EP_SUP_alerts',
        'EP_SUP_checks',
        'EP_SUP_metric_catalog',
        'EP_SUP_probes',
        'EP_SUP_slo_targets',
        'EP_SUP_snapshots',
      ]);

      const verif = await verifierMoteurExploitation(c, base.schema);
      assert.equal(verif.installe, true);
      assert.ok(verif.tablesOperations >= 28, `Attendu au moins 28 tables dans Operations (${verif.tablesOperations})`);
      assert.equal(verif.anomalies, 0);
    } finally {
      await c.end();
    }

    // 2. Créer un profil sur le Moteur #1 et initialiser la Suite Exploitation (P1 + P2).
    let seq = 0;
    const rk = () => `exp-p2-test-${++seq}`;
    const uRes = await client.demande('CHUB.PROFILS.CREER', {
      entree: { label: 'SRE P2', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: rk() },
    });
    assert.equal(uRes.status, 201);
    const userId = uRes.body.user?.id ?? uRes.body.userId ?? uRes.body.id;

    const chub = async (demande, entree = {}, options = {}) => {
      const needsKey = options.idempotence
        || demande === 'CHUB.EXP.INITIALISER'
        || /\.(CAPTURER|EXECUTER|IMPORTER)$/.test(demande);
      const payload = needsKey ? { requestKey: options.idempotence ?? rk(), ...entree } : entree;
      const r = await client.demande(demande, { entree: payload, userId });
      return { status: r.status, body: r.body };
    };

    const init = await chub('CHUB.EXP.INITIALISER', {}, { idempotence: 'p2-init-1' });
    assert.equal(init.status, 201);
    assert.equal(init.body.dejaInitialise, false);
    assert.ok(init.body.counts.metrics >= 23, `Attendu >= 23 métriques seedées (${init.body.counts.metrics})`);
    assert.equal(init.body.counts.baselines, 5);
    const localId = init.body.instanceId;

    // 3. Catalogue des 23+ métriques + modification de seuil.
    const catRes = await chub('CHUB.EXP.SUPERVISION.CATALOGUE.LIRE', { instanceId: localId });
    assert.equal(catRes.status, 200);
    assert.ok(catRes.body.items.length >= 23);
    const p95Def = catRes.body.items.find((m) => m.metricName === 'rjs_http_request_duration_ms_p95');
    assert.ok(p95Def);
    assert.equal(p95Def.runbookCode, 'I-09');

    const modSeuil = await chub('CHUB.EXP.SUPERVISION.SEUILS.MODIFIER', {
      id: p95Def.id,
      expectedRevision: p95Def.revision,
      warnThreshold: 200,
      critThreshold: 900,
    });
    assert.equal(modSeuil.status, 200);
    assert.equal(modSeuil.body.metricDef.warnThreshold, 200);
    assert.equal(modSeuil.body.metricDef.critThreshold, 900);

    // 4. Capture nominale -> 0 alerte déclenchée + snapshot enregistré + santé SQL historisée.
    const capOk = await chub('CHUB.EXP.SUPERVISION.CAPTURER', {
      instanceId: localId,
      capturedAt: '2026-12-27T08:00:00.000Z',
      p50Ms: 12,
      p95Ms: 45,
      p99Ms: 90,
      http5xxTotal: 0,
      chub429: 0,
      horsChub404: 0,
      rssMb: 180,
      lruLoaded: 4,
      lruMax: 64,
      lruEvictions: 0,
      pgPoolTotal: 4,
      pgPoolWaiting: 0,
      pgListenOk: true,
      sqlDeadTuples: 10,
      rawMetrics: {
        rjs_pg_cache_hit_pct: 99.8,
        rjs_mco_nuit_age_heures: 2,
        rjs_mco_anomalies_total: 0,
        rjs_mco_base_a_jour: 1,
        reqTrace: 'rjs:req-p2-trace-42',
      },
    });
    assert.equal(capOk.status, 201);
    assert.equal(capOk.body.alertesDeclenchees.length, 0);

    // 5. Capture en dépassement de seuil -> alertes déclenchées automatiquement par SQL PROC_EP_SUP_evaluer_alertes !
    const capFail = await chub('CHUB.EXP.SUPERVISION.CAPTURER', {
      instanceId: localId,
      capturedAt: '2026-12-27T08:05:00.000Z',
      p50Ms: 95,
      p95Ms: 1150,
      p99Ms: 1800,
      http5xxTotal: 0,
      chub429: 0,
      horsChub404: 0,
      rssMb: 190,
      lruLoaded: 5,
      lruMax: 64,
      lruEvictions: 0,
      pgPoolTotal: 10,
      pgPoolWaiting: 3,
      pgListenOk: false,
      sqlDeadTuples: 10,
      rawMetrics: { rjs_pg_cache_hit_pct: 99.8 },
    });
    assert.equal(capFail.status, 201);
    const declenchees = capFail.body.alertesDeclenchees;
    const regles = declenchees.map((a) => a.ruleCode);
    assert.ok(regles.includes('ForecastLatenceHttpP95Elevee'), `Alerte p95 attendue, reçu ${regles.join(', ')}`);
    assert.ok(regles.includes('ForecastPgPoolSature'), `Alerte pool waiting attendue, reçu ${regles.join(', ')}`);
    assert.ok(regles.includes('ForecastPgListenDeconnecte'), `Alerte LISTEN attendue, reçu ${regles.join(', ')}`);

    const alerteP95 = declenchees.find((a) => a.ruleCode === 'ForecastLatenceHttpP95Elevee');
    assert.equal(alerteP95.severity, 'critical');
    assert.equal(alerteP95.threshold, 900);
    assert.equal(alerteP95.runbookCode, 'I-09');

    // Acquittement d'une alerte (`active` -> `acknowledged`) + résolution (`acknowledged` -> `resolved`) + verrou 23514 (`resolved` -> `active` interdit !).
    const acq = await chub('CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER', {
      id: alerteP95.id,
      expectedRevision: alerteP95.revision,
      status: 'acknowledged',
    });
    assert.equal(acq.status, 200);
    assert.equal(acq.body.alert.status, 'acknowledged');

    const resAl = await chub('CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER', {
      id: alerteP95.id,
      expectedRevision: acq.body.alert.revision,
      status: 'resolved',
    });
    assert.equal(resAl.status, 200);
    assert.equal(resAl.body.alert.status, 'resolved');
    assert.ok(resAl.body.alert.resolvedAt);

    const illegalReopen = await chub('CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER', {
      id: alerteP95.id,
      expectedRevision: resAl.body.alert.revision,
      status: 'active',
    });
    assert.ok(illegalReopen.status >= 400, 'La transition resolved -> active doit être bloquée en SQL par M_transitions');

    // Retour à la normale -> auto-résolution des alertes encore actives (pgPoolWaiting + pgListenOk) !
    const capRecover = await chub('CHUB.EXP.SUPERVISION.CAPTURER', {
      instanceId: localId,
      capturedAt: '2026-12-27T08:10:00.000Z',
      p50Ms: 10,
      p95Ms: 40,
      p99Ms: 85,
      pgPoolTotal: 4,
      pgPoolWaiting: 0,
      pgListenOk: true,
      rssMb: 185,
      rawMetrics: { rjs_pg_cache_hit_pct: 99.9 },
    });
    assert.equal(capRecover.status, 201);
    assert.ok(capRecover.body.alertesResolues.length >= 2, 'Les alertes actives revenues à la normale doivent être auto-résolues');

    const snaps = await chub('CHUB.EXP.SUPERVISION.SNAPSHOTS.LISTER', { instanceId: localId });
    assert.equal(snaps.status, 200);
    assert.equal(snaps.body.items.length, 3);

    // Export config Prometheus / Alertmanager / Grafana adapté à l'instance et aux seuils modifiés (p95 = 200), 0 secret.
    const cfgExp = await chub('CHUB.EXP.SUPERVISION.CONFIG_EXPORTER', { instanceId: localId });
    assert.equal(cfgExp.status, 200);
    assert.equal(cfgExp.body.schema, 'rjs-forecast-monitoring-config/1.0');
    assert.match(cfgExp.body.prometheusYml, /MAC-LOCAL/);
    assert.match(cfgExp.body.prometheusYml, /bearer_token_file/);
    assert.match(cfgExp.body.alertsForecastYml, /\) > 200/);
    assert.ok(JSON.parse(cfgExp.body.grafanaDashboardJson).panels.length >= 1);

    // 6. Sondes synthétiques (5 réelles sur serveur témoin local + lot contrôlé avec échec) & calcul SQL exact SLO / Error Budget.
    const sondesReelles = await chub('CHUB.EXP.SUPERVISION.SONDES.EXECUTER', {
      instanceId: localId,
      baseUrl: temoin.url,
      probedAt: '2026-12-27T09:00:00.000Z',
    });
    assert.equal(sondesReelles.status, 201);
    assert.equal(sondesReelles.body.ok, true);
    assert.equal(sondesReelles.body.reussies, 5);
    assert.equal(sondesReelles.body.total, 5);

    const sloParfait = await chub('CHUB.EXP.SUPERVISION.SLO.LIRE', { instanceId: localId });
    assert.equal(sloParfait.status, 200);
    assert.equal(sloParfait.body.slo.objectifDispoPct, 99.9);
    assert.equal(sloParfait.body.slo.disponibilite1jPct, 100);
    assert.equal(sloParfait.body.slo.disponibilite30jPct, 100);
    assert.equal(sloParfait.body.slo.budgetTotalMin, 43.2);
    assert.equal(sloParfait.body.slo.budgetConsommeMin, 0);
    assert.equal(sloParfait.body.slo.budgetRestantMin, 43.2);
    // 2 snapshots conformes sur 3 (45 ms, 40 ms <= 250 ms ; 1150 ms > 250 ms) => 67 % => critical sur latence !
    assert.equal(sloParfait.body.slo.snapshots30jTotal, 3);
    assert.equal(sloParfait.body.slo.snapshotsP95Conformes, 2);
    assert.equal(sloParfait.body.slo.tauxConformiteLatencePct, 67);

    // Injecter un 2e lot de 5 sondes il y a 10 jours avec 1 échec (donc sur 1j = 5/5 = 100 %, sur 30j = 9/10 = 90 %) !
    const sondesEchec = await chub('CHUB.EXP.SUPERVISION.SONDES.EXECUTER', {
      instanceId: localId,
      mode: 'simule',
      probedAt: '2026-12-17T09:00:00.000Z',
      resultats: [
        { probeType: 'healthz', ok: true, httpStatus: 200, latencyMs: 4 },
        { probeType: 'api_health', ok: false, httpStatus: 503, latencyMs: 120, message: 'PG KO' },
        { probeType: 'chub_session_etat', ok: true, httpStatus: 200, latencyMs: 8 },
        { probeType: 'etancheite_hors_chub_404', ok: true, httpStatus: 404, latencyMs: 3 },
        { probeType: 'csp_nonce_headers', ok: true, httpStatus: 200, latencyMs: 6 },
      ],
    });
    assert.equal(sondesEchec.status, 201);
    assert.equal(sondesEchec.body.reussies, 4);

    const sloDegrade = await chub('CHUB.EXP.SUPERVISION.SLO.LIRE', { instanceId: localId });
    assert.equal(sloDegrade.body.slo.sondes1jTotal, 5);
    assert.equal(sloDegrade.body.slo.disponibilite1jPct, 100);
    assert.equal(sloDegrade.body.slo.sondes7jTotal, 5);
    assert.equal(sloDegrade.body.slo.disponibilite7jPct, 100);
    assert.equal(sloDegrade.body.slo.sondes30jTotal, 10);
    assert.equal(sloDegrade.body.slo.sondes30jOk, 9);
    assert.equal(sloDegrade.body.slo.disponibilite30jPct, 90);
    assert.equal(sloDegrade.body.slo.budgetConsommeMin, 4320);
    assert.equal(sloDegrade.body.slo.budgetRestantMin, 0);
    assert.equal(sloDegrade.body.slo.etatSlo, 'critical');

    // Modifier la cible SLO à 99,50 % (9950) -> budgetTotalMin = 216 min en SQL !
    const modSlo = await chub('CHUB.EXP.SUPERVISION.SLO.MODIFIER', {
      instanceId: localId,
      availabilityPctX100: 9950,
      readP95Ms: 120,
      writeP95Ms: 300,
      maxNightAgeH: 24,
    });
    assert.equal(modSlo.status, 200);
    const sloApresMod = await chub('CHUB.EXP.SUPERVISION.SLO.LIRE', { instanceId: localId });
    assert.equal(sloApresMod.body.slo.objectifDispoPct, 99.5);
    assert.equal(sloApresMod.body.slo.budgetTotalMin, 216);

    const sondesListe = await chub('CHUB.EXP.SUPERVISION.SONDES.LISTER', { instanceId: localId });
    assert.equal(sondesListe.status, 200);
    assert.equal(sondesListe.body.dernierLot.length, 5);

    // 7. Baselines officielles & comparaison SQL (`ok` vs `regression`).
    const blList = await chub('CHUB.EXP.PERF.BASELINES.LISTER');
    assert.equal(blList.status, 200);
    assert.equal(blList.body.items.length, 5);
    const bl10k = blList.body.items.find((b) => b.benchKind === 'volumetrie_10k');
    assert.equal(bl10k.referenceVal, 903);

    const blMod = await chub('CHUB.EXP.PERF.BASELINES.MODIFIER', {
      id: bl10k.id,
      expectedRevision: bl10k.revision,
      regressionPctLimit: 20,
    });
    assert.equal(blMod.status, 200);
    assert.equal(blMod.body.baseline.regressionPctLimit, 20);

    // Banc conforme (+4,98 % <= 20 %) -> verdict 'ok'
    const bancOk = await chub('CHUB.EXP.PERF.BANCS.IMPORTER', {
      instanceId: localId,
      benchKind: 'volumetrie_10k',
      commitSha: '33396c0d',
      measuredVal: 948,
      notes: 'Campagne 10k dans la tolérance',
    });
    assert.equal(bancOk.status, 201);
    assert.equal(bancOk.body.benchmark.status, 'ok');
    assert.equal(bancOk.body.comparaison.verdict, 'ok');
    assert.equal(bancOk.body.comparaison.ecartPct, 4.98);

    // Banc en régression (+40,02 % > 25 %) -> verdict 'regression'
    const bancReg = await chub('CHUB.EXP.PERF.BANCS.IMPORTER', {
      instanceId: localId,
      benchKind: 'volumetrie_50k',
      commitSha: 'deadbeef',
      measuredVal: 2512,
      notes: 'Simulation régression 50k',
    });
    assert.equal(bancReg.status, 201);
    assert.equal(bancReg.body.benchmark.status, 'regression');
    assert.equal(bancReg.body.comparaison.verdict, 'regression');
    assert.equal(bancReg.body.comparaison.ecartPct, 40.02);

    const bancsList = await chub('CHUB.EXP.PERF.BANCS.LISTER', { instanceId: localId });
    assert.equal(bancsList.status, 200);
    assert.equal(bancsList.body.items.length, 2);

    // 8. Santé SQL PostgreSQL 17 + Recherche `x-request-id`.
    const sqlSante = await chub('CHUB.EXP.PERF.SQL_SANTE.LIRE', { instanceId: localId });
    assert.equal(sqlSante.status, 200);
    assert.ok(sqlSante.body.live);
    assert.ok(sqlSante.body.live.maxConns >= 10);
    assert.ok(sqlSante.body.live.cacheHitPctX100 >= 0 && sqlSante.body.live.cacheHitPctX100 <= 10000);
    assert.ok(Array.isArray(sqlSante.body.live.topBloat));
    assert.ok(sqlSante.body.historique.length >= 1, 'EP_PRF_sql_health doit conserver les relevés historisés');

    const reqSearch = await chub('CHUB.EXP.PERF.REQID.RECHERCHER', {
      instanceId: localId,
      reqId: 'req-p2-trace-42',
    });
    assert.equal(reqSearch.status, 200);
    assert.equal(reqSearch.body.applicationNamePattern, 'rjs:req-p2-trace-42');
    assert.ok(Array.isArray(reqSearch.body.activitesPg));
    assert.equal(reqSearch.body.snapshotsCorrespondants.length, 1);

    // 9. Simulateur capacitaire SQL pur `"FUNC_EP_PRF_dimensionner"($1, $2, $3)` sur les 4 profils T1..T4 !
    const simT1 = await chub('CHUB.EXP.PERF.SIMULER_CAPACITE', { users: 3, opsTotal: 20000 });
    assert.equal(simT1.status, 200);
    assert.equal(simT1.body.recommandation.profil, 'T1');
    assert.equal(simT1.body.recommandation.instancesApi, 1);
    assert.equal(simT1.body.recommandation.soclePgPool, 10);
    assert.equal(simT1.body.recommandation.soclePartitionCache, 32);
    assert.equal(simT1.body.recommandation.sharedBuffersMb, 256);
    assert.equal(simT1.body.recommandation.workMemMb, 16);
    assert.equal(simT1.body.recommandation.ramTotaleGo, 1);
    assert.equal(simT1.body.recommandation.pgBouncerRequis, false);

    const simT2 = await chub('CHUB.EXP.PERF.SIMULER_CAPACITE', { users: 20, opsTotal: 150000 });
    assert.equal(simT2.status, 200);
    assert.equal(simT2.body.recommandation.profil, 'T2');
    assert.equal(simT2.body.recommandation.instancesApi, 2);
    assert.equal(simT2.body.recommandation.soclePartitionCache, 64);
    assert.equal(simT2.body.recommandation.sharedBuffersMb, 1024);
    assert.equal(simT2.body.recommandation.ramTotaleGo, 4);
    assert.equal(simT2.body.recommandation.pgBouncerRequis, false);

    const simT3 = await chub('CHUB.EXP.PERF.SIMULER_CAPACITE', { users: 100, opsTotal: 750000 });
    assert.equal(simT3.status, 200);
    assert.equal(simT3.body.recommandation.profil, 'T3');
    assert.equal(simT3.body.recommandation.instancesApi, 3);
    assert.equal(simT3.body.recommandation.soclePartitionCache, 96);
    assert.equal(simT3.body.recommandation.sharedBuffersMb, 4096);
    assert.equal(simT3.body.recommandation.workMemMb, 32);
    assert.equal(simT3.body.recommandation.ramTotaleGo, 16);
    assert.equal(simT3.body.recommandation.pgBouncerRequis, false);

    const simT4 = await chub('CHUB.EXP.PERF.SIMULER_CAPACITE', { users: 600, opsTotal: 5500000, replicas: 8 });
    assert.equal(simT4.status, 200);
    assert.equal(simT4.body.recommandation.profil, 'T4');
    assert.equal(simT4.body.recommandation.instancesApi, 8);
    assert.equal(simT4.body.recommandation.soclePgPool, 8);
    assert.equal(simT4.body.recommandation.soclePartitionCache, 128);
    assert.equal(simT4.body.recommandation.sharedBuffersMb, 8192);
    assert.equal(simT4.body.recommandation.workMemMb, 64);
    assert.ok(simT4.body.recommandation.ramTotaleGo >= 32);
    assert.equal(simT4.body.recommandation.pgBouncerRequis, true);

    // 10. Intégrité finale multi-schémas = 0 anomalie !
    const c2 = new pg.Client({ connectionString: racine.href });
    await c2.connect();
    try {
      const verifFin = await verifierMoteurExploitation(c2, base.schema);
      assert.equal(verifFin.anomalies, 0);
      assert.equal(verifFin.garantiesNonValidees, 0);
      assert.equal(verifFin.liensCasses, 0);
    } finally {
      await c2.end();
    }
  } finally {
    if (avantToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = avantToday;
    await temoin.close();
    await handler.close();
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await expSocle.close();
    await socle.close();
    await base.supprimer();
  }
});
