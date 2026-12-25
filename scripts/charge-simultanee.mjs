// Charge à plusieurs, puis contrôle d'intégrité : des profils travaillent en même temps, chacun ouvert dans deux fenêtres
// branchées sur deux serveurs différents, qui partagent une base d'essai jetable.
//   - mode standard (CI)  : 10 profils, 8 tours, 0 pré-chargement (~4 s) ;
//   - mode haute charge   : `--haute-charge` (100 profils, 10 000 opérations pré-chargées, vagues de 20 profils / 40 fenêtres
//                           sur 2 serveurs avec pression cache LRU `SOCLE_PARTITION_CACHE=64`, télémétrie mémoire et intégrité).
// Usage :
//   SOCLE_PG_URL_ESSAIS=postgres://... npm run charge -- [--profils 10] [--tours 8] [--operations 0] [--concurrence 10] [--verifier]
//   SOCLE_PG_URL_ESSAIS=postgres://... npm run charge:haute
import { createServer } from 'node:http';
import { performance } from 'node:perf_hooks';
import { ouvrirBaseEssai } from '../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../api/src/moteur/m_index.mjs';
import { createHttpHandler } from '../api/src/moteur/m_services/m_http.mjs';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { controlerIntegrite } from './exploitation/nuit.mjs';

const args = process.argv.slice(2);
const hauteCharge = args.includes('--haute-charge');
const nombre = (nom, defaut) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? Number(args[i + 1]) : defaut; };
const PROFILS = nombre('profils', hauteCharge ? 100 : 10);
const TOURS = nombre('tours', hauteCharge ? 2 : 8);
const OPERATIONS_INIT = nombre('operations', hauteCharge ? 10000 : 0);
const CONCURRENCE = Math.max(1, Math.min(PROFILS, nombre('concurrence', hauteCharge ? 20 : PROFILS)));
/** Larges : une machine GitHub partagée porte à la fois les deux serveurs, la base et les clients. */
const SEUILS = hauteCharge
  ? { lectureP95Ms: 5000, ecritureP95Ms: 10000 }
  : { lectureP95Ms: 4000, ecritureP95Ms: 8000 };
const JOUR = '2026-12-15';
const PERIODE = '2026-12';

const percentile = (mesures, p) => {
  const tri = [...mesures].sort((a, b) => a - b);
  return Math.round(tri[Math.max(0, Math.ceil((p / 100) * tri.length) - 1)] ?? 0);
};

const memoireMo = () => {
  const m = process.memoryUsage();
  return { rss: Math.round(m.rss / (1024 * 1024)), heapUsed: Math.round(m.heapUsed / (1024 * 1024)) };
};

