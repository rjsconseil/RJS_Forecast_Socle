// Banc de mesure p50 / p95 par intention CHUB (Tome 10 §19.4 · Chantier P6.1).
// Usage :
//   SOCLE_PG_URL_ESSAIS=postgres://... npm run chub:bench
//   SOCLE_PG_URL_ESSAIS=postgres://... node scripts/bench-chub.mjs --iterations 30 --json
import { createServer } from 'node:http';
import { performance } from 'node:perf_hooks';
import { ouvrirBaseEssai } from '../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../api/src/moteur/m_index.mjs';
import { createHttpHandler } from '../api/src/moteur/m_services/m_http.mjs';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const iterIdx = args.indexOf('--iterations');
const ITERATIONS = iterIdx >= 0 && Number(args[iterIdx + 1]) > 0 ? Number(args[iterIdx + 1]) : 30;

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

async function seedDataset(chub) {
  process.env.SOCLE_TODAY = '2027-01-10';
  const u = (await chub.demande('CHUB.PROFILS.CREER', {
    entree: {
      label: 'Banc CHUB P6',
      userType: 'individuel',
      openingStock: 15000,
      openingDate: '2026-12-01',
      objective: 45000,
      anchorDay: 1,
      cycleStartDate: '2026-12-01',
    },
    contexte: { requestKey: 'bench-user-1' },
  })).donnees;
  const userId = u.userId;

  // Revenus et charges sur décembre 2026 (à clôturer) et janvier 2027 (ouvert).
  const entries = [
    { direction: 'income', label: 'Salaire déc', amount: 4200, date: '2026-12-02', status: 'realized', costCenterRef: 'std:salaires' },
    { direction: 'charge', label: 'Loyer déc', amount: 1100, date: '2026-12-05', status: 'realized', costCenterRef: 'std:logement' },
    { direction: 'charge', label: 'Courses déc', amount: 520, date: '2026-12-12', status: 'realized', costCenterRef: 'std:alimentation' },
    { direction: 'charge', label: 'Transport déc', amount: 140, date: '2026-12-18', status: 'realized', costCenterRef: 'std:transports' },
    { direction: 'income', label: 'Salaire jan', amount: 4200, date: '2027-01-02', status: 'realized', costCenterRef: 'std:salaires' },
    { direction: 'charge', label: 'Loyer jan', amount: 1100, date: '2027-01-05', status: 'realized', costCenterRef: 'std:logement' },
    { direction: 'charge', label: 'Courses jan', amount: 260, date: '2027-01-08', status: 'realized', costCenterRef: 'std:alimentation' },
    { direction: 'charge', label: 'Énergie jan', amount: 120, date: '2027-01-20', status: 'planned', costCenterRef: 'std:logement' },
    { direction: 'charge', label: 'Loisirs jan', amount: 180, date: '2027-01-25', status: 'planned', costCenterRef: 'std:loisirs' },
    { direction: 'charge', label: 'Abonnement mensuel', amount: 45, date: '2026-12-10', cadence: 'monthly', costCenterRef: 'std:logement' },
  ];
  for (let i = 0; i < entries.length; i += 1) {
    await chub.demande('CHUB.ENTREE.CREER', {
      entree: entries[i],
      contexte: { requestKey: `bench-entry-${i}` },
      userId,
    });
  }

  // Clôturer décembre 2026 pour disposer d'un historique figé + d'un cycle courant.
  const parcoursDec = (await chub.demande('CHUB.CLOTURE.PARCOURS.LIRE', { entree: { period: '2026-12' }, userId })).donnees;
  for (const pt of parcoursDec.openPoints ?? []) {
    await chub.demande('CHUB.CLOTURE.DECIDER', {
      entree: { periodKey: '2026-12', defer: { pointId: pt.id, toPeriodKey: '2027-01' } },
      userId,
    });
  }
  const apercuDec = (await chub.demande('CHUB.CLOTURE.APERCU.LIRE', { entree: { period: '2026-12' }, userId })).donnees;
  await chub.demande('CHUB.CLOTURE.FINALISER', {
    entree: { periodKey: '2026-12', expectedResultCents: apercuDec.resultCents },
    contexte: { requestKey: 'bench-close-2026-12' },
    userId,
  });

  // 3 projets (2 cycle + 1 patrimoine), tâches, parts et dépenses.
  let sampleLineId = null;
  const projets = [
    { title: 'Cuisine', amount: 3000, fundingSource: 'cycle', task: 'Poser le carrelage', share: 800, depense: 60 },
    { title: 'Vacances', amount: 2200, fundingSource: 'cycle', task: 'Billets', share: 600, depense: 210 },
    { title: 'Voiture', amount: 6000, fundingSource: 'patrimoine', task: 'Révision', share: 900, depense: 350 },
  ];
  for (let i = 0; i < projets.length; i += 1) {
    const p = projets[i];
    const prj = (await chub.demande('CHUB.PROJETS.CREER', {
      entree: { title: p.title, amount: p.amount, fundingSource: p.fundingSource },
      contexte: { requestKey: `bench-prj-${i}` },
      userId,
    })).donnees;
    const tsk = (await chub.demande('CHUB.TACHES.CREER', {
      entree: { projectId: prj.coreProjectId, title: p.task, plannedHours: 10 },
      contexte: { requestKey: `bench-tsk-${i}` },
      userId,
    })).donnees;
    const detail = (await chub.demande('CHUB.PROJETS.DETAIL.LIRE', {
      entree: { id: prj.coreProjectId },
      userId,
    })).donnees;
    await chub.demande('CHUB.TACHE.PART.DEFINIR', {
      entree: { budgetId: prj.budgetId, taskId: tsk.task.id, amount: p.share },
      contexte: { expectedRevision: detail.budget.revision },
      userId,
    });
    const op = (await chub.demande('CHUB.ENTREE.CREER', {
      entree: {
        direction: 'charge',
        label: `Achat ${p.title}`,
        amount: p.depense,
        date: '2027-01-12',
        status: 'planned',
        costCenterRef: 'std:logement',
        budgetId: prj.budgetId,
        taskId: tsk.task.id,
      },
      contexte: { requestKey: `bench-op-${i}` },
      userId,
    })).donnees;
    if (!sampleLineId) sampleLineId = op.operation.id;
  }

  // 2 objectifs datés.
  for (const [idx, g] of [
    { label: 'Apport immobilier', type: 'achat', date: '2028-06-01', targetToday: 20000 },
    { label: 'Épargne de sécurité', type: 'reserve', date: '2027-12-01', targetToday: 5000 },
  ].entries()) {
    await chub.demande('CHUB.OBJECTIFS.CREER', {
      entree: g,
      contexte: { requestKey: `bench-goal-${idx}` },
      userId,
    });
  }

  process.env.SOCLE_TODAY = '2027-01-15';
  return { userId, sampleLineId };
}

