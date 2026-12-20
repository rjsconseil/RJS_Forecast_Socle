#!/usr/bin/env node
// Déploiement unifié, sécurisé et réversible (Lot S2 · Axe 1.3) :
// déploie une version certifiée depuis le poste local (.livraison/ certifiée par `livrer:certifier-installation`)
// OU depuis le dépôt GitHub mis à jour, vers le Mac local (`--cible mac`) OU tout serveur Linux compatible
// (`--cible serveur` : systemd + Nginx/Caddy + PostgreSQL 16+ via SSH).
//
//   npm run livrer:deployer -- --source github --cible mac [--dossier ~/Developer/RJS_Forecast_Socle] [--ref main]
//   npm run livrer:deployer -- --source local  --cible mac --paquet .livraison [--dossier ...]
//   npm run livrer:deployer -- --source local  --cible serveur --hote user@srv --dossier /opt/rjs-forecast --paquet .livraison
//   npm run livrer:deployer -- --source github --cible serveur --hote user@srv --dossier /opt/rjs-forecast [--ref main] [--url-publique https://...]
//   Options : --a-blanc (dry-run), --attestation <fichier>, --sans-build, --json
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, statfsSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireAttestation, sha256Fichier, verifierAttestation } from './attestation.mjs';

export const RACINE = fileURLToPath(new URL('../..', import.meta.url));
export const MIN_NODE = '22.22.0';
export const MIN_PG_MAJOR = 16;
export const MIN_DISQUE_MO = 512;

/** Compare deux versions semver `a.b.c` : rend -1, 0 ou 1. */
export function comparerSemver(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0) ? 1 : -1;
  }
  return 0;
}

/** Analyse un numéro majeur PostgreSQL depuis la sortie de `psql --version` ou `SHOW server_version`. */
export function extraireMajeurPg(texte) {
  const m = /\b(\d+)(?:\.\d+)?/.exec(String(texte ?? ''));
  return m ? Number.parseInt(m[1], 10) : null;
}

/** Parse un fichier `site.env` simple (KEY=VALUE) sans exécuter de shell. */
export function lireSiteEnv(chemin) {
  if (!existsSync(chemin)) return {};
  const out = {};
  for (const ligne of readFileSync(chemin, 'utf8').split(/\r?\n/)) {
    const propre = ligne.trim();
    if (!propre || propre.startsWith('#')) continue;
    const eq = propre.indexOf('=');
    if (eq <= 0) continue;
    const cle = propre.slice(0, eq).trim();
    let val = propre.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[cle] = val;
  }
  return out;
}

/** Analyse les arguments CLI de deployer.mjs et valide les combinaisons autorisées. */
export function analyserArgumentsDeploiement(argv = []) {
  const valeur = (drapeau, defaut = null) => {
    const i = argv.indexOf(drapeau);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : defaut;
  };
  const source = valeur('--source', 'github');
  const cible = valeur('--cible', 'mac');
  if (!['local', 'github'].includes(source)) {
    throw new Error(`--source invalide : « ${source} » (attendu : local | github).`);
  }
  if (!['mac', 'serveur'].includes(cible)) {
    throw new Error(`--cible invalide : « ${cible} » (attendu : mac | serveur).`);
  }
  const dossierDefaut = cible === 'mac' ? join(homedir(), 'Developer/RJS_Forecast_Socle') : '/opt/rjs-forecast';
  const hote = valeur('--hote', null);
  const aBlanc = argv.includes('--a-blanc') || argv.includes('--dry-run');
  if (cible === 'serveur' && !hote && !aBlanc) {
    throw new Error('--hote <utilisateur@serveur> est requis pour --cible serveur (hors --a-blanc).');
  }
  return {
    source,
    cible,
    ref: valeur('--ref', 'main'),
    paquet: resolve(valeur('--paquet', join(RACINE, '.livraison'))),
    attestation: valeur('--attestation', null) ? resolve(valeur('--attestation')) : null,
    dossier: valeur('--dossier', dossierDefaut),
    hote: hote || 'rjs@serveur.exemple',
    repoUrl: valeur('--repo-url', null),
    urlPublique: valeur('--url-publique', null),
    instancesApi: (valeur('--instances-api', '3410,3411') || '3410').split(',').map((s) => s.trim()).filter(Boolean),
    aBlanc,
    sansBuild: argv.includes('--sans-build'),
    enJson: argv.includes('--json'),
  };
}

