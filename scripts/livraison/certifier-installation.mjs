#!/usr/bin/env node
// Certification d'installation « boîte noire » (clean-room, Lot S2 · Axe 1) :
// prouve qu'un export strict des seuls fichiers suivis par Git (sans aucun reliquat local) s'installe de zéro,
// migre une base témoin existante, se compile en production (`web/dist` + `socle-manifest.json`), démarre réellement
// sous `SOCLE_AUTH=required` + `SOCLE_USE_MANIFEST=1` et passe la batterie fonctionnelle (et E2E auth Chromium).
// Émet une attestation cryptographique `attestation-livraison.json` (SHA-256 commit, @installation, archive, manifeste)
// consommée et vérifiée par `scripts/livraison/deployer.mjs`.
//
//   npm run livrer:certifier-installation                           certifie HEAD (+ E2E auth Chromium)
//   npm run livrer:certifier-installation -- --sans-e2e             tout le clean-room sans Chromium
//   npm run livrer:certifier-installation -- --ref <commit|tag>     certifie une référence Git précise
//   npm run livrer:certifier-installation -- --sortie <dossier>     dossier de l'archive et de l'attestation (défaut .livraison)
//   npm run livrer:certifier-installation -- --json                 affiche l'attestation JSON complète en fin de passe
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scellerAttestation, sha256Fichier } from './attestation.mjs';
import { verifierEnvironnementTravail, verifierFichiersSuivis } from './certifier.mjs';

export const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const RELIQUATS_INTERDITS = ['api/data/site.env', 'node_modules', 'web/node_modules', 'web/dist', 'api/generated'];

/** Parse les options CLI de certifier-installation.mjs. */
export function analyserArguments(argv = []) {
  const valeur = (drapeau, defaut = null) => {
    const i = argv.indexOf(drapeau);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : defaut;
  };
  return {
    ref: valeur('--ref', 'HEAD'),
    sortie: valeur('--sortie', join(RACINE, '.livraison')),
    sansE2e: argv.includes('--sans-e2e'),
    enJson: argv.includes('--json'),
  };
}

/** Vérifie que l'archive décompressée ne contient aucun reliquat de poste de développement. */
export function verifierPropreteArchive(dossierApp) {
  const intrus = [];
  for (const rel of RELIQUATS_INTERDITS) {
    if (existsSync(join(dossierApp, rel))) intrus.push(rel);
  }
  return intrus;
}

/** Un chemin ou un réglage du poste ne doit jamais remplacer ceux du paquet en cours de validation. */
export function environnementIsole(env) {
  return Object.fromEntries(Object.entries(env).filter(([cle]) =>
    !/^(?:SOCLE_|J1_|NODE_ENV$|NODE_PATH$|npm_config_(?:production|omit)$)/i.test(cle)));
}

function portLibre() {
  return new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close((err) => (err ? reject(err) : resolvePort(port)));
    });
  });
}

function executerCommande(cmd, args, { cwd, env, etape }) {
  const res = spawnSync(cmd, args, { cwd, env, encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 });
  if (res.status !== 0) {
    const extrait = `${res.stderr ?? ''}\n${res.stdout ?? ''}`.trim().split('\n').slice(-20).join('\n');
    const message = extrait.replace(/postgres(?:ql)?:\/\/\S+/gi, '[adresse masquée]');
    throw new Error(`[${etape}] échec (${res.status ?? res.signal}) : ${cmd}\n${message}`);
  }
  return res.stdout ?? '';
}

