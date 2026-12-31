// `npm start` : démarre la Plateforme RJS Forecast V2.0 selon `api/data/plateforme-topologie.json`
// (configuration nominale `bi-jambe` par défaut : CHUB #1 Jambe 1 :3410 + CHUB #2 Jambe 2 :3420 + Façade Bi-CHUB + Site :4300).
// Supporte également `--production`, `--mode=bi-jambe|jambe2-seule|jambe1-seule`, `--livraison=demo|nue`.
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSiteConfig } from '../api/src/config.mjs';
import { resolveChubSessionSecrets } from '../shared/exploitation/chubs.mjs';
import { chargerTopologie } from '../shared/exploitation/topologie-plateforme.mjs';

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
// Secret HMAC partagé entre CHUB #1 et CHUB #2 pour un SSO sans double connexion dès le premier lancement.
if (!envEffectif.SOCLE_AUTH_SECRET) {
  envEffectif.SOCLE_AUTH_SECRET = randomBytes(32).toString('hex');
}

const topo = chargerTopologie({ env: envEffectif });
const webPort = topo.facade.portSite;
const devDispPort = topo.facade.portDevDispatcheur;
const ng = join(root, 'web', 'node_modules', '@angular', 'cli', 'bin', 'ng.js');

function stop(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 22)) stop(`Node ${process.versions.node} est trop ancien : installez Node 22.22 ou plus récent (24 ou 26 conviennent).`);
if (!production && !existsSync(ng)) stop('Les dépendances du site manquent. Depuis ce dossier, lancez d’abord :\n\n    npm install --prefix web');
if (production && !existsSync(join(root, 'web/dist/web/browser/index.html'))) stop('Le site de production manque. Lancez d’abord npm run build.');

const listens = (port, host) =>
  new Promise((resolve) => {
    const probe = createServer()
      .once('error', () => resolve(false))
      .once('listening', () => probe.close(() => resolve(true)))
      .listen(port, host);
  });
const portFree = async (port) => (await listens(port)) && (await listens(port, '127.0.0.1'));

const portsRequis = [webPort];
const authRequired = envEffectif.SOCLE_AUTH === 'required';
const chubsActifs = topo.chubs.filter((c) => c.active);
const secretsParChub = new Map();
for (const chub of chubsActifs) {
  for (let i = 0; i < chub.replicas; i += 1) portsRequis.push(chub.port + i);
  if (chub.financing.servicePort) portsRequis.push(chub.financing.servicePort);
  if (!chub.principal && !envEffectif[chub.pgUrlEnv]) stop(`Le CHUB « ${chub.id} » attend l’adresse de sa base dans ${chub.pgUrlEnv} (api/data/site.env).`);
  try {
    secretsParChub.set(chub.id, resolveChubSessionSecrets(chub, { env: envEffectif, shared: authRequired }));
  } catch (err) {
    stop(err instanceof Error ? err.message : String(err));
  }
}
const varsSecretsChubs = new Set(topo.chubs.map((c) => c.sessionSecretEnv).filter(Boolean));
const chubPrincipal = topo.chubs.find((c) => c.principal);

function envPourChub(chub, extra = {}) {
  const childEnv = { ...envEffectif, ...extra };
  for (const envName of varsSecretsChubs) {
    delete childEnv[envName];
    delete childEnv[`${envName}_PREVIOUS`];
  }
  delete childEnv.SOCLE_AUTH_SECRET;
  delete childEnv.SOCLE_AUTH_SECRET_PREVIOUS;
  const resolved = secretsParChub.get(chub.id) ?? resolveChubSessionSecrets(chub, { env: envEffectif, shared: authRequired });
  if (resolved?.sessionSecret) {
    childEnv.SOCLE_AUTH_SECRET = resolved.sessionSecret;
    childEnv.SOCLE_CHUB_SECRET_RESOLVED = chub.id;
  } else {
    delete childEnv.SOCLE_CHUB_SECRET_RESOLVED;
  }
  if (resolved?.previousSessionSecret) {
    childEnv.SOCLE_AUTH_SECRET_PREVIOUS = resolved.previousSessionSecret;
  } else if (envEffectif.SOCLE_AUTH_SECRET_PREVIOUS) {
    childEnv.SOCLE_AUTH_SECRET_PREVIOUS = '';
  }
  return childEnv;
}
if (topo.jambe2.actif) portsRequis.push(topo.jambe2.port);
if (topo.moteursAutonomes?.['2iam']?.actif) portsRequis.push(topo.moteursAutonomes['2iam'].port);
if (topo.moteursAutonomes?.financement?.actif) portsRequis.push(topo.moteursAutonomes.financement.port);
if (!production) portsRequis.push(devDispPort);

for (const port of [...new Set(portsRequis)]) {
  if (!(await portFree(port))) stop(`Le port ${port} est déjà utilisé : arrêtez le lancement précédent (Ctrl+C dans son terminal) puis relancez npm start.`);
}

const children = [];
let stopping = false;

