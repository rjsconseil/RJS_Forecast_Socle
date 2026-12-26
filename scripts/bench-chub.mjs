// Banc de mesure p50 / p95 par intention CHUB (Tome 10 §19.4 · Chantier P6.1) : lectures, poids des réponses et coût
// d'une écriture selon le nombre de mouvements du mois.
// Usage :
//   SOCLE_PG_URL_ESSAIS=postgres://... npm run chub:bench
//   SOCLE_PG_URL_ESSAIS=postgres://... node scripts/bench-chub.mjs --iterations 30 --json
//   … npm run chub:bench -- --verifier   (échoue au-delà des SEUILS ; lancé par les contrôles GitHub)
// Une demande refusée pendant la préparation du jeu d'essai arrête le banc : sans elle, il mesurerait une base vide.
import { createServer } from 'node:http';
import { performance } from 'node:perf_hooks';
import { ouvrirBaseEssai } from '../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../api/src/moteur/m_index.mjs';
import { createHttpHandler } from '../api/src/moteur/m_services/m_http.mjs';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { CHUB_INTERFACES } from '../api/src/produit/chub-interfaces.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const verifier = args.includes('--verifier');
const iterIdx = args.indexOf('--iterations');
const ITERATIONS = iterIdx >= 0 && Number(args[iterIdx + 1]) > 0 ? Number(args[iterIdx + 1]) : 30;

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

/** Le site demande cette enveloppe (web/src/app/chub/chub-client.service.ts) : le banc mesure ce qu'il reçoit. */
const COMPACTE = { 'x-chub-enveloppe': 'compacte' };
/** Réglages lus à l'ouverture du site, avec les textes de l'interface ouverte : la plus grosse réponse. */
const DEMARRAGE = 'CHUB.REGLAGES.BOOTSTRAP.LIRE';
/** Nombre de mouvements du mois aux deux points de mesure d'une écriture. */
const ECRITURES = { peu: 20, beaucoup: 300, mesures: 15 };
/**
 * Limites vérifiées. Le poids et la croissance ne dépendent pas de la machine : ils sont serrés. Les durées en dépendent
 * (une machine GitHub partagée est 2 à 3 fois plus lente qu'un poste) : elles n'arrêtent qu'une dérive franche.
 */
const SEUILS = {
  // 24 décembre 2026 : 505 123 octets pour BPM-Astra, 443 997 pour Mon projet de vie, 373 500 pour Budget Famille (632 673
  // pour chacune avant). Une interface ne reçoit que les textes communs et les siens : si la limite est dépassée,
  // chercher d'abord un texte envoyé à une interface qui ne l'affiche pas (api/src/produit/textes/paquets-des-interfaces.json).
  demarrageOctets: 520_000,
  lectureP50Ms: 150,
  ecritureP50Ms: 300,
  /** Durée d'une écriture avec beaucoup de mouvements, rapportée à la même avec peu de mouvements (3,4 avant correction). */
  croissanceEcriture: 2.5,
};

/** Client du banc : toute réponse autre qu'un succès arrête la mesure, avec la raison donnée par l'API. */
function clientStrict(chub) {
  return {
    async demande(code, options = {}) {
      const r = await chub.demande(code, { ...options, headers: COMPACTE });
      if (!r.ok) throw new Error(`${code} refusée (HTTP ${r.status}) : ${JSON.stringify(r.body)}`);
      return r;
    },
  };
}