async function attendreSonde(url, timeoutMs = 30000) {
  const limite = Date.now() + timeoutMs;
  let dernierErreur = 'aucune réponse';
  while (Date.now() < limite) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (r.status === 200) return r;
      dernierErreur = `HTTP ${r.status}`;
    } catch (err) {
      dernierErreur = err.message;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timeout sonde ${url} après ${timeoutMs} ms (${dernierErreur})`);
}

function signalerGroupe(child, signal) {
  if (!child?.pid) return;
  if (process.platform !== 'win32') {
    try { process.kill(-child.pid, signal); return; } catch {}
  }
  try { child.kill(signal); } catch {}
}

async function arreterProcessus(child) {
  if (!child) return;
  if (child.exitCode === null) {
    await new Promise((resolveStop) => {
      const timer = setTimeout(() => {
        signalerGroupe(child, 'SIGKILL');
        resolveStop();
      }, 5000);
      child.once('close', () => { clearTimeout(timer); resolveStop(); });
      signalerGroupe(child, 'SIGTERM');
    });
  } else {
    // Le lanceur (npm) a déjà quitté : s'assurer qu'aucun descendant du groupe ne survit.
    signalerGroupe(child, 'SIGTERM');
  }
  // Couper les pipes hérités et détacher la référence pour ne jamais retenir la boucle d'événements.
  child.stdout?.destroy();
  child.stderr?.destroy();
  child.unref?.();
}

function extraireJsonSortie(sortie) {
  const debut = sortie.indexOf('{');
  const fin = sortie.lastIndexOf('}');
  if (debut < 0 || fin <= debut) throw new Error(`Sortie JSON introuvable : ${sortie.slice(0, 300)}`);
  return JSON.parse(sortie.slice(debut, fin + 1));
}

async function executerSondesProduction(base) {
  const fetch = (url, options) => globalThis.fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(10000) });
  const healthz = await fetch(`${base}/healthz`);
  if (healthz.status !== 200) throw new Error(`/healthz a répondu ${healthz.status}`);

  const apiHealth = await fetch(`${base}/api/health`);
  if (apiHealth.status !== 200) throw new Error(`/api/health a répondu ${apiHealth.status}`);
  const healthBody = await apiHealth.json();
  if (healthBody.engine !== 'sgbd' || healthBody.auth !== 'required') {
    throw new Error(`/api/health inattendu : ${JSON.stringify(healthBody)}`);
  }

  const page = await fetch(`${base}/`);
  if (page.status !== 200) throw new Error(`/ a répondu ${page.status}`);
  const csp = page.headers.get('content-security-policy') ?? '';
  if (!/frame-ancestors 'none'/.test(csp) || !/style-src-elem 'self' 'nonce-/.test(csp)) {
    throw new Error(`CSP invalide sur / : ${csp}`);
  }
  if (page.headers.get('x-frame-options') !== 'DENY') {
    throw new Error('En-tête X-Frame-Options: DENY manquant sur /');
  }

  // 1. Routes directes historiques fermées (404 hors CHUB).
  for (const directe of ['/api/mon-projet-de-vie/summary', '/api/admin/runtime', '/api/changes', '/api/financement/envelopes', '/api/auth/status']) {
    const r = await fetch(`${base}${directe}`);
    if (r.status !== 404) throw new Error(`Route directe ${directe} a répondu ${r.status} au lieu de 404 (fermeture CHUB)`);
  }

  // 2. Demandes CHUB protégées sans session → 401.
  for (const demande of ['CHUB.PILOTAGE.SYNTHESE.LIRE', 'CHUB.ADMIN.RUNTIME.LIRE']) {
    const r = await fetch(`${base}/api/chub/demande`, {
      method: 'POST',
      headers: { origin: base, 'content-type': 'application/json' },
      body: JSON.stringify({ demande }),
    });
    if (r.status !== 401) throw new Error(`CHUB ${demande} anonyme a répondu ${r.status} au lieu de 401`);
  }
  const fluxAnon = await fetch(`${base}/api/chub/flux`);
  if (fluxAnon.status !== 401) throw new Error(`/api/chub/flux anonyme a répondu ${fluxAnon.status} au lieu de 401`);

  const reset = await fetch(`${base}/api/_recette/reset`, { method: 'POST', headers: { origin: base } });
  if (![401, 403, 404].includes(reset.status)) throw new Error(`/api/_recette/reset a répondu ${reset.status}`);

  const csrf = await fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { origin: 'https://autre.exemple', 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.SESSION.DECONNECTER' }),
  });
  if (csrf.status !== 403) throw new Error(`Requête cross-origin a répondu ${csrf.status} au lieu de 403`);

  const reg = await fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { origin: base, 'content-type': 'application/json' },
    body: JSON.stringify({
      demande: 'CHUB.SESSION.INSCRIRE',
      entree: {
        label: 'CleanRoom Prod',
        userType: 'individuel',
        openingStock: 10000,
        email: 'cleanroom.prod@example.test',
        password: 'PasswordCleanRoom123!',
      },
      contexte: { requestKey: `cleanroom-reg-${Date.now()}` },
    }),
  });
  if (reg.status !== 201) throw new Error(`CHUB.SESSION.INSCRIRE a répondu ${reg.status}`);
  const cookie = (reg.headers.get('set-cookie') ?? '').split(';')[0];
  if (!cookie.startsWith('rjs_session=')) throw new Error('Cookie rjs_session absent après inscription');

  for (const demande of ['CHUB.PILOTAGE.SYNTHESE.LIRE', 'CHUB.FINANCEMENT.ENVELOPPES.LISTER']) {
    const r = await fetch(`${base}/api/chub/demande`, {
      method: 'POST',
      headers: { origin: base, 'content-type': 'application/json', cookie },
      body: JSON.stringify({ demande }),
    });
    if (r.status !== 200) throw new Error(`CHUB ${demande} authentifié a répondu ${r.status}`);
  }
  const directAuth = await fetch(`${base}/api/mon-projet-de-vie/summary`, { headers: { cookie } });
  if (directAuth.status !== 404) throw new Error(`Route directe /api/mon-projet-de-vie/summary même authentifiée doit répondre 404 (reçu ${directAuth.status})`);

  const out = await fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { origin: base, 'content-type': 'application/json', cookie },
    body: JSON.stringify({ demande: 'CHUB.SESSION.DECONNECTER' }),
  });
  if (out.status !== 200) throw new Error(`CHUB.SESSION.DECONNECTER a répondu ${out.status}`);
  const apres = await fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { origin: base, 'content-type': 'application/json', cookie },
    body: JSON.stringify({ demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE' }),
  });
  if (apres.status !== 401) throw new Error(`CHUB.PILOTAGE.SYNTHESE.LIRE après logout a répondu ${apres.status} au lieu de 401`);

  return { controles: 16 };
}

/**
 * Exécute la certification boîte noire complète et écrit `attestation-livraison.json` + archive `.tar.gz`.
 */
export async function certifierInstallation(argv = process.argv.slice(2), { racine = RACINE, env = process.env } = {}) {
  const opts = analyserArguments(argv);
  const problemesEnv = verifierEnvironnementTravail({ racine, env, exigerBaseEssai: true });
  if (problemesEnv.length) throw new Error(problemesEnv.join('\n'));

  const baseEssaiUrl = env.SOCLE_PG_URL_ESSAIS;
  const uBase = new URL(baseEssaiUrl);
  uBase.searchParams.delete('options');
  const adminUrl = new URL(uBase.href);
  adminUrl.pathname = '/postgres';

  const commit = execFileSync('git', ['rev-parse', '--verify', '--end-of-options', `${opts.ref}^{commit}`], { cwd: racine, encoding: 'utf8' }).trim();
  const fichiers = execFileSync('git', ['ls-tree', '-r', '-z', '--name-only', commit], { cwd: racine, encoding: 'utf8' }).split('\0').filter(Boolean);
  const interdits = verifierFichiersSuivis(fichiers);
  if (interdits.length) throw new Error(`Archive refusée : ${interdits.join(', ')}`);
  const commitCourt = commit.slice(0, 8);
  const branche = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: racine, encoding: 'utf8' }).trim();
  const statutGit = execFileSync('git', ['status', '--porcelain'], { cwd: racine, encoding: 'utf8' }).trim();
  const depotPropre = statutGit.length === 0;

  mkdirSync(opts.sortie, { recursive: true });
  const nomArchive = `rjs-forecast-${commitCourt}.tar.gz`;
  const cheminArchive = resolve(opts.sortie, nomArchive);
  const cheminAttestation = resolve(opts.sortie, 'attestation-livraison.json');

  let sandbox;
  const basesCreees = [];

  const suffixe = `${process.pid}_${Date.now()}`;
  const dbVierge = `socle_cleanroom_${suffixe}`;
  const dbMigree = `socle_cleanroom_mig_${suffixe}`;
  const urlVierge = new URL(uBase.href);
  urlVierge.pathname = `/${dbVierge}`;
  const urlMigree = new URL(uBase.href);
  urlMigree.pathname = `/${dbMigree}`;

  const verdicts = [];
  const debutTotal = performance.now();
  let versionInstallation = null;
  let pgVersion = null;
  let sha256Archive = null;
  let tailleArchiveOctets = 0;
  let sha256Manifest = null;
  let sha256IndexHtml = null;
  let serveurProd = null;

  const pg = (await import('pg')).default;
  const admin = new pg.Client({ connectionString: adminUrl.href });

  async function etape(id, titre, fn) {
    const t0 = performance.now();
    try {
      const detail = await fn();
      verdicts.push({ id, titre, ok: true, dureeMs: Math.round(performance.now() - t0), detail });
      return detail;
    } catch (err) {
      verdicts.push({ id, titre, ok: false, dureeMs: Math.round(performance.now() - t0), erreur: err.message });
      throw err;
    }
  }

  let reussite = false;
  try {
    await admin.connect();
    sandbox = mkdtempSync(join(tmpdir(), 'rjs-cleanroom-'));
    const dossierApp = join(sandbox, 'app');
    mkdirSync(dossierApp, { recursive: true });
    const { rows: [pgRow] } = await admin.query('SHOW server_version');
    pgVersion = pgRow.server_version;

    // 1. Export strict boîte noire via git archive
    await etape('archive', 'Export clean-room via git archive et contrôle propreté', async () => {
      executerCommande('git', ['archive', '--format=tar.gz', '--output', cheminArchive, commit], { cwd: racine, env, etape: 'archive' });
      sha256Archive = await sha256Fichier(cheminArchive);
      tailleArchiveOctets = statSync(cheminArchive).size;
      executerCommande('tar', ['-xzf', cheminArchive, '-C', dossierApp], { cwd: sandbox, env, etape: 'archive' });
      const intrus = verifierPropreteArchive(dossierApp);
      if (intrus.length) throw new Error(`Reliquats interdits dans l’archive : ${intrus.join(', ')}`);
      return { archive: nomArchive, octets: tailleArchiveOctets, sha256: sha256Archive };
    });

    // 2. Installation fraîche des dépendances depuis package-lock.json
    const envSandbox = environnementIsole(env);

    await etape('dependances', 'Installation fraîche des dépendances (npm ci + web)', async () => {
      executerCommande('npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund'], { cwd: dossierApp, env: envSandbox, etape: 'npm-ci' });
      executerCommande('npm', ['ci', '--prefix', 'web', '--prefer-offline', '--no-audit', '--no-fund'], { cwd: dossierApp, env: envSandbox, etape: 'npm-ci-web' });
      return { lockfiles: ['package-lock.json', 'web/package-lock.json'] };
    });

    // 3. Base PostgreSQL vierge : installer + verifier + champs
    await etape('base-vierge', 'Installation base PostgreSQL vierge + vérification + dictionnaire', async () => {
      await admin.query(`CREATE DATABASE "${dbVierge}" TEMPLATE template0`);
      basesCreees.push(dbVierge);
      executerCommande('npm', ['run', 'base:installer', '--', '--url', urlVierge.href], { cwd: dossierApp, env: envSandbox, etape: 'base:installer' });
      const sortieVerif = executerCommande('npm', ['run', 'base:verifier', '--', '--url', urlVierge.href], { cwd: dossierApp, env: envSandbox, etape: 'base:verifier' });
      const verif = extraireJsonSortie(sortieVerif);
      if (!verif.aJour || verif.tablesManquantes?.length || verif.garantiesNonValidees !== 0 || verif.liensCasses !== 0) {
        throw new Error(`base:verifier en échec : ${JSON.stringify(verif)}`);
      }
      versionInstallation = verif.version;
      executerCommande('npm', ['run', 'base:champs', '--', '--verifier', '--url', urlVierge.href], { cwd: dossierApp, env: envSandbox, etape: 'base:champs' });
      return { versionInstallation, objetsSql: verif.objetsSql, garanties: verif.garanties, colonnes: verif.colonnes };
    });

    // 4. Répétition de migration depuis une base témoin peuplée
    await etape('migration-temoin', 'Répétition de migration (rechargerDepuis) depuis base témoin peuplée', async () => {
      // Peupler la base vierge avec un jeu témoin réaliste en utilisant le code du sandbox.
      const { createSocle } = await import(pathToFileURL(join(dossierApp, 'api/src/moteur/m_index.mjs')).href);
      const { SOCLE_MODULES } = await import(pathToFileURL(join(dossierApp, 'api/src/modules/index.mjs')).href);
      const { installer } = await import(pathToFileURL(join(dossierApp, 'base-de-donnees/moteur/m_installer.mjs')).href);
      const { rechargerDepuis } = await import(pathToFileURL(join(dossierApp, 'base-de-donnees/installation/recharger.mjs')).href);

      const socleTemoin = await createSocle({ pgUrl: urlVierge.href, modules: SOCLE_MODULES });
      try {
        const jour = new Date().toISOString().slice(0, 10);
        const debutCycle = `${jour.slice(0, 7)}-01`;
        const bundle = await socleTemoin.modules.users.createUser({
          requestKey: 'cleanroom-user-1',
          label: 'Camille CleanRoom',
          userType: 'individuel',
          openingStock: 15000,
          objective: 60000,
          anchorDay: 1,
          cycleStartDate: debutCycle,
        });
        const ctx = { userId: bundle.userId };
        await socleTemoin.modules.budget.createOperation(ctx, {
          requestKey: 'cleanroom-op-1',
          direction: 'income',
          status: 'realized',
          costCenterRef: 'std:salaires',
          label: 'Salaire témoin',
          amount: 3200,
          date: jour,
        });
        await socleTemoin.modules['mon-projet-de-vie'].setupProject(ctx, {
          requestKey: 'cleanroom-prj-1',
          mode: 'branch',
          project: { name: 'Projet témoin clean-room', allocation: 1500, allocationDate: jour },
          tasks: [{ title: 'Tâche témoin' }],
        });
      } finally {
        await socleTemoin.close();
      }

      await admin.query(`CREATE DATABASE "${dbMigree}" TEMPLATE template0`);
      basesCreees.push(dbMigree);
      const cr = await installer(urlMigree.href, {
        recharger: (client, plan) => rechargerDepuis(urlVierge.href, client, plan),
      });
      if (cr.garantiesNonValidees !== 0) {
        throw new Error(`Migration témoin : ${cr.garantiesNonValidees} garantie(s) non validée(s)`);
      }
      const sortieVerifMig = executerCommande('npm', ['run', 'base:verifier', '--', '--url', urlMigree.href], { cwd: dossierApp, env: envSandbox, etape: 'base:verifier-mig' });
      const verifMig = extraireJsonSortie(sortieVerifMig);
      if (!verifMig.aJour || verifMig.garantiesNonValidees !== 0 || verifMig.liensCasses !== 0) {
        throw new Error(`Base migrée invalide : ${JSON.stringify(verifMig)}`);
      }
      const checkClient = new pg.Client({ connectionString: urlMigree.href });
      await checkClient.connect();
      let comptes;
      try {
        const { rows: [c] } = await checkClient.query(`
          SELECT
            (SELECT count(*)::int FROM "SY_users") AS users,
            (SELECT count(*)::int FROM "MQ_operations") AS operations,
            (SELECT count(*)::int FROM "MP_core_projects") AS projects,
            (SELECT count(*)::int FROM "M_envelopes") AS envelopes
        `);
        comptes = c;
      } finally {
        await checkClient.end();
      }
      if (comptes.users < 1 || comptes.operations < 1 || comptes.projects < 2 || comptes.envelopes < 1) {
        throw new Error(`Données témoin incomplètes après migration : ${JSON.stringify(comptes)}`);
      }
      return { ...comptes, tablesReprises: cr.recharge.tables.length };
    });

    // 5. Build de production + deploy:check
    await etape('build', 'Build production (web/dist + socle-manifest.json) et deploy:check', async () => {
      executerCommande('npm', ['run', 'build'], { cwd: dossierApp, env: envSandbox, etape: 'build' });
      const manifestPath = join(dossierApp, 'api/generated/socle-manifest.json');
      const indexPath = join(dossierApp, 'web/dist/web/browser/index.html');
      sha256Manifest = await sha256Fichier(manifestPath);
      sha256IndexHtml = await sha256Fichier(indexPath);
      const envCheck = {
        ...envSandbox,
        SOCLE_AUTH: 'required',
        SOCLE_PG_URL: urlMigree.href,
        SOCLE_AUTH_SECRET: randomBytes(32).toString('hex'),
        SOCLE_COOKIE_SECURE: '1',
        SOCLE_ALLOWED_HOSTS: 'localhost',
        SOCLE_LOG_JSON: '1',
        SOCLE_USE_MANIFEST: '1',
      };
      executerCommande('node', ['scripts/deploy-check.mjs'], { cwd: dossierApp, env: envCheck, etape: 'deploy:check' });
      return { sha256Manifest, sha256IndexHtml };
    });

    // 6. Boot réel `npm run start:production` (SOCLE_AUTH=required, SOCLE_USE_MANIFEST=1) + sondes HTTP complètes
    await etape('boot-production', 'Boot réel start:production (required + manifeste) et 12 sondes HTTP', async () => {
      const portApi = await portLibre();
      const portSite = await portLibre();
      const envProd = {
        ...envSandbox,
        NODE_ENV: 'production',
        J1_API_PORT: String(portApi),
        SOCLE_HOST: '127.0.0.1',
        SOCLE_SITE_PORT: String(portSite),
        SOCLE_SITE_HOST: '127.0.0.1',
        SOCLE_API_UPSTREAMS: `http://127.0.0.1:${portApi}`,
        SOCLE_PG_URL: urlMigree.href,
        SOCLE_AUTH: 'required',
        SOCLE_AUTH_SECRET: randomBytes(32).toString('hex'),
        SOCLE_COOKIE_SECURE: '0',
        SOCLE_ALLOWED_HOSTS: '127.0.0.1,localhost',
        SOCLE_USE_MANIFEST: '1',
        SOCLE_LOG_JSON: '1',
      };
      const logs = [];
      serveurProd = spawn('npm', ['run', 'start:production'], {
        cwd: dossierApp,
        env: envProd,
        detached: process.platform !== 'win32',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      serveurProd.stdout.on('data', (d) => logs.push(d.toString()));
      serveurProd.stderr.on('data', (d) => logs.push(d.toString()));

      const base = `http://127.0.0.1:${portSite}`;
      try {
        await attendreSonde(`${base}/healthz`, 30000);
        await attendreSonde(`${base}/api/health`, 30000);
        const sondes = await executerSondesProduction(base);
        return { portApi, portSite, ...sondes };
      } catch (err) {
        const extrait = logs.join('').trim().split('\n').slice(-20).join('\n');
        throw new Error(`${err.message}\nLogs boot :\n${extrait}`);
      } finally {
        await arreterProcessus(serveurProd);
        serveurProd = null;
      }
    });

    // 7. Parcours E2E navigateur Chromium en boîte noire (optionnel via --sans-e2e)
    if (!opts.sansE2e) {
      await etape('e2e-auth', 'Parcours E2E navigateur (SOCLE_AUTH=required + manifeste autonome)', async () => {
        executerCommande('npm', ['run', 'e2e:auth'], {
          cwd: dossierApp,
          env: { ...envSandbox, SOCLE_PG_URL_ESSAIS: baseEssaiUrl, SOCLE_USE_MANIFEST: '1' },
          etape: 'e2e:auth',
        });
        return { parcours: 'e2e/auth-required.e2e.mjs' };
      });
    }

    reussite = true;
  } finally {
    await arreterProcessus(serveurProd);
    const erreurs = [];
    for (const db of basesCreees.reverse()) {
      try { await admin.query(`DROP DATABASE IF EXISTS "${db}" WITH (FORCE)`); }
      catch { erreurs.push(db); }
    }
    await admin.end().catch(() => {});
    if (sandbox) rmSync(sandbox, { recursive: true, force: true });
    if (erreurs.length) throw new Error(`Bases témoins encore présentes : ${erreurs.join(', ')}`);
  }

  const dureeTotaleMs = Math.round(performance.now() - debutTotal);
  const attestation = scellerAttestation({
    horodatage: new Date().toISOString(),
    certifie: reussite && verdicts.every((v) => v.ok),
    commit,
    branche,
    depotPropre,
    versionInstallation,
    prerequis: {
      node: process.versions.node,
      postgresql: pgVersion,
      plateforme: `${process.platform}/${process.arch}`,
    },
    archive: {
      fichier: nomArchive,
      octets: tailleArchiveOctets,
      sha256: sha256Archive,
    },
    build: {
      sha256Manifest,
      sha256IndexHtml,
    },
    dureeTotaleMs,
    verdicts,
  });

  const temporaire = cheminAttestation + '.' + suffixe;
  writeFileSync(temporaire, `${JSON.stringify(attestation, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  renameSync(temporaire, cheminAttestation);
  return { attestation, cheminAttestation, cheminArchive };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { attestation, cheminAttestation, cheminArchive } = await certifierInstallation();
    for (const v of attestation.verdicts) {
      console.log(`${v.ok ? '✓' : '✗'} [${v.id}] ${v.titre} (${(v.dureeMs / 1000).toFixed(1)} s)`);
    }
    console.log(`✓ Attestation scellée : ${cheminAttestation}`);
    console.log(`✓ Archive certifiée   : ${cheminArchive} (sha256: ${attestation.archive.sha256.slice(0, 16)}…)`);
    if (process.argv.includes('--json')) console.log(JSON.stringify(attestation, null, 2));
    process.exit(0);
  } catch (err) {
    console.error(`✗ Certification clean-room en échec : ${err.message}`);
    process.exit(1);
  }
}
