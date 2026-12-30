// Tests unitaires de la brique V2 « 3_Supervision » (OUT-SUP-01, OUT-SUP-02, OUT-SUP-03) :
//   - Contrat additif EP_SUP_DEMANDES_V2 (2 demandes) ;
//   - ep_sup_routesSupervisionV2 (POST escalade + LOTS_APRES, GET slo/parc) ;
//   - ep_sup_creerServiceSupervisionV2 : escalade idempotente alerte -> incident + SLO parc multi-instances + 30 jours SVG ;
//   - Conformité du fichier de textes RJSF TM `exp-v2-supervision.json` (zéro collision standard, zéro préfixe interdit).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  EP_SUP_DEMANDES_V2,
  ep_sup_creerServiceSupervisionV2,
  ep_sup_routesSupervisionV2,
} from '../src/modules/exp/demandes-supervision-v2.mjs';
import { EP_EXP_STATUTS } from '../src/modules/exp/etats.mjs';

const RACINE = resolve(import.meta.dirname, '../..');

function creerHarnaisSupervisionV2({
  instances = [],
  alerts = [],
  incidents = [],
  probes = [],
  slos = new Map(),
  now = '2026-12-27T14:00:00.000Z',
} = {}) {
  let seq = 0;
  const collections = {
    ep_exp_instance: instances.map((x) => ({ ...x })),
    ep_sup_alert: alerts.map((x) => ({ ...x })),
    ep_inc_ticket: incidents.map((x) => ({ ...x })),
    ep_sup_probe: probes.map((x) => ({ ...x })),
  };
  const state = { collections, slos };
  const lastTx = { current: null };

  const om = {
    list(st, kind) {
      return [...(st.collections[kind] ?? [])];
    },
    get(st, kind, id) {
      return (st.collections[kind] ?? []).find((o) => o.id === id) ?? null;
    },
    owned(st, kind, id) {
      const found = this.get(st, kind, id);
      if (!found) throw Object.assign(new Error(`Introuvable: ${kind}#${id}`), { code: 'NOT_FOUND' });
      return found;
    },
    create(tx, kind, data) {
      seq += 1;
      const prefix = kind === 'ep_inc_ticket' ? 'eit' : 'obj';
      const obj = { id: `${prefix}_${seq}`, revision: 1, ...data };
      tx.draft.collections[kind].push(obj);
      return obj;
    },
    update(tx, cur, patch) {
      const list = tx.draft.collections.ep_sup_alert;
      const idx = list.findIndex((o) => o.id === cur.id);
      const updated = { ...cur, ...patch, revision: (cur.revision ?? 1) + 1 };
      if (idx >= 0) list[idx] = updated;
      return updated;
    },
    command(_name, ctx, _input, fn) {
      const tx = { draft: state, userId: ctx.userId, now, unchanged: false };
      lastTx.current = tx;
      return fn(tx);
    },
  };

  const stateOf = () => state;
  const lecture = (st, nom) => {
    assert.equal(nom, 'epSupSlo');
    return { toutes: () => st.slos };
  };
  const exige = (ctx) => {
    if (!ctx?.userId) throw Object.assign(new Error('CONTEXT_REQUIRED'), { code: 'CONTEXT_REQUIRED' });
    return ctx;
  };

  const service = ep_sup_creerServiceSupervisionV2({ om, stateOf, lecture, exige });
  return { service, state, lastTx };
}