async function seedDataset(chub) {
  // Décembre se saisit en décembre : un mois passé et non clôturé refuserait les mouvements du suivant.
  process.env.SOCLE_TODAY = '2026-12-31';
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
    { direction: 'charge', label: 'Transport déc', amount: 140, date: '2026-12-18', status: 'realized', costCenterRef: 'std:transport' },
    { direction: 'income', label: 'Salaire jan', amount: 4200, date: '2027-01-02', status: 'realized', costCenterRef: 'std:salaires' },
    { direction: 'charge', label: 'Loyer jan', amount: 1100, date: '2027-01-05', status: 'realized', costCenterRef: 'std:logement' },
    { direction: 'charge', label: 'Courses jan', amount: 260, date: '2027-01-08', status: 'realized', costCenterRef: 'std:alimentation' },
    { direction: 'charge', label: 'Énergie jan', amount: 120, date: '2027-01-20', status: 'planned', costCenterRef: 'std:logement' },
    { direction: 'charge', label: 'Loisirs jan', amount: 180, date: '2027-01-25', status: 'planned', costCenterRef: 'std:loisirs' },
    { direction: 'charge', label: 'Abonnement mensuel', amount: 45, date: '2026-12-10', cadence: 'monthly', costCenterRef: 'std:logement' },
  ];
  const saisir = async (/** @type {(e: { date: string }) => boolean} */ choix) => {
    for (const [i, entree] of entries.entries()) {
      if (choix(entree)) await chub.demande('CHUB.ENTREE.CREER', { entree, contexte: { requestKey: `bench-entry-${i}` }, userId });
    }
  };
  await saisir((e) => e.date < '2027-01-01');

  // Clôturer décembre 2026 pour disposer d'un historique figé + d'un cycle courant.
  process.env.SOCLE_TODAY = '2027-01-10';
  const lireParcours = async () => (await chub.demande('CHUB.CLOTURE.PARCOURS.LIRE', { entree: { period: '2026-12' }, userId })).donnees;
  let parcoursDec = await lireParcours();
  for (const pt of parcoursDec.points.filter((p) => p.state === 'open')) {
    await chub.demande('CHUB.CLOTURE.DECIDER', {
      entree: { periodKey: '2026-12', defer: { pointId: pt.id, toPeriodKey: '2027-01' } },
      contexte: { expectedRevision: parcoursDec.cycleRevision },
      userId,
    });
    parcoursDec = await lireParcours();
  }
  const apercuDec = (await chub.demande('CHUB.CLOTURE.APERCU.LIRE', { entree: { period: '2026-12' }, userId })).donnees;
  await chub.demande('CHUB.CLOTURE.FINALISER', {
    entree: { periodKey: '2026-12', expectedResultCents: apercuDec.resultCents },
    contexte: { requestKey: 'bench-close-2026-12' },
    userId,
  });

  await saisir((e) => e.date >= '2027-01-01');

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
    { label: 'Épargne de sécurité', type: 'securite', date: '2027-12-01', targetToday: 5000 },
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

/** Médiane d'une écriture quand le mois compte peu puis beaucoup de mouvements. */
async function mesurerEcritures(chub, userId) {
  let n = 0;
  const ecrire = async () => {
    n += 1;
    const t0 = performance.now();
    await chub.demande('CHUB.ENTREE.CREER', {
      entree: { direction: 'charge', label: `Achat du mois ${n}`, amount: 1, date: `2027-01-${String(1 + (n % 15)).padStart(2, '0')}`, status: 'realized', costCenterRef: 'std:logement' },
      contexte: { requestKey: `bench-ecriture-${n}` },
      userId,
    });
    return performance.now() - t0;
  };
  /** @type {Record<string, number>} */
  const medianes = {};
  for (const point of /** @type {const} */ (['peu', 'beaucoup'])) {
    while (n < ECRITURES[point] - ECRITURES.mesures) await ecrire();
    const samples = [];
    while (n < ECRITURES[point]) samples.push(await ecrire());
    medianes[point] = percentile(samples.sort((a, b) => a - b), 50);
  }
  return {
    [`a${ECRITURES.peu}`]: medianes.peu,
    [`a${ECRITURES.beaucoup}`]: medianes.beaucoup,
    croissance: Number((medianes.beaucoup / medianes.peu).toFixed(2)),
  };
}

/** Mesures au-delà des limites, en phrases. */
function controler(results, ecritures) {
  const enEcriture = ecritures[`a${ECRITURES.beaucoup}`];
  const demarrages = results.filter((r) => r.interface);
  return [
    ...results.filter((r) => r.p50Ms > SEUILS.lectureP50Ms).map((r) => `${r.demande} : ${r.p50Ms} ms, limite ${SEUILS.lectureP50Ms} ms`),
    ...demarrages.filter((r) => r.payloadBytes > SEUILS.demarrageOctets).map((r) => `${r.demande} (${r.interface}) : ${r.payloadBytes} octets avant compression, limite ${SEUILS.demarrageOctets}`),
    ...(enEcriture > SEUILS.ecritureP50Ms ? [`écriture avec ${ECRITURES.beaucoup} mouvements : ${enEcriture} ms, limite ${SEUILS.ecritureP50Ms} ms`] : []),
    ...(ecritures.croissance > SEUILS.croissanceEcriture ? [`écriture ${ecritures.croissance} fois plus lente avec ${ECRITURES.beaucoup} mouvements qu'avec ${ECRITURES.peu}, limite ${SEUILS.croissanceEcriture}`] : []),
  ];
}