function commandeDisponible(cmd, args = ['--version']) {
  const res = spawnSync(cmd, args, { encoding: 'utf8' });
  return { ok: res.status === 0, sortie: `${res.stdout ?? ''}${res.stderr ?? ''}`.trim() };
}

/**
 * Contrôle préalable (`preflight`) : vérifie que le poste ou la cible égale ou dépasse les caractéristiques
 * minimales du poste de développement (Node ≥ 22.22, PostgreSQL ≥ 16, pg_dump, psql, git, tar, espace disque, site.env).
 */
export function executerPreflight(opts, { env = process.env } = {}) {
  const controles = [];
  const ajouter = (id, ok, detail) => controles.push({ id, ok, detail });

  // 1. Node.js
  const nodeOk = comparerSemver(process.versions.node, MIN_NODE) >= 0;
  ajouter('node', nodeOk, `Node ${process.versions.node} (requis >= ${MIN_NODE})`);

  // 2. Outils système indispensables
  for (const outil of ['git', 'tar', 'psql', 'pg_dump']) {
    const r = commandeDisponible(outil, ['--version']);
    ajouter(outil, r.ok, r.ok ? r.sortie.split('\n')[0] : `${outil} introuvable dans PATH`);
    if (outil === 'psql' && r.ok) {
      const maj = extraireMajeurPg(r.sortie);
      ajouter('postgresql-version', maj !== null && maj >= MIN_PG_MAJOR, `PostgreSQL client ${maj ?? '?'} (requis >= ${MIN_PG_MAJOR})`);
    }
  }

  // 3. SSH/SCP requis uniquement pour un déploiement réel vers serveur distant
  if (opts.cible === 'serveur' && !opts.aBlanc) {
    for (const outil of ['ssh', 'scp']) {
      const r = commandeDisponible(outil, ['-V']);
      ajouter(outil, r.ok, r.ok ? r.sortie.split('\n')[0] : `${outil} introuvable`);
    }
  }

  // 4. Espace disque libre local (ou sur la cible Mac)
  const dossierDisque = opts.cible === 'mac' && existsSync(opts.dossier) ? opts.dossier : RACINE;
  try {
    const st = statfsSync(dossierDisque);
    const libreMo = Math.floor((Number(st.bavail) * Number(st.bsize)) / (1024 * 1024));
    ajouter('disque', libreMo >= MIN_DISQUE_MO, `${libreMo} Mo disponibles (requis >= ${MIN_DISQUE_MO} Mo)`);
  } catch (err) {
    ajouter('disque', false, `Impossible de lire l’espace disque : ${err.message}`);
  }

  // 5. Configuration site.env sur cible Mac
  if (opts.cible === 'mac') {
    const dossierOk = existsSync(opts.dossier);
    ajouter('dossier-cible', dossierOk, dossierOk ? opts.dossier : `Dossier cible introuvable : ${opts.dossier}`);
    const siteEnvPath = join(opts.dossier, 'api/data/site.env');
    const siteEnv = lireSiteEnv(siteEnvPath);
    const pgUrl = siteEnv.SOCLE_PG_URL || env.SOCLE_PG_URL;
    ajouter('site-env', Boolean(pgUrl), pgUrl ? `api/data/site.env détecté (SOCLE_PG_URL configurée)` : `SOCLE_PG_URL absente dans ${siteEnvPath}`);
  }

  return { ok: controles.every((c) => c.ok), controles };
}

/**
 * Valide et prépare la source de déploiement (`local` via attestation + archive SHA-256, ou `github` via ref/commit).
 */