test('EP_SUP_DEMANDES_V2 déclare exactement les 2 demandes additives attendues', () => {
  assert.equal(EP_SUP_DEMANDES_V2.length, 2);

  const escalader = EP_SUP_DEMANDES_V2.find(
    (d) => d.demande === 'CHUB.EXP.SUPERVISION.ALERTES.ESCALADER',
  );
  assert.deepEqual(escalader, {
    demande: 'CHUB.EXP.SUPERVISION.ALERTES.ESCALADER',
    domaine: 'exp-supervision',
    methode: 'POST',
    route: '/supervision/alertes/:id/escalader',
    idempotence: true,
    exigeUtilisateur: true,
  });

  const sloParc = EP_SUP_DEMANDES_V2.find(
    (d) => d.demande === 'CHUB.EXP.SUPERVISION.SLO.PARC',
  );
  assert.deepEqual(sloParc, {
    demande: 'CHUB.EXP.SUPERVISION.SLO.PARC',
    domaine: 'exp-supervision',
    methode: 'GET',
    route: '/supervision/slo/parc',
    exigeUtilisateur: true,
  });
});

test('ep_sup_routesSupervisionV2 branche les 2 tuples HTTP et transmet params, body, query et LOTS_APRES', () => {
  const appels = [];
  const fauxService = {
    escaladerAlerteEnIncident(ctx, id, body) {
      appels.push({ op: 'escalader', ctx, id, body });
      return { incidentId: 'eit_1' };
    },
    lireSloParc(ctx, query) {
      appels.push({ op: 'sloParc', ctx, query });
      return { instanceId: query.instanceId ?? null, items: [], jours30: [] };
    },
  };
  const LOTS_APRES = { lotsApres: ['epExpSynthese', 'epSupSlo'] };
  const routes = ep_sup_routesSupervisionV2(() => fauxService, LOTS_APRES);
  assert.equal(routes.length, 2);

  const [postMethod, postPath, postHandler, postOptions] = routes[0];
  assert.equal(postMethod, 'POST');
  assert.equal(postPath, '/api/exp/supervision/alertes/:id/escalader');
  assert.deepEqual(postOptions, LOTS_APRES);
  const resPost = postHandler({ ctx: { userId: 'u_1' }, params: { id: 'esa_7' }, body: { severity: 'P1' } });
  assert.deepEqual(resPost, { incidentId: 'eit_1' });

  const [getMethod, getPath, getHandler] = routes[1];
  assert.equal(getMethod, 'GET');
  assert.equal(getPath, '/api/exp/supervision/slo/parc');
  const resGet = getHandler({ ctx: { userId: 'u_1' }, query: new URLSearchParams('instanceId=eci_2') });
  assert.equal(resGet.instanceId, 'eci_2');
  assert.equal(appels.length, 2);
  assert.deepEqual(appels[0], { op: 'escalader', ctx: { userId: 'u_1' }, id: 'esa_7', body: { severity: 'P1' } });
  assert.deepEqual(appels[1], { op: 'sloParc', ctx: { userId: 'u_1' }, query: { instanceId: 'eci_2' } });
});

