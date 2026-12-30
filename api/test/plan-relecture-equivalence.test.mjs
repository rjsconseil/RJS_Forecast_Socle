// Suite automatisée d'équivalence stricte de `planRelecture` (Tome 10 §19.4 · Chantier P6.2).
// Prouve qu'une relecture sélective pilotée par le graphe PostgreSQL (`M_FUNC_sql_graph`) produit
// 100 % des réponses CHUB bit-à-bit identiques à une reconstruction complète à froid sur les 5 scénarios :
//   1. Mutation locale (création/règlement opération, projet, part de tâche, objectif)
//   2. Changement de jour (`SOCLE_TODAY` avancé → `planRelecture` invalide et relit intégralement)
//   3. Modification d'un paramètre global (`REG_parameters` → invalidation complète)
//   4. Clôture de période (`M_snapshots` / `M_snapshot_items` + reports)
//   5. Changement de profil (User A ↔ User B, zéro fuite inter-partition).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';

async function startNode(pgUrl) {
  const socle = await createSocle({ pgUrl, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  return {
    socle,
    chub,
    async close() {
      await handler.close();
      server.closeAllConnections?.();
      await new Promise((r) => server.close(r));
      await socle.close();
    },
  };
}

/**
 * Normalise uniquement les horodatages techniques de réponse éventuels sans masquer aucun chiffre,
 * identifiant, révision, statut, libellé ou ligne métier.
 */
function canonical(value) {
  return JSON.parse(JSON.stringify(value));
}

async function lireSurfaceComplete(chub, userId, period) {
  const demandes = [
    ['dashboard', 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE', { period }],
    ['summary', 'CHUB.PILOTAGE.SYNTHESE.LIRE', { period }],
    ['lifeManagement', 'CHUB.PILOTAGE.GESTION_VIE.LIRE', { period }],
    ['meteo', 'CHUB.PILOTAGE.METEO.LIRE', {}],
    ['register', 'CHUB.MOUVEMENTS.REGISTRE.LIRE', { period }],
    ['bilans', 'CHUB.BILANS.LISTER', {}],
    ['closing', 'CHUB.CLOTURE.PARCOURS.LIRE', { period }],
    ['projects', 'CHUB.PROJETS.VUE_ENSEMBLE.LIRE', {}],
    ['patrimoine', 'CHUB.PATRIMOINE.MW.LISTER', {}],
    ['goals', 'CHUB.OBJECTIFS.LISTER', {}],
  ];
  const out = {};
  for (const [nom, demande, entree] of demandes) {
    const res = await chub.demande(demande, { entree, userId });
    assert.equal(res.status, 200, `${demande} doit renvoyer 200 (reçu ${res.status})`);
    out[nom] = canonical(res.donnees);
  }
  return out;
}

/** Compare le serveur vivant (relecture sélective active) à une toute nouvelle instance froide sur la même base PostgreSQL. */
async function assertEquivalenceAvecFroid(pgUrl, liveChub, userId, period, label) {
  const live = await lireSurfaceComplete(liveChub, userId, period);
  const cold = await startNode(pgUrl);
  try {
    const reference = await lireSurfaceComplete(cold.chub, userId, period);
    for (const key of Object.keys(reference)) {
      assert.deepStrictEqual(
        live[key],
        reference[key],
        `Divergence entre relecture sélective et reconstruction à froid sur « ${key} » (${label})`,
      );
    }
  } finally {
    await cold.close();
  }
}

test('P6.2 · Équivalence stricte planRelecture vs reconstruction à froid sur les 5 scénarios Tome 10 §19.4', async (t) => {
  const prevToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = '2026-12-10';
  const essai = await ouvrirBaseEssai();
  const live = await startNode(essai.url);
  t.after(async () => {
    await live.close();
    await essai.supprimer();
    if (prevToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prevToday;
  });

  // Créer deux profils distincts A et B (pour le scénario 5 d'isolement de partition).
  const userARes = await live.chub.demande('CHUB.PROFILS.CREER', {
    entree: {
      label: 'Équivalence A',
      userType: 'individuel',
      openingStock: 8000,
      openingDate: '2026-12-01',
      objective: 25000,
      anchorDay: 1,
      cycleStartDate: '2026-12-01',
    },
    contexte: { requestKey: 'eq-p6-user-a' },
  });
  assert.equal(userARes.status, 201);
  const userA = userARes.donnees.userId;
  const userBRes = await live.chub.demande('CHUB.PROFILS.CREER', {
    entree: {
      label: 'Équivalence B',
      userType: 'individuel',
      openingStock: 3000,
      openingDate: '2026-12-01',
      objective: 12000,
      anchorDay: 1,
      cycleStartDate: '2026-12-01',
    },
    contexte: { requestKey: 'eq-p6-user-b' },
  });
  assert.equal(userBRes.status, 201);
  const userB = userBRes.donnees.userId;

  // Amorcer les caches de lecture de A et B sur décembre 2026.
  await lireSurfaceComplete(live.chub, userA, '2026-12');
  await lireSurfaceComplete(live.chub, userB, '2026-12');

  // --- SCÉNARIO 1 : Mutations locales (revenu, projet, tâche, part, opération, règlement, objectif) ---
  const selAvant = live.socle.store.stats.relecturesSelectives;
  const epargnesAvant = live.socle.store.stats.lotsEpargnes;

  assert.equal((await live.chub.demande('CHUB.ENTREE.CREER', {
    entree: { direction: 'income', label: 'Salaire déc', amount: 4000, date: '2026-12-02', status: 'realized', costCenterRef: 'std:salaires' },
    contexte: { requestKey: 'eq-p6-rev-dec' },
    userId: userA,
  })).status, 201);
  const prjRes = await live.chub.demande('CHUB.PROJETS.CREER', {
    entree: { title: 'Cuisine', amount: 1200, fundingSource: 'cycle' },
    contexte: { requestKey: 'eq-p6-prj-cuisine' },
    userId: userA,
  });
  assert.equal(prjRes.status, 201, JSON.stringify(prjRes.body));
  const prj = prjRes.donnees;
  const tskRes = await live.chub.demande('CHUB.TACHES.CREER', {
    entree: { projectId: prj.coreProjectId, title: 'Carrelage' },
    contexte: { requestKey: 'eq-p6-tsk-carrelage' },
    userId: userA,
  });
  assert.equal(tskRes.status, 201, JSON.stringify(tskRes.body));
  const tsk = tskRes.donnees;
  const prjDetail = (await live.chub.demande('CHUB.PROJETS.DETAIL.LIRE', {
    entree: { id: prj.coreProjectId },
    userId: userA,
  })).donnees;
  assert.equal((await live.chub.demande('CHUB.TACHE.PART.DEFINIR', {
    entree: { budgetId: prj.budgetId, taskId: tsk.task.id, amount: 300 },
    contexte: { expectedRevision: prjDetail.budget.revision },
    userId: userA,
  })).status, 200);
  const opColleRes = await live.chub.demande('CHUB.ENTREE.CREER', {
    entree: {
      direction: 'charge',
      label: 'Colle',
      amount: 60,
      date: '2026-12-10',
      status: 'planned',
      costCenterRef: 'std:logement',
      budgetId: prj.budgetId,
      taskId: tsk.task.id,
    },
    contexte: { requestKey: 'eq-p6-op-colle' },
    userId: userA,
  });
  assert.equal(opColleRes.status, 201, JSON.stringify(opColleRes.body));
  const opColle = opColleRes.donnees.operation;
  assert.equal((await live.chub.demande('CHUB.OPERATION.REGLER', {
    entree: { id: opColle.id, realizedDate: '2026-12-10', accountingDate: '2026-12-10', realizedAmount: 60 },
    contexte: { expectedRevision: opColle.revision },
    userId: userA,
  })).status, 200);
  assert.equal((await live.chub.demande('CHUB.OBJECTIFS.CREER', {
    entree: { label: 'Vélo', type: 'achat', date: '2027-09-01', targetToday: 1200 },
    contexte: { requestKey: 'eq-p6-goal-velo' },
    userId: userA,
  })).status, 201);

  assert.ok(
    live.socle.store.stats.relecturesSelectives > selAvant,
    'planRelecture doit avoir exécuté au moins une relecture sélective sur mutations locales',
  );
  assert.ok(
    live.socle.store.stats.lotsEpargnes > epargnesAvant,
    'planRelecture doit avoir épargné des lots non touchés par les tables écrites',
  );
  await assertEquivalenceAvecFroid(essai.url, live.chub, userA, '2026-12', 'Scénario 1 · mutation locale');

  // --- SCÉNARIO 2 : Changement de jour (`SOCLE_TODAY` avancé → invalidation complète des lots du jour précédent) ---
  process.env.SOCLE_TODAY = '2026-12-15';
  assert.equal((await live.chub.demande('CHUB.ENTREE.CREER', {
    entree: { direction: 'charge', label: 'Courses J+5', amount: 85, date: '2026-12-14', status: 'realized', costCenterRef: 'std:alimentation' },
    contexte: { requestKey: 'eq-courses-j5' },
    userId: userA,
  })).status, 201);
  await assertEquivalenceAvecFroid(essai.url, live.chub, userA, '2026-12', 'Scénario 2 · changement de jour');

  // --- SCÉNARIO 3 : Modification d'un paramètre global (`REG_parameters`) ---
  const paramRes = await live.chub.demande('CHUB.ADMIN.PARAMETRE.LIRE', {
    entree: { key: 'bpm.chargesIndispensables' },
    userId: userA,
  });
  assert.equal(paramRes.status, 200);
  const currentVal = Array.isArray(paramRes.donnees.value) ? paramRes.donnees.value : ['std:logement', 'std:alimentation', 'std:transport', 'std:sante', 'std:enfants'];
  const nextVal = currentVal.includes('std:loisirs') ? currentVal : [...currentVal, 'std:loisirs'];
  const selAvantParam = live.socle.store.stats.relecturesSelectives;
  const modParam = await live.chub.demande('CHUB.ADMIN.PARAMETRE.MODIFIER', {
    entree: { key: 'bpm.chargesIndispensables', value: nextVal },
    contexte: { expectedRevision: paramRes.donnees.revision ?? 0 },
    userId: userA,
  });
  assert.equal(modParam.status, 200, JSON.stringify(modParam.body));
  // Une écriture sur __system__ / REG_parameters ne passe jamais en relecture sélective partielle.
  assert.equal(
    live.socle.store.stats.relecturesSelectives,
    selAvantParam,
    'une écriture de paramètre global ne doit pas réutiliser un plan sélectif',
  );
  await assertEquivalenceAvecFroid(essai.url, live.chub, userA, '2026-12', 'Scénario 3 · paramètre global REG_');

  // --- SCÉNARIO 4 : Passage à janvier + Clôture de période (`M_snapshots` / `M_snapshot_items` + reports) ---
  process.env.SOCLE_TODAY = '2027-01-05';
  const apercuDec = (await live.chub.demande('CHUB.CLOTURE.APERCU.LIRE', {
    entree: { period: '2026-12' },
    userId: userA,
  })).donnees;
  const closeRes = await live.chub.demande('CHUB.CLOTURE.FINALISER', {
    entree: { periodKey: '2026-12', expectedResultCents: apercuDec.resultCents },
    contexte: { requestKey: 'eq-close-2026-12' },
    userId: userA,
  });
  assert.equal(closeRes.status, 201);
  await assertEquivalenceAvecFroid(essai.url, live.chub, userA, '2027-01', 'Scénario 4 · clôture de période (janvier)');
  await assertEquivalenceAvecFroid(essai.url, live.chub, userA, '2026-12', 'Scénario 4 · bilan figé (décembre)');

  // --- SCÉNARIO 5 : Changement de profil (User B isolé puis retour User A) ---
  assert.equal((await live.chub.demande('CHUB.ENTREE.CREER', {
    entree: { direction: 'income', label: 'Revenu B', amount: 2100, date: '2026-12-03', status: 'realized', costCenterRef: 'std:salaires' },
    contexte: { requestKey: 'eq-p6-rev-user-b' },
    userId: userB,
  })).status, 201);
  await assertEquivalenceAvecFroid(essai.url, live.chub, userB, '2026-12', 'Scénario 5 · profil B');
  await assertEquivalenceAvecFroid(essai.url, live.chub, userA, '2027-01', 'Scénario 5 · retour profil A');
});
