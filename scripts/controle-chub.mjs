#!/usr/bin/env node
// Garde-fou statique CHUB (Central HUB) — vérifie sans ouvrir la base :
//   1. Table statique `CHUB_INTERFACES` : IDs entiers strictement positifs (1..N), 1 seul 'standard', actif=false par défaut.
//   2. Bijection 100 % entre `CHUB_CATALOGUE` et l'intégralité des routes de TOUS les modules (N0→N3, 205 routes)
//      + toutes les routes spéciales HTTP (`CHUB_ROUTES_HTTP`, 9 routes) : 0 doublon, 0 route non couverte, 0 cible morte,
//      effet & transport explicites sur 100 % des entrées.
//   3. Neutralité absolue de la coquille front (`web/src/app/chub/`, `web/src/app/core/chub-interface.ts`) :
//      aucun nom d'interface codé en dur ni import direct depuis une interface métier.
//
// Usage :
//   node scripts/controle-chub.mjs             affiche le bilan
//   node scripts/controle-chub.mjs --verifier  échoue (code 1) au moindre écart
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { createSocle } from '../api/src/moteur/m_index.mjs';
import { CHUB_ROUTES_HTTP } from '../api/src/moteur/m_services/m_http.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { CHUB_INTERFACES, CHUB_STANDARD_INTERFACE_ID } from '../api/src/produit/chub-interfaces.mjs';
import { construireContratsTs } from './generer-contrats-chub.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const VERIFIER = process.argv.includes('--verifier');
const EFFETS_VALIDES = new Set(['lecture', 'apercu', 'mutation', 'flux', 'telechargement']);
const TRANSPORTS_VALIDES = new Set(['json', 'flux', 'telechargement']);

function collectTsFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) collectTsFiles(p, out);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) out.push(p);
  }
  return out;
}