test('escaladerAlerteEnIncident crée un incident lié, acquitte l’alerte active et reste idempotent', () => {
  const ctx = { userId: 'u_ops' };
  const { service, state, lastTx } = creerHarnaisSupervisionV2({
    instances: [{ id: 'eci_1', code: 'MAC-LOCAL', label: 'Mac', environment: 'local', isLocal: true }],
    alerts: [
      {
        id: 'esa_1',
        instanceId: 'eci_1',
        ruleCode: 'ForecastLatenceHttpP95Elevee',
        axis: 'perf',
        severity: EP_EXP_STATUTS.severiteAlerte.critical,
        status: EP_EXP_STATUTS.alerte.active,
        runbookCode: 'I-09',
        summary: 'p95 = 1200 ms > 1000 ms',
        linkedTicketId: null,
        revision: 1,
      },
      {
        id: 'esa_2',
        instanceId: 'eci_1',
        ruleCode: 'ForecastMemoireRssElevee',
        axis: 'perf',
        severity: EP_EXP_STATUTS.severiteAlerte.warning,
        status: EP_EXP_STATUTS.alerte.acknowledged,
        runbookCode: null,
        summary: 'RSS = 820 Mo > 768 Mo',
        linkedTicketId: null,
        revision: 2,
      },
    ],
  });

  // Escalade alerte critique active -> incident P1 + passage de l'alerte en acknowledged
  const res1 = service.escaladerAlerteEnIncident(ctx, 'esa_1');
  assert.equal(lastTx.current.unchanged, false);
  assert.equal(res1.incidentId, res1.incident.id);
  assert.equal(res1.incident.code, 'INC-001');
  assert.equal(res1.incident.severity, 'P1');
  assert.equal(res1.incident.runbookCode, 'I-09');
  assert.equal(res1.incident.isDrill, false);
  assert.equal(res1.incident.status, EP_EXP_STATUTS.incident.ouvert);
  assert.equal(res1.incident.symptom, 'p95 = 1200 ms > 1000 ms');
  assert.deepEqual(res1.incident.completedSteps, []);
  assert.equal(res1.incident.postmortem, '');
  assert.equal(res1.alert.linkedTicketId, res1.incident.id);
  assert.equal(res1.alert.status, EP_EXP_STATUTS.alerte.acknowledged);

  // Second appel sur la même alerte -> idempotent, tx.unchanged = true, aucun doublon créé
  const res1Bis = service.escaladerAlerteEnIncident(ctx, 'esa_1');
  assert.equal(lastTx.current.unchanged, true);
  assert.equal(res1Bis.incidentId, res1.incidentId);
  assert.equal(state.collections.ep_inc_ticket.length, 1);

  // Escalade alerte warning déjà acquittée -> P2 par défaut + titre surchargé + runbookCode vide
  const res2 = service.escaladerAlerteEnIncident(ctx, 'esa_2', { title: 'Tension RSS staging' });
  assert.equal(lastTx.current.unchanged, false);
  assert.equal(res2.incident.code, 'INC-002');
  assert.equal(res2.incident.severity, 'P2');
  assert.equal(res2.incident.title, 'Tension RSS staging');
  assert.equal(res2.incident.runbookCode, '');
  assert.equal(res2.alert.status, EP_EXP_STATUTS.alerte.acknowledged);
  assert.equal(res2.alert.linkedTicketId, res2.incident.id);

  // Contexte absent refusé
  assert.throws(() => service.escaladerAlerteEnIncident(null, 'esa_1'), /CONTEXT_REQUIRED/);
});

