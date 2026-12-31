// Lot 2 · Évolution C — Étalement et provisionnement multi-cycles d'une enveloppe :
//  1. Par défaut (`financement.etalementActif = false`), tout étalement est refusé et directives / clôtures sont inchangées.
//  2. Une fois activé sur BPM via `/admin/Financement`, l'enveloppe s'étale sur N périodes, s'intègre aux directives,
//     alimente `epargneAffecteeProjetsCents` à la clôture sans fausser `resultCents` ni `PT_capitalizations`,
//     et se libère automatiquement au fil des règlements réels.
//  3. Le moteur de Financement `F_` seul (hors Forecast) supporte nativement l'étalement et `F_EXT_4_envelopes`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { cle as cleMoteur, ouvrirMoteur } from './f-moteur-outils.mjs';

let seq = 0;
const rk = (p) => `lot2-${p}-${++seq}`;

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
  return { essai, socle, chub, demander, reglerApp, c };
}

test('Évolution C · Étalement multi-cycles via CHUB : neutre par défaut, directives + clôture affectée + libération automatique', async (t) => {
  const { socle, demander, reglerApp, c } = await demarrerSite(t, { today: '2026-12-15' });
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests Lot 2' });

  const u = await demander('CHUB.PROFILS.CREER', {
    label: 'Camille Lot2', userType: 'individuel', openingStock: 5000, openingDate: '2026-10-01', anchorDay: 1, cycleStartDate: '2026-10-01',
  }, { requestKey: rk('usr') });
  const userId = u.userId;
  const ctx = (extra = {}) => ({ userId, requestKey: rk('c'), ...extra });

  // Saisie d'un revenu et d'une charge sur octobre et novembre pour avoir des cycles clôturables.
  for (const [m, label] of [['10', 'oct'], ['11', 'nov']]) {
    await demander('CHUB.ENTREE.CREER', {
      direction: 'income', amount: 2500, label: `Salaire ${label}`, costCenterRef: 'std:salaires',
      date: `2026-${m}-05`, realizedDate: `2026-${m}-05`, realizedAmount: 2500, status: 'realized',
    }, ctx());
    await demander('CHUB.ENTREE.CREER', {
      direction: 'charge', amount: 1500, label: `Loyer ${label}`, costCenterRef: 'std:logement',
      date: `2026-${m}-10`, realizedDate: `2026-${m}-10`, realizedAmount: 1500, status: 'realized',
    }, ctx());
  }

  // Créer un projet de la vie « Travaux cuisine » sans montant initial.
  const proj = await demander('CHUB.PROJETS.CREER', {
    title: 'Travaux cuisine', fundingSource: 'cycle',
  }, ctx());
  const projBudgetId = proj.budgetId;
  const projRev0 = proj.detail.budget.revision;

  // 1. Par défaut (`financement.etalementActif = false`) : étalement refusé, etalementActif absent sur la fiche projet et directives inchangées.
  const detailAvant = await demander('CHUB.PROJETS.DETAIL.LIRE', { id: proj.coreProjectId }, { userId });
  assert.equal(detailAvant.budget.etalementActif, undefined, 'etalementActif absent tant que le réglage est inactif');
  const dashAvant = await demander('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', {}, { userId });
  assert.equal(dashAvant.cycle.availableFrequencies, undefined, 'availableFrequencies absent tant que seule la cadence mensuelle est autorisée');
  await assert.rejects(
    demander('CHUB.PROJET.ENVELOPPE.ALLOUER', {
      budgetId: projBudgetId, amount: 1200,
      spread: { periods: 6, startKey: '2026-10' },
    }, { userId, expectedRevision: projRev0 }),
    (err) => err.status === 422 && (err.body?.error?.code ?? err.body?.erreur?.code) === 'FORBIDDEN_BY_RULE'
      && (err.body?.error?.details?.parameter ?? err.body?.erreur?.details?.parameter) === 'financement.etalementActif',
  );
  const dirAvant = await demander('CHUB.PILOTAGE.DIRECTIVES.LIRE', { periodKey: '2026-10' }, { userId });
  assert.equal(dirAvant.spreadProvisions, undefined, 'aucune section spreadProvisions tant que le réglage est inactif');
  assert.equal(dirAvant.items.find((i) => i.key === 'provisions').valueCents, 0);

  // 2. Activer `financement.etalementActif = true` sur BPM uniquement (via /admin/Financement).
  await reglerApp('financement', 'mon-projet-de-vie', 'financement.etalementActif', true);
  const pageFin = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId: 'financement' });
  assert.equal(pageFin.applications.find((a) => a.appId === 'famille').parametres.find((p) => p.key === 'financement.etalementActif').value, false, 'Famille reste à false');
  const detailActif = await demander('CHUB.PROJETS.DETAIL.LIRE', { id: proj.coreProjectId }, { userId });
  assert.equal(detailActif.budget.etalementActif, true, 'etalementActif exposé sur la fiche projet une fois activé');

  // Vérifier aussi que l'autorisation de plusieurs cadences expose availableFrequencies sur le tableau de bord BPM.
  await reglerApp('cycle', 'mon-projet-de-vie', 'cycle.cadencesAutorisees', 'monthly,quarterly');
  const dashMulti = await demander('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', {}, { userId });
  assert.deepEqual(dashMulti.cycle.availableFrequencies, ['monthly', 'quarterly']);
  await reglerApp('cycle', 'mon-projet-de-vie', 'cycle.cadencesAutorisees', 'monthly');

  // 3. Allouer 1 200 € étalés sur 6 cycles à partir de 2026-10 (effort périodique = 200 €).
  const alloue = await demander('CHUB.PROJET.ENVELOPPE.ALLOUER', {
    budgetId: projBudgetId, amount: 1200,
    spread: { periods: 6, startKey: '2026-10' },
  }, { userId, expectedRevision: projRev0 });
  const envId = alloue.budget.envelopeId;
  assert.deepEqual(alloue.budget.spread, {
    periods: 6, perPeriodCents: 20000, startKey: '2026-10',
    provisionedCents: 0, earmarkedCents: 0, periodProvisionCents: 20000,
  });

  // 4. Directives sur 2026-10 : l'effort de 200 € entre dans les provisions et réduit le disponible.
  const dirOct = await demander('CHUB.PILOTAGE.DIRECTIVES.LIRE', { periodKey: '2026-10' }, { userId });
  assert.equal(dirOct.spreadProvisions.totalCents, 20000);
  assert.equal(dirOct.spreadProvisions.earmarkedTotalCents, 0);
  assert.equal(dirOct.spreadProvisions.envelopes.length, 1);
  assert.equal(dirOct.items.find((i) => i.key === 'provisions').valueCents, 20000);

  // 5. Clôture du cycle 1 (2026-10) : resultCents = +1 000 € INCHANGÉ, épargne affectée = 200 € enregistrée.
  const prevOct = await demander('CHUB.CLOTURE.APERCU.LIRE', { period: '2026-10' }, { userId });
  assert.equal(prevOct.resultCents, 100000);
  const clOct = await demander('CHUB.CLOTURE.DIRECTE.EXECUTER', {
    periodKey: '2026-10', expectedResultCents: 100000,
  }, ctx());
  const { rows: [capOct] } = await c.query(`SELECT "amountCents"::int AS amt FROM "PT_capitalizations" WHERE "sourceId" = $1`, [clOct.closure.id]);
  assert.equal(capOct.amt, 100000, 'le résultat capitalisé reste exactement +1 000 €');

  // Vérifier le bilan figé et M_snapshot_items (kind = 'provision').
  const bilanOct = await demander('CHUB.BILANS.DETAIL.LIRE', { periodKey: '2026-10' }, { userId });
  assert.equal(bilanOct.bilan.patrimoine.epargneAffecteeProjetsCents, 20000);
  assert.equal(bilanOct.bilan.patrimoine.provisionsDotationPeriodeCents, 20000);
  assert.ok(bilanOct.bilan.highlights.some((h) => h.kind === 'provisions'));
  const { rows: snapItems1 } = await c.query(`SELECT kind, item_key, payload FROM "M_snapshot_items" WHERE snapshot_id = $1 AND kind = 'provision'`, [clOct.closure.id]);
  assert.equal(snapItems1.length, 1);
  assert.equal(snapItems1[0].item_key, envId);
  assert.equal(snapItems1[0].payload.earmarkedCents, 20000);
  assert.equal(snapItems1[0].payload.periodDotationCents, 20000);

  // Enveloppe relue : provisionedCents = 20 000, earmarkedCents = 20 000, periodProvisionCents = 20 000.
  const projApres1 = await demander('CHUB.PROJETS.DETAIL.LIRE', { id: proj.coreProjectId }, { userId });
  assert.equal(projApres1.budget.spread.provisionedCents, 20000);
  assert.equal(projApres1.budget.spread.earmarkedCents, 20000);
  assert.equal(projApres1.budget.spread.periodProvisionCents, 20000);

  // 6. Clôture du cycle 2 (2026-11) : deuxième dotation → provisionedCents = 40 000, earmarkedCents = 40 000.
  await demander('CHUB.CLOTURE.DIRECTE.EXECUTER', {
    periodKey: '2026-11', expectedResultCents: 100000,
  }, ctx());
  const projApres2 = await demander('CHUB.PROJETS.DETAIL.LIRE', { id: proj.coreProjectId }, { userId });
  assert.equal(projApres2.budget.spread.provisionedCents, 40000);
  assert.equal(projApres2.budget.spread.earmarkedCents, 40000);
  assert.equal(projApres2.budget.spread.periodProvisionCents, 20000);

  // 7. Règlement réel de 900 € en décembre sur le projet :
  // reste à payer sur l'enveloppe = 300 € → earmarkedCents se libère automatiquement de 400 € à 300 €, et periodProvisionCents tombe à 0 !
  const task = await demander('CHUB.TACHES.CREER', { projectId: proj.coreProjectId, title: 'Meubles' }, ctx());
  await demander('CHUB.TACHE.PART.DEFINIR', {
    budgetId: projBudgetId, taskId: task.task.id, amount: 1200,
  }, { userId, expectedRevision: projApres2.budget.revision });
  await demander('CHUB.BUDGET.MW.OPERATIONS.CREER', {
    budgetId: projBudgetId, taskId: task.task.id, direction: 'charge', costCenterRef: 'std:divers',
    amount: 900, label: 'Acompte meubles', date: '2026-12-15', realizedDate: '2026-12-15', realizedAmount: 900, status: 'realized', fund: true,
  }, ctx());
  const projApres900 = await demander('CHUB.PROJETS.DETAIL.LIRE', { id: proj.coreProjectId }, { userId });
  assert.equal(projApres900.budget.paidCents, 90000);
  assert.equal(projApres900.budget.spread.earmarkedCents, 30000, 'épargne affectée ramenée automatiquement à 300 € (plafond 1 200 − réglé 900)');
  assert.equal(projApres900.budget.spread.periodProvisionCents, 0, 'plus aucun effort périodique requis : payé (900) + affecté (300) = 1 200');

  // 8. Solde des derniers 300 € → earmarkedCents = 0 (libération intégrale).
  await demander('CHUB.BUDGET.MW.OPERATIONS.CREER', {
    budgetId: projBudgetId, taskId: task.task.id, direction: 'charge', costCenterRef: 'std:divers',
    amount: 300, label: 'Solde meubles', date: '2026-12-15', realizedDate: '2026-12-15', realizedAmount: 300, status: 'realized', fund: true,
  }, ctx());
  const projSolde = await demander('CHUB.PROJETS.DETAIL.LIRE', { id: proj.coreProjectId }, { userId });
  assert.equal(projSolde.budget.spread.earmarkedCents, 0, 'libération totale dès que l’enveloppe est intégralement réglée');
  assert.equal(projSolde.budget.spread.periodProvisionCents, 0);

  // 9. Retirer l'étalement (`spread: null`) efface les 4 colonnes proprement.
  const efface = await demander('CHUB.PROJET.ENVELOPPE.ALLOUER', {
    budgetId: projBudgetId, amount: 1200, spread: null,
  }, { userId, expectedRevision: projSolde.budget.revision });
  assert.equal(efface.budget.spread, null);
});

