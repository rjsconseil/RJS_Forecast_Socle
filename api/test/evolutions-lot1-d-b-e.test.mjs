// Lot 1 — Évolutions métier paramétrables D (consolidation multi-budgets & C05), B (réservation prévisionnelle
// d'enveloppe sur le solde prévu) et E (cadences de cycle multi-fréquences & catégories de charges MB_charge_categories).
// Chaque test prouve : (1) comportement strictement inchangé par défaut (paramètre à false / 'monthly'),
// (2) comportement complet une fois le réglage activé pour l'application, (3) zéro double comptage / zéro fuite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../src/moteur/m_index.mjs';
import { createHttpHandler } from '../src/moteur/m_services/m_http.mjs';
import { createChubClient } from '../src/moteur/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { m_idCycleDe, m_indexDeCle, m_periodeContenant, m_periodeParCle, m_periodeParIndex } from '../src/moteur/m_cycles/m_periodes.mjs';

let seq = 0;
const rk = (p) => `lot1-${p}-${++seq}`;

async function demarrerSite(t, { today = '2027-01-15' } = {}) {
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
    if (r.status >= 400) throw Object.assign(new Error(r.body?.erreur?.message ?? r.body?.message ?? `HTTP ${r.status}`), { status: r.status, body: r.body });
    return r.donnees;
  };
  const reglerApp = async (moduleId, appId, key, value) => {
    const page = await demander('CHUB.ADMIN.MODULE.LIRE', { moduleId });
    const param = page.applications.find((a) => a.appId === appId).parametres.find((p) => p.key === key);
    return demander('CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR', { moduleId, appId, key, value }, { expectedRevision: param.revision });
  };
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
    if (prevToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prevToday;
  });
  return { socle, chub, demander, reglerApp };
}

async function creerProfil(demander, { startDate = '2027-01-01', anchorDay = 1 } = {}) {
  const r = await demander('CHUB.PROFILS.CREER', {
    label: 'Profil Lot 1',
    userType: 'individuel',
    openingStock: 10000,
    openingDate: startDate,
    objective: 25000,
    anchorDay,
    cycleStartDate: startDate,
  }, { requestKey: rk('user') });
  return r.userId;
}

