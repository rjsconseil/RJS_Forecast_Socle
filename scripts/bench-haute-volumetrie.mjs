// Banc haute volumétrie & garde-fou EXPLAIN ANALYZE PostgreSQL 17 (Axe 5 — Priorité 4B) :
//   - Échelle `complete` (défaut CLI) : 10 800 opérations sur 10 ans (120 mois) + 3 profils concurrents
//   - Échelle `rapide` (utilisée par `api/test/bench-volumetrie.test.mjs` en CI) : 1 200 opérations sur 12 mois + 2 profils
//   - Mesure p50 / p95 réels via CHUB (`LISTER`, `HISTORIQUE`, `SYNTHESE`, `POSTES`, `ENTREE.CREER`) + concurrence multi-utilisateurs
//   - Contrôle automatique `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` sur les requêtes critiques PostgreSQL 17 (usage d'index & latence SQL)
//
// Usage :
//   SOCLE_PG_URL_ESSAIS=postgres://... npm run bench:volumetrie
//   SOCLE_PG_URL_ESSAIS=postgres://... npm run bench:volumetrie -- --echelle complete --verifier
//   SOCLE_PG_URL_ESSAIS=postgres://... npm run bench:volumetrie -- --echelle rapide --json --verifier
import { createServer } from 'node:http';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { ouvrirBaseEssai } from '../base-de-donnees/moteur/m_base_essai.mjs';
import { createSocle } from '../api/src/moteur/m_index.mjs';
import { createHttpHandler } from '../api/src/moteur/m_services/m_http.mjs';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const COMPACTE = { 'x-chub-enveloppe': 'compacte' };

const PROFILS_ECHELLE = {
  rapide: {
    mois: 12,
    opsParMois: 100, // 1 200 opérations sur 1 an
    utilisateursSecondaires: 1,
    iterationsLectures: 6,
    iterationsEcritures: 5,
    seuils: {
      lectureP95Ms: 1200,
      ecritureP95Ms: 250,
      explainMaxMs: 80,
      exigerIndexSiLignesSup: 500,
    },
  },
  complete: {
    mois: 120,
    opsParMois: 90, // 10 800 opérations sur 10 ans (120 cycles mensuels)
    utilisateursSecondaires: 2,
    iterationsLectures: 12,
    iterationsEcritures: 8,
    seuils: {
      lectureP95Ms: 2500,
      ecritureP95Ms: 200,
      explainMaxMs: 120,
      exigerIndexSiLignesSup: 1000,
    },
  },
  '50k': {
    mois: 120,
    opsParMois: 420, // 50 400 opérations sur 10 ans (120 cycles mensuels)
    utilisateursSecondaires: 2,
    iterationsLectures: 8,
    iterationsEcritures: 8,
    seuils: {
      lectureP95Ms: 4000,
      ecritureP95Ms: 500,
      explainMaxMs: 250,
      exigerIndexSiLignesSup: 1000,
    },
  },
};

const POSTES_CHARGE = ['std:alimentation', 'std:logement', 'std:transport', 'std:sante', 'std:loisirs', 'std:divers'];

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

function collecterNoeudsPlan(node, acc = []) {
  if (!node || typeof node !== 'object') return acc;
  acc.push(node['Node Type']);
  for (const child of node.Plans ?? []) collecterNoeudsPlan(child, acc);
  return acc;
}

function dateDansMois(annee, mois1a12, index) {
  const jour = 1 + (index % 25);
  return `${annee}-${String(mois1a12).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
}

/** Génère `mois × opsParMois` lignes bancaires réalistes se terminant en décembre 2026. */
function genererLignesMultiAnnees(mois, opsParMois) {
  const lignes = [];
  const totalMoisFin = 2026 * 12 + 11; // 2026-12 (0-indexé)
  for (let m = mois - 1; m >= 0; m -= 1) {
    const absMois = totalMoisFin - m;
    const annee = Math.floor(absMois / 12);
    const moisNum = (absMois % 12) + 1;
    for (let k = 0; k < opsParMois; k += 1) {
      const estRevenu = k % 15 === 0;
      lignes.push({
        date: dateDansMois(annee, moisNum, k),
        direction: estRevenu ? 'income' : 'charge',
        label: estRevenu ? `Revenu ${annee}-${moisNum} #${k}` : `Depense ${annee}-${moisNum} #${k}`,
        amount: estRevenu ? 1800 + (k % 400) : Number((9.5 + ((k * 7) % 140) + ((k % 99) / 100)).toFixed(2)),
        costCenterRef: estRevenu ? 'std:salaires' : POSTES_CHARGE[k % POSTES_CHARGE.length],
        fitId: `HV-${annee}${String(moisNum).padStart(2, '0')}-${k}`,
      });
    }
  }
  return lignes;
}

