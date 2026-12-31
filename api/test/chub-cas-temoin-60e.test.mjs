// Porte CI #5 (Tome 10 §10.6 & §19.1) :
//   1. Cas témoin permanent « Colle · 60 € · Cuisine » (100 % via CHUB) :
//      - Projet financé par le `cycle` : régler 60 € sur une tâche réduit le solde du cycle de janvier de 5 000 € à 4 940 €
//        et réduit le reste disponible de l'enveloppe de 60 €.
//      - Projet financé par le `patrimoine` : régler 60 € laisse le solde du cycle de janvier intact (4 940 €)
//        et impute exclusivement l'enveloppe / le patrimoine.
//   2. Matrice de sécurité 4 rôles 100 % CHUB (`authMode: 'required'`) :
//      Visiteur anonyme · Utilisateur A · Utilisateur B (isolement partition) · Administrateur (SEC-07 + exports + metrics).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';

async function startServer(t, { authMode = 'local', today = null } = {}) {
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  const prevToday = process.env.SOCLE_TODAY;
  if (authMode === 'required') process.env.SOCLE_AUTH_SECRET = 'test-cas-temoin-60e-secret-32-chars-ok';
  if (today) process.env.SOCLE_TODAY = today;
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
    if (prevToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prevToday;
  });
  return { socle, base, chub };
}

