#!/usr/bin/env node
// Garde-fou statique CHUB (Central HUB) — Portes CI #1 et #2 (Tome 10 §19.1) — vérifie sans ouvrir la base :
//   1. Table statique `CHUB_INTERFACES` : IDs entiers strictement positifs (1..N), 1 seul 'standard', actif=false par défaut.
//   2. Bijection 100 % entre `CHUB_CATALOGUE` et l'intégralité des routes de TOUS les modules (N0→N3, 205 routes)
//      + toutes les routes spéciales HTTP (`CHUB_ROUTES_HTTP`, 9 routes) : 0 doublon, 0 route non couverte, 0 cible morte,
//      effet & transport explicites sur 100 % des entrées.
//   3. Neutralité absolue de la coquille front (`web/src/app/chub/`, `web/src/app/core/chub-interface.ts`) :
//      aucun nom d'interface codé en dur ni import direct depuis une interface métier.
//   4. Synchronisation stricte du contrat TypeScript généré `web/src/app/chub/chub-contrats.gen.ts`.
//   5. Porte #2 — Analyse statique navigateur : 0 `HttpClient`, 0 `EventSource`, 0 `XMLHttpRequest`,
//      0 `fetch(` (hors chargement local de police `navigation-preview-fonts.ts`) et 0 chaîne `/api/`
//      dans tout `web/src/app/**` (`.ts` et `.html`, hors tests `*.spec.ts`) en dehors de `web/src/app/chub/`.
//
// Usage :
//   node scripts/controle-chub.mjs             affiche le bilan
//   node scripts/controle-chub.mjs --verifier  échoue (code 1) au moindre écart
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { createSocle } from '../api/src/moteur/m_index.mjs';
import { CHUB_ROUTES_HTTP } from '../api/src/moteur/m_services/m_http.mjs';
import { MOTEURS_SECONDAIRES_MODULES, SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { CHUB_INTERFACES, CHUB_STANDARD_INTERFACE_ID } from '../api/src/produit/chub-interfaces.mjs';
import { FICHES } from '../shared/moteur/m_inscriptions.mjs';
import { construireContratsTs, construireInterfacesTs, construireNaturesTs } from './generer-contrats-chub.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const VERIFIER = process.argv.includes('--verifier');
const EFFETS_VALIDES = new Set(['lecture', 'apercu', 'mutation', 'flux', 'telechargement']);
const TRANSPORTS_VALIDES = new Set(['json', 'flux', 'telechargement']);

/** Unique exception statique admise pour `fetch(` : chargement d'actifs locaux CSS de polices (pas d'appel `/api/`). */
const FETCH_ASSET_ALLOWLIST = new Set(['web/src/app/navigation/navigation-preview-fonts.ts']);

function collectFiles(dir, predicate, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(p, predicate, out);
    else if (predicate(entry.name)) out.push(p);
  }
  return out;
}

const collectTsFiles = (dir) => collectFiles(dir, (n) => n.endsWith('.ts') && !n.endsWith('.spec.ts'));
const collectFrontSourceFiles = (dir) => collectFiles(dir, (n) => (n.endsWith('.ts') || n.endsWith('.html')) && !n.endsWith('.spec.ts'));

