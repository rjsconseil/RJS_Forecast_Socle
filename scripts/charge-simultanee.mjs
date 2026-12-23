// Charge à plusieurs, puis contrôle d'intégrité : des profils travaillent en même temps, chacun ouvert dans deux fenêtres
// branchées sur deux serveurs différents, qui partagent une base d'essai jetable.
//   - chaque tour écrit un mouvement (envoyé deux fois avec la même clé, comme un double-clic) puis lit trois écrans ;
//   - ce qu'une fenêtre écrit doit être lu aussitôt par l'autre ;
//   - à la fin, chaque profil a exactement ses mouvements, et tous les contrôles d'intégrité de la nuit passent.
// Usage : SOCLE_PG_URL_ESSAIS=postgres://... npm run charge -- [--profils 10] [--tours 8] [--verifier]
//   --verifier : échoue aussi au-delà des SEUILS de durée (contrôles GitHub). Un écart de données échoue toujours.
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
const nombre = (nom, defaut) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? Number(args[i + 1]) : defaut; };
const PROFILS = nombre('profils', 10);
const TOURS = nombre('tours', 8);
/** Larges : une machine GitHub partagée porte à la fois les deux serveurs, la base et les clients. */
const SEUILS = { lectureP95Ms: 4000, ecritureP95Ms: 8000 };
const JOUR = '2026-12-15';
const PERIODE = '2026-12';

const percentile = (mesures, p) => {
  const tri = [...mesures].sort((a, b) => a - b);
  return Math.round(tri[Math.max(0, Math.ceil((p / 100) * tri.length) - 1)] ?? 0);
};

async function ouvrirServeur(url) {
  const socle = await createSocle({ pgUrl: url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', () => r(null)));
  const adresse = /** @type {import('node:net').AddressInfo} */ (server.address());
  const chub = createChubClient({ base: `http://127.0.0.1:${adresse.port}`, catalogue: CHUB_CATALOGUE });
  return {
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

const depenses = async (serveur, userId) => {
  const { operations } = await serveur.demande('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', { entree: { period: PERIODE }, userId });
  return operations.map((o) => o.label).filter((l) => l.startsWith('Achat ')).sort();
};

async function run() {
  const avant = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = JOUR;
  const essai = await ouvrirBaseEssai();
  const serveurs = [];
  const lectures = [];
  const ecritures = [];
  const ecarts = [];
  const chrono = async (mesures, fn) => { const t = performance.now(); const r = await fn(); mesures.push(performance.now() - t); return r; };
  try {
    serveurs.push(await ouvrirServeur(essai.url), await ouvrirServeur(essai.url));
    const profils = await Promise.all(Array.from({ length: PROFILS }, async (_, i) => {
      const { userId } = await serveurs[i % 2].demande('CHUB.PROFILS.CREER', {
        entree: { label: `Charge ${i}`, userType: 'individuel', openingStock: 1000 * i, openingDate: '2026-12-01', anchorDay: 1, cycleStartDate: '2026-12-01' },
        contexte: { requestKey: `charge-profil-${i}` },
      });
      return userId;
    }));

    const debut = performance.now();
    await Promise.all(profils.flatMap((userId, p) => serveurs.map(async (serveur, f) => {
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
    })));
    const dureeMs = Math.round(performance.now() - debut);

    for (const [p, userId] of profils.entries()) {
      const attendus = [0, 1].flatMap((f) => Array.from({ length: TOURS }, (_, t) => `Achat ${p}-${f}-${String(t).padStart(2, '0')}`)).sort();
      for (const serveur of serveurs) {
        const lus = await depenses(serveur, userId);
        if (JSON.stringify(lus) !== JSON.stringify(attendus)) ecarts.push(`Profil ${p} : ${lus.length} mouvements lus, ${attendus.length} attendus`);
      }
    }
    const integrite = await controlerIntegrite(essai.url);
    const bilan = {
      profils: PROFILS, fenetres: PROFILS * 2, demandes: lectures.length + ecritures.length * 2, dureeMs,
      lectureMs: { p50: percentile(lectures, 50), p95: percentile(lectures, 95) },
      ecritureMs: { p50: percentile(ecritures, 50), p95: percentile(ecritures, 95) },
      ecarts, integrite,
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