export async function preparerSource(opts, { racine = RACINE } = {}) {
  if (opts.source === 'local') {
    const cheminAttestation = opts.attestation || join(opts.paquet, 'attestation-livraison.json');
    if (!existsSync(cheminAttestation)) {
      throw new Error(`Attestation locale introuvable : ${cheminAttestation}. Lancez d’abord « npm run livrer:certifier-installation ».`);
    }
    const attestation = lireAttestation(cheminAttestation);
    const cheminArchive = join(dirname(cheminAttestation), attestation.archive?.fichier ?? '');
    const verif = await verifierAttestation(attestation, { cheminArchive });
    if (!verif.ok) {
      throw new Error(`Paquet local refusé (intégrité SHA-256 / attestation) :\n- ${verif.erreurs.join('\n- ')}`);
    }
    return {
      mode: 'local',
      commit: attestation.commit,
      versionInstallation: attestation.versionInstallation,
      cheminAttestation,
      cheminArchive,
      sha256Archive: attestation.archive.sha256,
      attestationVerifiee: true,
    };
  }

  // Source GitHub : résout l'URL du dépôt et le commit visé, et vérifie l'attestation si fournie.
  const repoUrl = opts.repoUrl
    || execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: racine, encoding: 'utf8' }).trim();
  let commit = null;
  if (!opts.aBlanc) {
    execFileSync('git', ['fetch', 'origin', opts.ref], { cwd: racine, stdio: 'pipe' });
    commit = execFileSync('git', ['rev-parse', 'FETCH_HEAD'], { cwd: racine, encoding: 'utf8' }).trim();
  } else {
    commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: racine, encoding: 'utf8' }).trim();
  }
  let attestationVerifiee = false;
  let versionInstallation = null;
  if (opts.attestation) {
    if (!existsSync(opts.attestation)) throw new Error(`Attestation introuvable : ${opts.attestation}`);
    const att = lireAttestation(opts.attestation);
    const verif = await verifierAttestation(att, { commitAttendu: commit });
    if (!verif.ok) throw new Error(`Attestation GitHub refusée :\n- ${verif.erreurs.join('\n- ')}`);
    attestationVerifiee = true;
    versionInstallation = att.versionInstallation;
  }
  return {
    mode: 'github',
    repoUrl,
    ref: opts.ref,
    commit,
    versionInstallation,
    cheminAttestation: opts.attestation,
    cheminArchive: null,
    sha256Archive: null,
    attestationVerifiee,
  };
}

/**
 * Construit le script bash idempotent et réversible exécuté sur un serveur web Linux (`systemd` + PostgreSQL 16+).
 * Pure et testable sans serveur SSH.
 */