test('lireSloParc agrège les SLO SQL multi-instances, la politique Error Budget et les 30 jours civils', () => {
  const avantToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = '2026-12-27';
  try {
    const ctx = { userId: 'u_ops' };
    const slos = new Map([
      [
        'eci_local',
        {
          disponibilite30jPct: 100,
          objectifDispoPct: 99.9,
          budgetConsommePct: 10,
          budgetRestantMin: 38.9,
          etatSlo: 'ok',
          sondes30jTotal: 15,
        },
      ],
      [
        'eci_stg',
        {
          disponibilite30jPct: 99.92,
          objectifDispoPct: 99.9,
          budgetConsommePct: 80,
          budgetRestantMin: 8.6,
          etatSlo: 'warning',
          sondes30jTotal: 25,
        },
      ],
      [
        'eci_prod',
        {
          disponibilite30jPct: 98.5,
          objectifDispoPct: 99.9,
          budgetConsommePct: 120,
          budgetRestantMin: 0,
          etatSlo: 'critical',
          sondes30jTotal: 30,
        },
      ],
    ]);

    const { service } = creerHarnaisSupervisionV2({
      instances: [
        { id: 'eci_stg', code: 'VPS-STG', label: 'Staging', environment: 'staging', isLocal: false },
        { id: 'eci_local', code: 'MAC-LOCAL', label: 'Mac local', environment: 'local', isLocal: true },
        { id: 'eci_prod', code: 'PRD-01', label: 'Production', environment: 'prod', isLocal: false },
      ],
      slos,
      probes: [
        // Jour nominal : toutes OK (2026-12-27)
        { id: 'p1', instanceId: 'eci_local', probedAt: '2026-12-27T09:00:00Z', ok: true },
        { id: 'p2', instanceId: 'eci_local', probedAt: '2026-12-27T10:00:00Z', ok: true },
        // Jour dégradé : OK + KO (2026-12-26)
        { id: 'p3', instanceId: 'eci_local', probedAt: '2026-12-26T09:00:00Z', ok: true },
        { id: 'p4', instanceId: 'eci_local', probedAt: '2026-12-26T09:05:00Z', ok: false },
        // Jour indisponible : toutes KO (2026-12-25)
        { id: 'p5', instanceId: 'eci_local', probedAt: '2026-12-25T09:00:00Z', ok: false },
        { id: 'p6', instanceId: 'eci_local', probedAt: '2026-12-25T09:05:00Z', ok: false },
        // Sonde d'une autre instance ignorée pour eci_local
        { id: 'p7', instanceId: 'eci_prod', probedAt: '2026-12-24T09:00:00Z', ok: false },
      ],
    });

    const parc = service.lireSloParc(ctx);
    assert.equal(parc.instanceId, 'eci_local');
    assert.deepEqual(
      parc.items.map((i) => [i.code, i.politiqueBudget]),
      [
        ['MAC-LOCAL', 'normal'],
        ['PRD-01', 'gel_recommande'],
        ['VPS-STG', 'vigilance'],
      ],
    );

    assert.equal(parc.jours30.length, 30);
    assert.equal(parc.jours30[0].date, '2026-11-28');
    assert.equal(parc.jours30[29].date, '2026-12-27');

    const parDate = new Map(parc.jours30.map((j) => [j.date, j]));
    assert.equal(parDate.get('2026-12-27').status, 'ok');
    assert.equal(parDate.get('2026-12-26').status, 'degraded');
    assert.equal(parDate.get('2026-12-25').status, 'down');
    assert.equal(parDate.get('2026-12-24').status, 'empty');

    // Ciblage explicite sur une autre instance
    const parcProd = service.lireSloParc(ctx, { instanceId: 'eci_prod' });
    assert.equal(parcProd.instanceId, 'eci_prod');
    const prodParDate = new Map(parcProd.jours30.map((j) => [j.date, j]));
    assert.equal(prodParDate.get('2026-12-24').status, 'down');
    assert.equal(prodParDate.get('2026-12-27').status, 'empty');
  } finally {
    if (avantToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = avantToday;
  }
});

test('exploitation/textes-du-site.json embarque les textes V2 Supervision sans doublon avec le standard', () => {
  const fork = JSON.parse(
    readFileSync(resolve(RACINE, 'api/src/produit/textes/contenus/exploitation/textes-du-site.json'), 'utf8'),
  );
  const nouveaux = fork.textes.filter((t) => t.cle.startsWith('libelle.exp.v2.sup.'));
  const standardRaw = JSON.parse(
    readFileSync(resolve(RACINE, 'api/src/produit/textes/contenus/standard/textes-du-site.json'), 'utf8'),
  );
  const standard = Array.isArray(standardRaw) ? standardRaw : standardRaw.textes;
  const textesStandard = new Set(standard.map((t) => t.texte));
  const clesVues = new Set();

  assert.ok(Array.isArray(nouveaux) && nouveaux.length >= 25);
  for (const item of nouveaux) {
    assert.match(item.cle, /^libelle\.exp\.v2\.sup\./);
    assert.equal(item.famille, 'Textes des écrans : Suite Exploitation');
    assert.ok(typeof item.texte === 'string' && item.texte.trim().length > 0);
    assert.equal(clesVues.has(item.cle), false, `Clé dupliquée : ${item.cle}`);
    clesVues.add(item.cle);
    assert.equal(textesStandard.has(item.texte), false, `Texte identique au standard : ${item.texte}`);
    assert.equal(/[Ff]_/.test(item.cle) || /[Ff]_/.test(item.texte), false, `Préfixe interdit dans ${item.cle}`);
  }
});