test('Porte #5 · Cas témoin permanent « Colle · 60 € · Cuisine » (cycle → 4 940 € vs patrimoine → cycle intact) 100 % via CHUB', async (t) => {
  // Création au 10/01/2027 → allocationDate = 2027-01-10, règlements les 12/01 et 15/01 (>= allocationDate).
  const { chub } = await startServer(t, { authMode: 'local', today: '2027-01-10' });

  // 1. Créer un profil démarrant au 1er janvier 2027 avec un stock patrimoine de 10 000 €.
  const userRes = await chub.demande('CHUB.PROFILS.CREER', {
    entree: {
      label: 'Témoin Cuisine 60 €',
      userType: 'individuel',
      openingStock: 10000,
      openingDate: '2027-01-01',
      objective: 30000,
      anchorDay: 1,
      cycleStartDate: '2027-01-01',
    },
    contexte: { requestKey: 'temoin-60e-user-1' },
  });
  assert.equal(userRes.status, 201);
  const userId = userRes.donnees.userId;

  // 2. Revenu de janvier : 5 000 € (500 000 cts) réalisé le 05/01/2027.
  const revRes = await chub.demande('CHUB.ENTREE.CREER', {
    entree: {
      direction: 'income',
      label: 'Salaire janvier',
      amount: 5000,
      date: '2027-01-05',
      status: 'realized',
      costCenterRef: 'std:salaires',
    },
    contexte: { requestKey: 'temoin-60e-rev-1' },
    userId,
  });
  assert.equal(revRes.status, 201);

  const synthAvant = (await chub.demande('CHUB.PILOTAGE.SYNTHESE.LIRE', { entree: { period: '2027-01' }, userId })).donnees;
  assert.equal(synthAvant.figures['bpm.revenus'].valueCents, 500000);
  assert.equal(synthAvant.figures['bpm.resultatPeriode'].valueCents, 500000, 'solde initial de janvier = 5 000,00 €');
  const patAvantCents = synthAvant.figures['bpm.patrimoineDisponible'].valueCents;
  assert.equal(patAvantCents, 1000000, 'patrimoine disponible initial = 10 000,00 €');

  // 3. Projet « Cuisine » financé par le cycle (enveloppe 1 000 €, allocationDate = 2027-01-10), tâche « Carrelage ».
  const prjCycle = (await chub.demande('CHUB.PROJETS.CREER', {
    entree: { title: 'Cuisine', description: 'Cas témoin 60 € cycle', amount: 1000, fundingSource: 'cycle' },
    contexte: { requestKey: 'temoin-60e-prj-cycle' },
    userId,
  })).donnees;
  const tskCycle = (await chub.demande('CHUB.TACHES.CREER', {
    entree: { projectId: prjCycle.coreProjectId, title: 'Carrelage' },
    contexte: { requestKey: 'temoin-60e-tsk-cycle' },
    userId,
  })).donnees;

  // Projet « Cuisine patrimoine » financé par le patrimoine (enveloppe 1 000 €, allocationDate = 2027-01-10).
  const prjPat = (await chub.demande('CHUB.PROJETS.CREER', {
    entree: { title: 'Cuisine patrimoine', description: 'Cas témoin 60 € patrimoine', amount: 1000, fundingSource: 'patrimoine' },
    contexte: { requestKey: 'temoin-60e-prj-pat' },
    userId,
  })).donnees;
  const tskPat = (await chub.demande('CHUB.TACHES.CREER', {
    entree: { projectId: prjPat.coreProjectId, title: 'Meubles' },
    contexte: { requestKey: 'temoin-60e-tsk-pat' },
    userId,
  })).donnees;

  // Avance l'horloge au 15/01/2027 pour régler les deux charges (>= allocationDate et <= aujourd'hui).
  process.env.SOCLE_TODAY = '2027-01-15';

  const colleCycle = await chub.demande('CHUB.BUDGET.MW.OPERATIONS.CREER', {
    entree: {
      budgetId: prjCycle.budgetId,
      taskId: tskCycle.task.id,
      direction: 'charge',
      label: 'Colle',
      amount: 60,
      date: '2027-01-12',
      status: 'realized',
      realizedDate: '2027-01-12',
      costCenterRef: 'std:logement',
      fundingSource: 'cycle',
      fund: true,
    },
    contexte: { requestKey: 'temoin-60e-op-cycle' },
    userId,
  });
  assert.equal(colleCycle.status, 201);

  // Vérification algébrique après règlement 60 € financé par le cycle : 5 000 € - 60 € = 4 940 € (494 000 cts).
  const synthApresCycle = (await chub.demande('CHUB.PILOTAGE.SYNTHESE.LIRE', { entree: { period: '2027-01' }, userId })).donnees;
  assert.equal(synthApresCycle.figures['bpm.resultatPeriode'].valueCents, 494000, 'Colle 60 € (cycle) ramène le solde de janvier à 4 940,00 €');
  assert.equal(synthApresCycle.figures['bpm.patrimoineDisponible'].valueCents, 1000000, 'Le règlement cycle ne réduit pas le patrimoine disponible avant clôture');
  const detailCycle = (await chub.demande('CHUB.PROJETS.DETAIL.LIRE', { entree: { id: prjCycle.coreProjectId }, userId })).donnees;
  assert.equal(detailCycle.budget.allocationCents, 100000);
  assert.equal(detailCycle.budget.paidCents, 6000);
  assert.equal(detailCycle.budget.remainingCents, 94000, 'enveloppe Cuisine : 1 000 € - 60 € = 940 €');
  assert.equal(detailCycle.budget.availableCents, 94000, 'disponible à répartir : 940 €');

  // 4. Règlement « Colle patrimoine » = 60 € sur le projet financé par le patrimoine.
  const collePat = await chub.demande('CHUB.BUDGET.MW.OPERATIONS.CREER', {
    entree: {
      budgetId: prjPat.budgetId,
      taskId: tskPat.task.id,
      direction: 'charge',
      label: 'Colle patrimoine',
      amount: 60,
      date: '2027-01-15',
      status: 'realized',
      realizedDate: '2027-01-15',
      costCenterRef: 'std:logement',
      fundingSource: 'patrimoine',
      fund: true,
    },
    contexte: { requestKey: 'temoin-60e-op-pat' },
    userId,
  });
  assert.equal(collePat.status, 201);

  // Vérification algébrique après règlement 60 € sur patrimoine :
  // le cycle de janvier reste strictement à 4 940,00 €, tandis que le patrimoine disponible porte les 60 € !
  const synthApresPat = (await chub.demande('CHUB.PILOTAGE.SYNTHESE.LIRE', { entree: { period: '2027-01' }, userId })).donnees;
  assert.equal(synthApresPat.figures['bpm.resultatPeriode'].valueCents, 494000, 'Un règlement sur patrimoine ne réduit PAS le solde du cycle de janvier');
  assert.equal(synthApresPat.figures['bpm.patrimoineDisponible'].valueCents, 1000000 - 6000, 'Le patrimoine disponible intègre la charge patrimoine de 60 € (9 940,00 €)');
  const detailPat = (await chub.demande('CHUB.PROJETS.DETAIL.LIRE', { entree: { id: prjPat.coreProjectId }, userId })).donnees;
  assert.equal(detailPat.budget.paidCents, 6000);
  assert.equal(detailPat.budget.remainingCents, 94000);
  assert.equal(detailPat.budget.fundingSource, 'patrimoine');
});