async function ouvrirServeur(url) {
  const socle = await createSocle({ pgUrl: url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', () => r(null)));
  const adresse = /** @type {import('node:net').AddressInfo} */ (server.address());
  const chub = createChubClient({ base: `http://127.0.0.1:${adresse.port}`, catalogue: CHUB_CATALOGUE });
  return {
    socle,
    async demande(code, options) {
      const r = await chub.demande(code, options);
      if (!r.ok) throw new Error(`${code} refusée (HTTP ${r.status}) : ${JSON.stringify(r.body)}`);
      return r.donnees;
    },
    async fermer() {
      await handler.close();
      server.closeAllConnections?.();
      await new Promise((r) => server.close(r));
      await socle.close();
    },
  };
}

/** Exécute une liste de tâches par vagues bornées (évite la saturation du pool local en mode haute charge). */
async function parVagues(elements, concurrence, fn) {
  const resultats = new Array(elements.length);
  let curseur = 0;
  const travailleurs = Array.from({ length: Math.min(concurrence, elements.length) }, async () => {
    while (curseur < elements.length) {
      const i = curseur++;
      resultats[i] = await fn(elements[i], i);
    }
  });
  await Promise.all(travailleurs);
  return resultats;
}

const depenses = async (serveur, userId) => {
  const { operations } = await serveur.demande('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', { entree: { period: PERIODE }, userId });
  return operations.map((o) => o.label).filter((l) => l.startsWith('Achat ')).sort();
};

/** Pré-charge `totalOps` mouvements réels (par transactions Object Management groupées par profil) pour le banc haute charge. */
async function prechargerOperations(socle, profils, totalOps) {
  if (totalOps <= 0) return { creees: 0, dureeMs: 0 };
  const t0 = performance.now();
  const baseParProfil = Math.floor(totalOps / profils.length);
  const reste = totalOps % profils.length;
  let creees = 0;
  const postes = ['std:logement', 'std:alimentation', 'std:transport', 'std:sante', 'std:loisirs', 'std:divers'];
  await parVagues(profils, Math.min(8, profils.length), async ({ userId, budgetId }, p) => {
    const n = baseParProfil + (p < reste ? 1 : 0);
    if (n <= 0) return;
    await socle.om.command('seedChargeBulk', { userId }, { requestKey: `bulk-ops-${p}` }, (tx) => {
      const ids = [];
      for (let k = 0; k < n; k += 1) {
        const jourNum = 1 + (k % 28);
        const jour = String(jourNum).padStart(2, '0');
        const d = `${PERIODE}-${jour}`;
        const realise = jourNum <= 15;
        const montant = 10 + (k % 90);
        const op = socle.modules.budget.buildOperation(tx, {
          budgetId,
          direction: k % 10 === 0 ? 'income' : 'charge',
          label: `Historique ${p}-${k}`,
          amount: montant,
          date: d,
          ...(realise ? { realizedDate: d, realizedAmount: montant } : {}),
          status: realise ? 'realized' : 'planned',
          costCenterRef: k % 10 === 0 ? 'std:salaires' : postes[k % postes.length],
        });
        ids.push(op.id);
      }
      return { count: ids.length };
    }, { creation: true });
    creees += n;
  });
  return { creees, dureeMs: Math.round(performance.now() - t0) };
}

async function run() {
  const avant = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = JOUR;
  const essai = await ouvrirBaseEssai();
  const serveurs = [];
  const lectures = [];
  const ecritures = [];
  const ecarts = [];
  let rssMax = 0;
  let heapUsedMax = 0;
  const releverMemoire = () => {
    const m = memoireMo();
    if (m.rss > rssMax) rssMax = m.rss;
    if (m.heapUsed > heapUsedMax) heapUsedMax = m.heapUsed;
  };
  const chrono = async (mesures, fn) => { const t = performance.now(); const r = await fn(); mesures.push(performance.now() - t); return r; };
  try {
    serveurs.push(await ouvrirServeur(essai.url), await ouvrirServeur(essai.url));
    releverMemoire();
    const profils = await parVagues(Array.from({ length: PROFILS }, (_, i) => i), Math.min(CONCURRENCE, 16), async (i) => {
      const r = await serveurs[i % 2].demande('CHUB.PROFILS.CREER', {
        entree: { label: `Charge ${i}`, userType: 'individuel', openingStock: 1000 * i, openingDate: '2026-12-01', anchorDay: 1, cycleStartDate: '2026-12-01' },
        contexte: { requestKey: `charge-profil-${i}` },
      });
      return { userId: r.userId, budgetId: r.budgetId };
    });

    const prechargement = await prechargerOperations(serveurs[0].socle, profils, OPERATIONS_INIT);
    releverMemoire();

    const debut = performance.now();
    await parVagues(profils, CONCURRENCE, async ({ userId }, p) => {
      await Promise.all(serveurs.map(async (serveur, f) => {
        const autre = serveurs[1 - f];
        for (let t = 0; t < TOURS; t += 1) {
          const nom = `Achat ${p}-${f}-${String(t).padStart(2, '0')}`;
          const envoyer = () => serveur.demande('CHUB.ENTREE.CREER', {
            entree: { direction: 'charge', label: nom, amount: t + 1, date: '2026-12-10', status: 'realized', costCenterRef: 'std:logement' },
            contexte: { requestKey: `charge-${p}-${f}-${t}` }, userId,
          });
          await chrono(ecritures, () => Promise.all([envoyer(), envoyer()]));
          if (!(await chrono(lectures, () => depenses(autre, userId))).includes(nom)) ecarts.push(`${nom} : écrit dans une fenêtre, absent de l'autre`);
          await chrono(lectures, () => serveur.demande('CHUB.PILOTAGE.GESTION_VIE.LIRE', { entree: { period: PERIODE }, userId }));
          await chrono(lectures, () => serveur.demande('CHUB.PILOTAGE.METEO.LIRE', { entree: {}, userId }));
        }
      }));
      releverMemoire();
    });
    const dureeMs = Math.round(performance.now() - debut);

    await parVagues(profils, Math.min(CONCURRENCE, 16), async ({ userId }, p) => {
      const attendus = [0, 1].flatMap((f) => Array.from({ length: TOURS }, (_, t) => `Achat ${p}-${f}-${String(t).padStart(2, '0')}`)).sort();
      for (const serveur of serveurs) {
        const lus = await depenses(serveur, userId);
        if (JSON.stringify(lus) !== JSON.stringify(attendus)) ecarts.push(`Profil ${p} : ${lus.length} mouvements lus, ${attendus.length} attendus`);
      }
    });
    const integrite = await controlerIntegrite(essai.url);
    releverMemoire();
    const bilan = {
      mode: hauteCharge ? 'haute-charge' : 'standard',
      profils: PROFILS,
      concurrenceProfils: CONCURRENCE,
      fenetresActives: CONCURRENCE * 2,
      operationsInitiales: prechargement.creees,
      operationsFinales: prechargement.creees + PROFILS * 2 * TOURS,
      prechargementMs: prechargement.dureeMs,
      demandes: lectures.length + ecritures.length * 2,
      dureeMs,
      lectureMs: { p50: percentile(lectures, 50), p95: percentile(lectures, 95), max: percentile(lectures, 100) },
      ecritureMs: { p50: percentile(ecritures, 50), p95: percentile(ecritures, 95), max: percentile(ecritures, 100) },
      memoireMo: { rssMax, heapUsedMax },
      cacheServeurs: serveurs.map((s) => s.socle.store.metrics()),
      ecarts,
      integrite,
    };
    console.log(JSON.stringify(bilan, null, 2));
    const refus = [
      ...ecarts,
      ...integrite.anomalies.map((a) => `${a.regle} : ${a.message}`),
      ...(args.includes('--verifier') && bilan.lectureMs.p95 > SEUILS.lectureP95Ms ? [`lecture p95 ${bilan.lectureMs.p95} ms, limite ${SEUILS.lectureP95Ms} ms`] : []),
      ...(args.includes('--verifier') && bilan.ecritureMs.p95 > SEUILS.ecritureP95Ms ? [`écriture p95 ${bilan.ecritureMs.p95} ms, limite ${SEUILS.ecritureP95Ms} ms`] : []),
    ];
    if (refus.length) throw new Error(`Charge à plusieurs refusée :\n- ${refus.join('\n- ')}`);
  } finally {
    for (const s of serveurs) await s.fermer();
    await essai.supprimer();
    if (avant === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = avant;
  }
}

run().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