test('Évolution C · Moteur de Financement F_ seul (hors Forecast) : étalement natif et piston F_EXT_4_envelopes', async (t) => {
  const ctx = { userId: 'nora' };
  const { engine } = await ouvrirMoteur(t, {});
  const created = await engine.envelopes.createEnvelope(ctx, {
    requestKey: cleMoteur(), targetType: 'atelier', amount: 1000, allocationDate: '2026-11-01',
    spread: { periods: 4, startKey: '2026-11' },
  });
  const envId = created.envelope.id;
  assert.deepEqual(created.figures.spread, {
    periods: 4, perPeriodCents: 25000, startKey: '2026-11',
    provisionedCents: 0, earmarkedCents: 0, periodProvisionCents: 25000,
  });

  // Simuler 2 périodes provisionnées (500 €) puis un règlement réel de 800 €.
  await engine.objects.command('provisionTest', ctx, { requestKey: cleMoteur() }, (tx) => {
    engine.envelopes.patchEnvelope(tx, envId, { provisionedCents: 50000 });
    return { envId };
  });
  const apresDot = await engine.envelopes.readEnvelope(ctx, envId);
  assert.equal(apresDot.figures.spread.earmarkedCents, 50000);
  assert.equal(apresDot.figures.spread.periodProvisionCents, 25000);

  await engine.storage.feed(ctx, { into: 'links', rows: [{ envelope_id: envId, container_id: 'c1' }] });
  await engine.storage.feed(ctx, {
    into: 'movements',
    rows: [{
      id: 'm1', container_id: 'c1', item_type: null, item_id: null, direction: 'charge',
      amount_cents: 80000, planned_amount_cents: 80000, imputation_date: '2026-11-12', effective_date: '2026-11-12', settled: true,
    }],
  });
  const apresRegl = await engine.envelopes.readEnvelope(ctx, envId);
  assert.equal(apresRegl.figures.spread.earmarkedCents, 20000, 'F_EXT_4_envelopes libère automatiquement 300 € sur 500 €');
  assert.equal(apresRegl.figures.spread.periodProvisionCents, 0);

  // Retrait de l'étalement via updateEnvelope.
  const sans = await engine.envelopes.updateEnvelope(ctx, envId, {
    requestKey: cleMoteur(), expectedRevision: apresRegl.envelope.revision, spread: null,
  });
  assert.equal(sans.figures.spread, null);
});