async function run() {
  const prevToday = process.env.SOCLE_TODAY;
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chub = clientStrict(createChubClient({ base, catalogue: CHUB_CATALOGUE }));

  try {
    const { userId, sampleLineId } = await seedDataset(chub);
    const targets = [
      ...CHUB_INTERFACES.map(({ code }) => ({ demande: DEMARRAGE, interface: code, route: '/api/reglages/bootstrap', entree: { interface: code } })),
      { demande: 'CHUB.PILOTAGE.METEO.LIRE', route: '/api/mon-projet-de-vie/meteo', entree: {} },
      { demande: 'CHUB.PILOTAGE.GESTION_VIE.LIRE', route: '/api/mon-projet-de-vie/life-management', entree: { period: '2027-01' } },
      { demande: 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE', route: '/api/mon-projet-de-vie/dashboard', entree: { period: '2027-01' } },
      { demande: 'CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE', route: '/api/mon-projet-de-vie/reglements-par-cycle', entree: { cycles: 2 } },
      { demande: 'CHUB.CLOTURE.PARCOURS.LIRE', route: '/api/mon-projet-de-vie/closing', entree: { period: '2027-01' } },
      { demande: 'CHUB.PILOTAGE.CHIFFRE.LIRE', route: '/api/mon-projet-de-vie/figures', entree: { key: 'bpm.soldeAttendu', period: '2027-01' } },
      { demande: 'CHUB.MOUVEMENTS.LIGNE.DETAIL', route: '/api/mon-projet-de-vie/lines', entree: { id: sampleLineId, period: '2027-01' } },
    ];

    const results = [];
    for (const target of targets) {
      // 1. Lecture à froid (après purge du cache en mémoire du store).
      socle.store.parts.clear();
      const tCold0 = performance.now();
      const coldRes = await chub.demande(target.demande, { entree: target.entree, userId });
      const coldMs = Number((performance.now() - tCold0).toFixed(2));
      const payloadBytes = Buffer.byteLength(JSON.stringify(coldRes.enveloppe), 'utf8');
      const compressedBytes = Number(coldRes.headers.get('content-length'));

      // 2. Lectures à chaud (N itérations via HTTP POST /api/chub/demande).
      const samples = [];
      for (let i = 0; i < ITERATIONS; i += 1) {
        const t0 = performance.now();
        await chub.demande(target.demande, { entree: target.entree, userId });
        samples.push(performance.now() - t0);
      }
      samples.sort((a, b) => a - b);
      const meanMs = Number((samples.reduce((s, x) => s + x, 0) / samples.length).toFixed(2));
      const lots = socle.store.lotsDe?.(target.route) ?? [];

      results.push({
        demande: target.demande,
        ...(target.interface ? { interface: target.interface } : {}),
        lots: lots.length,
        coldMs,
        p50Ms: percentile(samples, 50),
        p95Ms: percentile(samples, 95),
        meanMs,
        payloadBytes,
        compressedBytes,
      });
    }

    const ecritures = await mesurerEcritures(chub, userId);
    const depassements = controler(results, ecritures);
    const report = {
      iterations: ITERATIONS,
      ecritures,
      seuils: SEUILS,
      depassements,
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
      console.log('Écriture (ms, médiane) selon le nombre de mouvements du mois :', ecritures);
      console.log('Statistiques relecture sélective (planRelecture) :', report.relectureStats);
    }
    if (verifier && depassements.length) throw new Error(`Banc CHUB au-delà des limites :\n- ${depassements.join('\n- ')}`);
    if (verifier) console.log('Banc CHUB dans les limites.');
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