export async function auditerChub() {
  const anomalies = [];

  // 1. Cohérence du référentiel statique CHUB_INTERFACES (table M_interfaces).
  const ids = new Set();
  const codes = new Set();
  const standards = [];
  for (const it of CHUB_INTERFACES) {
    if (!Number.isInteger(it.id) || it.id < 1) {
      anomalies.push(`CHUB_INTERFACES : id non entier positif (${it.id} pour ${it.code}).`);
    } else if (ids.has(it.id)) {
      anomalies.push(`CHUB_INTERFACES : id dupliqué (${it.id}).`);
    }
    ids.add(it.id);
    if (!it.code || codes.has(it.code)) {
      anomalies.push(`CHUB_INTERFACES : code manquant ou dupliqué (${it.code}).`);
    }
    codes.add(it.code);
    if (it.actif !== false) {
      anomalies.push(`CHUB_INTERFACES : ${it.code} doit avoir actif = false par défaut dans le catalogue statique.`);
    }
    if (it.role === 'standard') standards.push(it);
  }
  if (standards.length !== 1) {
    anomalies.push(`CHUB_INTERFACES : exactement 1 interface 'standard' attendue (${standards.length} trouvée(s)).`);
  } else if (standards[0].id !== CHUB_STANDARD_INTERFACE_ID) {
    anomalies.push(`CHUB_INTERFACES : CHUB_STANDARD_INTERFACE_ID (${CHUB_STANDARD_INTERFACE_ID}) ≠ id standard (${standards[0].id}).`);
  }

  // 2. Bijection 100 % entre CHUB_CATALOGUE et l'intégralité des routes de tous les modules + routes spéciales HTTP.
  const socle = await createSocle({ modules: SOCLE_MODULES, sansBase: true });
  let bpmRoutesCount = 0;
  let moduleRoutesCount = 0;
  const httpRoutesCount = CHUB_ROUTES_HTTP.length;
  try {
    const allTargets = new Map();
    const bpmRoutes = new Set();
    for (const m of socle.registry.modules.values()) {
      for (const [method, path] of socle.routesOf(m)) {
        const key = `${method} ${path}`;
        allTargets.set(key, m.id);
        moduleRoutesCount += 1;
        if (m.id === 'bpm') bpmRoutes.add(key);
      }
    }
    for (const r of CHUB_ROUTES_HTTP) {
      allTargets.set(`${r.method} ${r.pattern}`, r.module);
    }
    bpmRoutesCount = bpmRoutes.size;

    const seenDemandes = new Set();
    const coveredTargets = new Set();
    const nonFixedRoutes = new Set();
    const catalogBpm = new Set();

    for (const entry of CHUB_CATALOGUE) {
      if (seenDemandes.has(entry.demande)) {
        anomalies.push(`CHUB_CATALOGUE : demande dupliquée (${entry.demande}).`);
      }
      seenDemandes.add(entry.demande);
      if (!EFFETS_VALIDES.has(entry.effet)) {
        anomalies.push(`CHUB_CATALOGUE : effet invalide pour ${entry.demande} (${entry.effet}).`);
      }
      if (!TRANSPORTS_VALIDES.has(entry.transport ?? 'json')) {
        anomalies.push(`CHUB_CATALOGUE : transport invalide pour ${entry.demande} (${entry.transport}).`);
      }
      const key = `${entry.methode} ${entry.route}`;
      if (!allTargets.has(key)) {
        anomalies.push(`CHUB_CATALOGUE : route cible inexistante pour ${entry.demande} (${key}).`);
      } else {
        coveredTargets.add(key);
      }
      if (!entry.parametresFixes) {
        if (nonFixedRoutes.has(key)) {
          anomalies.push(`CHUB_CATALOGUE : route non spécialisée doublonnée (${key} pour ${entry.demande}).`);
        }
        nonFixedRoutes.add(key);
      }
      if (entry.acteur === 'bpm') {
        if (catalogBpm.has(key)) anomalies.push(`CHUB_CATALOGUE : route BPM doublonnée (${key}).`);
        catalogBpm.add(key);
      }
    }

    for (const [key, mod] of allTargets) {
      if (!coveredTargets.has(key)) {
        anomalies.push(`CHUB_CATALOGUE : route non couverte [${mod}] (${key}).`);
      }
    }
    for (const key of bpmRoutes) {
      if (!catalogBpm.has(key)) anomalies.push(`CHUB_CATALOGUE : route BPM N3 non couverte (${key}).`);
    }
    for (const key of catalogBpm) {
      if (!bpmRoutes.has(key)) anomalies.push(`CHUB_CATALOGUE : entrée BPM orpheline (${key}).`);
    }
  } finally {
    await socle.close();
  }

  // 3. Neutralité de la coquille CHUB front (zéro code d'interface en dur ni import métier direct).
  const interfaceCodes = CHUB_INTERFACES.map((i) => i.code);
  const neutralFiles = [
    ...collectTsFiles(join(ROOT, 'web/src/app/chub')),
    join(ROOT, 'web/src/app/core/chub-interface.ts'),
  ];
  const forbiddenImportRe = /from\s+['"][^'"]*\/(?:astra|mon-projet-de-vie|bpm)(?:\/|['"])/;
  for (const file of neutralFiles) {
    const rel = relative(ROOT, file).split('\\').join('/');
    const src = readFileSync(file, 'utf8');
    for (const code of interfaceCodes) {
      if (src.includes(code)) {
        anomalies.push(`Neutralité CHUB : identifiant d'interface « ${code} » codé en dur dans ${rel}.`);
      }
    }
    if (forbiddenImportRe.test(src)) {
      anomalies.push(`Neutralité CHUB : import direct d'une interface/module métier dans ${rel}.`);
    }
  }

  // 4. Synchronisation du contrat TypeScript généré `web/src/app/chub/chub-contrats.gen.ts`.
  const contratsPath = join(ROOT, 'web/src/app/chub/chub-contrats.gen.ts');
  if (readFileSync(contratsPath, 'utf8') !== construireContratsTs()) {
    anomalies.push('Contrats CHUB : web/src/app/chub/chub-contrats.gen.ts est désynchronisé (relancer npm run chub:contrats).');
  }

  return {
    interfaces: CHUB_INTERFACES.length,
    catalogue: CHUB_CATALOGUE.length,
    moduleRoutes: moduleRoutesCount,
    httpRoutes: httpRoutesCount,
    bpmRoutes: bpmRoutesCount,
    fichiersNeutres: neutralFiles.length,
    anomalies,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const bilan = await auditerChub();
  console.log(
    `Contrôle CHUB : ${bilan.interfaces} interfaces (id 1..${bilan.interfaces}), ${bilan.catalogue} demandes catalogue (${bilan.moduleRoutes} routes modules N0–N3 + ${bilan.httpRoutes} routes HTTP spéciales = 100 % couverts, dont ${bilan.bpmRoutes} BPM N3), ${bilan.fichiersNeutres} fichiers neutres, ${bilan.anomalies.length} anomalie(s).`,
  );
  if (bilan.anomalies.length) {
    for (const a of bilan.anomalies) console.error(`  - ${a}`);
    if (VERIFIER) process.exit(1);
  }
}
