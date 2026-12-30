// Lot 3 · Évolution A — Actifs patrimoniaux, 3 modes de financement (patrimoine seul, budget seul, mixte),
// séparation Liquidités / Valeur des actifs, appréciation / dépréciation signée par type (réglable dans /admin/Patrimoine),
// réévaluation manuelle, cession, bilan d'investissement, projection duale M10b et mode projet d'investissement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { cle as cleMoteur, ouvrirMoteur } from './f-moteur-outils.mjs';

let seq = 0;
const rk = (p) => `lot3-${p}-${++seq}`;

async function demarrerSite(t, { today = '2026-12-15' } = {}) {
  const prevToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = today;
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const chub = createChubClient({ base: `http://127.0.0.1:${server.address().port}`, catalogue: CHUB_CATALOGUE });
  const demander = async (code, entree = {}, { userId, ...contexte } = {}) => {
    const r = await chub.demande(code, { entree, contexte, ...(userId ? { userId } : {}) });
    if (r.status >= 400) throw Object.assign(new Error(r.body?.error?.message ?? r.body?.erreur?.message ?? r.body?.message ?? `HTTP ${r.status}`), { status: r.status, body: r.body });
    return r.donnees;
  };
  const reglerApp = async (moduleId, appId, key, value) => {
    const page = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId });
    const param = page.applications.find((a) => a.appId === appId).parametres.find((p) => p.key === key);
    return demander('CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR', { moduleId, appId, key, value }, { expectedRevision: param.revision });
  };
  const reglerParam = async (key, value) => {
    const page = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'patrimoine' });
    const param = page.parametres.find((p) => p.key === key);
    return demander('CHUB.ADMIN.PARAMETRE.MODIFIER', { key, value }, { expectedRevision: param.revision });
  };
  const c = new pg.Client({ connectionString: essai.url });
  await c.connect();
  t.after(async () => {
    await c.end();
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
    if (prevToday === undefined) delete process.env.SOCLE_TODAY; else process.env.SOCLE_TODAY = prevToday;
  });
  return { essai, socle, chub, demander, reglerApp, reglerParam, c };
}

test('Évolution A · Neutralité stricte par défaut (actifsActifs = false, modeInvestissementActif = false)', async (t) => {
  const { demander } = await demarrerSite(t, { today: '2026-12-15' });
  const u = await demander('CHUB.PROFILS.CREER', {
    label: 'Camille Neutre', userType: 'individuel', openingStock: 50000, openingDate: '2026-10-01', anchorDay: 1, cycleStartDate: '2026-10-01',
  }, { requestKey: rk('usr') });
  const userId = u.userId;

  // 1. Création d'actif refusée par défaut.
  await assert.rejects(
    demander('CHUB.PATRIMOINE.ACTIFS.CREER', {
      label: 'Studio', assetType: 'immobilier', acquisitionDate: '2026-11-01', acquisitionValue: 20000,
    }, { userId, requestKey: rk('a') }),
    (err) => err.status === 422 && (err.body?.error?.code ?? err.body?.erreur?.code) === 'FORBIDDEN_BY_RULE'
      && (err.body?.error?.details?.parameter ?? err.body?.erreur?.details?.parameter) === 'patrimoine.actifsActifs',
  );

  // 2. Création de projet avec projectKind='investment' refusée par défaut.
  await assert.rejects(
    demander('CHUB.PROJETS.CREER', {
      title: 'Achat appartement', fundingSource: 'patrimoine', projectKind: 'investment',
    }, { userId, requestKey: rk('p') }),
    (err) => err.status === 422 && (err.body?.error?.code ?? err.body?.erreur?.code) === 'FORBIDDEN_BY_RULE'
      && (err.body?.error?.details?.parameter ?? err.body?.erreur?.details?.parameter) === 'financement.modeInvestissementActif',
  );

  // 3. Pilotage, détail et projection restent identiques au comportement existant.
  const life = await demander('CHUB.PILOTAGE.GESTION_VIE.LIRE', {}, { userId });
  assert.equal(life.patrimoine.detailActifs, undefined, 'detailActifs absent quand patrimoine.actifsActifs = false');

  const detail = await demander('CHUB.PATRIMOINE.DETAIL.LIRE', {}, { userId });
  assert.deepEqual([detail.actifsActifs, detail.liquiditesCents, detail.actifsValeurActuelleCents, detail.patrimoineTotalCents], [false, 5000000, 0, 5000000]);

  const proj = await demander('CHUB.PROJECTION.CALCULER', { horizon: 3, rate: 2 }, { userId });
  assert.equal(proj.keyFigures.assetsAtHorizonCents, undefined, 'projection sans série actifs');
});