async function run() {
  const prevToday = process.env.SOCLE_TODAY;
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });

  try {
    const { userId, sampleLineId } = await seedDataset(chub);
    const targets = [
      { demande: 'CHUB.PILOTAGE.METEO.LIRE', route: '/api/bpm/meteo', entree: {} },
      { demande: 'CHUB.PILOTAGE.GESTION_VIE.LIRE', route: '/api/bpm/life-management', entree: { period: '2027-01' } },
      { demande: 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE', route: '/api/bpm/dashboard', entree: { period: '2027-01' } },
      { demande: 'CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE', route: '/api/bpm/reglements-par-cycle', entree: { cycles: 2 } },
      { demande: 'CHUB.CLOTURE.PARCOURS.LIRE', route: '/api/bpm/closing', entree: { period: '2027-01' } },
      { demande: 'CHUB.PILOTAGE.CHIFFRE.LIRE', route: '/api/bpm/figures', entree: { key: 'bpm.soldeAttendu', period: '2027-01' } },
      { demande: 'CHUB.MOUVEMENTS.LIGNE.DETAIL', route: '/api/bpm/lines', entree: { id: sampleLineId, period: '2027-01' } },
    ];

    const results = [];
    for (const target of targets) {
      // 1. Lecture à froid (après purge du cache en mémoire du store).
      socle.store.parts.clear();
      const tCold0 = performance.now();
      const coldRes = await chub.demande(target.demande, { entree: target.entree, userId });
      const coldMs = Number((performance.now() - tCold0).toFixed(2));
      if (coldRes.status !== 200) {
        throw new Error(`${target.demande} a échoué (HTTP ${coldRes.status}) : ${JSON.stringify(coldRes.body)}`);
      }
      const payloadBytes = Buffer.byteLength(JSON.stringify(coldRes.body), 'utf8');

      // 2. Lectures à chaud (N itérations via HTTP POST /api/chub/demande).
      const samples = [];
      for (let i = 0; i < ITERATIONS; i += 1) {
        const t0 = performance.now();
        const res = await chub.demande(target.demande, { entree: target.entree, userId });
        const dt = performance.now() - t0;
        if (res.status !== 200) throw new Error(`${target.demande} itération ${i} HTTP ${res.status}`);
        samples.push(dt);
      }
      samples.sort((a, b) => a - b);
      const meanMs = Number((samples.reduce((s, x) => s + x, 0) / samples.length).toFixed(2));
      const lots = socle.store.lotsDe?.(target.route) ?? [];

      results.push({
        demande: target.demande,
        lots: lots.length,
        coldMs,
        p50Ms: percentile(samples, 50),
        p95Ms: percentile(samples, 95),
        meanMs,
        payloadBytes,
      });
    }

    const report = {
      iterations: ITERATIONS,
      relectureStats: {
        commits: socle.store.stats.commits,
        relecturesSelectives: socle.store.stats.relecturesSelectives,
        lotsEpargnes: socle.store.stats.lotsEpargnes,
      },
      results,
    };

    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`Banc de mesure CHUB (${ITERATIONS} itérations à chaud par intention, 100 % POST /api/chub/demande) :`);
      console.table(results);
      console.log('Statistiques relecture sélective (planRelecture) :', report.relectureStats);
    }
  } finally {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
    if (prevToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prevToday;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
