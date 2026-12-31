// `npm start` : démarre la Plateforme RJS Forecast V2.0 selon `api/data/plateforme-topologie.json`
// (configuration nominale `bi-jambe` par défaut : CHUB principal :3410 + F_ :3440 + Jambe 2 :3420 + 2IAM :3430 + Façade + Site :4300).
// Supporte `--production`, `--mode=bi-jambe|jambe2-seule|jambe1-seule`, `--livraison=demo|nue`.
// Chaque processus J1 (principal et secondaires) et chaque compagnon F_ est redémarré isolément après 5 secondes sans couper
// la Jambe 2 ni les piles voisines ; les services partagés critiques conservent l'arrêt coordonné.
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSiteConfig } from '../api/src/config.mjs';
import { chargerTopologie } from '../shared/exploitation/topologie-plateforme.mjs';
import { creerSuperviseurProcessus, planifierProcessusPlateforme } from './chub-processes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
loadSiteConfig();

const args = process.argv.slice(2);
const production = args.includes('--production');
const modeArg = args.find((a) => a.startsWith('--mode='))?.slice('--mode='.length);
const livraisonArg = args.find((a) => a.startsWith('--livraison='))?.slice('--livraison='.length);

const envEffectif = {
  ...process.env,
  ...(modeArg ? { SOCLE_TOPOLOGIE_MODE: modeArg } : {}),
  ...(livraisonArg ? { SOCLE_JAMBE1_LIVRAISON: livraisonArg } : {}),
};
// Secret maître HMAC par défaut sur le poste (dérivé par HKDF-SHA256 pour chaque CHUB secondaire).
if (!envEffectif.SOCLE_AUTH_SECRET) {
  envEffectif.SOCLE_AUTH_SECRET = randomBytes(32).toString('hex');
}

const topo = chargerTopologie({ env: envEffectif });
const webPort = topo.facade.portSite;
const ng = join(root, 'web', 'node_modules', '@angular', 'cli', 'bin', 'ng.js');

function stop(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 22)) stop(`Node ${process.versions.node} est trop ancien : installez Node 22.22 ou plus récent (24 ou 26 conviennent).`);
if (!production && !existsSync(ng)) stop('Les dépendances du site manquent. Depuis ce dossier, lancez d’abord :\n\n    npm install --prefix web');
if (production && !existsSync(join(root, 'web/dist/web/browser/index.html'))) stop('Le site de production manque. Lancez d’abord npm run build.');

let plan;
try {
  plan = planifierProcessusPlateforme(topo, {
    production,
    env: envEffectif,
    root,
    ngBin: production ? null : ng,
    authRequired: envEffectif.SOCLE_AUTH === 'required',
  });
} catch (err) {
  stop(err instanceof Error ? err.message : String(err));
}

const listens = (port, host) =>
  new Promise((resolve) => {
    const probe = createServer()
      .once('error', () => resolve(false))
      .once('listening', () => probe.close(() => resolve(true)))
      .listen(port, host);
  });
const portFree = async (port) => (await listens(port)) && (await listens(port, '127.0.0.1'));

for (const port of plan.portsRequis) {
  if (!(await portFree(port))) stop(`Le port ${port} est déjà utilisé : arrêtez le lancement précédent (Ctrl+C dans son terminal) puis relancez npm start.`);
}

const superviseur = creerSuperviseurProcessus(plan.processes, {
  onCoordinatedStop: (code) => {
    setTimeout(() => process.exit(code), 500);
  },
});

process.on('SIGINT', () => superviseur.stopAll(0));
process.on('SIGTERM', () => superviseur.stopAll(0));

const pilesActives = plan.stacks.filter((s) => s.active);
const principal = pilesActives.find((s) => s.principal);
const resumeJ1 = principal ? `CHUB #1 (J1 · ${principal.delivery}) :${principal.port}` : 'J1 off';
const resumeChubs = pilesActives.filter((s) => !s.principal).map((s) => ` | CHUB « ${s.name} » :${s.port} (http://localhost:${webPort}/api/c/${s.id}/enter)`).join('');
const resumeJ2 = topo.jambe2.actif ? `CHUB #2 (J2 · Exploitation) :${topo.jambe2.port}` : 'J2 off';
const resumeM2 = topo.moteursAutonomes?.['2iam']?.actif ? ` | Moteur 2IAM :${topo.moteursAutonomes['2iam'].port}` : '';
const resumeMF = principal?.financing.active ? ` | Moteur Financement :${principal.financing.servicePort}` : '';
console.log(`RJS Forecast V${topo.versionPlateforme} (${topo.mode}${production ? ' · production' : ' · dev'}) : http://localhost:${webPort} | ${resumeJ1}${resumeChubs} | ${resumeJ2}${resumeM2}${resumeMF} (Ctrl+C pour arrêter)`);