/** Retire les commentaires TS/HTML sans altérer les chaînes littérales afin de scanner uniquement le code exécutable. */
function retirerCommentaires(source, isHtml) {
  if (isHtml) return source.replace(/<!--[\s\S]*?-->/g, '');
  // Préserve les littéraux chaîne ('...', "...", `...`) et efface /* ... */ et // ...
  return source.replace(/(['"`])(?:\\.|(?!\1)[^\\])*\1|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (match, quote) => (quote ? match : ''));
}

/**
 * Porte CI #2 (Tome 10 §19.1) — Scanne un ensemble de fichiers `{ path, content }` et renvoie les violations hors CHUB.
 * Exporté pour permettre un test unitaire négatif prouvant que toute réintroduction d'appel direct est immédiatement bloquée.
 */
export function scannerCodeFrontChub(fichiers) {
  const violations = [];
  for (const { path: relPath, content } of fichiers) {
    const norm = relPath.split('\\').join('/');
    if (norm.startsWith('web/src/app/chub/')) continue;
    const isHtml = norm.endsWith('.html');
    const code = retirerCommentaires(content, isHtml);

    if (!isHtml && /\bHttpClient\b/.test(code)) {
      violations.push(`Porte #2 (hors CHUB) : utilisation directe de HttpClient interdite dans ${norm}.`);
    }
    if (!isHtml && /\bEventSource\b/.test(code)) {
      violations.push(`Porte #2 (hors CHUB) : utilisation directe de EventSource interdite dans ${norm}.`);
    }
    if (!isHtml && /\bXMLHttpRequest\b/.test(code)) {
      violations.push(`Porte #2 (hors CHUB) : utilisation directe de XMLHttpRequest interdite dans ${norm}.`);
    }
    if (!isHtml && !FETCH_ASSET_ALLOWLIST.has(norm)) {
      const hasGlobalFetch = /\b(?:window|globalThis|self)\s*\.\s*fetch\s*\(/.test(code);
      const codeSansMethodeFetch = code.replace(/\b(?:private|public|protected|override|async)\s+(?:async\s+)?fetch\s*\(/g, 'method_decl(');
      const hasBareFetch = /(?<![.\w$])fetch\s*\(/.test(codeSansMethodeFetch);
      if (hasGlobalFetch || hasBareFetch) {
        violations.push(`Porte #2 (hors CHUB) : appel direct fetch() interdit dans ${norm}.`);
      }
    }
    if (/['"`][^'"`]*\/api\/[^'"`]*['"`]/.test(code) || (isHtml && /\/api\//.test(code))) {
      violations.push(`Porte #2 (hors CHUB) : littéral de route '/api/...' interdit hors web/src/app/chub/ dans ${norm}.`);
    }
  }
  return violations;
}

/** @param {{ modules?: any[], catalogue?: readonly any[] }} [options] modules et catalogue à contrôler (essai d'une application de plus) */
/** `modules` et `catalogue` : ceux du site ; un test y ajoute une application d'essai. */
export async function auditerChub({ modules = SOCLE_MODULES, moteursSecondaires = MOTEURS_SECONDAIRES_MODULES, catalogue = CHUB_CATALOGUE } = {}) {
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

  // 2. Porte #1 : Bijection 100 % entre CHUB_CATALOGUE et l'intégralité des routes de tous les modules (Moteur 1 + moteurs secondaires) + routes spéciales HTTP.
  const socle = await createSocle({ modules, sansBase: true });
  const soclesSecondaires = await Promise.all(
    Object.entries(moteursSecondaires ?? {})
      .filter(([, mods]) => mods?.length)
      .map(async ([id, mods]) => [id, await createSocle({ modules: mods, sansBase: true })]),
  );
  /** Routes de chaque application (module de niveau 3) : leurs demandes portent l'identifiant du module en `acteur`. */
  const routesParApplication = new Map();
  let moduleRoutesCount = 0;
  const httpRoutesCount = CHUB_ROUTES_HTTP.length;
  try {
    const allTargets = new Map();
    for (const cibleSocle of [socle, ...soclesSecondaires.map(([, s]) => s)]) {
      for (const m of cibleSocle.registry.modules.values()) {
        if (m.level === 3) routesParApplication.set(m.id, new Set());
        for (const [method, path] of cibleSocle.routesOf(m)) {
          const key = `${method} ${path}`;
          allTargets.set(key, m.id);
          moduleRoutesCount += 1;
          routesParApplication.get(m.id)?.add(key);
        }
      }
    }
    for (const r of CHUB_ROUTES_HTTP) {
      allTargets.set(`${r.method} ${r.pattern}`, r.module);
    }

    const seenDemandes = new Set();
    const coveredTargets = new Set();
    const nonFixedRoutes = new Set();
    const demandesParApplication = new Map([...routesParApplication.keys()].map((id) => [id, new Set()]));

    for (const entry of catalogue) {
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
      const demandees = demandesParApplication.get(entry.acteur);
      if (demandees?.has(key)) anomalies.push(`CHUB_CATALOGUE : route de l'application ${entry.acteur} doublonnée (${key}).`);
      demandees?.add(key);
    }

    for (const [key, mod] of allTargets) {
      if (!coveredTargets.has(key)) {
        anomalies.push(`CHUB_CATALOGUE : route non couverte [${mod}] (${key}).`);
      }
    }
    for (const [id, routes] of routesParApplication) {
      const demandees = demandesParApplication.get(id);
      for (const key of routes) if (!demandees.has(key)) anomalies.push(`CHUB_CATALOGUE : route de l'application ${id} non couverte (${key}).`);
      for (const key of demandees) if (!routes.has(key)) anomalies.push(`CHUB_CATALOGUE : demande de l'application ${id} sans route (${key}).`);
    }
  } finally {
    await socle.close();
    for (const [, s] of soclesSecondaires) await s.close();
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
    // La table générée des contrats nomme chaque application propriétaire d'une demande (acteur, domaine, route) ; une
    // application peut porter le même code que son interface. Elle est vérifiée à part (`chub:contrats -- --verifier`).
    const generee = rel.endsWith('chub-contrats.gen.ts');
    for (const code of generee ? [] : interfaceCodes) {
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

  if (readFileSync(join(ROOT, 'web/src/app/platform/natures.gen.ts'), 'utf8') !== construireNaturesTs()) {
    anomalies.push('Natures : web/src/app/platform/natures.gen.ts est désynchronisé (relancer npm run chub:contrats).');
  }
  if (readFileSync(join(ROOT, 'web/src/app/platform/interfaces.gen.ts'), 'utf8') !== construireInterfacesTs()) {
    anomalies.push('Interfaces : web/src/app/platform/interfaces.gen.ts est désynchronisé avec les fiches des applications (relancer npm run chub:contrats).');
  }

  // 4 bis. Chaque demande a sa description (champs envoyés et reçus), et aucune description n'est orpheline.
  const decrites = new Set(Object.keys(JSON.parse(readFileSync(join(ROOT, 'api/test/contrat/champs-chub.json'), 'utf8'))));
  for (const e of catalogue) {
    if (!decrites.delete(e.demande)) anomalies.push(`Champs CHUB : ${e.demande} n'est pas décrite dans api/test/contrat/champs-chub.json (npm run contrat -- --maj).`);
  }
  for (const demande of decrites) anomalies.push(`Champs CHUB : ${demande} est décrite mais n'est plus au catalogue.`);

  // 5. Porte #2 : analyse statique navigateur (0 HttpClient / EventSource / XMLHttpRequest / fetch / '/api/' hors chub/).
  const frontFiles = collectFrontSourceFiles(join(ROOT, 'web/src/app')).map((file) => ({
    path: relative(ROOT, file).split('\\').join('/'),
    content: readFileSync(file, 'utf8'),
  }));
  anomalies.push(...scannerCodeFrontChub(frontFiles));

  return {
    interfaces: CHUB_INTERFACES.length,
    catalogue: catalogue.length,
    moduleRoutes: moduleRoutesCount,
    httpRoutes: httpRoutesCount,
    routesParApplication: Object.fromEntries([...routesParApplication].map(([id, routes]) => [id, routes.size])),
    fichiersNeutres: neutralFiles.length,
    fichiersFrontScannes: frontFiles.length,
    anomalies,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const bilan = await auditerChub();
  console.log(
    `Contrôle CHUB : ${bilan.interfaces} interfaces (id 1..${bilan.interfaces}), ${bilan.catalogue} demandes catalogue (${bilan.moduleRoutes} routes modules N0–N3 + ${bilan.httpRoutes} routes HTTP spéciales = 100 % couverts, dont ${Object.entries(bilan.routesParApplication).map(([id, n]) => `${n} pour l'application ${id}`).join(', ')}), ${bilan.fichiersNeutres} fichiers neutres, ${bilan.fichiersFrontScannes} fichiers front scannés (Porte #2), ${bilan.anomalies.length} anomalie(s).`,
  );
  if (bilan.anomalies.length) {
    for (const a of bilan.anomalies) console.error(`  - ${a}`);
    if (VERIFIER) process.exit(1);
  }
}