test('Porte #5 · Matrice de sécurité 4 rôles 100 % CHUB (Visiteur, Utilisateur A, Utilisateur B, Admin)', async (t) => {
  const { socle, base, chub } = await startServer(t, { authMode: 'required' });

  // --- Rôle 1 : Visiteur anonyme ---
  assert.equal((await chub.demande('CHUB.INTERFACE.RESOUDRE')).status, 200);
  assert.equal((await chub.demande('CHUB.PROFILS.TYPES.LIRE')).status, 200);
  assert.equal((await chub.demande('CHUB.SESSION.ETAT.LIRE')).status, 200);
  assert.equal((await chub.demande('CHUB.PILOTAGE.SYNTHESE.LIRE')).status, 401);
  assert.equal((await chub.demande('CHUB.ADMIN.RUNTIME.LIRE')).status, 401);
  assert.equal((await fetch(`${base}/api/chub/flux`)).status, 401);
  assert.equal((await chub.telecharger('CHUB.OM.EXPORT.CSV', { entree: { file: 'users.csv' } })).status, 401);

  // --- Inscription des 3 comptes : Utilisateur A, Utilisateur B, Admin ---
  const inscrire = async (email, label, rk) => {
    const r = await chub.demande('CHUB.SESSION.INSCRIRE', {
      entree: { label, userType: 'individuel', openingStock: 2000, email, password: 'PasswordMatrice123!' },
      contexte: { requestKey: rk },
    });
    assert.equal(r.status, 201);
    return { userId: r.donnees.userId, cookie: r.cookie };
  };
  const userA = await inscrire('matrice.a@example.test', 'Membre A', 'matrice-reg-a');
  const userB = await inscrire('matrice.b@example.test', 'Membre B', 'matrice-reg-b');
  const admin = await inscrire('matrice.admin@example.test', 'Admin M', 'matrice-reg-admin');
  const [adminCred] = await socle.store.findBy('credentials', 'login', 'matrice.admin@example.test', { unique: true });
  await socle.store.mutate((d) => {
    d.credentials[adminCred.id].role = 'admin';
    d.credentials[adminCred.id].revision += 1;
    return { value: null };
  }, { partition: admin.userId });
  const adminCookie = (await chub.demande('CHUB.SESSION.CONNECTER', {
    entree: { email: 'matrice.admin@example.test', password: 'PasswordMatrice123!' },
  })).cookie;

  // --- Rôle 2 : Utilisateur A (membre) ---
  const prjA = await chub.demande('CHUB.PROJETS.CREER', {
    entree: { title: 'Projet privé A', amount: 500 },
    contexte: { requestKey: 'matrice-prj-a' },
    cookie: userA.cookie,
  });
  assert.equal(prjA.status, 201);
  const prjAId = prjA.donnees.coreProjectId;
  const annuaireA = await chub.demande('CHUB.PROFILS.LISTER', { cookie: userA.cookie });
  assert.equal(annuaireA.status, 200);
  assert.deepEqual(annuaireA.donnees.map((u) => u.id), [userA.userId]);
  assert.equal((await chub.demande('CHUB.ADMIN.RUNTIME.LIRE', { cookie: userA.cookie })).status, 403);
  assert.equal((await chub.demande('CHUB.OM.OBJETS.LISTER', { cookie: userA.cookie })).status, 403);
  assert.equal((await chub.demande('CHUB.INTERFACE.CONFIGURER', { entree: { value: 2 }, contexte: { expectedRevision: 0 }, cookie: userA.cookie })).status, 403);
  assert.equal((await chub.telecharger('CHUB.OM.EXPORT.CSV', { entree: { file: 'users.csv' }, cookie: userA.cookie })).status, 403);
  assert.equal((await chub.demande('CHUB.OM.OBJETS.LISTER', { contexte: { targetUserId: userB.userId }, cookie: userA.cookie })).status, 403);

  // --- Rôle 3 : Utilisateur B (isolement strict de partition) ---
  const lectureBsurA = await chub.demande('CHUB.PROJETS.DETAIL.LIRE', { entree: { id: prjAId }, cookie: userB.cookie });
  assert.equal(lectureBsurA.status, 404, 'Utilisateur B ne doit jamais lire un projet de Utilisateur A');
  const projetsB = await chub.demande('CHUB.PROJETS.VUE_ENSEMBLE.LIRE', { cookie: userB.cookie });
  assert.equal(projetsB.status, 200);
  assert.ok(!JSON.stringify(projetsB.donnees).includes('Projet privé A'));

  // --- Rôle 4 : Administrateur ---
  assert.equal((await chub.demande('CHUB.ADMIN.RUNTIME.LIRE', { cookie: adminCookie })).status, 200);
  const omA = await chub.demande('CHUB.OM.OBJETS.LISTER', { contexte: { targetUserId: userA.userId }, cookie: adminCookie });
  assert.equal(omA.status, 200);
  assert.ok(JSON.stringify(omA.donnees).includes('Projet privé A'), 'Admin cible la partition A via contexte.targetUserId (SEC-07)');
  const csvList = (await chub.demande('CHUB.OM.CSV.LISTER', { cookie: adminCookie })).donnees;
  const csvDl = await chub.telecharger('CHUB.OM.EXPORT.CSV', { entree: { file: csvList[0] }, contexte: { targetUserId: userA.userId }, cookie: adminCookie });
  assert.equal(csvDl.status, 200);
  const cfg = await chub.demande('CHUB.INTERFACE.CONFIGURER', { entree: { value: 2 }, contexte: { expectedRevision: 0 }, cookie: adminCookie });
  assert.equal(cfg.status, 200);
  const metrics = await fetch(`${base}/metrics`, { headers: { cookie: adminCookie } });
  assert.equal(metrics.status, 200);
});