test('Évolution A · Les 3 modes de financement (patrimoine seul, budget seul, mixte), bilan, valorisation signée, réévaluation, cession et projection duale', async (t) => {
  const { socle, demander, reglerApp, reglerParam, c } = await demarrerSite(t, { today: '2026-11-15' });
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests Lot 3' });

  const u = await demander('CHUB.PROFILS.CREER', {
    label: 'Roosevelt Actifs', userType: 'individuel', openingStock: 50000, openingDate: '2026-11-01', anchorDay: 1, cycleStartDate: '2026-11-01',
  }, { requestKey: rk('usr') });
  const userId = u.userId;
  const ctx = (extra = {}) => ({ userId, requestKey: rk('c'), ...extra });

  // Saisie d'un salaire de 5 000 € en novembre 2026.
  await demander('CHUB.ENTREE.CREER', {
    direction: 'income', amount: 5000, label: 'Salaire nov', costCenterRef: 'std:salaires',
    date: '2026-11-05', realizedDate: '2026-11-05', realizedAmount: 5000, status: 'realized',
  }, ctx());

  // Activer patrimoine.actifsActifs et financement.modeInvestissementActif sur BPM uniquement.
  await reglerApp('patrimoine', 'mon-projet-de-vie', 'patrimoine.actifsActifs', true);
  await reglerApp('financement', 'mon-projet-de-vie', 'financement.modeInvestissementActif', true);
  const pagePat = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'patrimoine' });
  assert.equal(pagePat.applications.find((a) => a.appId === 'famille').parametres.find((p) => p.key === 'patrimoine.actifsActifs').value, false, 'Famille reste neutre');

  // --- Mode 1 : Patrimoine seul (20 000 € d'immobilier à +2 % / an standard) ---
  // À t0 (2026-11-15) : liquidités passent de 50 000 € à 30 000 €, actifs = +20 000 €, patrimoine total = 50 000 € (opération blanche !).
  const mode1 = await demander('CHUB.PATRIMOINE.ACTIFS.CREER', {
    label: 'Parking centre-ville', assetType: 'immobilier', acquisitionDate: '2026-11-15',
    acquisitionValue: 20000, patrimoineContribution: 20000, budgetContribution: 0,
  }, ctx());
  assert.equal(mode1.asset.fundingMode, 'patrimoine');
  assert.equal(mode1.asset.effectiveAnnualRatePct, 2);
  assert.equal(mode1.asset.currentValueCents, 2000000);
  assert.equal(mode1.operationId, null, 'aucune dépense budgétaire créée en mode patrimoine seul');

  const d1 = await demander('CHUB.PATRIMOINE.DETAIL.LIRE', {}, { userId });
  assert.equal(d1.liquiditesCents, 3000000, 'liquidités diminuées de 20 000 €');
  assert.equal(d1.actifsValeurActuelleCents, 2000000, 'actifs +20 000 €');
  assert.equal(d1.patrimoineTotalCents, 5000000, 'opération blanche à t0 : patrimoine total inchangé');

  // --- Mode 2 : Budget seul (1 500 € de matériel informatique à −25 % / an standard) ---
  const mode2 = await demander('CHUB.PATRIMOINE.ACTIFS.CREER', {
    label: 'MacBook Studio', assetType: 'materiel_informatique', acquisitionDate: '2026-11-15',
    acquisitionValue: 1500, patrimoineContribution: 0, budgetContribution: 1500,
    costCenterRef: 'std:loisirs',
  }, ctx());
  assert.equal(mode2.asset.fundingMode, 'budget');
  assert.equal(mode2.asset.effectiveAnnualRatePct, -25);
  assert.ok(mode2.operationId, 'dépense budgétaire créée et liée à assetId');
  const op2 = await c.query('SELECT "assetId", "realizedAmountCents" FROM "MQ_operations" WHERE id = $1', [mode2.operationId]);
  assert.equal(op2.rows[0].assetId, mode2.asset.id);
  assert.equal(Number(op2.rows[0].realizedAmountCents), 150000);

  // --- Mode 3 : Mixte (8 000 € patrimoine + 2 000 € budget = 10 000 € véhicule à −15 % / an, plancher 1 000 €) ---
  const mode3 = await demander('CHUB.PATRIMOINE.ACTIFS.CREER', {
    label: 'Citadine électrique', assetType: 'vehicule', acquisitionDate: '2026-11-15',
    acquisitionValue: 10000, patrimoineContribution: 8000, budgetContribution: 2000,
    residualValue: 1000, costCenterRef: 'std:transport',
  }, ctx());
  assert.equal(mode3.asset.fundingMode, 'mixed');
  assert.equal(mode3.asset.effectiveAnnualRatePct, -15);
  assert.ok(mode3.capitalizationId, 'prélèvement immédiat de 8 000 € sur les liquidités');
  assert.ok(mode3.operationId, 'dépense budgétaire créée en mode mixte');
  const op3 = await c.query('SELECT "assetId", "realizedAmountCents" FROM "MQ_operations" WHERE id = $1', [mode3.operationId]);
  assert.equal(op3.rows[0].assetId, mode3.asset.id);
  assert.equal(Number(op3.rows[0].realizedAmountCents), 200000, 'part budget de 2 000 € inscrite au cycle');

  // Bilan provisoire de 2026-11 : le cycle porte 1 500 € + 2 000 € = 3 500 € de contributions à des actifs.
  const { bilan: bilNov } = await demander('CHUB.BILANS.DETAIL.LIRE', { periodKey: '2026-11' }, { userId });
  assert.equal(bilNov.flows.receivedCents, 500000);
  assert.equal(bilNov.flows.spentCents, 350000);
  assert.equal(bilNov.flows.resultCents, 150000, 'résultat net du cycle diminué de 3 500 €');
  assert.equal(bilNov.investments.totalCents, 350000);
  assert.equal(bilNov.investments.count, 2);
  assert.equal(bilNov.investments.consumedCents, 0);
  assert.equal(bilNov.investments.byAsset.length, 2);

  // Clôture de 2026-11 : le patrimoine reçoit +1 500 € (5 000 − 3 500), exactement compensé par la valeur des actifs !
  // Vérification de conservation à t0 : départ 50 000 + salaire 5 000 = 55 000 € ;
  // liquidités = 50 000 − 20 000 − 8 000 + 1 500 = 23 500 € ; actifs = 20 000 + 1 500 + 10 000 = 31 500 € ; total = 55 000 € !
  process.env.SOCLE_TODAY = '2026-12-05';
  await demander('CHUB.CLOTURE.FINALISER', { periodKey: '2026-11', expectedResultCents: 150000 }, ctx());
  const dApresCloture = await demander('CHUB.PATRIMOINE.DETAIL.LIRE', {}, { userId });
  assert.equal(dApresCloture.liquiditesCents, 2350000);
  assert.equal(dApresCloture.patrimoineTotalCents, dApresCloture.liquiditesCents + dApresCloture.actifsValeurActuelleCents);

  // --- Valorisation SQL signée à +1 an exact (2027-11-15) ---
  // M_FUNC_asset_value : immobilier +2 % → 20 400 € ; informatique −25 % → 1 125 € ; véhicule −15 % → 8 500 €.
  const { rows: val1an } = await c.query(`
    SELECT id, "currentValueCents"::bigint AS v, "effectiveAnnualRateBps" AS bps
    FROM "FUNC_PT_actifs"($1::text, '2027-11-15'::date) ORDER BY "acquisitionDate", id
  `, [userId]);
  const parId = Object.fromEntries(val1an.map((r) => [r.id, Number(r.v)]));
  assert.ok(Math.abs(parId[mode1.asset.id] - 2040000) <= 150, `appréciation immobilier +2 % attendue ≈ 20 400 € (reçu ${parId[mode1.asset.id]})`);
  assert.ok(Math.abs(parId[mode2.asset.id] - 112500) <= 150, `dépréciation informatique −25 % attendue ≈ 1 125 € (reçu ${parId[mode2.asset.id]})`);
  assert.ok(Math.abs(parId[mode3.asset.id] - 850000) <= 150, `dépréciation véhicule −15 % attendue ≈ 8 500 € (reçu ${parId[mode3.asset.id]})`);

  // Plancher résiduel sur le véhicule à 30 ans : jamais sous 1 000 € !
  const { rows: val30ans } = await c.query(`
    SELECT "currentValueCents"::bigint AS v FROM "FUNC_PT_actifs"($1::text, '2056-11-15'::date) WHERE id = $2
  `, [userId, mode3.asset.id]);
  assert.equal(Number(val30ans[0].v), 100000, 'plancher résiduel respecté sur longue durée');

  // --- Modification du taux standard dans /admin/Patrimoine ---
  await reglerParam('patrimoine.tauxActif.vehicule', -10);
  const { rows: valModif } = await c.query(`
    SELECT "currentValueCents"::bigint AS v, "effectiveAnnualRateBps" AS bps FROM "FUNC_PT_actifs"($1::text, '2027-11-15'::date) WHERE id = $2
  `, [userId, mode3.asset.id]);
  assert.equal(Number(valModif[0].bps), -1000);
  assert.ok(Math.abs(Number(valModif[0].v) - 900000) <= 150, `nouveau taux −10 % appliqué immédiatement (reçu ${valModif[0].v})`);

  // --- Surcharge par actif (méthode linéaire + taux personnalisé +5 %) ---
  const maj = await demander('CHUB.PATRIMOINE.ACTIFS.MODIFIER', {
    id: mode1.asset.id, annualRatePct: 5, valuationMethod: 'linear',
  }, { userId, expectedRevision: mode1.asset.revision });
  assert.equal(maj.asset.effectiveAnnualRatePct, 5);
  assert.equal(maj.asset.effectiveValuationMethod, 'linear');

  // --- Réévaluation manuelle : nouvelle base de calcul, zéro impact sur les revenus du cycle ---
  const lifeAvantReeval = await demander('CHUB.PILOTAGE.GESTION_VIE.LIRE', {}, { userId });
  assert.ok(lifeAvantReeval.patrimoine.detailActifs, 'detailActifs exposé dans gestion de vie quand actif');
  const reeval = await demander('CHUB.PATRIMOINE.ACTIFS.REEVALUER', {
    id: mode1.asset.id, valuationDate: '2026-12-05', value: 22000, note: 'Estimation notaire',
  }, { userId, expectedRevision: maj.asset.revision });
  assert.equal(reeval.asset.currentValueCents, 2200000);
  assert.equal(reeval.asset.valuations.length, 1);
  const lifeApresReeval = await demander('CHUB.PILOTAGE.GESTION_VIE.LIRE', {}, { userId });
  assert.equal(lifeApresReeval.cycle.flows.receivedCents, lifeAvantReeval.cycle.flows.receivedCents, 'réévaluation jamais comptée en revenu du cycle');

  // --- Projection M10b duale (liquidités + actifs) ---
  const proj = await demander('CHUB.PROJECTION.CALCULER', { horizon: 3, rate: 2 }, { userId });
  assert.ok(proj.keyFigures.assetsAtHorizonCents > 0);
  assert.equal(proj.keyFigures.totalNominalAtHorizonCents, proj.keyFigures.nominalAtHorizonCents + proj.keyFigures.assetsAtHorizonCents);
  assert.ok(proj.rows.every((r) => typeof r.assetsValueCents === 'number' && r.totalNominalCents === r.nominalCents + r.assetsValueCents));

  // --- Cession de l'actif informatique pour 900 € : liquidités +900 €, actif sorti des actifs actifs, zéro revenu de cycle ---
  const liqAvantCession = (await demander('CHUB.PATRIMOINE.DETAIL.LIRE', {}, { userId })).liquiditesCents;
  const cede = await demander('CHUB.PATRIMOINE.ACTIFS.CEDER', {
    id: mode2.asset.id, disposalDate: '2026-12-05', disposalValue: 900, note: 'Revente occasion',
  }, { userId, expectedRevision: mode2.asset.revision });
  assert.equal(cede.asset.status, 'disposed');
  assert.equal(cede.asset.currentValueCents, 0);
  assert.ok(cede.capitalizationId);
  const dApresCession = await demander('CHUB.PATRIMOINE.DETAIL.LIRE', {}, { userId });
  assert.equal(dApresCession.liquiditesCents, liqAvantCession + 90000, 'produit de cession réintégré dans les liquidités');
  assert.equal(dApresCession.activeAssetCount, 2);
  assert.equal(dApresCession.disposedAssetCount, 1);
  const lifeApresCession = await demander('CHUB.PILOTAGE.GESTION_VIE.LIRE', {}, { userId });
  assert.equal(lifeApresCession.cycle.flows.receivedCents, lifeAvantReeval.cycle.flows.receivedCents, 'cession jamais comptée en revenu du cycle');

  // --- Mode projet d'investissement (`financement.modeInvestissementActif = true`) ---
  const projInv = await demander('CHUB.PROJETS.CREER', {
    title: 'Rénovation locative', fundingSource: 'patrimoine', projectKind: 'investment',
  }, ctx());
  assert.equal(projInv.detail.budget.projectKind, 'investment');
});