export function genererScriptServeurLinux(opts, source) {
  const dossier = opts.dossier.replace(/\/+$/, '');
  const shaCourt = (source.commit || '00000000').slice(0, 8);
  const servicesApi = opts.instancesApi.map((p) => `rjs-forecast-api@${p}`).join(' ');
  const blocSource = source.mode === 'local'
    ? [
        `ARCHIVE_DISTANTE="${dossier}/releases/.incoming-${shaCourt}.tar.gz"`,
        `ATTENDU_SHA="${source.sha256Archive}"`,
        `REEL_SHA="$(sha256sum "$ARCHIVE_DISTANTE" | awk '{print $1}')"`,
        `[ "$REEL_SHA" = "$ATTENDU_SHA" ] || { echo "SHA-256 divergent sur le serveur ($REEL_SHA != $ATTENDU_SHA)" >&2; exit 1; }`,
        `tar -xzf "$ARCHIVE_DISTANTE" -C "$RELEASE_DIR"`,
        `rm -f "$ARCHIVE_DISTANTE"`,
      ]
    : [
        `REPO_CACHE="${dossier}/shared/repo.git"`,
        `if [ ! -d "$REPO_CACHE" ]; then git clone --mirror "${source.repoUrl}" "$REPO_CACHE"; else git --git-dir="$REPO_CACHE" fetch --prune origin; fi`,
        `git --git-dir="$REPO_CACHE" archive "${source.commit}" | tar -x -C "$RELEASE_DIR"`,
      ];

  const blocUrlPublique = opts.urlPublique
    ? `node "${dossier}/current/scripts/deploy-check.mjs" "${opts.urlPublique}"`
    : '# Ajoutez --url-publique https://votre-domaine pour contrôler aussi les en-têtes TLS/CSP publics';

  return [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    `BASE_DIR="${dossier}"`,
    `STAMP="$(date -u +%Y%m%dT%H%M%SZ)"`,
    `RELEASE_DIR="$BASE_DIR/releases/\${STAMP}_${shaCourt}"`,
    `PREV_LINK="$(readlink -f "$BASE_DIR/current" 2>/dev/null || true)"`,
    `SERVICES_API="${servicesApi}"`,
    '',
    '# 1. Preflight serveur (Node >= 22.22, PostgreSQL >= 16, systemd, site.env)',
    'node -e "const [M,m]=process.versions.node.split(\'.\').map(Number); if(M<22||(M===22&&m<22)) process.exit(1)"',
    'command -v psql >/dev/null && command -v pg_dump >/dev/null && command -v systemctl >/dev/null',
    '[ -f "$BASE_DIR/shared/api/data/site.env" ] || { echo "site.env manquant dans $BASE_DIR/shared/api/data/site.env" >&2; exit 1; }',
    'set -a; source "$BASE_DIR/shared/api/data/site.env"; set +a',
    'PG_NUM="$(psql "$SOCLE_PG_URL" -Atc "SHOW server_version_num")"',
    '[ "$PG_NUM" -ge 160000 ] || { echo "PostgreSQL >= 16 requis (trouvé $PG_NUM)" >&2; exit 1; }',
    '',
    '# 2. Préparation de la release isolée',
    'mkdir -p "$RELEASE_DIR" "$BASE_DIR/shared/api/data" "$BASE_DIR/shared/sauvegardes"',
    ...blocSource,
    'rm -rf "$RELEASE_DIR/api/data" "$RELEASE_DIR/base-de-donnees/sauvegardes"',
    'ln -sfn "$BASE_DIR/shared/api/data" "$RELEASE_DIR/api/data"',
    'ln -sfn "$BASE_DIR/shared/sauvegardes" "$RELEASE_DIR/base-de-donnees/sauvegardes"',
    'cd "$RELEASE_DIR"',
    'npm ci --prefer-offline --no-audit --no-fund',
    'npm ci --prefix web --prefer-offline --no-audit --no-fund',
    opts.sansBuild ? '# Build ignoré (--sans-build)' : 'npm run build',
    'node scripts/deploy-check.mjs',
    '',
    '# 3. Sauvegarde horodatée avant bascule',
    'npm run base:sauvegarder',
    '',
    '# 4. Fonction de rollback automatique',
    'rollback() {',
    '  echo "Échec détecté : rollback vers $PREV_LINK" >&2',
    '  if [ -n "$PREV_LINK" ] && [ -d "$PREV_LINK" ]; then',
    '    ln -sfn "$PREV_LINK" "$BASE_DIR/current"',
    '    sudo systemctl start $SERVICES_API rjs-forecast-site || true',
    '  fi',
    '}',
    'trap rollback ERR',
    '',
    '# 5. Arrêt gracieux (draining), mise à jour base si @installation a changé, bascule atomique',
    'sudo systemctl stop rjs-forecast-site $SERVICES_API || true',
    'if ! npm run base:verifier >/dev/null 2>&1; then',
    '  npm run base:mettre-a-jour',
    'fi',
    'npm run base:verifier',
    'npm run base:preparer',
    'ln -sfn "$RELEASE_DIR" "$BASE_DIR/current"',
    'sudo systemctl start $SERVICES_API rjs-forecast-site',
    '',
    '# 6. Sondes de santé après redémarrage',
    'SITE_PORT="${SOCLE_SITE_PORT:-4300}"',
    'for i in $(seq 1 30); do curl -fsS "http://127.0.0.1:${SITE_PORT}/healthz" >/dev/null && break; sleep 1; done',
    'curl -fsS "http://127.0.0.1:${SITE_PORT}/healthz" >/dev/null',
    'curl -fsS "http://127.0.0.1:${SITE_PORT}/api/health" >/dev/null',
    'curl -fsS "http://127.0.0.1:${SITE_PORT}/" >/dev/null',
    blocUrlPublique,
    'trap - ERR',
    'echo "✓ Déploiement serveur Linux réussi : $RELEASE_DIR"',
  ].join('\n');
}