test('Évolution D · Consolidation multi-budgets & contrôle C05 : not-defined par défaut, 2 consolidations + périmètre exclu une fois activée', async (t) => {
  const { demander, reglerApp } = await demarrerSite(t, { today: '2027-01-15' });
  const userId = await creerProfil(demander);
  const ctx = (extra = {}) => ({ userId, requestKey: rk('d'), ...extra });

  // Budget de vie : +3 000 € reçu, −500 € payé.
  await demander('CHUB.ENTREE.CREER', { direction: 'income', label: 'Salaire', amount: 3000, date: '2027-01-05', status: 'realized', costCenterRef: 'std:salaires' }, ctx());
  await demander('CHUB.ENTREE.CREER', { direction: 'charge', label: 'Loyer', amount: 500, date: '2027-01-06', status: 'realized', costCenterRef: 'std:logement' }, ctx());

  // 1) Projet financé par le cycle (1 000 €, achat réglé 200 €).
  const pCycle = await demander('CHUB.PROJETS.CREER', { title: 'Projet Cycle', amount: 1000, fundingSource: 'cycle' }, ctx());
  const tCycle = await demander('CHUB.TACHES.CREER', { projectId: pCycle.coreProjectId, title: 'Tâche C' }, ctx());
  await demander('CHUB.BUDGET.MW.OPERATIONS.CREER', { budgetId: pCycle.budgetId, taskId: tCycle.task.id, direction: 'charge', label: 'Achat C', amount: 200, date: '2027-01-15', status: 'realized', costCenterRef: 'std:divers', fund: true }, ctx());

  // 2) Projet financé par le patrimoine (800 €, achat réglé 150 €).
  const pPat = await demander('CHUB.PROJETS.CREER', { title: 'Projet Pat', amount: 800, fundingSource: 'patrimoine' }, ctx());
  const tPat = await demander('CHUB.TACHES.CREER', { projectId: pPat.coreProjectId, title: 'Tâche P' }, ctx());
  await demander('CHUB.BUDGET.MW.OPERATIONS.CREER', { budgetId: pPat.budgetId, taskId: tPat.task.id, direction: 'charge', label: 'Achat P', amount: 150, date: '2027-01-15', status: 'realized', costCenterRef: 'std:divers', fund: true }, ctx());

  // 3) Projet sans enveloppe (exclu de la consolidation comptable du cycle : gain de 75 € hors régime).
  const pHors = await demander('CHUB.PROJETS.CREER', { title: 'Projet Hors Enveloppe' }, ctx());
  const tHors = await demander('CHUB.TACHES.CREER', { projectId: pHors.coreProjectId, title: 'Tâche H' }, ctx());
  await demander('CHUB.BUDGET.MW.OPERATIONS.CREER', { budgetId: pHors.budgetId, taskId: tHors.task.id, direction: 'income', label: 'Subvention H', amount: 75, date: '2027-01-15', status: 'realized', costCenterRef: 'std:autresRevenus' }, ctx());

  // Par défaut (budget.consolidationActive = false) : strictement inchangé.
  const avant = await demander('CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE', { period: '2027-01' }, { userId });
  assert.equal(avant.consolidated.status, 'not-defined');
  const checksAvant = await demander('CHUB.OM.CONTROLES.LIRE', {}, { userId });
  const listeChecks = (r) => (Array.isArray(r) ? r : r.checks ?? r.results ?? r.items ?? []);
  assert.equal(listeChecks(checksAvant).find((c) => c.rule === 'C05').result, 'not-run');

  // Activation pour BPM.
  await reglerApp('budget', 'mon-projet-de-vie', 'budget.consolidationActive', true);
  const apres = await demander('CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE', { period: '2027-01' }, { userId });
  assert.equal(apres.consolidated.status, 'defined');
  assert.equal(apres.consolidated.bankTreasury.receivedCents, 300000 + 7500);
  assert.equal(apres.consolidated.bankTreasury.spentCents, 50000 + 20000 + 15000);
  assert.equal(apres.consolidated.bankTreasury.netCents, 222500);
  assert.equal(apres.consolidated.cycleAccounting.receivedCents, 300000 + 7500);
  assert.equal(apres.consolidated.cycleAccounting.spentCents, 50000 + 20000);
  assert.equal(apres.consolidated.cycleAccounting.netCents, 237500);
  assert.equal(apres.consolidated.cycleAccounting.patrimoineWithdrawnCents, 15000);
  assert.equal(apres.consolidated.excluded.count, 1);
  assert.deepEqual(apres.consolidated.excluded.budgetIds, [pHors.budgetId]);
  assert.equal(apres.consolidated.excluded.netCents, 7500);

  // Vérification de concordance exacte avec bpm.resultatPeriode + C05 passé.
  const dash = await demander('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', { period: '2027-01' }, { userId });
  assert.equal(Math.round(dash.figures['bpm.resultatPeriode'].value * 100), apres.consolidated.cycleAccounting.netCents);
  const checksApres = await demander('CHUB.OM.CONTROLES.LIRE', {}, { userId });
  const c05 = listeChecks(checksApres).find((c) => c.rule === 'C05');
  assert.equal(c05.result, 'passed');
  assert.deepEqual(c05.ids, [pHors.budgetId]);
});