async function chronometrer(iterations, fn) {
  const mesures = [];
  for (let i = 0; i < iterations; i += 1) {
    const t0 = performance.now();
    await fn(i);
    mesures.push(performance.now() - t0);
  }
  mesures.sort((a, b) => a - b);
  return {
    iterations,
    minMs: Number(mesures[0].toFixed(2)),
    p50Ms: percentile(mesures, 50),
    p95Ms: percentile(mesures, 95),
    maxMs: Number(mesures[mesures.length - 1].toFixed(2)),
  };
}

/** Exécute le banc haute volumétrie complet ou rapide sur un schéma PostgreSQL 17 jetable. */
export async function executerBancVolumetrie({ echelle = 'complete', verifier = false } = {}) {
  const cfg = PROFILS_ECHELLE[echelle] ?? PROFILS_ECHELLE.complete;
  const prevToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = '2026-12-26';

  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES, partitionCache: 32 });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chubBrut = createChubClient({ base, catalogue: CHUB_CATALOGUE });

  const demander = async (code, options = {}) => {
    const r = await chubBrut.demande(code, { ...options, headers: COMPACTE });
    if (!r.ok) throw new Error(`${code} en échec (HTTP ${r.status}) : ${JSON.stringify(r.body)}`);
    return r.donnees;
  };

  try {
    // 1. Créer le profil lourd (10 ans ou 1 an) + les profils secondaires concurrents
    const creerProfil = async (idx) => {
      const res = await demander('CHUB.PROFILS.CREER', {
        entree: {
          label: `Volumétrie ${echelle} #${idx}`,
          userType: 'individuel',
          openingStock: 25000,
          openingDate: '2026-12-01',
          objective: 60000,
          anchorDay: 1,
          cycleStartDate: '2026-12-01',
        },
        contexte: { requestKey: `hv-user-${echelle}-${idx}` },
      });
      return { userId: res.userId, budgetId: res.budgetId };
    };

    const principal = await creerProfil(0);
    const secondaires = [];
    for (let u = 1; u <= cfg.utilisateursSecondaires; u += 1) {
      secondaires.push(await creerProfil(u));
    }

    // 2. Injection haute volumétrie par lots atomiques CHUB (500 écritures/lot = plafond natif de IMPORT.EXECUTER)
    const lignes = genererLignesMultiAnnees(cfg.mois, cfg.opsParMois);
    const tSeed0 = performance.now();
    let creees = 0;
    const TAILLE_LOT = 500;
    for (let offset = 0, lot = 0; offset < lignes.length; offset += TAILLE_LOT, lot += 1) {
      const tranche = lignes.slice(offset, offset + TAILLE_LOT);
      const res = await demander('CHUB.MOUVEMENTS.IMPORT.EXECUTER', {
        entree: { budgetId: principal.budgetId, ignorerDoublons: true, lignes: tranche },
        contexte: { requestKey: `hv-import-${echelle}-${lot}` },
        userId: principal.userId,
      });
      creees += res.createdCount;
    }
    // Alimenter un peu les profils secondaires pour que la sélectivité PostgreSQL reflète du multi-utilisateurs
    const lignesSecondaires = genererLignesMultiAnnees(2, 40);
    for (const [idx, sec] of secondaires.entries()) {
      await demander('CHUB.MOUVEMENTS.IMPORT.EXECUTER', {
        entree: { budgetId: sec.budgetId, ignorerDoublons: true, lignes: lignesSecondaires },
        contexte: { requestKey: `hv-sec-${echelle}-${idx}` },
        userId: sec.userId,
      });
    }
    const dureeInjectionMs = Number((performance.now() - tSeed0).toFixed(1));

    // Mettre à jour les statistiques PostgreSQL 17 avant les plans EXPLAIN ANALYZE
    const pool = socle.store.engine.pool;
    await pool.query('ANALYZE "MQ_operations", "M_journal", "MB_budgets", "M_partitions", "SY_credentials"');
    const nbOpsBase = Number((await pool.query('SELECT COUNT(*) AS n FROM "MQ_operations"')).rows[0].n);

    // 3. Mesures CHUB p50 / p95 sur la partition lourde
    // Chauffe courte du cache de partition puis mesures chronométrées
    await demander('CHUB.PILOTAGE.SYNTHESE.LIRE', { userId: principal.userId });
    const lectures = {
      'CHUB.MOUVEMENTS.REGISTRE.LIRE': await chronometrer(cfg.iterationsLectures, () =>
        demander('CHUB.MOUVEMENTS.REGISTRE.LIRE', { entree: { period: '2026-12' }, userId: principal.userId })),
      'CHUB.MOUVEMENTS.HISTORIQUE.LIRE': await chronometrer(cfg.iterationsLectures, () =>
        demander('CHUB.MOUVEMENTS.HISTORIQUE.LIRE', { userId: principal.userId })),
      'CHUB.PILOTAGE.SYNTHESE.LIRE': await chronometrer(cfg.iterationsLectures, () =>
        demander('CHUB.PILOTAGE.SYNTHESE.LIRE', { userId: principal.userId })),
      'CHUB.PILOTAGE.TABLEAU_BORD.LIRE': await chronometrer(cfg.iterationsLectures, () =>
        demander('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', { userId: principal.userId })),
    };

    const ecriture = await chronometrer(cfg.iterationsEcritures, (i) =>
      demander('CHUB.ENTREE.CREER', {
        entree: {
          direction: 'charge',
          label: `Écriture volumétrie #${i}`,
          amount: 19.9 + i,
          date: '2026-12-20',
          status: 'realized',
          costCenterRef: 'std:alimentation',
        },
        contexte: { requestKey: `hv-write-${echelle}-${i}` },
        userId: principal.userId,
      }));

    // 4. Concurrence multi-utilisateurs (lectures + écritures simultanées sur partitions distinctes)
    const tousProfils = [principal, ...secondaires];
    const tConc0 = performance.now();
    const resultatsConc = await Promise.all(
      tousProfils.flatMap((p, idx) => [
        demander('CHUB.PILOTAGE.SYNTHESE.LIRE', { userId: p.userId }),
        demander('CHUB.MOUVEMENTS.REGISTRE.LIRE', { entree: { period: '2026-12' }, userId: p.userId }),
        demander('CHUB.ENTREE.CREER', {
          entree: {
            direction: 'charge',
            label: `Concurrence #${idx}`,
            amount: 12.5,
            date: '2026-12-21',
            status: 'realized',
            costCenterRef: 'std:divers',
          },
          contexte: { requestKey: `hv-conc-${echelle}-${idx}` },
          userId: p.userId,
        }),
      ]),
    );
    const concurrence = {
      utilisateurs: tousProfils.length,
      requetesSimultanees: resultatsConc.length,
      erreurs: 0,
      dureeTotaleMs: Number((performance.now() - tConc0).toFixed(2)),
    };

    // 5. Garde-fou EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) sur les accès critiques PostgreSQL 17
    // Note : on force `enable_seqscan` normal mais sur une partition majoritaire (1 user = 95 % des lignes),
    // PG choisit légitimement Bitmap/Index ou SeqScan selon la sélectivité ; on vérifie donc la présence d'index
    // sur des critères sélectifs (`id`, `user_id` d'un utilisateur minoritaire, `login`, PK `M_partitions`).
    const userMinoritaire = secondaires[0]?.userId ?? principal.userId;
    const budgetMinoritaire = secondaires[0]?.budgetId ?? principal.budgetId;
    const reqsExplain = [
      {
        nom: 'MQ_operations par partition+budget (user sélectif)',
        sql: 'SELECT id, date, "amountCents" FROM "MQ_operations" WHERE user_id = $1 AND "budgetId" = $2',
        params: [userMinoritaire, budgetMinoritaire],
        exigerIndex: nbOpsBase >= cfg.seuils.exigerIndexSiLignesSup,
      },
      {
        nom: 'MQ_operations par clé primaire (id)',
        sql: 'SELECT id, label, "amountCents" FROM "MQ_operations" WHERE id = (SELECT id FROM "MQ_operations" LIMIT 1)',
        params: [],
        exigerIndex: nbOpsBase >= cfg.seuils.exigerIndexSiLignesSup,
      },
      {
        nom: 'M_journal fenêtre partition (ORDER BY seq DESC LIMIT 500)',
        sql: 'SELECT seq, command FROM "M_journal" WHERE user_id = $1 ORDER BY seq DESC LIMIT 500',
        params: [principal.userId],
        exigerIndex: false, // index ou tri rapide selon taille du journal
      },
      {
        nom: 'M_partitions par clé primaire (user_id)',
        sql: 'SELECT revision, updated_at FROM "M_partitions" WHERE user_id = $1',
        params: [principal.userId],
        exigerIndex: false, // table très petite (3 lignes) : PG peut faire SeqScan en < 0.05 ms
      },
    ];

    const explain = [];
    for (const q of reqsExplain) {
      const { rows } = await pool.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${q.sql}`, q.params);
      const doc = rows[0]['QUERY PLAN'][0];
      const execMs = Number((doc['Execution Time'] ?? 0).toFixed(3));
      const noeuds = collecterNoeudsPlan(doc.Plan);
      const utiliseIndex = noeuds.some((n) => /Index|Bitmap Heap Scan/i.test(n));
      const okTemps = execMs <= cfg.seuils.explainMaxMs;
      const okIndex = !q.exigerIndex || utiliseIndex;
      explain.push({
        nom: q.nom,
        executionMs: execMs,
        noeuds,
        utiliseIndex,
        exigerIndex: q.exigerIndex,
        ok: okTemps && okIndex,
      });
    }

    const mem = process.memoryUsage();
    const anomalies = [];
    for (const [nom, stats] of Object.entries(lectures)) {
      if (stats.p95Ms > cfg.seuils.lectureP95Ms) {
        anomalies.push(`${nom} p95=${stats.p95Ms}ms > seuil ${cfg.seuils.lectureP95Ms}ms`);
      }
    }
    if (ecriture.p95Ms > cfg.seuils.ecritureP95Ms) {
      anomalies.push(`CHUB.ENTREE.CREER p95=${ecriture.p95Ms}ms > seuil ${cfg.seuils.ecritureP95Ms}ms`);
    }
    for (const ex of explain) {
      if (!ex.ok) {
        anomalies.push(`EXPLAIN ${ex.nom} hors garde-fou (exec=${ex.executionMs}ms, index=${ex.utiliseIndex}, noeuds=${ex.noeuds.join('→')})`);
      }
    }

    const rapport = {
      echelle,
      mois: cfg.mois,
      operationsCreeesPrincipal: creees,
      operationsTotalesBase: nbOpsBase,
      dureeInjectionMs,
      debitInjectionOpsSec: Math.round((creees / Math.max(1, dureeInjectionMs)) * 1000),
      lectures,
      ecriture,
      concurrence,
      explain,
      memoireRssMo: Number((mem.rss / 1e6).toFixed(1)),
      anomalies,
      ok: anomalies.length === 0,
    };

    if (verifier && !rapport.ok) {
      throw new Error(`Banc haute volumétrie hors seuils :\n  - ${anomalies.join('\n  - ')}`);
    }
    return rapport;
  } finally {
    if (prevToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prevToday;
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  }
}

// Exécution CLI directe
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const verifier = args.includes('--verifier');
  const idx = args.indexOf('--echelle');
  const echelle = idx >= 0 && args[idx + 1] ? args[idx + 1] : 'complete';
  const rapport = await executerBancVolumetrie({ echelle, verifier });
  if (asJson) {
    console.log(JSON.stringify(rapport, null, 2));
  } else {
    console.log(`Banc haute volumétrie (${rapport.echelle}) : ${rapport.operationsCreeesPrincipal} ops sur ${rapport.mois} mois (base : ${rapport.operationsTotalesBase} ops)`);
    console.log(`  Injection CHUB : ${rapport.dureeInjectionMs} ms (${rapport.debitInjectionOpsSec} ops/s) · RSS ${rapport.memoireRssMo} Mo`);
    for (const [nom, s] of Object.entries(rapport.lectures)) {
      console.log(`  ${nom.padEnd(32)} p50=${s.p50Ms} ms · p95=${s.p95Ms} ms`);
    }
    console.log(`  ${'CHUB.ENTREE.CREER'.padEnd(32)} p50=${rapport.ecriture.p50Ms} ms · p95=${rapport.ecriture.p95Ms} ms`);
    console.log(`  Concurrence (${rapport.concurrence.utilisateurs} profils, ${rapport.concurrence.requetesSimultanees} req) : ${rapport.concurrence.dureeTotaleMs} ms, 0 erreur`);
    for (const ex of rapport.explain) {
      console.log(`  EXPLAIN [${ex.ok ? '✓' : '✗'}] ${ex.nom} : ${ex.executionMs} ms (${ex.noeuds.join(' → ')})`);
    }
    if (rapport.ok) console.log('✓ Tous les seuils haute volumétrie et plans EXPLAIN ANALYZE sont conformes.');
  }
}
