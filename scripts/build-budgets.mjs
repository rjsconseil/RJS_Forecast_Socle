#!/usr/bin/env node
// Contrôle automatisé des budgets de bundle et de l'isolation paresseuse des interfaces (Lot 3A).
// Garantit :
//   1. Le bundle initial (main-*.js + styles-*.css) reste sous les plafonds stricts (brut et gzip) ;
//   2. Aucune interface inactive (Famille, Financement, Administration, Navigation, Object Management)
//      ne fuit dans le chunk initial chargé par la coquille neutre `/forecast`.
// Usage : npm run build && npm run build:budgets
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = path.resolve(import.meta.dirname, '../web/dist/web/browser');
const LIMITES = Object.freeze({
  initialJsRawKb: 850,
  initialJsGzipKb: 220,
  initialCssRawKb: 320,
  initialCssGzipKb: 50,
  initialTotalRawKb: 1100,
  initialTotalGzipKb: 260,
});

// Marqueurs de sélecteurs/gabarits d'interfaces qui doivent impérativement rester dans des chunks paresseux (jamais dans main-*.js).
const MARQUEURS_INTERDITS_DANS_INITIAL = Object.freeze([
  { nom: 'Budget Famille (cadre)', motif: /famille-cadre|fam-bandeau-foyer/ },
  { nom: 'Application Financement (page)', motif: /financer-page|fin-panneau/ },
  { nom: 'Pilotage Programme (Cadre 1 + Cadre 2)', motif: /programme-cadre|suite-shell/ },
  { nom: 'Maintenance, MCO et Supervision (cadres)', motif: /exp-(maintenance|mco|supervision)-cadre/ },
  { nom: 'Ticketing Forecast (cadre)', motif: /ticketing-cadre/ },
  { nom: 'Connaissance Forecast (cadre)', motif: /connaissance-cadre/ },
  { nom: 'Administration (page modules)', motif: /app-admin-module/ },
  { nom: 'Administration (page interfaces)', motif: /app-admin-interfaces/ },
  { nom: 'Navigation system (atelier)', motif: /rjs-navigation-settings/ },
  { nom: 'Object Management (inspecteur)', motif: /app-object-management/ },
]);

if (!fs.existsSync(DIST) || !fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('✗ Build introuvable dans web/dist/web/browser : lancer d’abord « npm run build ».');
  process.exit(1);
}

const indexHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const fichiers = fs.readdirSync(DIST);
const refs = new Set([
  ...[...indexHtml.matchAll(/src="(main-[^"]+\.js)"/g)].map((m) => m[1]),
  ...[...indexHtml.matchAll(/href="(styles-[^"]+\.css)"/g)].map((m) => m[1]),
]);
const initiauxJs = [...refs].filter((f) => f.endsWith('.js'));
const initiauxCss = [...refs].filter((f) => f.endsWith('.css'));

const taille = (nom) => {
  const buf = fs.readFileSync(path.join(DIST, nom));
  return { nom, rawKb: +(buf.length / 1024).toFixed(2), gzipKb: +(gzipSync(buf).length / 1024).toFixed(2), contenu: buf.toString('utf8') };
};

const jsStats = initiauxJs.map(taille);
const cssStats = initiauxCss.map(taille);
const lazyJs = fichiers.filter((f) => f.endsWith('.js') && !refs.has(f) && f !== 'sw.js');

const sum = (xs, k) => +(xs.reduce((n, x) => n + x[k], 0)).toFixed(2);
const jsRaw = sum(jsStats, 'rawKb');
const jsGzip = sum(jsStats, 'gzipKb');
const cssRaw = sum(cssStats, 'rawKb');
const cssGzip = sum(cssStats, 'gzipKb');
const totalRaw = +(jsRaw + cssRaw).toFixed(2);
const totalGzip = +(jsGzip + cssGzip).toFixed(2);

const anomalies = [];
if (!jsStats.length) anomalies.push('Aucun chunk initial main-*.js référencé par index.html.');
if (!cssStats.length) anomalies.push('Aucune feuille initiale styles-*.css référencée par index.html.');
if (jsRaw > LIMITES.initialJsRawKb) anomalies.push(`Initial JS brut ${jsRaw} kB > plafond ${LIMITES.initialJsRawKb} kB`);
if (jsGzip > LIMITES.initialJsGzipKb) anomalies.push(`Initial JS gzip ${jsGzip} kB > plafond ${LIMITES.initialJsGzipKb} kB`);
if (cssRaw > LIMITES.initialCssRawKb) anomalies.push(`Initial CSS brut ${cssRaw} kB > plafond ${LIMITES.initialCssRawKb} kB`);
if (cssGzip > LIMITES.initialCssGzipKb) anomalies.push(`Initial CSS gzip ${cssGzip} kB > plafond ${LIMITES.initialCssGzipKb} kB`);
if (totalRaw > LIMITES.initialTotalRawKb) anomalies.push(`Initial total brut ${totalRaw} kB > plafond ${LIMITES.initialTotalRawKb} kB`);
if (totalGzip > LIMITES.initialTotalGzipKb) anomalies.push(`Initial total gzip ${totalGzip} kB > plafond ${LIMITES.initialTotalGzipKb} kB`);

const mainBundle = jsStats.map((s) => s.contenu).join('\n');
for (const m of MARQUEURS_INTERDITS_DANS_INITIAL) {
  if (m.motif.test(mainBundle)) {
    anomalies.push(`Fuite d’interface paresseuse dans le chunk initial : ${m.nom}`);
  }
}

console.log(`Budgets de bundle (production) :`);
console.log(`  Initial JS    : ${jsRaw} kB brut / ${jsGzip} kB gzip (plafonds ${LIMITES.initialJsRawKb} / ${LIMITES.initialJsGzipKb} kB)`);
console.log(`  Initial CSS   : ${cssRaw} kB brut / ${cssGzip} kB gzip (plafonds ${LIMITES.initialCssRawKb} / ${LIMITES.initialCssGzipKb} kB)`);
console.log(`  Initial total : ${totalRaw} kB brut / ${totalGzip} kB gzip (plafonds ${LIMITES.initialTotalRawKb} / ${LIMITES.initialTotalGzipKb} kB)`);
console.log(`  Chunks paresseux : ${lazyJs.length} fichiers · 0 fuite d’interface inactive dans main-*.js`);

if (anomalies.length) {
  for (const a of anomalies) console.error(`✗ ${a}`);
  process.exit(1);
}
console.log('✓ Budgets de bundle et isolation paresseuse conformes.');