function extraireJson(sortie) {
  const debut = sortie.indexOf('{');
  const fin = sortie.lastIndexOf('}');
  if (debut < 0 || fin <= debut) return null;
  try { return JSON.parse(sortie.slice(debut, fin + 1)); } catch { return null; }
}

function executerDans(cwd, cmd, args, env) {
  const res = spawnSync(cmd, args, { cwd, env, encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 });
  if (res.status !== 0) {
    const extrait = `${res.stderr ?? ''}\n${res.stdout ?? ''}`.trim().split('\n').slice(-20).join('\n');
    throw new Error(`Commande en échec (${res.status}) : ${cmd} ${args.join(' ')}\n${extrait}`);
  }
  return res.stdout ?? '';
}

function pidsSurPorts(ports) {
  const pids = new Set();
  for (const port of ports) {
    const res = spawnSync('lsof', ['-t', `-iTCP:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8' });
    if (res.status === 0) {
      for (const l of (res.stdout ?? '').split(/\s+/).filter(Boolean)) {
        const n = Number.parseInt(l, 10);
        if (Number.isInteger(n) && n > 1) pids.add(n);
      }
    }
  }
  return [...pids];
}

function groupesDeProcessus(pids) {
  const pgids = new Set();
  for (const pid of pids) {
    const res = spawnSync('ps', ['-o', 'pgid=', '-p', String(pid)], { encoding: 'utf8' });
    const g = Number.parseInt((res.stdout ?? '').trim(), 10);
    if (Number.isInteger(g) && g > 1 && g !== process.pid) pgids.add(g);
  }
  return [...pgids];
}

async function arreterServeurMac(ports) {
  const initiaux = pidsSurPorts(ports);
  if (!initiaux.length) return { arretes: [] };
  const pgids = groupesDeProcessus(initiaux);
  for (const g of pgids) {
    try { process.kill(-g, 'SIGTERM'); } catch {}
  }
  for (const p of initiaux) {
    try { process.kill(p, 'SIGTERM'); } catch {}
  }
  const limite = Date.now() + 12000;
  while (Date.now() < limite) {
    if (pidsSurPorts(ports).length === 0) return { arretes: initiaux };
    await new Promise((r) => setTimeout(r, 250));
  }
  for (const p of pidsSurPorts(ports)) {
    try { process.kill(p, 'SIGKILL'); } catch {}
  }
  await new Promise((r) => setTimeout(r, 400));
  if (pidsSurPorts(ports).length > 0) {
    throw new Error(`Impossible de libérer les ports ${ports.join(', ')} sur le Mac.`);
  }
  return { arretes: initiaux };
}

async function demarrerServeurMacDetache(dossier, envProd, ports) {
  const logPath = join(tmpdir(), 'rjs-forecast-prod.log');
  const fd = openSync(logPath, 'a');
  const child = spawn('npm', ['run', 'start:production'], {
    cwd: dossier,
    env: envProd,
    detached: true,
    stdio: ['ignore', fd, fd],
  });
  child.unref();
  const portSite = ports[1];
  const portApi = ports[0];
  const baseSite = `http://127.0.0.1:${portSite}`;
  const baseApi = `http://127.0.0.1:${portApi}`;
  const limite = Date.now() + 30000;
  let dernierErreur = 'serveur non prêt';
  while (Date.now() < limite) {
    try {
      const [rApi, rSite, rHz] = await Promise.all([
        fetch(`${baseApi}/api/health`, { signal: AbortSignal.timeout(2000) }),
        fetch(`${baseSite}/`, { signal: AbortSignal.timeout(2000) }),
        fetch(`${baseSite}/healthz`, { signal: AbortSignal.timeout(2000) }),
      ]);
      if (rApi.status === 200 && rSite.status === 200 && rHz.status === 200) {
        const ecoute = pidsSurPorts(ports);
        return { pidParent: child.pid, pidsEcoute: ecoute, logPath, apiHttp: 200, siteHttp: 200, healthzHttp: 200 };
      }
      dernierErreur = `HTTP api=${rApi.status} site=${rSite.status} healthz=${rHz.status}`;
    } catch (err) {
      dernierErreur = err.message;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Sondes post-démarrage en échec après 30 s (${dernierErreur}). Voir ${logPath}`);
}

/** Exécute le déploiement sur cible Mac avec sauvegarde, migration éventuelle, sondes et rollback automatique. */
async function deployerSurMac(opts, source, { env = process.env } = {}) {
  const dossier = opts.dossier;
  const siteEnv = lireSiteEnv(join(dossier, 'api/data/site.env'));
  const envProd = { ...env, ...siteEnv };
  const portApi = Number(envProd.J1_API_PORT ?? 3410);
  const portSite = Number(envProd.SOCLE_SITE_PORT ?? 4300);
  const ports = [portApi, portSite];
  const etapes = [];
  const noter = (id, ok, detail) => etapes.push({ id, ok, detail });

  const commitPrecedent = existsSync(join(dossier, '.git'))
    ? execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dossier, encoding: 'utf8' }).trim()
    : null;
  const lockRootAvant = existsSync(join(dossier, 'package-lock.json')) ? await sha256Fichier(join(dossier, 'package-lock.json')) : null;
  const lockWebAvant = existsSync(join(dossier, 'web/package-lock.json')) ? await sha256Fichier(join(dossier, 'web/package-lock.json')) : null;

  if (opts.aBlanc) {
    return {
      ok: true,
      aBlanc: true,
      cible: 'mac',
      dossier,
      commitPrecedent,
      commitCible: source.commit,
      etapesPlanifiees: [
        'sauvegarde-base (npm run base:sauvegarder)',
        `arret-serveur (ports ${ports.join(', ')})`,
        source.mode === 'github' ? `mise-a-jour-code (git pull --ff-only origin ${opts.ref})` : `mise-a-jour-code (archive certifiée ${source.sha256Archive.slice(0, 12)}…)`,
        'dependances-et-build (npm ci si lockfile modifié + npm run build)',
        'base-mettre-a-jour-si-necessaire (base:verifier → base:mettre-a-jour → base:verifier → base:preparer)',
        `demarrage-detache-et-sondes (/healthz, /api/health, / sur ports ${ports.join(', ')})`,
      ],
    };
  }

  // 1. Sauvegarde horodatée avant toute écriture
  const sortieSauv = executerDans(dossier, 'npm', ['run', 'base:sauvegarder'], envProd);
  const infoSauv = extraireJson(sortieSauv);
  noter('sauvegarde', true, infoSauv ?? { ok: true });

  // 2. Arrêt propre du serveur en cours
  const arret = await arreterServeurMac(ports);
  noter('arret-serveur', true, arret);

  let baseBasculee = null;
  try {
    // 3. Mise à jour du code (GitHub ou archive locale certifiée)
    if (source.mode === 'github') {
      executerDans(dossier, 'git', ['fetch', 'origin', opts.ref], envProd);
      executerDans(dossier, 'git', ['pull', '--ff-only', 'origin', opts.ref], envProd);
      const nouveauCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dossier, encoding: 'utf8' }).trim();
      noter('code', true, { mode: 'github', commitPrecedent, commit: nouveauCommit });
    } else {
      // Vérification SHA-256 déjà faite par preparerSource ; extraction préservant .git, api/data et sauvegardes.
      executerDans(dossier, 'tar', ['-xzf', source.cheminArchive, '-C', dossier], envProd);
      noter('code', true, { mode: 'local', commitPrecedent, commit: source.commit, sha256Archive: source.sha256Archive });
    }

    // 4. Dépendances (uniquement si lockfile modifié ou node_modules absent) + build de production
    const lockRootApres = existsSync(join(dossier, 'package-lock.json')) ? await sha256Fichier(join(dossier, 'package-lock.json')) : null;
    const lockWebApres = existsSync(join(dossier, 'web/package-lock.json')) ? await sha256Fichier(join(dossier, 'web/package-lock.json')) : null;
    const npmCiEffectues = [];
    if (!existsSync(join(dossier, 'node_modules')) || lockRootAvant !== lockRootApres) {
      executerDans(dossier, 'npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund'], envProd);
      npmCiEffectues.push('racine');
    }
    if (!existsSync(join(dossier, 'web/node_modules')) || lockWebAvant !== lockWebApres) {
      executerDans(dossier, 'npm', ['ci', '--prefix', 'web', '--prefer-offline', '--no-audit', '--no-fund'], envProd);
      npmCiEffectues.push('web');
    }
    if (!opts.sansBuild) {
      executerDans(dossier, 'npm', ['run', 'build'], envProd);
    }
    noter('build', true, { npmCiEffectues, build: !opts.sansBuild });

    // 5. Base de données : base:verifier → base:mettre-a-jour uniquement si @installation a changé → base:preparer
    const verifAvant = spawnSync('npm', ['run', 'base:verifier'], { cwd: dossier, env: envProd, encoding: 'utf8' });
    const etatAvant = extraireJson(verifAvant.stdout ?? '');
    if (verifAvant.status !== 0 || !etatAvant?.aJour) {
      const sortieMaj = executerDans(dossier, 'npm', ['run', 'base:mettre-a-jour'], envProd);
      baseBasculee = extraireJson(sortieMaj);
      noter('base-mettre-a-jour', true, {
        ancienneGardeeSous: baseBasculee?.ancienneGardeeSous ?? null,
        tables: baseBasculee?.tables ?? null,
        objets: baseBasculee?.objets ?? null,
        garantiesNonValidees: baseBasculee?.garantiesNonValidees ?? null,
      });
    } else {
      noter('base-mettre-a-jour', true, { ignore: true, raison: 'version @installation inchangée' });
    }

    const sortieVerifApres = executerDans(dossier, 'npm', ['run', 'base:verifier'], envProd);
    const etatApres = extraireJson(sortieVerifApres);
    if (!etatApres?.aJour || etatApres.tablesManquantes?.length || etatApres.garantiesNonValidees !== 0) {
      throw new Error(`base:verifier post-déploiement non conforme : ${JSON.stringify(etatApres)}`);
    }
    noter('base-verifier', true, {
      version: etatApres.version,
      objetsSql: etatApres.objetsSql,
      garanties: etatApres.garanties,
      liensCasses: etatApres.liensCasses,
    });

    executerDans(dossier, 'npm', ['run', 'base:preparer'], envProd);
    noter('base-preparer', true, { ok: true });

    // 6. Démarrage détaché + sondes HTTP
    const demarrage = await demarrerServeurMacDetache(dossier, envProd, ports);
    noter('demarrage-sondes', true, demarrage);

    return { ok: true, aBlanc: false, cible: 'mac', dossier, commitPrecedent, commitCible: source.commit, etapes };
  } catch (err) {
    // Rollback automatique en cas d'échec
    const rollback = { declenche: true, erreurOrigine: err.message, actions: [] };
    await arreterServeurMac(ports).catch(() => {});
    if (commitPrecedent && source.mode === 'github') {
      try {
        executerDans(dossier, 'git', ['reset', '--hard', commitPrecedent], envProd);
        rollback.actions.push(`git reset --hard ${commitPrecedent}`);
      } catch (e) {
        rollback.actions.push(`rollback git échoué : ${e.message}`);
      }
    }
    if (baseBasculee?.ancienneGardeeSous) {
      rollback.actions.push(`base précédente conservée intacte sous « ${baseBasculee.ancienneGardeeSous} »`);
    }
    try {
      await demarrerServeurMacDetache(dossier, envProd, ports);
      rollback.actions.push('serveur précédent relancé et vérifié');
    } catch (e) {
      rollback.actions.push(`relance serveur échouée : ${e.message}`);
    }
    throw Object.assign(new Error(`Déploiement Mac en échec (rollback exécuté) : ${err.message}`), { rollback, etapes });
  }
}

/** Exécute (ou simule à blanc) le déploiement sur serveur web Linux via SSH. */
async function deployerSurServeur(opts, source) {
  const script = genererScriptServeurLinux(opts, source);
  if (opts.aBlanc) {
    return {
      ok: true,
      aBlanc: true,
      cible: 'serveur',
      hote: opts.hote,
      dossier: opts.dossier,
      commitCible: source.commit,
      sha256Archive: source.sha256Archive,
      scriptLignes: script.split('\n').length,
      script,
    };
  }
  const shaCourt = (source.commit || '00000000').slice(0, 8);
  const scriptLocal = join(tmpdir(), `rjs-deploy-${shaCourt}-${process.pid}.sh`);
  writeFileSync(scriptLocal, `${script}\n`, { mode: 0o700 });
  if (source.mode === 'local') {
    execFileSync('ssh', [opts.hote, `mkdir -p "${opts.dossier.replace(/\/+$/, '')}/releases"`], { stdio: 'inherit' });
    execFileSync('scp', [source.cheminArchive, `${opts.hote}:${opts.dossier.replace(/\/+$/, '')}/releases/.incoming-${shaCourt}.tar.gz`], { stdio: 'inherit' });
  }
  const res = spawnSync('ssh', [opts.hote, 'bash -s'], { input: script, encoding: 'utf8', stdio: ['pipe', 'inherit', 'inherit'] });
  if (res.status !== 0) throw new Error(`Déploiement SSH sur ${opts.hote} en échec (code ${res.status}).`);
  return { ok: true, aBlanc: false, cible: 'serveur', hote: opts.hote, dossier: opts.dossier, commitCible: source.commit };
}

export async function executerDeploiement(argv = process.argv.slice(2), { racine = RACINE, env = process.env } = {}) {
  const opts = analyserArgumentsDeploiement(argv);
  const preflight = executerPreflight(opts, { env });
  if (!preflight.ok) {
    const ko = preflight.controles.filter((c) => !c.ok).map((c) => `${c.id} : ${c.detail}`);
    throw new Error(`Preflight en échec :\n- ${ko.join('\n- ')}`);
  }
  const source = await preparerSource(opts, { racine });
  const resultat = opts.cible === 'mac'
    ? await deployerSurMac(opts, source, { env })
    : await deployerSurServeur(opts, source);
  return { opts, preflight, source, resultat };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const bilan = await executerDeploiement();
    console.log(`✓ Preflight OK (${bilan.preflight.controles.length} contrôles)`);
    console.log(`✓ Source ${bilan.source.mode} validée (commit ${(bilan.source.commit ?? '').slice(0, 8)}${bilan.source.attestationVerifiee ? ', attestation SHA-256 vérifiée' : ''})`);
    console.log(`✓ Déploiement ${bilan.opts.aBlanc ? 'à blanc ' : ''}${bilan.opts.cible} réussi.`);
    if (bilan.opts.enJson) {
      const resume = {
        ok: true,
        aBlanc: bilan.opts.aBlanc,
        source: bilan.source,
        preflight: bilan.preflight,
        resultat: bilan.resultat,
      };
      console.log(JSON.stringify(resume, null, 2));
    }
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exitCode = 1;
  }
}