test('Évolution B · Réservation prévisionnelle d’enveloppe : 0 par défaut, zéro double comptage à la saisie puis au règlement', async (t) => {
  const { demander, reglerApp } = await demarrerSite(t, { today: '2027-01-15' });
  const userId = await creerProfil(demander);
  const ctx = (extra = {}) => ({ userId, requestKey: rk('b'), ...extra });

  // Salaire reçu 5 000 €.
  await demander('CHUB.ENTREE.CREER', { direction: 'income', label: 'Salaire', amount: 5000, date: '2027-01-05', status: 'realized', costCenterRef: 'std:salaires' }, ctx());
  // Projet cycle doté de 3 000 € + projet patrimoine doté de 1 200 € (ne doit jamais compter sur le cycle).
  const pCycle = await demander('CHUB.PROJETS.CREER', { title: 'Cuisine', amount: 3000, fundingSource: 'cycle' }, ctx());
  const tCycle = await demander('CHUB.TACHES.CREER', { projectId: pCycle.coreProjectId, title: 'Meubles' }, ctx());
  await demander('CHUB.PROJETS.CREER', { title: 'Voiture Pat', amount: 1200, fundingSource: 'patrimoine' }, ctx());

  const lireChiffres = async () => {
    const [res, rap, env, sol] = await Promise.all([
      demander('CHUB.PILOTAGE.CHIFFRE.LIRE', { key: 'bpm.resultatPeriode', period: '2027-01' }, { userId }),
      demander('CHUB.PILOTAGE.CHIFFRE.LIRE', { key: 'bpm.resteAPayerProjets', period: '2027-01' }, { userId }),
      demander('CHUB.PILOTAGE.CHIFFRE.LIRE', { key: 'bpm.enveloppesReservees', period: '2027-01' }, { userId }),
      demander('CHUB.PILOTAGE.CHIFFRE.LIRE', { key: 'bpm.soldeAttendu', period: '2027-01' }, { userId }),
    ]);
    return {
      'bpm.resultatPeriode': res,
      'bpm.resteAPayerProjets': rap,
      'bpm.enveloppesReservees': env,
      'bpm.soldeAttendu': sol,
    };
  };

  // 1) Par défaut (false) : aucune réservation sur le solde prévu.
  let f = await lireChiffres();
  assert.equal(f['bpm.enveloppesReservees'].value, 0);
  assert.equal(f['bpm.soldeAttendu'].value, 5000);
  assert.equal(f['bpm.resultatPeriode'].value, 5000);

  // 2) Activation : 3 000 € réservés sur le prévu, résultat réalisé intact (5 000 €).
  await reglerApp('financement', 'mon-projet-de-vie', 'financement.reserverEnveloppeSurPrevu', true);
  f = await lireChiffres();
  assert.equal(f['bpm.enveloppesReservees'].value, 3000);
  assert.equal(f['bpm.soldeAttendu'].value, 2000);
  assert.equal(f['bpm.resultatPeriode'].value, 5000);

  // 3) Saisie d'un achat prévu (non payé) de 600 € dans le cycle → 600 € en reste à payer + 2 400 € en réservé = 3 000 € total (0 double comptage).
  const achat = await demander('CHUB.BUDGET.MW.OPERATIONS.CREER', { budgetId: pCycle.budgetId, taskId: tCycle.task.id, direction: 'charge', label: 'Plan de travail', amount: 600, date: '2027-01-20', status: 'planned', costCenterRef: 'std:logement', fund: true }, ctx());
  f = await lireChiffres();
  assert.equal(f['bpm.resteAPayerProjets'].value, 600);
  assert.equal(f['bpm.enveloppesReservees'].value, 2400);
  assert.equal(f['bpm.soldeAttendu'].value, 2000);
  assert.equal(f['bpm.resultatPeriode'].value, 5000);

  // 4) Règlement de l'achat de 600 € → résultat 4 400 €, reste à payer 0 €, réservé 2 400 €, solde prévu toujours 2 000 € (0 double comptage).
  await demander('CHUB.OPERATION.REGLER', { id: achat.operation.id, realizedAmount: 600, realizedDate: '2027-01-15', fund: true }, ctx({ expectedRevision: achat.operation.revision }));
  f = await lireChiffres();
  assert.equal(f['bpm.resultatPeriode'].value, 4400);
  assert.equal(f['bpm.resteAPayerProjets'].value, 0);
  assert.equal(f['bpm.enveloppesReservees'].value, 2400);
  assert.equal(f['bpm.soldeAttendu'].value, 2000);
});