test('Évolution A · Moteur F_ autonome supporte projectKind et rechargement de base préserve PT_assets / PT_asset_valuations', async (t) => {
  // 1. Moteur de Financement F_ seul (hors Forecast) : projectKind = 'investment'.
  const ctxMoteur = { userId: 'nora' };
  const { engine } = await ouvrirMoteur(t, {});
  const { envelope } = await engine.envelopes.createEnvelope(ctxMoteur, {
    requestKey: cleMoteur(), targetType: 'atelier', amount: 5000, allocationDate: '2026-11-01',
    fundingSource: 'patrimoine', projectKind: 'investment',
  });
  const lu = await engine.envelopes.readEnvelope(ctxMoteur, envelope.id);
  assert.equal(lu.figures.projectKind, 'investment');

  // 2. Rechargement de base complet préserve actifs + réévaluations sans aucun orphelin ni garantie KO.
  const src = await ouvrirBaseEssai();
  const dst = await ouvrirBaseEssai({ installer: false });
  t.after(async () => { await src.supprimer(); await dst.supprimer(); });
  const socle = await createSocle({ pgUrl: src.url, modules: SOCLE_MODULES });
  try {
    const u = await socle.modules.users.createUser({ requestKey: rk('r-u'), label: 'Reprise Actif', userType: 'individuel', openingStock: 30000, openingDate: '2026-01-01', anchorDay: 1, cycleStartDate: '2026-01-01' });
    await socle.modules.administration.setAppParameter(null, 'patrimoine', 'mon-projet-de-vie', 'patrimoine.actifsActifs', { value: true, expectedRevision: 1 });
    const created = await socle.modules['mon-projet-de-vie'].createAsset({ userId: u.userId }, {
      requestKey: rk('r-a'), label: 'ETF Monde', assetType: 'placement_financier',
      acquisitionDate: '2026-02-01', acquisitionValue: 10000, patrimoineContribution: 10000, budgetContribution: 0,
    });
    await socle.modules['mon-projet-de-vie'].revalueAsset({ userId: u.userId }, created.asset.id, {
      expectedRevision: created.asset.revision, valuationDate: '2026-06-01', value: 10500, note: 'Point semestriel',
    });
  } finally {
    await socle.close();
  }
  await installer(dst.url, { recharger: (client, plan) => rechargerDepuis(src.url, client, plan) });
  const c = new pg.Client({ connectionString: dst.url });
  await c.connect();
  try {
    const { rows: [counts] } = await c.query(`
      SELECT (SELECT count(*)::int FROM "PT_assets") AS assets,
             (SELECT count(*)::int FROM "PT_asset_valuations") AS vals,
             (SELECT count(*)::int FROM "M_VIEW_guarantees" WHERE NOT validee) AS ko,
             (SELECT count(*)::int FROM "M_VIEW_orphans") AS orph
    `);
    assert.deepEqual(counts, { assets: 1, vals: 1, ko: 0, orph: 0 });
  } finally {
    await c.end();
  }
});