function run(name, command, cmdArgs, { independant = false, ...options } = {}) {
  const child = spawn(command, cmdArgs, { cwd: root, env: envEffectif, stdio: ['ignore', 'pipe', 'pipe'], ...options });
  const prefix = (stream, out) => {
    let rest = '';
    stream.on('data', (chunk) => {
      const lines = (rest + chunk).split('\n');
      rest = lines.pop();
      for (const line of lines) out.write(`[${name}] ${line}\n`);
    });
    stream.on('end', () => rest && out.write(`[${name}] ${rest}\n`));
  };
  prefix(child.stdout, process.stdout);
  prefix(child.stderr, process.stderr);
  child.on('exit', (code, signal) => {
    if (stopping) return;
    if (independant) {
      // Un CHUB en plus qui tombe n'emporte ni les autres CHUB, ni la Jambe 2, ni les moteurs : il est relancé seul.
      console.error(`\n[${name}] s’est arrêté (${signal ?? `code ${code}`}) : relancé dans 5 secondes, le reste continue.`);
      children.splice(children.indexOf(child), 1);
      setTimeout(() => { if (!stopping) run(name, command, cmdArgs, { ...options, independant }); }, 5000);
      return;
    }
    console.error(`\n[${name}] s’est arrêté (${signal ?? `code ${code}`}) : arrêt coordonné de la plateforme.`);
    shutdown(code ?? 1);
  });
  children.push(child);
  return child;
}

function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  setTimeout(() => process.exit(code), 500);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

const watchJ2 = production ? [] : ['--watch-path=' + join(root, 'api', 'src', 'modules', 'exploitation'), '--watch-path=' + join(root, 'api', 'src', 'modules', 'programme'), '--watch-path=' + join(root, 'api', 'src', 'modules', 'exp'), '--watch-preserve-output'];

if (topo.jambe1.actif) {
  run('chub-j1', process.execPath, [join(root, 'scripts', 'serveur-jambe1.mjs')], {
    env: envPourChub(chubPrincipal, { J1_API_PORT: String(topo.jambe1.port), SOCLE_JAMBE1_LIVRAISON: topo.jambe1.modeLivraison }),
  });
}
for (const chub of chubsActifs) {
  // Le CHUB principal a déjà sa première instance ci-dessus ; les autres instances partagent sa base et sa charge.
  for (let n = chub.principal ? 2 : 1; n <= chub.replicas; n += 1) {
    run(chub.replicas > 1 ? `chub-${chub.id}#${n}` : `chub-${chub.id}`, process.execPath, [join(root, 'scripts', 'serveur-chub.mjs'), `--chub=${chub.id}`, `--replica=${n}`], {
      independant: true,
      env: envPourChub(chub),
    });
  }
  if (chub.financing.servicePort) {
    run(`financement-${chub.id}`, process.execPath, [join(root, 'scripts', 'serveur-financement.mjs')], {
      independant: true,
      env: envPourChub(chub, { SOCLE_CHUB_SERVI: chub.id, MFIN_API_PORT: String(chub.financing.servicePort), SOCLE_SCHEMA_FINANCEMENT: chub.financing.schema, SOCLE_PG_URL_FINANCEMENT: envEffectif[chub.pgUrlEnv] }),
    });
  }
}
if (topo.jambe2.actif) {
  run('chub-j2', process.execPath, [...watchJ2, join(root, 'scripts', 'serveur-jambe2.mjs')], {
    env: { ...envEffectif, J2_API_PORT: String(topo.jambe2.port) },
  });
}
if (topo.moteursAutonomes?.['2iam']?.actif) {
  const m2 = topo.moteursAutonomes['2iam'];
  const gwPort = production ? webPort : devDispPort;
  run('moteur-2iam', process.execPath, [join(root, 'scripts', 'serveur-2iam.mjs')], {
    env: {
      ...envEffectif,
      M2IAM_API_PORT: String(m2.port),
      SOCLE_BI_CHUB_URL: `http://${topo.facade.host}:${gwPort}`,
    },
  });
}

if (topo.moteursAutonomes?.financement?.actif) {
  const mf = topo.moteursAutonomes.financement;
  run('moteur-financement', process.execPath, [join(root, 'scripts', 'serveur-financement.mjs')], {
    env: envPourChub(chubPrincipal, {
      SOCLE_CHUB_SERVI: chubPrincipal.id,
      MFIN_API_PORT: String(mf.port),
    }),
  });
}

if (production) {
  run('site', process.execPath, [join(root, 'scripts', 'site-server.mjs')], {
    env: { ...envEffectif, SOCLE_SITE_PORT: String(webPort) },
  });
} else {
  run('bi-chub', process.execPath, [join(root, 'scripts', 'dispatcheur-bi-chub.mjs')], {
    env: { ...envEffectif, SOCLE_DEV_DISPATCHEUR_PORT: String(devDispPort) },
  });
  run('site', process.execPath, [ng, 'serve', '--port', String(webPort), '--proxy-config', 'proxy.bi-chub.conf.json'], {
    cwd: join(root, 'web'),
    env: { ...envEffectif, NG_CLI_ANALYTICS: 'false' },
  });
}

const resumeJ1 = topo.jambe1.actif ? `CHUB #1 (J1 · ${topo.jambe1.modeLivraison}) :${topo.jambe1.port}` : 'J1 off';
const resumeChubs = chubsActifs.filter((c) => !c.principal).map((c) => ` | CHUB « ${c.name} » :${c.port} (http://localhost:${webPort}/api/c/${c.id}/enter)`).join('');
const resumeJ2 = topo.jambe2.actif ? `CHUB #2 (J2 · Exploitation) :${topo.jambe2.port}` : 'J2 off';
const resumeM2 = topo.moteursAutonomes?.['2iam']?.actif ? ` | Moteur 2IAM :${topo.moteursAutonomes['2iam'].port}` : '';
const resumeMF = topo.moteursAutonomes?.financement?.actif ? ` | Moteur Financement :${topo.moteursAutonomes.financement.port}` : '';
console.log(`RJS Forecast V${topo.versionPlateforme} (${topo.mode}${production ? ' · production' : ' · dev'}) : http://localhost:${webPort} | ${resumeJ1}${resumeChubs} | ${resumeJ2}${resumeM2}${resumeMF} (Ctrl+C pour arrêter)`);