test('Évolution E1 · Cadences de cycle multi-fréquences : équivalence SQL ↔ JS (4 cadences), autorisation par app et gel à la 1re clôture', async (t) => {
  const { socle, demander, reglerApp } = await demarrerSite(t, { today: '2027-05-10' });

  // 1) Équivalence stricte SQL (M_FUNC_periode_*) ↔ JS (m_periodes.mjs) sur les 4 cadences + moyenne trimestrielle.
  const cas = [
    ['monthly', 1, '2027-01-15'],
    ['monthly', 15, '2027-01-10'],
    ['quarterly', 1, '2027-05-10'],
    ['quarterly', 10, '2027-04-05'],
    ['weekly', 1, '2027-05-10'],
    ['biweekly', 3, '2027-05-10'],
  ];
  for (const [freq, anchor, ymd] of cas) {
    const pJs = m_periodeContenant(ymd, anchor, freq);
    const { rows: [r] } = await socle.store.engine.pool.query(
      `SELECT "M_FUNC_periode_rang"($1::date, $2::int, $3::text) AS rang,
              to_char("M_FUNC_periode_debut"("M_FUNC_periode_rang"($1::date, $2::int, $3::text), $2::int, $3::text), 'YYYY-MM-DD') AS debut,
              to_char("M_FUNC_periode_fin"("M_FUNC_periode_rang"($1::date, $2::int, $3::text), $2::int, $3::text), 'YYYY-MM-DD') AS fin,
              "M_FUNC_periode_cle"("M_FUNC_periode_rang"($1::date, $2::int, $3::text), $2::int, $3::text) AS cle,
              "M_FUNC_cle_rang"("M_FUNC_periode_cle"("M_FUNC_periode_rang"($1::date, $2::int, $3::text), $2::int, $3::text), $2::int, $3::text) AS retour_rang,
              "M_FUNC_id_cycle"("M_FUNC_periode_rang"($1::date, $2::int, $3::text), "M_FUNC_periode_rang"($1::date, $2::int, $3::text), $2::int, $3::text) AS id_cycle`,
      [ymd, anchor, freq],
    );
    assert.deepEqual(
      { rang: r.rang, debut: r.debut, fin: r.fin, cle: r.cle, retourRang: r.retour_rang, idCycle: r.id_cycle },
      { rang: pJs.index, debut: pJs.start, fin: pJs.end, cle: pJs.key, retourRang: m_indexDeCle(pJs.key, anchor, freq), idCycle: m_idCycleDe(pJs, pJs.index) },
      `SQL ↔ JS pour ${freq} ancrage ${anchor} au ${ymd}`,
    );
    assert.deepEqual(m_periodeParCle(pJs.key, anchor, freq), m_periodeParIndex(pJs.index, anchor, freq));
  }
  const { rows: [moy] } = await socle.store.engine.pool.query(`SELECT "FUNC_MB_moyenne_mensuelle"(30000, 'quarterly') AS m`);
  assert.equal(Number(moy.m), 10000);

  // 2) Par défaut (cycle.cadencesAutorisees = 'monthly') : la cadence trimestrielle est refusée pour BPM.
  const userId = await creerProfil(demander, { startDate: '2027-01-01', anchorDay: 1 });
  const dash0 = await demander('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', {}, { userId });
  await assert.rejects(
    demander('CHUB.CYCLE.CONFIGURER', { anchorDay: 1, startDate: '2027-01-01', frequency: 'quarterly' }, { userId, expectedRevision: dash0.cycle.revision }),
    (e) => e.status === 422 || e.status === 403 || e.status === 400,
  );

  // 3) Une fois autorisée sur BPM : passage en trimestriel (2027-Q1 terminé, 2027-Q2 en cours), clôture de 2027-Q1 puis gel de la fréquence.
  await reglerApp('cycle', 'mon-projet-de-vie', 'cycle.cadencesAutorisees', 'monthly,quarterly');
  const dashQ = await demander('CHUB.CYCLE.CONFIGURER', { anchorDay: 1, startDate: '2027-01-01', frequency: 'quarterly' }, { userId, expectedRevision: dash0.cycle.revision });
  assert.equal(dashQ.cycle.frequency, 'quarterly');
  assert.equal(dashQ.period.key, '2027-Q2');

  await demander('CHUB.CLOTURE.DIRECTE.EXECUTER', { periodKey: '2027-Q1' }, { userId, requestKey: rk('close-q1') });
  const dashAfterClose = await demander('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', {}, { userId });
  await assert.rejects(
    demander('CHUB.CYCLE.CONFIGURER', { anchorDay: 1, startDate: '2027-01-01', frequency: 'monthly' }, { userId, expectedRevision: dashAfterClose.cycle.revision }),
    (e) => e.status === 422 || e.status === 403 || e.status === 400,
  );
});

test('Évolution E2 · Catégories de charges (MB_charge_categories) : inactives par défaut dans BPM, actives et exposées une fois activées', async (t) => {
  const { socle, demander, reglerApp } = await demarrerSite(t, { today: '2027-01-15' });
  const userId = await creerProfil(demander);

  // Par défaut (budget.categoriesChargesActives = false pour bpm) : absent de spending-caps et refusé sous signature bpm.
  const capsAvant = await demander('CHUB.PLAFONDS.LIRE', { period: '2027-01' }, { userId });
  assert.equal('categories' in capsAvant, false);
  const budgetPourBpm = socle.servicesApps.serviceSigne('sig:app:mon-projet-de-vie', 'budget');
  await assert.rejects(
    budgetPourBpm.createCategory({ userId }, { requestKey: rk('cat-refus'), costCenterRef: 'std:loisirs', label: 'Cinéma', cap: 60 }),
    (e) => e.code === 'FORBIDDEN_BY_RULE',
  );

  // Activation pour bpm : création sous signature autorisée + exposition dans CHUB.PLAFONDS.LIRE.
  await reglerApp('budget', 'mon-projet-de-vie', 'budget.categoriesChargesActives', true);
  const { category } = await budgetPourBpm.createCategory({ userId }, { requestKey: rk('cat-ok'), costCenterRef: 'std:loisirs', label: 'Cinéma', cap: 60 });
  assert.equal(category.label, 'Cinéma');
  const capsApres = await demander('CHUB.PLAFONDS.LIRE', { period: '2027-01' }, { userId });
  assert.ok(Array.isArray(capsApres.categories));
  assert.equal(capsApres.categories.length, 1);
  assert.equal(capsApres.categories[0].label, 'Cinéma');
});
